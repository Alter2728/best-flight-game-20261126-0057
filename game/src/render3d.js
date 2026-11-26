// WebGL renderer: sky, island, sea, runway, rings, clouds and the Skylark.
// One lambert-ish shader with distance fog keeps the whole frame in one style.
import { RUNWAY, WORLD } from './config.js';
import {
  mat4LookAt, mat4Multiply, mat4Perspective, mat4RotateX, mat4RotateY,
  mat4RotateZ, mat4Scale, mat4Translate, clamp, lerp,
} from './math.js';
import { buildTerrainMesh, heightAt, onRunway } from './terrain.js';
import { buildAircraftMesh, buildPropellerMesh } from './aircraft.js';

const VERT = `
attribute vec3 aPos;
attribute vec3 aColor;
uniform mat4 uMVP;
uniform mat4 uModel;
varying vec3 vColor;
varying float vDepth;
void main() {
  gl_Position = uMVP * vec4(aPos, 1.0);
  vColor = aColor;
  vDepth = gl_Position.w;
}`;

const FRAG = `
precision mediump float;
varying vec3 vColor;
varying float vDepth;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uAlpha;
void main() {
  float f = clamp((vDepth - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  vec3 c = mix(vColor, uFogColor, f * f * 0.85);
  gl_FragColor = vec4(c, uAlpha);
}`;

const SKY_VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.999, 1.0); }`;

const SKY_FRAG = `
precision mediump float;
varying vec2 vUv;
uniform float uTime;
void main() {
  vec3 horizon = vec3(0.99, 0.78, 0.55);
  vec3 mid = vec3(0.55, 0.74, 0.92);
  vec3 zenith = vec3(0.20, 0.44, 0.78);
  vec3 c = mix(horizon, mid, smoothstep(0.42, 0.62, vUv.y));
  c = mix(c, zenith, smoothstep(0.62, 0.95, vUv.y));
  float sun = pow(max(0.0, 1.0 - distance(vUv, vec2(0.72, 0.66)) * 2.6), 3.0);
  c += vec3(1.0, 0.85, 0.55) * sun * 0.55;
  gl_FragColor = vec4(c, 1.0);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  return sh;
}

function makeProgram(gl, vert, frag) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vert));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    document.title = 'GL LINK FAIL: ' + gl.getProgramInfoLog(p);
  }
  return p;
}

function uploadMesh(gl, mesh) {
  const pos = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pos);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
  const col = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, col);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.colors, gl.STATIC_DRAW);
  return { pos, col, count: mesh.positions.length / 3 };
}

function ringMesh(radius, color) {
  const pos = [], col = [];
  const seg = 40, inner = radius * 0.9, outer = radius * 1.1;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const i0 = [Math.cos(a0) * inner, Math.sin(a0) * inner];
    const i1 = [Math.cos(a1) * inner, Math.sin(a1) * inner];
    const o0 = [Math.cos(a0) * outer, Math.sin(a0) * outer];
    const o1 = [Math.cos(a1) * outer, Math.sin(a1) * outer];
    const quad = [
      [i0[0], i0[1], 0], [i1[0], i1[1], 0], [o1[0], o1[1], 0],
      [i0[0], i0[1], 0], [o1[0], o1[1], 0], [o0[0], o0[1], 0],
    ];
    for (const v of quad) { pos.push(v[0], v[1], v[2]); col.push(color[0], color[1], color[2]); }
  }
  return { positions: new Float32Array(pos), colors: new Float32Array(col) };
}

function quadMesh(w, h, color) {
  return {
    positions: new Float32Array([-w / 2, 0, -h / 2, w / 2, 0, -h / 2, w / 2, 0, h / 2, -w / 2, 0, -h / 2, w / 2, 0, h / 2, -w / 2, 0, h / 2]),
    colors: new Float32Array([...color, ...color, ...color, ...color, ...color, ...color]),
  };
}

