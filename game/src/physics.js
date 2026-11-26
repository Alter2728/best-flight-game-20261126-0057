// Flight model: throttle, banked turns, stall, ground handling and crashes.
// State is plain data so the screenshot scenes can stage exact moments.
import { PLANE, RUNWAY, WORLD } from './config.js';
import { clamp, wrapAngle } from './math.js';
import { heightAt, onRunway } from './terrain.js';

export function createFlightState() {
  const back = 190;
  return {
    x: RUNWAY.x - Math.sin(RUNWAY.heading) * back,
    y: RUNWAY.y + 1.4,
    z: RUNWAY.z - Math.cos(RUNWAY.heading) * back,
    heading: RUNWAY.heading,
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: 100,
    hull: 100,
    airborne: false,
    landed: false,
    crashed: false,
    stall: false,
    verticalSpeed: 0,
    propAngle: 0,
    lastTouchdown: null,
  };
}

export function forwardVector(state) {
  const cp = Math.cos(state.pitch);
  return [
    Math.sin(state.heading) * cp,
    Math.sin(state.pitch),
    Math.cos(state.heading) * cp,
  ];
}

// input: { pitch, roll, yaw, throttleDelta, brake } each -1..1 (throttleDelta per second)
export function stepFlight(state, input, dt) {
  if (state.crashed) return;
  state.throttle = clamp(state.throttle + input.throttleDelta * dt, 0, 1);
  if (state.fuel <= 0) state.throttle = 0;
  state.fuel = Math.max(0, state.fuel - PLANE.fuelBurn * state.throttle * dt);
  state.propAngle += dt * (4 + state.throttle * 46);

  const authority = clamp(state.speed / 34, 0.12, 1);
  state.roll += (input.roll * 0.95 - state.roll) * Math.min(1, PLANE.rollRate * dt);
  state.pitch = clamp(state.pitch + input.pitch * PLANE.pitchRate * authority * dt, -0.72, 0.62);
  if (state.airborne) {
    state.heading = wrapAngle(state.heading + Math.sin(state.roll) * PLANE.turnRate * authority * dt
      + input.yaw * 0.22 * authority * dt);
  } else {
    state.heading = wrapAngle(state.heading + input.yaw * 0.35 * dt * clamp(state.speed / 12, 0, 1));
    state.pitch *= Math.max(0, 1 - 3 * dt);
  }

  const thrust = state.throttle * 30;
  const drag = 0.0042 * state.speed * state.speed + (input.brake ? 7 : 0);
  const gravityPull = -Math.sin(state.pitch) * 9.8;
  state.speed = clamp(state.speed + (thrust - drag + gravityPull) * dt, 0, PLANE.maxSpeed);
  state.stall = state.airborne && state.speed < PLANE.minSpeed;
  if (state.stall) state.pitch = clamp(state.pitch - 0.55 * dt, -0.72, 0.62);

  const fwd = forwardVector(state);
  const sink = state.stall ? -7.5 : 0;
  const vy = fwd[1] * state.speed + sink;
  state.verticalSpeed = vy;
  state.x += fwd[0] * state.speed * dt;
  state.z += fwd[2] * state.speed * dt;
  state.y += vy * dt;
  if (state.y > WORLD.ceiling) state.y = WORLD.ceiling;

  const ground = heightAt(state.x, state.z);
  const gearY = ground + 1.4;
  const wasAirborne = state.airborne;
  if (state.y <= gearY) {
    state.y = gearY;
    if (wasAirborne) touchDown(state, vy, ground);
    state.airborne = false;
    if (state.speed > 24 && state.throttle > 0.55 && state.pitch > 0.05) {
      state.airborne = true;
      state.y += 0.4;
      state.landed = false;
    }
    if (input.brake) state.speed = Math.max(0, state.speed - 16 * dt);
    if (state.speed < 0.4 && state.throttle < 0.05) state.landed = true;
  } else {
    state.airborne = true;
    state.landed = false;
  }
}

function touchDown(state, vy, ground) {
  const overWater = ground < 0.5;
  const strip = onRunway(state.x, state.z);
  const aligned = Math.abs(wrapAngle(state.heading - RUNWAY.heading)) < 0.35
    || Math.abs(wrapAngle(state.heading - RUNWAY.heading - Math.PI)) < 0.35;
  let damage = 0;
  if (vy < -6.5) damage += (-vy - 6.5) * 9;
  if (Math.abs(state.roll) > 0.4) damage += 18;
  if (!strip && !overWater) damage += state.speed > 30 ? 26 : 8;
  if (overWater) damage += 55;
  state.hull = Math.max(0, state.hull - damage);
  state.lastTouchdown = {
    vy, strip, aligned, damage,
    smooth: strip && aligned && vy > -3.2 && Math.abs(state.roll) < 0.25,
    at: performance.now(),
  };
  if (state.hull <= 0 || vy < -13 || (overWater && state.speed > 22)) {
    state.crashed = true;
    state.speed = 0;
  }
}

export function altitudeFeet(state) {
  return Math.max(0, Math.round(state.y * 3.28084));
}

export function speedKnots(state) {
  return Math.round(state.speed * 1.94384);
}

export function headingDegrees(state) {
  const deg = Math.round(((state.heading * 180) / Math.PI) % 360);
  return (deg + 360) % 360;
}
