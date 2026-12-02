// Game loop, screens and input wiring. The race itself lives in
// physics/rivals/shots; this file only owns state and frames.
import {
  VIEW_W, VIEW_H, STEP, MAX_SPEED, LAPS, CARS, TRACKS, RIVAL_DEFS,
  PALETTES, SEG_LEN,
} from './config.js';
import { makeRng } from './random.js';
import { buildTrack, trackOutline } from './track.js';
import { makeCarState } from './physics.js';
import { makeRivals, stepRivals, slipstreamFor, collidePlayer, racePosition, standings } from './rivals.js';
import { renderRoad, paintCars, paintSpeedLines, paintRain, paintSmoke } from './render.js';
import { drawCar, playerCarY } from './cars.js';
import { paintHud, paintCountdown, paintTitle, paintResults } from './hud.js';
import { makeAudio } from './audio.js';
import { stepRace, fastForward } from './shots.js';
import { stepCar } from './physics.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

// Build a fresh race: track, player on the grid, 7 rivals behind.
export function makeRace(carIdx, trackIdx, seed) {
  const car = CARS[carIdx % CARS.length];
  const trackDef = TRACKS[trackIdx % TRACKS.length];
  const track = buildTrack(trackDef, 1000 + seed * 7 + trackIdx * 131);
  const rng = makeRng(seed * 101 + trackIdx * 17 + carIdx);
  const player = makeCarState(0.45, track.length - 2600, 0); // back of the grid, right side
  const rivals = makeRivals(RIVAL_DEFS, track, rng);
  return {
    car, carIdx, trackDef, trackIdx, track,
    pal: PALETTES[trackDef.pal],
    outline: trackOutline(track),
    player, rivals,
    cars: CARS, tracks: TRACKS,
    clock: 0, bestLap: Infinity, position: 8, tyre: 1,
    autoPace: 0.98,
    fanfarePlayed: false,
    audio: null,
    helpers: { slipstreamFor, collidePlayer },
  };
}

// The whole app state.
const app = {
  screen: 'title', // title | countdown | race | results
  race: makeRace(0, 0, 1),
  keys: {},
  countdownT: 0,
  countdownLight: 0,
  goT: 0,
  banner: null,
  bannerT: 0,
  frame: 0,
  acc: 0,
  last: 0,
  rows: null,
  shot: null, // { name, seed } when ?shot= is set
  audio: makeAudio(),
};

function newRace(carIdx, trackIdx, seed) {
  app.race = makeRace(carIdx, trackIdx, seed);
  app.race.audio = app.audio;
  app.rows = null;
}

function startCountdown() {
  app.screen = 'countdown';
  app.countdownT = 0;
  app.countdownLight = 0;
  app.goT = 0;
  app.race.clock = 0;
  app.race.player.lapStart = 0;
}

// One fixed step of the live game (not used in shot mode).
function stepLive(dt) {
  const race = app.race;
  if (app.screen === 'title') {
    // Attract mode: the autopilot cruises behind the title.
    race.autoPace = 0.4;
    stepRace(race, dt);
    if (race.player.finished) newRace(race.carIdx, race.trackIdx, 1);
    return;
  }
  if (app.screen === 'countdown') {
    app.countdownT += dt;
    const light = Math.min(3, Math.floor(app.countdownT) + 1);
    if (light !== app.countdownLight) {
      app.countdownLight = light;
      app.audio.beep(440, 0.12, 0.18);
    }
    if (app.countdownT >= 3) {
      app.screen = 'race';
      app.goT = 0.8;
      app.audio.beep(880, 0.3, 0.22);
      race.player.lapStart = 0;
    }
    return;
  }
  if (app.screen === 'race') {
    if (app.goT > 0) app.goT -= dt;
    const k = app.keys;
    const input = {
      up: (k.ArrowUp || k.KeyW) ? 1 : 0,
      down: (k.ArrowDown || k.KeyS || k.Space) ? 1 : 0,
      left: (k.ArrowLeft || k.KeyA) ? 1 : 0,
      right: (k.ArrowRight || k.KeyD) ? 1 : 0,
    };
    // Same step the autopilot uses, but with the player's hands.
    const { player, rivals, track, car } = race;
    const segIdx = Math.floor(player.z / SEG_LEN) % track.count;
    const curve = track.segments[segIdx].curve;
    const gripNow = player.lap >= LAPS ? 0.93 : 1;
    const draft = slipstreamFor(player, rivals, track);
    player.slip = !!draft;
    // Drive through the shared step (the same maths the autopilot uses).
    drivePlayer(race, input, curve, gripNow, dt);
    if (player.finished) {
      app.screen = 'results';
      app.rows = standings(player, 'YOU', rivals);
      app.audio.fanfare();
    }
    if (app.bannerT > 0) app.bannerT -= dt;
    else app.banner = null;
    app.audio.update(player.speed / MAX_SPEED, player.drifting, true);
    return;
  }
}

