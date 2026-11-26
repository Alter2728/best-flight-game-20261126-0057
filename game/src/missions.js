// Sortie logic: ring courses, scoring, landing grades and the debrief.
import { MISSIONS, SCORE } from './config.js';

export function createMissionState(index) {
  const def = MISSIONS[index];
  return {
    def,
    index,
    ringsCleared: 0,
    score: 0,
    elapsed: 0,
    finished: false,
    failed: false,
    message: '',
    messageAt: 0,
    best: 0,
  };
}

export function nextRing(state) {
  if (state.ringsCleared >= state.def.rings.length) return null;
  const r = state.def.rings[state.ringsCleared];
  return { x: r[0], y: r[1], z: r[2], radius: state.def.ringRadius };
}

export function ringDistance(state, flight) {
  const ring = nextRing(state);
  if (!ring) return null;
  return Math.hypot(flight.x - ring.x, flight.y - ring.y, flight.z - ring.z);
}

// Returns an event string when something worth announcing happens.
export function stepMission(state, flight, dt, now) {
  if (state.finished || state.failed) return null;
  state.elapsed += dt;
  if (flight.crashed) {
    state.failed = true;
    return 'crash';
  }
  if (state.elapsed > state.def.timeLimit) {
    state.failed = true;
    return 'timeout';
  }
  if (flight.fuel <= 0 && flight.landed) {
    state.failed = true;
    return 'fuel';
  }

  const ring = nextRing(state);
  if (ring && flight.airborne) {
    const d = Math.hypot(flight.x - ring.x, flight.y - ring.y, flight.z - ring.z);
    if (d < ring.radius) {
      const centred = d < ring.radius * 0.42;
      state.score += SCORE.ring + (centred ? SCORE.ringCentred : 0);
      state.ringsCleared += 1;
      state.message = centred ? 'Dead centre! +' + (SCORE.ring + SCORE.ringCentred) : 'Ring cleared +' + SCORE.ring;
      state.messageAt = now;
      if (state.ringsCleared >= state.def.rings.length && !state.def.landToFinish) {
        finishMission(state);
        return 'complete';
      }
      return 'ring';
    }
  }

  if (!ring && state.def.landToFinish && flight.landed && flight.lastTouchdown) {
    const td = flight.lastTouchdown;
    if (td.strip && td.aligned) {
      state.score += td.smooth ? SCORE.landingSmooth : SCORE.landingFirm;
      finishMission(state);
      return 'complete';
    }
  }
  return null;
}

function finishMission(state) {
  const remaining = Math.max(0, state.def.timeLimit - state.elapsed);
  state.score += Math.round(remaining) * SCORE.timeBonusPerSecond;
  state.finished = true;
}

export function debriefLines(state, flight) {
  const lines = [];
  if (state.finished) {
    lines.push('Sortie complete — well flown, pilot.');
  } else if (flight.crashed) {
    lines.push('The Skylark is down. The island keeps its secrets today.');
  } else if (state.elapsed > state.def.timeLimit) {
    lines.push('Out of time — the light faded before the course was done.');
  } else {
    lines.push('Sortie ended early.');
  }
  lines.push('Rings cleared: ' + state.ringsCleared + ' / ' + state.def.rings.length);
  lines.push('Time: ' + Math.floor(state.elapsed / 60) + ':' + String(Math.floor(state.elapsed % 60)).padStart(2, '0'));
  lines.push('Hull remaining: ' + Math.round(flight.hull) + '%');
  lines.push('Final score: ' + state.score);
  return lines;
}
