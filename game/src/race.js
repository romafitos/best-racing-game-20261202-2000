// Race rules: the 3-2-1-GO start, laps and lap times, running order,
// the chequered finish and the final standings.

import { CARS, RACE, STEP, TRACKS } from './config.js';
import { buildTrack } from './track.js';
import { makeDriver, resolveContact, stepDriver, updateSlipstream } from './physics.js';
import { gridDistance, makeRivals, racingInput, updatePace } from './rivals.js';
import { makeRandom } from './random.js';

export const PLAYER_SLOT = 5; // the player starts sixth on the grid

export function createRace(trackIndex, carIndex, seed = 1) {
  const random = makeRandom(seed);
  const track = buildTrack(TRACKS[trackIndex]);
  const player = makeDriver(CARS[carIndex], gridDistance(PLAYER_SLOT), PLAYER_SLOT % 2 ? 0.45 : -0.45);
  player.isPlayer = true;
  const rivals = makeRivals(random, PLAYER_SLOT);
  return {
    random,
    track,
    trackIndex,
    carIndex,
    player,
    rivals,
    field: [player, ...rivals],
    phase: 'countdown', // countdown → racing → finished
    clock: -RACE.countdownSeconds, // race clock; GO at 0
    particles: [],
    banner: null,
    bestLap: null,
  };
}

export function lapOf(race, driver) {
  return Math.max(1, Math.min(RACE.laps, Math.floor(driver.distance / race.track.length) + 1));
}

export function runningOrder(race) {
  return [...race.field].sort((a, b) => {
    if (a.finishedAt !== null && b.finishedAt !== null) return a.finishedAt - b.finishedAt;
    if (a.finishedAt !== null) return -1;
    if (b.finishedAt !== null) return 1;
    return b.distance - a.distance;
  });
}

export function positionOf(race, driver) {
  return runningOrder(race).indexOf(driver) + 1;
}

export function stepRace(race, playerInput) {
  const dt = STEP;
  race.clock += dt;
  if (race.phase === 'countdown') {
    if (race.clock >= 0) { race.phase = 'racing'; race.banner = { text: 'GO!', until: 0.9 }; }
    return;
  }
  const { track, player } = race;
  const raceLength = track.length * RACE.laps;

  for (const driver of race.field) {
    updateSlipstream(driver, race.field);
    let input;
    if (driver.isPlayer && driver.finishedAt === null) input = playerInput;
    else {
      if (driver.isRival) updatePace(driver, player);
      input = racingInput(driver, track, driver.isPlayer ? 0 : undefined);
      if (driver.finishedAt !== null) input = { throttle: false, brake: driver.speed > 3000, steer: input.steer };
    }
    const before = driver.distance;
    driver.lastBrake = !!input.brake;
    if (driver.isPlayer) race.playerBraking = !!input.brake;
    stepDriver(driver, input, track, dt);
    crossings(race, driver, before, raceLength);
    emitParticles(race, driver);
  }
  for (const a of race.field) for (const b of race.field) if (a !== b) resolveContact(a, b);

  const lapNow = lapOf(race, player);
  if (lapNow === RACE.laps && !race.finalLapShown && player.finishedAt === null) {
    race.finalLapShown = true;
    race.banner = { text: 'FINAL LAP', until: race.clock + 2.5 };
  }
  if (race.banner && race.clock > race.banner.until) race.banner = null;
  if (player.finishedAt !== null && race.phase === 'racing') race.phase = 'finished';
  stepParticles(race, dt);
}

function crossings(race, driver, before, raceLength) {
  const L = race.track.length;
  if (driver.finishedAt !== null) return;
  if (Math.floor(driver.distance / L) > Math.floor(before / L) && driver.distance > 0) {
    const time = race.clock - driver.lapStart;
    if (before >= 0) {
      driver.lapTimes.push(time);
      if (driver.isPlayer && (race.bestLap === null || time < race.bestLap)) race.bestLap = time;
    }
    driver.lapStart = race.clock;
  }
  if (driver.distance >= raceLength) driver.finishedAt = race.clock;
}

// Final standings; cars still running get a projected time from their pace.
export function standings(race) {
  const raceLength = race.track.length * RACE.laps;
  return runningOrder(race).map((d, i) => {
    const time = d.finishedAt ?? race.clock + (raceLength - d.distance) / Math.max(2000, d.speed);
    return {
      place: i + 1,
      name: d.isPlayer ? 'YOU' : d.car.name,
      car: d.isPlayer ? d.car.name : CARS.find((c) => c.kind === d.car.kind).name,
      paint: d.car.paint,
      time,
      best: d.lapTimes.length ? Math.min(...d.lapTimes) : null,
      isPlayer: !!d.isPlayer,
    };
  });
}

function emitParticles(race, d) {
  const r = race.random;
  if (d.drifting || (d.scraping && d.speed > 2000)) {
    for (let k = 0; k < 2; k++) {
      race.particles.push({
        kind: d.scraping ? 'spark' : 'smoke', owner: d,
        dz: -40 - r() * 120, dx: (r() - 0.5) * 0.25 + (d.scraping ? Math.sign(d.x) * 0.15 : 0),
        lift: r() * 0.4, life: 0.7 + r() * 0.5, age: 0,
      });
    }
  }
}

function stepParticles(race, dt) {
  for (const p of race.particles) { p.age += dt; p.lift += dt * 0.9; p.dz -= dt * 600; }
  race.particles = race.particles.filter((p) => p.age < p.life).slice(-260);
}

export function formatTime(t) {
  if (t === null || t === undefined) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}
