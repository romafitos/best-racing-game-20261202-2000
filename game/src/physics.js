// Car movement: throttle, braking, steering, drift, off-road drag and
// collisions. Pure numbers in, numbers out — no drawing, no input.
// The player and the autopilot both drive through here.
import {
  STEP, MAX_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_DECEL, OFFROAD_LIMIT,
  CENTRIFUGAL, DRIFT_MIN_SPEED, ROAD_HALF,
} from './config.js';

// A car's dynamic state. `x` is lateral position in road half-widths
// (-1 left edge, +1 right edge); `z` is distance along the track.
export function makeCarState(x, z, speed) {
  return {
    x, z, speed,
    lap: 1,
    started: false, // crossed the start line once the race is under way
    drift: 0, // 0..1, how deep the tail is out
    drifting: false,
    offroad: false,
    scrape: 0, // frames of wall scrape left (camera shake)
    slip: false, // in a rival's slipstream right now
    lapStart: 0, // race clock when this lap began
    lapTimes: [],
    finished: false,
    finishTime: 0,
  };
}

// One fixed step of driving. `input` is {up, down, left, right} in
// -1..1, `car` the car's tuning, `curve` the road curve under the car,
// `gripNow` the current grip (1, less on worn tyres / loose corners).
// Returns nothing; mutates `state`.
export function stepCar(state, input, car, curve, gripNow, trackLength) {
  const top = MAX_SPEED * car.topSpeed;
  // Longitudinal: throttle, brake, drag, off-road drag.
  if (input.up > 0) state.speed += ACCEL * car.accel * STEP * input.up;
  else if (input.down > 0) state.speed += BRAKE * STEP * input.down;
  else state.speed += DECEL * STEP;
  state.offroad = Math.abs(state.x) > 1;
  if (state.offroad) {
    if (state.speed > OFFROAD_LIMIT) state.speed += OFFROAD_DECEL * STEP;
    if (Math.abs(state.x) > 1.35) {
      // Brushing the barrier: scrape, shake, lose a little speed —
      // but never pin the car: the throttle must always be able to
      // drive it back onto the road.
      state.speed *= 0.99;
      state.scrape = 12;
      state.x = Math.sign(state.x) * 1.35;
    }
  }
  if (state.scrape > 0) state.scrape -= 1;
  // Drift: hard steer at speed on a loose corner kicks the tail out.
  // It holds speed through the corner but costs a little grip after.
  const steerHard = Math.abs(input.left - input.right) > 0.6;
  state.drifting = steerHard && state.speed > DRIFT_MIN_SPEED && Math.abs(curve) > 1.5;
  if (state.drifting) {
    state.drift = Math.min(1, state.drift + STEP * 3);
    state.speed += DECEL * 0.25 * STEP; // drift scrubs a little speed
  } else {
    state.drift = Math.max(0, state.drift - STEP * 4);
  }
  // Steering: speed-scaled, grip-scaled, then the curve shoves the
  // car outward — brake early and the shove stays small. Steering
  // keeps a minimum authority at low speed, or a stopped car could
  // never turn away from a wall.
  const steer = (input.left - input.right) * gripNow;
  const steerSpeed = Math.max(state.speed, MAX_SPEED * 0.12);
  const dx = STEP * 2.1 * (steerSpeed / MAX_SPEED);
  state.x += dx * steer;
  state.x -= dx * (state.speed / MAX_SPEED) * curve * CENTRIFUGAL;
  // Clamp to the world edge; the barrier stops you, hard.
  if (state.x < -1.6) state.x = -1.6;
  if (state.x > 1.6) state.x = 1.6;
  // Slipstream bonus is applied by the caller (needs rivals).
  if (state.slip) state.speed += ACCEL * 0.22 * STEP;
  if (state.speed > top) state.speed = top;
  if (state.speed < 0) state.speed = 0;
  state.z += state.speed * STEP;
  // Lap counting happens in the race, not here: z wraps there.
}

// km/h shown on the speedometer.
export function kmh(speed) {
  return Math.round((speed / MAX_SPEED) * 320);
}

// Format a race clock (seconds) as M:SS.mmm.
export function fmtTime(sec) {
  if (!isFinite(sec) || sec <= 0) return '--:--.---';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  const whole = Math.floor(s);
  const ms = Math.floor((s - whole) * 1000);
  return `${m}:${String(whole).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}
