// HUD: giant lap / position / speed readouts kept off the road, the minimap,
// countdown numerals, event banners, the title menu and the results table.

import { CARS, HUD_FONT, RACE, TRACKS, VIEW } from './config.js';
import { kmh } from './physics.js';
import { formatTime, lapOf, positionOf, standings } from './race.js';

const W = VIEW.width;
const H = VIEW.height;

function text(ctx, str, x, y, size, colour = '#fff', align = 'left', outline = 8) {
  ctx.font = `${size}px ${HUD_FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(12,8,24,0.92)';
  ctx.lineWidth = outline;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(14,10,30,0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
}

export function drawHud(ctx, race) {
  const p = race.player;
  const lap = lapOf(race, p);
  const pos = positionOf(race, p);

  // Top-left: lap and position, huge.
  panel(ctx, 18, 16, 330, 150);
  text(ctx, 'LAP', 36, 62, 30, '#ffd166');
  text(ctx, `${lap}/${RACE.laps}`, 110, 72, 64);
  text(ctx, 'POS', 36, 146, 30, '#ffd166');
  text(ctx, `P${pos}/${race.field.length}`, 110, 152, 64, pos <= 3 ? '#7dffb0' : '#ffffff');
  if (lap === RACE.laps && race.phase === 'racing') text(ctx, 'FINAL LAP', 183, 200, 34, '#ffd166', 'center', 8);

  // Top-centre: race clock and best lap.
  const clock = Math.max(0, race.phase === 'finished' ? p.finishedAt : race.clock);
  text(ctx, formatTime(clock), W / 2, 50, 34, '#fff', 'center', 7);
  text(ctx, `BEST ${formatTime(race.bestLap)}`, W / 2, 84, 22, '#ffd166', 'center', 6);

  drawMinimap(ctx, race, W - 250, 16, 232, 170);

  // Bottom-right: speed, the biggest number on screen.
  const speed = kmh(p);
  panel(ctx, W - 330, H - 168, 312, 150);
  drawNeedle(ctx, W - 174, H - 34, 120, speed / 330);
  text(ctx, String(speed), W - 118, H - 52, 84, '#fff', 'right', 10);
  text(ctx, 'km/h', W - 112, H - 52, 26, '#ffd166', 'left', 6);

  // Bottom-left: car name and tyre wear.
  panel(ctx, 18, H - 108, 300, 90);
  text(ctx, p.car.name, 34, H - 70, 28, '#fff');
  text(ctx, 'TYRES', 34, H - 34, 20, '#ffd166', 'left', 5);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(120, H - 52, 180, 18);
  const health = 1 - p.wear;
  ctx.fillStyle = health > 0.6 ? '#7dffb0' : health > 0.3 ? '#ffd166' : '#ff5a5a';
  ctx.fillRect(120, H - 52, 180 * health, 18);

  // Event tags.
  const tags = [];
  if (p.drifting) tags.push(['DRIFT', '#ffd166']);
  if (p.slipstream) tags.push(['SLIPSTREAM', '#7dd3ff']);
  if (p.scraping) tags.push(['SCRAPE!', '#ff5a5a']);
  if (aheadBrakeZone(race)) tags.push(['BRAKE!', '#ff3b30']);
  tags.slice(0, 2).forEach(([t, c], i) => text(ctx, t, W / 2, 150 + i * 46, 40, c, 'center', 8));

  if (race.banner) text(ctx, race.banner.text, W / 2, 268, 96, race.banner.text === 'GO!' ? '#3dff6e' : '#ffd166', 'center', 14);
  if (race.phase === 'countdown') {
    const n = Math.ceil(-race.clock);
    text(ctx, String(n), W / 2, 372, 170, '#ff3b30', 'center', 16);
  }
}

function aheadBrakeZone(race) {
  const segs = race.track.segments;
  const i = Math.floor(race.player.distance / 200);
  const ratio = race.player.speed / 12000;
  if (ratio < 0.7) return false;
  for (let k = 0; k < 22; k++) if (segs[((i + k) % segs.length + segs.length) % segs.length].brakeZone) return true;
  return false;
}

function drawNeedle(ctx, cx, cy, r, frac) {
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = frac > 0.85 ? '#ff3b30' : '#ffd166';
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, Math.PI * (1 + Math.min(1, frac))); ctx.stroke();
}

// The whole circuit's shape, every car a dot on it.
export function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h);
  const pts = race.track.outline;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [px, py] of pts) { minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py); }
  const scale = Math.min((w - 36) / (maxX - minX), (h - 36) / (maxY - minY));
  const ox = x + w / 2 - ((minX + maxX) / 2) * scale;
  const oy = y + h / 2 - ((minY + maxY) / 2) * scale;
  const at = (d) => {
    const n = pts.length;
    const i = ((Math.floor(d / 200) % n) + n) % n;
    return [ox + pts[i][0] * scale, oy + pts[i][1] * scale];
  };
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(ox + px * scale, oy + py * scale) : ctx.moveTo(ox + px * scale, oy + py * scale)));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#f4f1ea';
  ctx.lineWidth = 4;
  ctx.stroke();
  const [fx, fy] = at(0);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(fx - 7, fy - 3, 14, 6);
  for (const d of race.field) {
    if (d.isPlayer) continue;
    const [dx, dy] = at(d.distance);
    ctx.fillStyle = d.car.paint;
    ctx.beginPath(); ctx.arc(dx, dy, 5, 0, Math.PI * 2); ctx.fill();
  }
  const [px, py] = at(race.player.distance);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#e8432e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

// Title menu: pick a car and a track.
export function drawMenu(ctx, menu, drawPreview) {
  ctx.fillStyle = 'rgba(10,6,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'DUSK GRAND TOUR', W / 2, 110, 76, '#ffd166', 'center', 12);
  text(ctx, '3 LAPS  ·  8 CARS  ·  3 TRACKS', W / 2, 152, 26, '#fff', 'center', 6);
  CARS.forEach((car, i) => {
    const x = 160 + i * 320;
    const on = i === menu.car;
    panel(ctx, x, 190, 300, 200);
    if (on) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5; ctx.strokeRect(x + 3, 193, 294, 194); }
    drawPreview(car, x + 150, 320, 170);
    text(ctx, car.name, x + 150, 352, 26, on ? '#ffd166' : '#fff', 'center', 6);
    text(ctx, car.note, x + 150, 378, 16, '#ddd', 'center', 4);
  });
  TRACKS.forEach((t, i) => {
    const x = 160 + i * 320;
    const on = i === menu.track;
    panel(ctx, x, 410, 300, 90);
    if (on) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5; ctx.strokeRect(x + 3, 413, 294, 84); }
    text(ctx, t.name, x + 150, 450, 28, on ? '#ffd166' : '#fff', 'center', 6);
    text(ctx, t.blurb, x + 150, 480, 16, '#ddd', 'center', 4);
  });
  text(ctx, '←/→ CAR   ↑/↓ TRACK   ENTER RACE', W / 2, 560, 28, '#fff', 'center', 7);
  text(ctx, 'ARROWS / WASD DRIVE  ·  SPACE BRAKE  ·  MOUSE CLICK TO PICK', W / 2, 600, 20, '#ddd', 'center', 5);
}

// Results: the race has an ending and a table to prove it.
export function drawResults(ctx, race) {
  const rows = standings(race);
  const me = rows.find((r) => r.isPlayer);
  ctx.fillStyle = 'rgba(10,6,24,0.72)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, `RACE COMPLETE — P${me.place}/${rows.length}`, W / 2, 86, 58, me.place <= 3 ? '#7dffb0' : '#ffd166', 'center', 12);
  text(ctx, `${race.track.spec.name}  ·  ${RACE.laps} LAPS  ·  ${race.player.car.name}`, W / 2, 124, 24, '#fff', 'center', 6);
  panel(ctx, 190, 146, 900, 470);
  const cols = [230, 300, 560, 820, 1050];
  ['POS', 'DRIVER', 'CAR', 'TIME', 'BEST LAP'].forEach((h, i) => text(ctx, h, cols[i], 184, 20, '#ffd166', i === 4 ? 'right' : 'left', 4));
  const fastest = Math.min(...rows.map((r) => r.best ?? Infinity));
  rows.forEach((r, i) => {
    const y = 232 + i * 48;
    if (r.isPlayer) { ctx.fillStyle = 'rgba(255,209,102,0.22)'; ctx.fillRect(200, y - 34, 880, 46); }
    ctx.fillStyle = r.paint;
    ctx.fillRect(282, y - 24, 8, 28);
    text(ctx, String(r.place), cols[0], y, 30, '#fff', 'left', 5);
    text(ctx, r.name, cols[1], y, 30, r.isPlayer ? '#ffd166' : '#fff', 'left', 5);
    text(ctx, r.car, cols[2], y, 22, '#ddd', 'left', 4);
    text(ctx, i === 0 ? formatTime(r.time) : `+${(r.time - rows[0].time).toFixed(3)}`, cols[3], y, 28, '#fff', 'left', 5);
    text(ctx, formatTime(r.best), cols[4], y, 24, r.best === fastest ? '#c18cff' : '#ddd', 'right', 4);
  });
  text(ctx, `FASTEST LAP ${formatTime(fastest)}   ·   PRESS ENTER TO RACE AGAIN`, W / 2, 660, 24, '#fff', 'center', 6);
}
