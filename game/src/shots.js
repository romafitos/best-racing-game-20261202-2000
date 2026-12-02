// Screenshot scenes (?shot=start|play|finish|results&seed=1): each plays the
// real race rules forward from a fresh grid with the racing-line autopilot,
// so the frame is a real moment of the game and the same seed repeats it.

import { RACE, ROAD } from './config.js';
import { racingInput } from './rivals.js';
import { createRace, stepRace } from './race.js';
import { segmentAt } from './track.js';

const SCENES = {
  // RIDGE PASS grid, three red lights lit, one second to go.
  start: { track: 1, car: 0, run: (race) => runUntil(race, () => race.clock >= -0.6) },
  // SUNSET COAST lap 2, mid-pack, leaning into a bend with rivals ahead.
  play: { track: 0, car: 0, run: (race) => {
    const L = race.track.length;
    runUntil(race, () => race.player.distance > L * 1.3);
    runUntil(race, () => dramatic(race) || race.player.distance > L * 1.9);
  } },
  // NEON HARBOUR final lap, the chequered gantry just ahead.
  finish: { track: 2, car: 2, run: (race) => {
    const end = race.track.length * RACE.laps;
    runUntil(race, () => race.player.distance > end - ROAD.segmentLength * 60);
    runUntil(race, () => clearBeside(race) && race.player.distance > end - ROAD.segmentLength * 34 || race.player.distance > end - ROAD.segmentLength * 22);
  } },
  // SUNSET COAST over: the standings table.
  results: { track: 0, car: 1, run: (race) => {
    runUntil(race, () => race.phase === 'finished');
    runUntil(race, () => race.clock > race.player.finishedAt + 1.5);
  } },
};

function autopilot(race) {
  const input = racingInput(race.player, race.track, 0.1);
  return input;
}

function runUntil(race, done, limit = 60 * 400) {
  for (let i = 0; i < limit && !done(); i++) stepRace(race, autopilot(race));
}

// A frame worth a cover: in a bend, at speed, with two rivals close ahead.
function dramatic(race) {
  const p = race.player;
  const seg = segmentAt(race.track, p.distance + ROAD.segmentLength * 6);
  const close = race.rivals.filter((r) => {
    const gap = r.distance - p.distance;
    return gap > ROAD.segmentLength * 2 && gap < ROAD.segmentLength * 30;
  }).length;
  return Math.abs(seg.curve) > 1.5 && close >= 1 && p.speed > 8000 && clearBeside(race);
}

// No rival alongside the player, so nothing hides the HUD panels.
function clearBeside(race) {
  return race.rivals.every((r) => Math.abs(r.distance - race.player.distance) > ROAD.segmentLength * 2.5);
}

export function shotScene(name, seed) {
  const scene = SCENES[name];
  if (!scene) return null;
  const race = createRace(scene.track, scene.car, seed);
  scene.run(race);
  return race;
}