// The player's step, shared with the autopilot's maths. A finished
// player parks past the line and is never stepped again.
function drivePlayer(race, input, curve, gripNow, dt) {
  const { player, rivals, track, car } = race;
  if (player.finished) return;
  stepCar(player, input, car, curve, gripNow, track.length);
  race.tyre = Math.max(0.25, 1 - (player.lap - 1) * 0.22 - player.drift * 0.02);
  const playerProgress = (player.lap - 1) * track.length + player.z;
  stepRivals(rivals, track, dt, playerProgress, player.lap, car);
  collidePlayer(player, rivals, track);
  if (player.z >= track.length) {
    player.z -= track.length;
    if (!player.started) {
      // First crossing of the line: the race starts, lap 1 begins.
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
  race.clock += dt;
  for (const r of rivals) {
    if (r.state.finished && !r.state.finishTime) r.state.finishTime = race.clock;
  }
  race.position = racePosition(player, rivals, track);
  const banner = player.lap === LAPS && !player.finished ? 'FINAL LAP'
    : player.slip ? 'SLIPSTREAM'
    : Math.abs(curve) > 4.5 && player.speed > MAX_SPEED * 0.55 ? 'BRAKE!' : null;
  if (banner && banner !== app.banner) {
    app.banner = banner;
    app.bannerT = 1.6;
  }
}

// Paint one frame for the current screen.
function render() {
  const race = app.race;
  const frame = app.shot ? 42 : app.frame;
  ctx.save();
  // Camera shake while scraping the barrier.
  if (race.player.scrape > 0 && app.screen !== 'title') {
    const sh = race.player.scrape;
    ctx.translate((sh % 5) - 2, ((sh * 7) % 5) - 2);
  }
  const proj = renderRoad(ctx, race);
  paintCars(ctx, race, proj);
  // The player's car, big, bottom centre.
  if (app.screen !== 'title') {
    const tilt = race.player.drifting ? (race.player.x > 0 ? -1 : 1) * 0.05 * race.player.drift : 0;
    drawCar(ctx, VIEW_W / 2, playerCarY(), 1.1, race.car.shape, race.car.body, race.car.dark, race.car.glass, tilt);
    if (race.player.drifting) paintSmoke(ctx, VIEW_W / 2 - 40, playerCarY() - 20, 1.1);
  }
  paintSpeedLines(ctx, race.player.speed / MAX_SPEED, frame);
  if (race.trackDef.id === 'harbour') paintRain(ctx, frame, 7);
  if (app.screen === 'title') {
    paintTitle(ctx, race, null);
  } else if (app.screen === 'countdown') {
    paintHud(ctx, race, null);
    paintCountdown(ctx, app.countdownLight);
  } else if (app.screen === 'race') {
    paintHud(ctx, race, app.goT > 0 ? 'GO!' : app.banner);
    if (app.goT > 0) paintCountdown(ctx, 4);
  } else if (app.screen === 'results') {
    paintResults(ctx, { ...race, rows: app.rows, playerName: 'YOU', totalTime: race.player.finishTime });
  }
  ctx.restore();
}

// ---- input ----
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  app.keys[e.code] = true;
  app.audio.init();
  if (e.code === 'Enter') {
    if (app.screen === 'title' || app.screen === 'results') startCountdown();
  }
  if (e.code === 'KeyR' && app.screen !== 'title') {
    newRace(app.race.carIdx, app.race.trackIdx, 1);
    startCountdown();
  }
  if (app.screen === 'title') {
    if (e.code === 'Digit1') newRace(0, app.race.trackIdx, 1);
    if (e.code === 'Digit2') newRace(1, app.race.trackIdx, 1);
    if (e.code === 'Digit3') newRace(2, app.race.trackIdx, 1);
    if (e.code === 'KeyQ') newRace(app.race.carIdx, 0, 1);
    if (e.code === 'KeyW') newRace(app.race.carIdx, 1, 1);
    if (e.code === 'KeyE') newRace(app.race.carIdx, 2, 1);
  }
  if (app.screen === 'results' && e.code === 'KeyT') {
    newRace(app.race.carIdx, (app.race.trackIdx + 1) % TRACKS.length, 1);
    app.screen = 'title';
  }
});
window.addEventListener('keyup', (e) => {
  app.keys[e.code] = false;
});