function buildRunwayMesh() {
  const pos = [], col = [];
  const push = (x, y, z, c) => { pos.push(x, y, z); col.push(c[0], c[1], c[2]); };
  const quad = (x0, z0, x1, z1, y, c) => {
    push(x0, y, z0, c); push(x1, y, z0, c); push(x1, y, z1, c);
    push(x0, y, z0, c); push(x1, y, z1, c); push(x0, y, z1, c);
  };
  const L = RUNWAY.length / 2, W = RUNWAY.width / 2;
  quad(-L, -W, L, W, 0, [0.16, 0.16, 0.18]);
  quad(-L, -W, L, -W + 1.2, 0.06, [0.9, 0.9, 0.88]);
  quad(-L, W - 1.2, L, W, 0.06, [0.9, 0.9, 0.88]);
  for (let x = -L + 30; x < L - 20; x += 46) quad(x, -0.7, x + 22, 0.7, 0.06, [0.95, 0.93, 0.85]);
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    quad(-L + 6, i * 4 - 1, -L + 26, i * 4 + 1, 0.06, [0.95, 0.93, 0.85]);
    quad(L - 26, i * 4 - 1, L - 6, i * 4 + 1, 0.06, [0.95, 0.93, 0.85]);
  }
  return { positions: new Float32Array(pos), colors: new Float32Array(col) };
}

function buildSceneryMesh() {
  // Trees on the slopes and two small villages: merged into one static mesh.
  const pos = [], col = [];
  const push = (x, y, z, c) => { pos.push(x, y, z); col.push(c[0], c[1], c[2]); };
  const tri = (a, b, c, color) => { push(...a, color); push(...b, color); push(...c, color); };
  let seed = 1234567;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 2600; i++) {
    const x = (rand() - 0.5) * 3400, z = (rand() - 0.5) * 3400;
    const h = heightAt(x, z);
    if (h < 6 || h > 110) continue;
    if (onRunway(x, z)) continue;
    if (Math.hypot(x - RUNWAY.x, z - RUNWAY.z) < 330) continue;
    if (Math.abs(heightAt(x + 9, z) - h) > 4) continue;
    const s = 3.4 + rand() * 3.4;
    const green = [0.13 + rand() * 0.1, 0.36 + rand() * 0.14, 0.16];
    tri([x - s, h, z], [x + s, h, z], [x, h + s * 2.6, z], green);
    tri([x, h, z - s], [x, h, z + s], [x, h + s * 2.6, z], green);
  }
  const villages = [[-480, 470], [660, 380], [140, 720]];
  for (const [vx, vz] of villages) {
    for (let i = 0; i < 16; i++) {
      const x = vx + (rand() - 0.5) * 150, z = vz + (rand() - 0.5) * 150;
      const h = heightAt(x, z);
      if (h < 2) continue;
      const w = 7 + rand() * 5, d = 7 + rand() * 5, hh = 4 + rand() * 3;
      const wall = [0.88, 0.82, 0.72], roof = [0.62, 0.28, 0.18];
      tri([x - w, h, z - d], [x + w, h, z - d], [x + w, h + hh, z - d], wall);
      tri([x - w, h, z - d], [x + w, h + hh, z - d], [x - w, h + hh, z - d], wall);
      tri([x - w, h + hh, z - d], [x + w, h + hh, z - d], [x, h + hh + 3, z], roof);
      tri([x + w, h + hh, z + d], [x - w, h + hh, z + d], [x, h + hh + 3, z], roof);
    }
  }
  return { positions: new Float32Array(pos), colors: new Float32Array(col) };
}

