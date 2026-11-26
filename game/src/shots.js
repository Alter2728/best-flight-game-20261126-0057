// Screenshot scenes behind ?shot=cover|coast|approach|menu. Each stages the
// real flight state mid-sortie so the frame is the game itself, flown well.
import { RUNWAY } from './config.js';

function place(flight, x, y, z, heading, pitch, roll, speed, throttle) {
  flight.x = x; flight.y = y; flight.z = z;
  flight.heading = heading; flight.pitch = pitch; flight.roll = roll;
  flight.speed = speed; flight.throttle = throttle;
  flight.airborne = true; flight.landed = false; flight.crashed = false;
  flight.fuel = 78; flight.hull = 96;
  flight.propAngle = 0.7;
}

export function stageShot(name, flight, mission) {
  if (name === 'coast') {
    // Low over the water, island and the next ring ahead.
    place(flight, -1150, 132, -560, 1.42, 0.02, -0.12, 52, 0.66);
    mission.ringsCleared = 1;
    mission.score = 620;
    mission.elapsed = 58;
    mission.message = 'Ring cleared +250';
    mission.messageAt = performance.now();
    return 'play';
  }
  if (name === 'approach') {
    // Final approach: runway threshold ahead, gear down, gentle descent.
    const back = 380;
    place(
      flight,
      RUNWAY.x - Math.sin(RUNWAY.heading) * back,
      RUNWAY.y + 46,
      RUNWAY.z - Math.cos(RUNWAY.heading) * back,
      RUNWAY.heading, -0.045, 0.02, 31, 0.34,
    );
    mission.ringsCleared = mission.def.rings.length;
    mission.score = 2410;
    mission.elapsed = 196;
    return 'play';
  }
  if (name === 'menu') {
    place(flight, -640, 210, -240, 0.75, 0.01, -0.18, 55, 0.7);
    mission.ringsCleared = 2;
    mission.score = 870;
    mission.elapsed = 74;
    return 'title';
  }
  // cover: banked toward the third ring, volcano and coast in frame.
  place(flight, -470, 205, -660, 2.42, 0.03, -0.25, 58, 0.74);
  mission.ringsCleared = 2;
  mission.score = 1240;
  mission.elapsed = 83;
  mission.message = 'Dead centre! +370';
  mission.messageAt = performance.now();
  return 'play';
}