// ---- shot mode: deterministic staged frames ----
function stageShot(name, seed) {
  if (name === 'start') {
    newRace(0, 1, seed); // RIDGE PASS grid
    app.race.autoPace = 0;
    app.screen = 'countdown';
    app.countdownT = 2.5; // third light lit, "1" on screen
    app.countdownLight = 3;
    // Nudge the whole grid closer to the line so the checkered
    // start gantry reads at scale instead of hiding behind a crest.
    const shift = 1400;
    const L = app.race.track.length;
    app.race.player.z = (app.race.player.z + shift) % L;
    for (const r of app.race.rivals) r.state.z = (r.state.z + shift) % L;
  } else if (name === 'play') {
    newRace(0, 0, seed); // SUNSET COAST, lap 2 mid-pack
    app.race.autoPace = 0.90;
    app.screen = 'race';
    app.banner = fastForward(app.race, 19);
  } else if (name === 'finish') {
    newRace(0, 2, seed); // NEON HARBOUR, final lap
    app.race.autoPace = 0.97;
    app.screen = 'race';
    // Drive to the final straight, then put the nearest rival
    // alongside so the finish is neck-and-neck.
    let guard = 0;
    let banner = null;
    while (guard < 6000) {
      banner = stepRace(app.race, STEP);
      guard += 1;
      if (app.race.player.finished) break;
      if (app.race.player.lap === LAPS && app.race.player.z > app.race.track.length * 0.97) break;
    }
    app.banner = banner;
    let best = null;
    let bestGap = Infinity;
    for (const r of app.race.rivals) {
      const gap = Math.abs(r.state.z - app.race.player.z);
      if (gap < bestGap) { bestGap = gap; best = r; }
    }
    if (best) {
      best.state.z = Math.min(app.race.player.z + 260, app.race.track.length - 400);
      // Beside the player, not behind it: a duel for the line.
      best.state.x = Math.max(-1, Math.min(1, app.race.player.x - 0.9));
      best.state.speed = app.race.player.speed;
    }
  } else if (name === 'results') {
    newRace(0, 0, seed); // SUNSET COAST, full race
    app.race.autoPace = 0.95;
    let guard = 0;
    while (guard < 12000) {
      stepRace(app.race, STEP);
      guard += 1;
      if (app.race.player.finished) break;
    }
    // Let the field finish too: a results table with DNFs is a
    // snapshot, not a result. The player parks past the line while
    // the rest of the field comes home.
    app.race.autoPace = 0;
    guard = 0;
    while (guard < 3600) {
      stepRace(app.race, STEP);
      guard += 1;
      if (app.race.rivals.every((r) => r.state.finished)) break;
    }
    app.screen = 'results';
    app.rows = standings(app.race.player, 'YOU', app.race.rivals);
  }
  app.shot = { name, seed };
}

// ---- boot ----
function boot() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
  app.race.audio = app.audio;
  // Live debug hooks: __race always follows the current race (a
  // new race replaces the object; a plain assignment would go stale).
  Object.defineProperty(window, '__race', { get: () => app.race, configurable: true });
  window.__app = app;
  if (shot) {
    stageShot(shot, seed);
    render();
    window.__shotReady = true;
    window.__shotInfo = {
      shot, seed,
      lap: app.race.player.lap,
      position: app.race.position,
      speed: app.race.player.speed,
      clock: app.race.clock,
      track: app.race.trackDef.name,
      car: app.race.car.name,
    };
    // Keep painting the same staged frame (identical every time:
    // the frame counter is fixed in shot mode).
    const loop = () => { render(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    return;
  }
  const loop = (t) => {
    requestAnimationFrame(loop);
    if (!app.last) app.last = t;
    let dt = (t - app.last) / 1000;
    app.last = t;
    if (dt > 0.25) dt = 0.25;
    app.acc += dt;
    while (app.acc >= STEP) {
      stepLive(STEP);
      app.acc -= STEP;
    }
    app.frame += 1;
    render();
  };
  requestAnimationFrame(loop);
}

boot();
