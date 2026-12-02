// The seven AI rivals: a racing-line driver that brakes for hairpins, plus
// rubber-banding so the field stays close for all three laps.

import { CARS, PHYSICS, RACE, RIVAL_NAMES, RIVAL_PAINT, ROAD } from './config.js';
import { makeDriver } from './physics.js';
import { segmentAt } from './track.js';
import { between } from './random.js';

export function makeRivals(random, playerSlot) {
  const rivals = [];
  for (let i = 0; i < RACE.rivals; i++) {
    const slot = i < playerSlot ? i : i + 1; // grid slot 0 = pole
    const base = CARS[i % CARS.length];
    const car = { ...base, name: RIVAL_NAMES[i], paint: RIVAL_PAINT[i], trim: '#1b1b22' };
    const driver = makeDriver(car, gridDistance(slot), slot % 2 ? 0.45 : -0.45);
    driver.skill = between(random, 0.9, 0.985);
    driver.lane = between(random, -0.55, 0.55);
    driver.isRival = true;
    rivals.push(driver);
  }
  return rivals;
}

// Grid slot 0 sits just behind the line; each row two cars further back.
export function gridDistance(slot) {
  return -ROAD.segmentLength * (3 + Math.floor(slot / 2) * RACE.gridGap + (slot % 2) * 2);
}

// The racing line: brake for what is coming, lean to the inside, and cancel
// the bend's outward pull. Also drives the player car in screenshot scenes.
export function racingInput(driver, track, lane = driver.lane ?? 0) {
  const ratio = driver.speed / PHYSICS.maxSpeedUnits;
  const seg = segmentAt(track, driver.distance);
  let peak = 0;
  let sign = 0;
  for (let k = 1; k < 28; k++) {
    const ahead = segmentAt(track, driver.distance + k * ROAD.segmentLength);
    if (Math.abs(ahead.curve) > peak) { peak = Math.abs(ahead.curve); sign = Math.sign(ahead.curve); }
  }
  const grip = driver.car.grip;
  const corner = Math.max(0.5, 1 - Math.max(0, peak - 2.2) * 0.085 * (1.1 / grip));
  const wanted = corner * PHYSICS.maxSpeedUnits * (driver.car.topKmh / 324);
  const brake = driver.speed > wanted * 1.04;
  const targetX = Math.max(-0.8, Math.min(0.8, lane - sign * Math.min(peak, 5) * 0.07));
  const hold = (ratio * ratio * seg.curve * PHYSICS.centrifugal * 1.15) / (grip * PHYSICS.steerRate);
  const steer = Math.max(-1, Math.min(1, (targetX - driver.x) * 2.2 + hold));
  return { throttle: !brake, brake, steer };
}

// Rubber band: rivals behind the player find a little pace, rivals ahead ease.
export function updatePace(rival, player) {
  const gap = (rival.distance - player.distance) / ROAD.segmentLength;
  const band = Math.max(-0.06, Math.min(0.07, -gap * 0.0022));
  rival.pace = rival.skill + band;
}
