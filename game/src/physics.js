// Car physics: throttle, brakes, steering, the pull of a bend, drifting,
// scraping the wall, slipstream and tyre wear. Shared by player and rivals.

import { PHYSICS, ROAD } from './config.js';
import { segmentAt } from './track.js';

export function makeDriver(car, startDistance, lane) {
  return {
    car,
    distance: startDistance, // total metres-of-road travelled (can start negative on the grid)
    x: lane, // -1 = left edge of tarmac, +1 = right edge
    speed: 0, // world units per second
    steer: 0,
    drifting: false,
    scraping: false,
    slipstream: false,
    wear: 0,
    shake: 0,
    finishedAt: null,
    lapTimes: [],
    lapStart: 0,
  };
}

export function topSpeed(driver) {
  return PHYSICS.maxSpeedUnits * (driver.car.topKmh / 324) * (driver.pace ?? 1);
}

export function kmh(driver) {
  return Math.round((driver.speed / PHYSICS.maxSpeedUnits) * 324);
}

// One fixed step of driving. input = { throttle, brake, steer } each 0..1 / -1..1.
export function stepDriver(driver, input, track, dt) {
  const top = topSpeed(driver) * (driver.slipstream ? 1 + PHYSICS.slipstreamGain : 1);
  const ratio = driver.speed / PHYSICS.maxSpeedUnits;
  const seg = segmentAt(track, driver.distance);
  const grip = driver.car.grip * (1 - driver.wear * 0.3);

  // Steering keeps some authority even when crawling, so a car parked against
  // the barrier can always turn back onto the road.
  const authority = Math.max(0.35, Math.min(1, ratio * 1.4));
  driver.steer = input.steer;
  driver.x += input.steer * PHYSICS.steerRate * authority * dt;

  // The bend pushes the car to its outside; low grip pushes harder.
  driver.x -= ratio * ratio * seg.curve * PHYSICS.centrifugal * dt * (1.15 / grip);

  if (input.brake) driver.speed -= PHYSICS.braking * top * dt;
  else if (input.throttle) driver.speed += driver.car.accel * top * dt * (1 - 0.55 * (driver.speed / top));
  else driver.speed -= PHYSICS.coast * top * dt;

  const offroad = Math.abs(driver.x) > 1.05;
  if (offroad && driver.speed > top * PHYSICS.offroadLimit) driver.speed -= PHYSICS.offroadDrag * top * dt;

  driver.scraping = false;
  if (Math.abs(driver.x) > PHYSICS.barrier) {
    driver.x = Math.sign(driver.x) * PHYSICS.barrier;
    driver.scraping = driver.speed > top * 0.15;
    driver.speed *= PHYSICS.scrapeLoss;
    driver.wear = Math.min(1, driver.wear + PHYSICS.wearPerScrape);
    driver.shake = 1;
  }

  driver.drifting = !offroad && ratio > PHYSICS.driftSpeed && Math.abs(seg.curve) > PHYSICS.driftCurve &&
    Math.abs(input.steer) > 0.5 && Math.sign(input.steer) === Math.sign(seg.curve);
  if (driver.drifting) {
    driver.speed -= 0.05 * top * dt; // a drift scrubs a little speed …
    driver.x += Math.sign(seg.curve) * 0.25 * dt; // … but holds a tighter line
    driver.wear = Math.min(1, driver.wear + PHYSICS.wearPerDrift);
  }

  driver.speed = Math.max(0, Math.min(driver.speed, top));
  driver.distance += driver.speed * dt;
  driver.shake = Math.max(0, driver.shake - dt * 3);
}

// Slipstream: tucked in close behind another car on nearly the same line.
export function updateSlipstream(driver, others) {
  driver.slipstream = others.some((o) => {
    const gap = o.distance - driver.distance;
    return o !== driver && gap > ROAD.segmentLength * 0.6 && gap < ROAD.segmentLength * 5 && Math.abs(o.x - driver.x) < 0.32;
  });
}

// Bumping: the car behind loses its speed to the car ahead.
export function resolveContact(a, b) {
  const gap = b.distance - a.distance;
  if (gap > 0 && gap < ROAD.segmentLength * 0.9 && Math.abs(a.x - b.x) < 0.45) {
    a.speed = Math.min(a.speed, b.speed * 0.94);
    a.distance = b.distance - ROAD.segmentLength * 0.9;
    a.x += a.x < b.x ? -0.04 : 0.04;
    a.shake = Math.max(a.shake, 0.6);
  }
}
