// The seven AI rivals: pace, racing line, rubber-banding and the
// slipstream. They drive the same physics as the player, one step at
// a time, so the field they make is a real race, not a parade.
import { STEP, MAX_SPEED, SHARP_CURVE } from './config.js';
import { stepCar, makeCarState } from './physics.js';
import { curveAhead, segmentAt } from './track.js';

// Build the field ahead of the grid: staggered rows, two abreast,
// the player starting last and fighting through them. The whole
// grid sits just before the start line so the gantry reads at scale.
export function makeRivals(defs, track, rng) {
  return defs.map((def, i) => {
    const row = Math.floor(i / 2) + 1;
    const side = i % 2 === 0 ? -0.45 : 0.45;
    const st = makeCarState(side, track.length - 2600 + row * 600 + rng() * 80, 0);
    return {
      def, state: st,
      // Each driver wanders a little around their own line.
      line: side + (rng() - 0.5) * 0.5,
      wobble: rng() * Math.PI * 2,
      pace: def.pace * (0.985 + rng() * 0.03),
    };
  });
}

// One fixed step for every rival. `playerZ` is the player's total
// progress (lap * length + z); rubber-band keeps the field close:
// a rival far behind gains a little, one far ahead eases off.
export function stepRivals(rivals, track, dt, playerProgress, playerLap, car) {
  for (const r of rivals) {
    const st = r.state;
    if (st.finished) continue;
    const segIdx = segmentAt(track, st.z);
    const curve = track.segments[segIdx].curve;
    const ahead = curveAhead(track, segIdx, 30);
    // Target speed: full tilt on straights, lift for corners. The
    // factor keeps the car inside the steering limit: at curve 6 a
    // car above ~52% of top speed cannot hold the line, so brake to
    // ~50% there; gentler corners allow more speed.
    let target = MAX_SPEED * r.pace * car.topSpeed;
    const sharp = Math.abs(ahead);
    if (sharp > 1.5) target *= 1 - Math.min(0.5, (sharp - 1.5) * 0.11);
    // Rubber-band: +/- by gap to the player, capped so it never
    // looks like teleporting. Leaders ease off only a little (the
    // field stays close without gifting places); trailers gain more.
    const myProgress = (st.lap - 1) * track.length + st.z;
    const gap = playerProgress - myProgress;
    const band = Math.max(-0.02, Math.min(0.04, gap / 40000));
    target *= 1 + band;
    // Drive: throttle toward target, steer toward the racing line.
    // Off the road, the line is the middle of the road — recover
    // first, race second.
    const want = target - st.speed;
    const up = want > 0 ? Math.min(1, want / (MAX_SPEED * 0.1)) : 0;
    const down = want < 0 ? Math.min(1, -want / (MAX_SPEED * 0.08)) : 0;
    let line = -ahead * 0.09 + r.line * 0.5;
    if (Math.abs(st.x) > 0.8) line = -Math.sign(st.x) * 0.3;
    const steerErr = line - st.x;
    const steer = Math.max(-1, Math.min(1, steerErr * 3.0));
    // Wobble: a living driver, not a train on rails.
    r.wobble += dt * 0.7;
    const wob = Math.sin(r.wobble) * 0.12;
    const gripNow = st.lap >= 3 ? 0.94 : 1;
    stepCar(
      st,
      { up, down, left: steer > 0 ? steer : 0, right: steer < 0 ? -steer : 0 },
      { topSpeed: r.pace, grip: 1, accel: 0.96 },
      curve, gripNow, track.length,
    );
    st.x += wob * dt;
    // Laps: wrap z. The first crossing of the line starts the race
    // (it is not a completed lap); later crossings count laps.
    if (st.z >= track.length) {
      st.z -= track.length;
      if (!st.started) {
        st.started = true;
      } else {
        st.lap += 1;
        if (st.lap > 3) {
          st.finished = true;
          st.lap = 3;
          st.z = track.length - 1;
        }
      }
    }
  }
}

// Is the player drafting a rival? A rival 80–900 units ahead, in
// line, gives a small speed gain and a SLIPSTREAM tag.
export function slipstreamFor(player, rivals, track) {
  const pz = (player.lap - 1) * track.length + player.z;
  for (const r of rivals) {
    const st = r.state;
    if (st.finished) continue;
    const rz = (st.lap - 1) * track.length + st.z;
    const ahead = rz - pz;
    if (ahead > 80 && ahead < 900 && Math.abs(st.x - player.x) < 0.45) return r;
  }
  return null;
}

// Player/rival overlap: same stretch of road, same line — bump, don't pass through.
export function collidePlayer(player, rivals, track) {
  const pz = (player.lap - 1) * track.length + player.z;
  for (const r of rivals) {
    const st = r.state;
    if (st.finished) continue;
    const rz = (st.lap - 1) * track.length + st.z;
    if (Math.abs(rz - pz) < 420 && Math.abs(st.x - player.x) < 0.42) {
      // Push apart and scrub a little speed off both — a bump, not
      // a wall: the lateral shove separates them within a second.
      if (player.z < st.z || (player.z === st.z && player.x < st.x)) {
        player.speed *= 0.995;
        st.speed *= 0.998;
      } else {
        player.speed *= 0.998;
        st.speed *= 0.995;
      }
      player.x += (player.x < st.x ? -1 : 1) * 0.04;
      st.x += (st.x < player.x ? -1 : 1) * 0.04;
    }
  }
}

// Race position: by total progress while racing; by finish time
// once cars are home (a finisher always outranks one still out,
// and among finishers the earlier time wins).
export function racePosition(player, rivals, track) {
  const score = (st) => (st.finished
    ? 1e12 - (st.finishTime || 0)
    : (st.lap - 1) * track.length + st.z);
  const pz = score(player);
  let pos = 1;
  for (const r of rivals) {
    if (score(r.state) > pz) pos += 1;
  }
  return pos;
}

// Standings for the results screen, best progress first. A finisher
// always outranks a non-finisher; among finishers the earlier time
// wins; among the rest, the furthest along the race wins.
export function standings(player, playerName, rivals) {
  const score = (st) => (st.finished
    ? 1e12 - (st.finishTime || 0)
    : (st.lap - 1) * 1e9 + st.z);
  const rows = rivals.map((r) => ({
    name: r.def.name,
    score: score(r.state),
    time: r.state.finishTime || 0,
    finished: r.state.finished,
  }));
  rows.push({
    name: playerName,
    score: score(player),
    time: player.finishTime || 0,
    finished: player.finished,
  });
  rows.sort((a, b) => b.score - a.score);
  return rows;
}