function buildCloudTexture(gl) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 34; i++) {
    const x = 48 + Math.random() * 160, y = 40 + Math.random() * 48, r = 14 + Math.random() * 26;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.34)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Fade every edge so the billboard never shows a rectangle.
  ctx.globalCompositeOperation = 'destination-in';
  ctx.save();
  ctx.translate(128, 64);
  ctx.scale(1, 0.5);
  const mask = ctx.createRadialGradient(0, 0, 8, 0, 0, 122);
  mask.addColorStop(0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.55, 'rgba(255,255,255,0.9)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(-128, -128, 256, 256);
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
  const program = makeProgram(gl, VERT, FRAG);
  const skyProgram = makeProgram(gl, SKY_VERT, SKY_FRAG);
  const loc = {
    pos: gl.getAttribLocation(program, 'aPos'),
    color: gl.getAttribLocation(program, 'aColor'),
    mvp: gl.getUniformLocation(program, 'uMVP'),
    model: gl.getUniformLocation(program, 'uModel'),
    fogColor: gl.getUniformLocation(program, 'uFogColor'),
    fogNear: gl.getUniformLocation(program, 'uFogNear'),
    fogFar: gl.getUniformLocation(program, 'uFogFar'),
    alpha: gl.getUniformLocation(program, 'uAlpha'),
  };
  const skyBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const meshes = {
    terrain: uploadMesh(gl, buildTerrainMesh()),
    scenery: uploadMesh(gl, buildSceneryMesh()),
    runway: uploadMesh(gl, buildRunwayMesh()),
    water: uploadMesh(gl, quadMesh(WORLD.size * 3.2, WORLD.size * 3.2, [0.10, 0.38, 0.62])),
    aircraft: uploadMesh(gl, buildAircraftMesh()),
    propeller: uploadMesh(gl, buildPropellerMesh()),
    ringNext: uploadMesh(gl, ringMesh(1, [1.0, 0.55, 0.12])),
    ringDone: uploadMesh(gl, ringMesh(1, [0.25, 0.85, 0.4])),
    ringLater: uploadMesh(gl, ringMesh(1, [0.65, 0.75, 0.85])),
    pillar: uploadMesh(gl, quadMesh(3, 3, [1.0, 0.7, 0.25])),
  };
  const cloudTexture = buildCloudTexture(gl);
  const clouds = [];
  let seed = 987654;
  const rand = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 42; i++) {
    clouds.push({
      x: (rand() - 0.5) * 4800, y: 390 + rand() * 260, z: (rand() - 0.5) * 4800,
      w: 110 + rand() * 150, drift: 1.2 + rand() * 2,
    });
  }

  function drawMesh(mesh, vp, model, alpha) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos);
    gl.enableVertexAttribArray(loc.pos);
    gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.col);
    gl.enableVertexAttribArray(loc.color);
    gl.vertexAttribPointer(loc.color, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(loc.mvp, false, mat4Multiply(vp, model));
    gl.uniformMatrix4fv(loc.model, false, model);
    gl.uniform1f(loc.alpha, alpha);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  function drawClouds(vp, eye, time) {
    const texProgram = drawClouds.program;
    gl.useProgram(texProgram);
    gl.bindTexture(gl.TEXTURE_2D, cloudTexture);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for (const cloud of clouds) {
      const cx = cloud.x + ((time * cloud.drift) % 600);
      const model = mat4Multiply(
        mat4Translate(cx, cloud.y, cloud.z),
        mat4Multiply(mat4RotateY(Math.atan2(eye[0] - cx, eye[2] - cloud.z)), mat4Scale(cloud.w, cloud.w * 0.42, 1)),
      );
      gl.bindBuffer(gl.ARRAY_BUFFER, drawClouds.quad);
      const pLoc = gl.getAttribLocation(texProgram, 'aPos');
      gl.enableVertexAttribArray(pLoc);
      gl.vertexAttribPointer(pLoc, 2, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(gl.getUniformLocation(texProgram, 'uMVP'), false, mat4Multiply(vp, model));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.useProgram(program);
  }
  drawClouds.program = makeProgram(gl, `
    attribute vec2 aPos;
    uniform mat4 uMVP;
    varying vec2 vUv;
    void main() { vUv = aPos * 0.5 + 0.5; gl_Position = uMVP * vec4(aPos.x, aPos.y, 0.0, 1.0); }`, `
    precision mediump float;
    varying vec2 vUv;
    uniform sampler2D uTex;
    void main() { vec4 t = texture2D(uTex, vUv); gl_FragColor = vec4(t.rgb, t.a * 0.55); }`);
  drawClouds.quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, drawClouds.quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW);

  function render(scene) {
    const { flight, mission, camera, time } = scene;
    const w = canvas.width, h = canvas.height;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.55, 0.74, 0.92, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(skyProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
    const skyLoc = gl.getAttribLocation(skyProgram, 'aPos');
    gl.enableVertexAttribArray(skyLoc);
    gl.vertexAttribPointer(skyLoc, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(gl.getUniformLocation(skyProgram, 'uTime'), time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true);

    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(program);
    gl.uniform3f(loc.fogColor, 0.78, 0.84, 0.92);
    gl.uniform1f(loc.fogNear, 1000);
    gl.uniform1f(loc.fogFar, 5400);

    const proj = mat4Perspective(1.12, w / h, 0.5, 9000);
    const eye = camera.eye;
    const view = mat4LookAt(eye, camera.target, camera.up);
    const vp = mat4Multiply(proj, view);
    const ident = mat4Translate(0, 0, 0);

    drawMesh(meshes.terrain, vp, ident, 1);
    drawMesh(meshes.scenery, vp, ident, 1);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    drawMesh(meshes.water, vp, mat4Translate(0, WORLD.waterY + 0.4, 0), 0.88);
    gl.disable(gl.BLEND);

    const runwayModel = mat4Multiply(
      mat4Translate(RUNWAY.x, RUNWAY.y + 0.25, RUNWAY.z),
      mat4RotateY(RUNWAY.heading - Math.PI / 2),
    );
    drawMesh(meshes.runway, vp, runwayModel, 1);

    // Rings: cleared green, next pulsing orange with a light pillar, rest pale.
    const rings = mission.def.rings;
    for (let i = 0; i < rings.length; i++) {
      const [rx, ry, rz] = rings[i];
      const next = rings[Math.min(i + 1, rings.length - 1)];
      const prev = rings[Math.max(i - 1, 0)];
      const yaw = Math.atan2(next[0] - prev[0], next[2] - prev[2]);
      const isNext = i === mission.ringsCleared;
      const pulse = isNext ? 1 + Math.sin(time * 3.2) * 0.045 : 1;
      const model = mat4Multiply(
        mat4Translate(rx, ry, rz),
        mat4Multiply(mat4RotateY(yaw), mat4Scale(mission.def.ringRadius * pulse, mission.def.ringRadius * pulse, 1)),
      );
      drawMesh(isNext ? meshes.ringNext : i < mission.ringsCleared ? meshes.ringDone : meshes.ringLater, vp, model, 1);
      if (isNext) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        const pillar = mat4Multiply(mat4Translate(rx, ry / 2, rz), mat4Scale(1, ry, 1));
        drawMesh(meshes.pillar, vp, pillar, 0.16 + 0.06 * Math.sin(time * 3.2));
        gl.disable(gl.BLEND);
      }
    }

    // The Skylark itself.
    const planeModel = mat4Multiply(
      mat4Translate(flight.x, flight.y, flight.z),
      mat4Multiply(mat4RotateY(flight.heading), mat4Multiply(mat4RotateX(-flight.pitch), mat4RotateZ(-flight.roll))),
    );
    drawMesh(meshes.aircraft, vp, planeModel, 1);
    const propModel = mat4Multiply(planeModel, mat4Multiply(mat4Translate(0, 0.06, 3.15), mat4RotateZ(flight.propAngle)));
    drawMesh(meshes.propeller, vp, propModel, 1);

    drawClouds(vp, eye, time);
  }

  return { render };
}

// Chase and cockpit cameras; the chase camera lags gently so turns feel flown.
export function computeCamera(flight, mode, previous) {
  const fx = Math.sin(flight.heading), fz = Math.cos(flight.heading);
  if (mode === 'cockpit') {
    const eye = [flight.x + fx * 0.6, flight.y + 1.05, flight.z + fz * 0.6];
    const target = [
      flight.x + fx * 60,
      flight.y + Math.sin(flight.pitch) * 60 + 1,
      flight.z + fz * 60,
    ];
    const up = [-Math.sin(flight.roll) * fz, Math.cos(flight.roll), Math.sin(flight.roll) * fx];
    return { eye, target, up };
  }
  const back = 13.5, up = 4.6;
  const wanted = [flight.x - fx * back, flight.y + up, flight.z - fz * back];
  const eye = previous
    ? [lerp(previous[0], wanted[0], 0.16), lerp(previous[1], wanted[1], 0.16), lerp(previous[2], wanted[2], 0.16)]
    : wanted;
  const ground = heightAt(eye[0], eye[2]) + 2.2;
  if (eye[1] < ground) eye[1] = ground;
  const target = [flight.x + fx * 26, flight.y + 1.6 + Math.sin(flight.pitch) * 8, flight.z + fz * 26];
  return { eye, target, up: [0, 1, 0] };
}
