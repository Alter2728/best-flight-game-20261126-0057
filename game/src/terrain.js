// The island: a volcanic landmass with a flattened coastal runway strip.
// heightAt is the single source of truth for physics and the mesh alike.
import { WORLD, RUNWAY } from './config.js';
import { clamp, fbm, lerp } from './math.js';

const PEAKS = [
  { x: -240, z: -420, h: 340, r: 620 },   // main volcano
  { x: 520, z: -180, h: 240, r: 520 },
  { x: 120, z: 420, h: 190, r: 480 },
  { x: -780, z: 240, h: 150, r: 420 },
  { x: 880, z: 620, h: 160, r: 460 },
];

function islandHeight(x, z) {
  const d = Math.hypot(x * 0.92, z * 1.05);
  const coast = clamp(1 - d / 1750, 0, 1);
  const base = Math.pow(coast, 1.35) * 120;
  let hills = 0;
  for (const p of PEAKS) {
    const pd = Math.hypot(x - p.x, z - p.z) / p.r;
    if (pd < 1.6) hills += p.h * Math.pow(Math.max(0, 1 - pd * pd), 1.6);
  }
  const ridge = fbm(x * 0.0016 + 7.3, z * 0.0016 + 2.9, 4);
  const detail = fbm(x * 0.008 + 1.1, z * 0.008 + 4.4, 3);
  let h = base + hills * (0.55 + ridge * 0.75) + (detail - 0.5) * 22 * coast;
  // Canyon carved along the dash course on the north slope.
  const canyon = Math.exp(-Math.pow((z + 520 - Math.sin(x * 0.0018) * 160) / 130, 2));
  h -= canyon * 46 * clamp(coast * 2, 0, 1);
  return h - 14; // sink the rim below sea level for a clean coastline
}

function runwayBlend(x, z) {
  const dx = x - RUNWAY.x, dz = z - RUNWAY.z;
  const c = Math.cos(-RUNWAY.heading), s = Math.sin(-RUNWAY.heading);
  const along = dx * c - dz * s;
  const across = dx * s + dz * c;
  const t = clamp(1 - (Math.abs(along) / (RUNWAY.length * 0.72) + Math.abs(across) / 90), 0, 1);
  return t * t * (3 - 2 * t);
}

export function heightAt(x, z) {
  const h = islandHeight(x, z);
  const b = runwayBlend(x, z);
  return lerp(h, RUNWAY.y, b);
}

export function onRunway(x, z) {
  const dx = x - RUNWAY.x, dz = z - RUNWAY.z;
  const c = Math.cos(-RUNWAY.heading), s = Math.sin(-RUNWAY.heading);
  const along = dx * c - dz * s;
  const across = dx * s + dz * c;
  return Math.abs(along) <= RUNWAY.length / 2 && Math.abs(across) <= RUNWAY.width / 2;
}

function vertexColor(x, z, h, slope) {
  const grain = fbm(x * 0.02, z * 0.02, 2) * 0.14;
  const patch = fbm(x * 0.004 + 9.1, z * 0.004 + 3.7, 3);
  let r, g, b;
  if (h < 1.2) { r = 0.78; g = 0.69; b = 0.47; }                    // wet sand
  else if (h < 30) { r = 0.38; g = 0.60; b = 0.26; }                // meadow
  else if (h < 135) { r = 0.20 + patch * 0.08; g = 0.44 + patch * 0.1; b = 0.20; } // forest
  else if (h < 215) { r = 0.36 + patch * 0.1; g = 0.42; b = 0.26; } // high pasture
  else if (h < 252) { r = 0.47; g = 0.43; b = 0.40; }               // high rock
  else { r = 0.92; g = 0.94; b = 0.97; }                           // snow cap
  if (slope > 0.62 && h > 8) { r = 0.48; g = 0.44; b = 0.40; }     // cliff faces
  const shade = 0.9 + grain;
  return [clamp(r * shade, 0, 1), clamp(g * shade, 0, 1), clamp(b * shade, 0, 1)];
}

// Build the terrain triangle mesh with per-vertex colours and simple lambert
// shading baked in, so the frame stays cheap on any GPU.
export function buildTerrainMesh() {
  const n = WORLD.grid;
  const half = WORLD.size / 2;
  const step = WORLD.size / n;
  const heights = [];
  for (let iz = 0; iz <= n; iz++) {
    for (let ix = 0; ix <= n; ix++) {
      heights.push(heightAt(-half + ix * step, -half + iz * step));
    }
  }
  const pos = [], col = [];
  const sun = [0.45, 0.8, 0.35];
  const push = (ix, iz) => {
    const x = -half + ix * step, z = -half + iz * step;
    const h = heights[iz * (n + 1) + ix];
    const hx = heights[iz * (n + 1) + Math.min(n, ix + 1)] - heights[iz * (n + 1) + Math.max(0, ix - 1)];
    const hz = heights[Math.min(n, iz + 1) * (n + 1) + ix] - heights[Math.max(0, iz - 1) * (n + 1) + ix];
    const slope = Math.hypot(hx, hz) / (2 * step);
    let nx = -hx / (2 * step), ny = 1, nz = -hz / (2 * step);
    const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    const lit = 0.55 + 0.45 * Math.max(0, nx * sun[0] + ny * sun[1] + nz * sun[2]);
    const c = vertexColor(x, z, h, slope);
    pos.push(x, h, z);
    col.push(c[0] * lit, c[1] * lit, c[2] * lit);
  };
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      push(ix, iz); push(ix + 1, iz); push(ix, iz + 1);
      push(ix + 1, iz); push(ix + 1, iz + 1); push(ix, iz + 1);
    }
  }
  return { positions: new Float32Array(pos), colors: new Float32Array(col) };
}
