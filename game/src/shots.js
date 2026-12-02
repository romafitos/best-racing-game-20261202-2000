// Deterministic shot scenes: ?shot=start|play|finish|results&seed=N.
// Each scene plays the real rules forward from a fresh world for a
// fixed number of steps with a simple autopilot, so the frame is what
// a real game looks like — the same seed always gives the same frame.
// No compositing, no staging that the renderer did not produce.
import { STEP, MAX_SPEED, LAPS } from './config.js';
import { curveAhead } from './track.js';
import { stepCar } from './physics.js';
import { stepRivals, racePosition } from './rivals.js';

// The autopilot: full throttle, brake before sharp corners, steer
// toward the racing line — and overtake: a rival sitting on the line
// ahead gets passed on the side with more room. `pace` (0..1) sets
// how hard it pushes — 0.98 keeps it mid-pack, which is what the
// cover wants.
export function autopilot(race, pace = 0.98) {
  const { player, rivals, track, car } = race;
  const segIdx = Math.floor(player.z / 200) % track.count;
  const ahead = curveAhead(track, segIdx, 26);
  const sharp = Math.abs(ahead);
  const safeSpeed = sharp > 1.5
    ? MAX_SPEED * car.topSpeed * (1 - Math.min(0.5, (sharp - 1.5) * 0.11))
    : MAX_SPEED * car.topSpeed * pace;
  const up = player.speed < safeSpeed ? 1 : 0;
  const down = player.speed > safeSpeed * 1.04 ? 1 : 0;
  // Racing line: inside of the coming corner.
  let line = -ahead * 0.11;
  // Off the road: get back to the middle first, whatever else.
  if (Math.abs(player.x) > 0.85) line = -Math.sign(player.x) * 0.4;
  // Overtake: the nearest rival on our line, just ahead, gets passed.
  const pz = (player.lap - 1) * track.length + player.z;
  let blocker = null;
  let blockerGap = Infinity;
  for (const r of rivals) {
    const st = r.state;
    if (st.finished) continue;
    const rz = (st.lap - 1) * track.length + st.z;
    const gap = rz - pz;
    if (gap > 60 && gap < 2200 && Math.abs(st.x - player.x) < 0.55 && gap < blockerGap) {
      blocker = st;
      blockerGap = gap;
    }
  }
  if (blocker) {
    // Pass on the side with more room; commit to it while close.
    const side = blocker.x > 0 ? -0.8 : 0.8;
    line = Math.max(-0.8, Math.min(0.8, side));
  }
  const err = line - player.x;
  const steer = Math.max(-1, Math.min(1, err * 2.0));
  return { up, down, left: steer > 0 ? steer : 0, right: steer < 0 ? -steer : 0 };
}

// Advance the whole race one fixed step with the autopilot driving.
// A finished player parks past the line: it is never stepped again,
// or every step past the line would count as another "lap".
export function stepRace(race, dt) {
  const { player, rivals, track, car } = race;
  if (!player.finished) {
    const input = autopilot(race, race.autoPace);
    const segIdx = Math.floor(player.z / 200) % track.count;
    const curve = track.segments[segIdx].curve;
    const gripNow = player.lap >= LAPS ? 0.93 : 1;
    // Slipstream check before moving.
    const { slipstreamFor, collidePlayer } = race.helpers;
    const draft = slipstreamFor(player, rivals, track);
    player.slip = !!draft;
    stepCar(player, input, car, curve, gripNow, track.length);
    race.tyre = Math.max(0.25, 1 - (player.lap - 1) * 0.22 - (player.drift * 0.02));
    collidePlayer(player, rivals, track);
    // Lap wrap for the player: the first crossing starts the race.
    if (player.z >= track.length) {
      player.z -= track.length;
      if (!player.started) {
        player.started = true;
        player.lapStart = race.clock;
      } else {
        const lapTime = race.clock - player.lapStart;
        player.lapTimes.push(lapTime);
        race.bestLap = Math.min(race.bestLap, lapTime);
        player.lap += 1;
        player.lapStart = race.clock;
        if (player.lap > LAPS) {
          player.finished = true;
          player.finishTime = race.clock;
          player.lap = LAPS;
          player.z = track.length - 1;
        }
      }
    }
  }
  const playerProgress = (player.lap - 1) * track.length + player.z;
  stepRivals(rivals, track, dt, playerProgress, player.lap, car);
  race.clock += dt;
  // Rival finish times first: a finisher with no time yet would
  // otherwise outrank the player for one step (see racePosition).
  for (const r of rivals) {
    if (r.state.finished && !r.state.finishTime) r.state.finishTime = race.clock;
  }
  race.position = racePosition(player, rivals, track);
  if (player.finished && !race.fanfarePlayed) {
    race.fanfarePlayed = true;
    if (race.audio) race.audio.fanfare();
  }
  return bannerFor(race, track.segments[Math.floor(player.z / 200) % track.count].curve);
}

function bannerFor(race, curve) {
  const { player } = race;
  if (player.lap === LAPS && !player.finished) return 'FINAL LAP';
  if (player.slip) return 'SLIPSTREAM';
  if (Math.abs(curve) > 4.5 && player.speed > MAX_SPEED * 0.55) return 'BRAKE!';
  return null;
}

// Run the race forward for `seconds` of game time, then hand back
// the race in that exact state. Used by every shot.
export function fastForward(race, seconds) {
  const steps = Math.round(seconds / STEP);
  let banner = null;
  for (let i = 0; i < steps; i++) {
    banner = stepRace(race, STEP);
    if (race.player.finished && race.clock > race.player.finishTime + 0.5) break;
  }
  return banner;
}
