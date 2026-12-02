// DUSK GRAND TOUR — screens, the fixed-step game loop and input wiring.

import { CARS, STEP, TRACKS, VIEW } from './config.js';
import { drawCar } from './cars.js';
import { drawHud, drawMenu, drawResults } from './hud.js';
import { driveInput, listen, takePresses } from './input.js';
import { createRace, stepRace } from './race.js';
import { renderWorld } from './render.js';
import { shotScene } from './shots.js';
import { beep, finishChord, startAudio, updateEngineSound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const state = {
  screen: 'menu', // menu → race → results
  menu: { car: 0, track: 0 },
  race: createRace(0, 0, 1),
  lastBeep: null,
};

function drawFrame() {
  const { race } = state;
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  renderWorld(ctx, race, { shake: race.player.shake });
  if (state.screen === 'menu') drawMenu(ctx, state.menu, (car, x, y, w) => drawCar(ctx, car, x, y, w));
  else if (state.screen === 'results') drawResults(ctx, race);
  else drawHud(ctx, race);
}

function startRace() {
  state.race = createRace(state.menu.track, state.menu.car, 1 + state.menu.track * 7 + state.menu.car);
  state.screen = 'race';
  state.lastBeep = null;
  startAudio();
}

function handleMenuKey(code) {
  const m = state.menu;
  if (code === 'ArrowLeft' || code === 'KeyA') m.car = (m.car + CARS.length - 1) % CARS.length;
  if (code === 'ArrowRight' || code === 'KeyD') m.car = (m.car + 1) % CARS.length;
  if (code === 'ArrowUp' || code === 'KeyW') m.track = (m.track + TRACKS.length - 1) % TRACKS.length;
  if (code === 'ArrowDown' || code === 'KeyS') m.track = (m.track + 1) % TRACKS.length;
  if (code === 'Enter' || code === 'Space') startRace();
  state.race = state.screen === 'menu' ? createRace(m.track, m.car, 1) : state.race;
}

function handleClick(x, y) {
  if (state.screen === 'results') { state.screen = 'menu'; return; }
  if (state.screen !== 'menu') return;
  const col = Math.floor((x - 160) / 320);
  if (col < 0 || col > 2) return;
  if (y > 190 && y < 390) state.menu.car = col;
  else if (y > 410 && y < 500) state.menu.track = col;
  else if (y > 520) { startRace(); return; }
  state.race = createRace(state.menu.track, state.menu.car, 1);
}

function update() {
  for (const code of takePresses()) {
    if (state.screen === 'menu') handleMenuKey(code);
    else if (state.screen === 'results' && (code === 'Enter' || code === 'Space')) state.screen = 'menu';
    else if (code === 'Escape') state.screen = 'menu';
  }
  const { race } = state;
  if (state.screen !== 'race') return;
  stepRace(race, driveInput());
  if (race.phase === 'countdown') {
    const n = Math.ceil(-race.clock);
    if (n !== state.lastBeep) { state.lastBeep = n; beep(false); }
  } else if (state.lastBeep !== 0) { state.lastBeep = 0; beep(true); }
  updateEngineSound(race.player.speed / 12000, race.player.drifting || race.player.scraping);
  if (race.phase === 'finished') { state.screen = 'results'; finishChord(); }
}

function boot() {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) {
    const race = shotScene(shot, Number(params.get('seed') || 1));
    if (race) {
      state.race = race;
      state.screen = shot === 'results' ? 'results' : 'race';
      drawFrame();
      window.__shotReady = true;
      return;
    }
  }
  listen(window, canvas, handleClick);
  let last = performance.now();
  let pending = 0;
  const loop = (now) => {
    pending = Math.min(0.25, pending + (now - last) / 1000);
    last = now;
    while (pending >= STEP) { update(); pending -= STEP; }
    drawFrame();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

boot();
