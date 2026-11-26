// Skylark Isles — game loop and screens. Wires input, physics, missions,
// the 3D renderer, HUD and sound into one playable sortie.
import { MISSIONS } from './config.js';
import { createFlightState, stepFlight } from './physics.js';
import { createMissionState, stepMission, debriefLines } from './missions.js';
import { createRenderer, computeCamera } from './render3d.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const overlay = document.getElementById('overlay');
const debriefEl = document.getElementById('debrief');
const missionList = document.getElementById('missionList');

const hud = createHud({
  alt: document.getElementById('alt'),
  spd: document.getElementById('spd'),
  hdg: document.getElementById('hdg'),
  vsi: document.getElementById('vsi'),
  timer: document.getElementById('timer'),
  missionName: document.getElementById('missionName'),
  score: document.getElementById('score'),
  rings: document.getElementById('rings'),
  fuelBar: document.getElementById('fuelBar'),
  hullBar: document.getElementById('hullBar'),
  throttleBar: document.getElementById('throttleBar'),
  guide: document.getElementById('guideArrow'),
  guideLabel: document.getElementById('guideLabel'),
  message: document.getElementById('message'),
  warning: document.getElementById('warning'),
  gauges: document.getElementById('gauges'),
});

const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

let flight = createFlightState();
let mission = createMissionState(0);
let screen = 'title'; // title | play | paused | debrief
let cameraMode = 'chase';
let cameraEye = null;
let startTime = performance.now();

function resize() {
  canvas.width = Math.floor(window.innerWidth * Math.min(window.devicePixelRatio || 1, 1.5));
  canvas.height = Math.floor(window.innerHeight * Math.min(window.devicePixelRatio || 1, 1.5));
}
window.addEventListener('resize', resize);
resize();

function buildMissionButtons() {
  missionList.innerHTML = '';
  MISSIONS.forEach((def, i) => {
    const btn = document.createElement('button');
    btn.className = 'missionBtn';
    btn.innerHTML = '<b>' + (i + 1) + '. ' + def.name + '</b><span>' + def.brief + '</span>';
    btn.addEventListener('click', () => startSortie(i));
    missionList.appendChild(btn);
  });
}

function startSortie(index) {
  flight = createFlightState();
  mission = createMissionState(index);
  cameraEye = null;
  screen = 'play';
  overlay.style.display = 'none';
  audio.unlock();
  status.textContent = 'Sortie started: ' + mission.def.name + '. Full throttle with W, rotate gently past 60 knots.';
}

function endSortie() {
  screen = 'debrief';
  debriefEl.innerHTML = debriefLines(mission, flight).join('<br>');
  overlay.style.display = 'flex';
  status.textContent = debriefLines(mission, flight).join(' ');
  if (mission.finished) audio.fanfare();
}

buildMissionButtons();

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) {
  const staged = stageShot(shotName, flight, mission);
  screen = staged;
  overlay.style.display = staged === 'title' ? 'flex' : 'none';
  if (staged === 'title') debriefEl.textContent = 'Choose a sortie to begin.';
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = (now - startTime) / 1000;

  if (input.wasPressed('c')) cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
  if (input.wasPressed('p') && (screen === 'play' || screen === 'paused')) {
    screen = screen === 'play' ? 'paused' : 'play';
    status.textContent = screen === 'paused' ? 'Paused.' : 'Resumed.';
  }
  if (input.wasPressed('r') && screen !== 'title') startSortie(mission.index);
  if (screen === 'title' || screen === 'debrief') {
    for (let i = 0; i < MISSIONS.length; i++) {
      if (input.wasPressed(String(i + 1))) startSortie(i);
    }
  }

  if (screen === 'play' && !shotName) {
    const controls = input.read();
    stepFlight(flight, controls, dt);
    const event = stepMission(mission, flight, dt, now);
    if (event === 'ring') audio.ring(mission.message.startsWith('Dead'));
    if (event === 'crash') { audio.thud(); endSortie(); }
    if (event === 'complete' || event === 'timeout' || event === 'fuel') endSortie();
    audio.update(flight.throttle, flight.speed, flight.airborne);
  } else if (screen === 'title') {
    // Idle scenic drift behind the menu.
    flight.propAngle += dt * 20;
    flight.heading += dt * 0.05;
    flight.x += Math.sin(flight.heading) * flight.speed * dt;
    flight.z += Math.cos(flight.heading) * flight.speed * dt;
  }

  const camera = computeCamera(flight, cameraMode, cameraEye);
  cameraEye = camera.eye;
  renderer.render({ flight, mission, camera, time });
  hud.update(flight, mission, now);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
