// Pseudo-3D renderer: dusk sky and parallax hills, the projected road with
// rumble strips, roadside props, rival cars, smoke and sparks, speed lines,
// and the player's car big in the foreground.

import { PHYSICS, RACE, ROAD, VIEW } from './config.js';
import { drawCar } from './cars.js';
import { HUD_FONT } from './config.js';

const W = VIEW.width;
const H = VIEW.height;
const DEPTH = 1 / Math.tan(((ROAD.fieldOfView / 2) * Math.PI) / 180);
const PLAYER_Z = ROAD.cameraHeight * DEPTH;
const HORIZON = H * 0.5;
const CAR_WORLD_WIDTH = 640;

function quad(ctx, x1, y1, w1, x2, y2, w2, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x1 - w1, y1);
  ctx.lineTo(x2 - w2, y2);
  ctx.lineTo(x2 + w2, y2);
  ctx.lineTo(x1 + w1, y1);
  ctx.closePath();
  ctx.fill();
}

// --------------------------------------------------------------- background

function drawSky(ctx, spec, skyX, clock) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
  spec.sky.forEach((c, i) => g.addColorStop(i / (spec.sky.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HORIZON + 60);
  if (spec.sun) {
    const sx = W * 0.5 - skyX * 0.15;
    const glow = ctx.createRadialGradient(sx, HORIZON - 30, 10, sx, HORIZON - 30, 260);
    glow.addColorStop(0, spec.sun);
    glow.addColorStop(0.25, 'rgba(255,200,120,0.55)');
    glow.addColorStop(1, 'rgba(255,140,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, HORIZON + 60);
    ctx.fillStyle = spec.sun;
    ctx.beginPath();
    ctx.arc(sx, HORIZON - 30, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = spec.sky[2]; // banded sunset stripes across the sun
    for (let i = 0; i < 4; i++) ctx.fillRect(sx - 70, HORIZON - 40 + i * 13, 140, 3 + i * 1.5);
  } else {
    ctx.fillStyle = '#f2f0ff'; // night: a thin moon and stars
    for (let i = 0; i < 70; i++) {
      const x = (i * 197 + Math.floor(-skyX * 0.05)) % W;
      ctx.fillRect((x + W) % W, (i * 89) % (HORIZON - 80), 2, 2);
    }
    ctx.beginPath(); ctx.arc(W * 0.78 - skyX * 0.05, 110, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = spec.sky[1];
    ctx.beginPath(); ctx.arc(W * 0.78 - skyX * 0.05 + 14, 102, 32, 0, Math.PI * 2); ctx.fill();
  }
  void clock;
}

function drawHills(ctx, spec, skyX) {
  const layers = [
    { colour: spec.far, speed: 0.3, base: HORIZON + 8, amp: 70, seed: 1 },
    { colour: spec.near, speed: 0.6, base: HORIZON + 14, amp: 40, seed: 7 },
  ];
  if (spec.id === 'harbour') return drawSkyline(ctx, spec, skyX);
  for (const L of layers) {
    ctx.fillStyle = L.colour;
    ctx.beginPath();
    ctx.moveTo(0, HORIZON + 80);
    for (let x = 0; x <= W; x += 16) {
      const u = (x + skyX * L.speed) * 0.006;
      const y = L.base - L.amp * (0.55 + 0.3 * Math.sin(u + L.seed) + 0.2 * Math.sin(u * 2.7 + L.seed * 3) + 0.12 * Math.sin(u * 6.1));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, HORIZON + 80);
    ctx.fill();
  }
  if (spec.sea) {
    ctx.fillStyle = spec.sea;
    ctx.fillRect(0, HORIZON + 2, W, 26);
    ctx.fillStyle = 'rgba(255,220,160,0.5)';
    for (let i = 0; i < 9; i++) ctx.fillRect(W * 0.5 - skyX * 0.15 - 90 + ((i * 37) % 180), HORIZON + 6 + i * 2.5, 40 - i * 3, 2);
  }
}

function drawSkyline(ctx, spec, skyX) {
  for (let layer = 0; layer < 2; layer++) {
    const speed = layer ? 0.6 : 0.3;
    ctx.fillStyle = layer ? spec.near : spec.far;
    for (let i = -2; i < 40; i++) {
      const width = 40 + ((i * 53 + layer * 17) % 50);
      const x = ((i * 70 - skyX * speed) % (W + 280) + W + 280) % (W + 280) - 140;
      const tall = 50 + ((i * 97 + layer * 41) % (layer ? 90 : 160));
      ctx.fillRect(x, HORIZON + 20 - tall, width, tall);
      if (layer) {
        ctx.fillStyle = i % 3 ? '#ffd76a' : '#ff4fa3';
        for (let wy = HORIZON + 10 - tall; wy < HORIZON + 6; wy += 12) {
          for (let wx = x + 6; wx < x + width - 6; wx += 11) if (((wx * 7 + wy * 3) | 0) % 5 === 0) ctx.fillRect(wx, wy, 4, 5);
        }
        ctx.fillStyle = spec.near;
      }
    }
  }
  ctx.fillStyle = spec.sea;
  ctx.fillRect(0, HORIZON + 18, W, 12);
}

// --------------------------------------------------------------- road

export function renderWorld(ctx, race, { shake = 0 } = {}) {
  const { track, player } = race;
  const spec = track.spec;
  const segs = track.segments;
  const N = segs.length;
  const L = ROAD.segmentLength;

  const camZ = player.distance - PLAYER_Z;
  const baseIndex = Math.floor(camZ / L);
  const percent = (camZ - baseIndex * L) / L;
  const baseSeg = segs[((baseIndex % N) + N) % N];
  const playerSeg = segs[((Math.floor(player.distance / L) % N) + N) % N];
  const playerPct = (player.distance / L) - Math.floor(player.distance / L);
  const camY = ROAD.cameraHeight + playerSeg.y1 + (playerSeg.y2 - playerSeg.y1) * playerPct;
  const camX = player.x * ROAD.width;
  const skyX = (playerSeg.turn + playerSeg.curve * playerPct) * 9;

  ctx.save();
  if (shake > 0) ctx.translate(Math.sin(race.clock * 90) * 6 * shake, Math.cos(race.clock * 70) * 4 * shake);
  drawSky(ctx, spec, skyX, race.clock);
  drawHills(ctx, spec, skyX);

  const rows = [];
  let maxY = H;
  let x = 0;
  let dx = -(baseSeg.curve * percent);
  for (let n = 0; n < ROAD.drawDistance; n++) {
    const index = baseIndex + n;
    const seg = segs[((index % N) + N) % N];
    const z1 = index * L - camZ;
    const z2 = z1 + L;
    const s1 = DEPTH / Math.max(1, z1);
    const s2 = DEPTH / Math.max(1, z2);
    const row = {
      seg, n, clip: maxY,
      scale: s1,
      x1: W / 2 + s1 * (x - camX) * W / 2,
      y1: H / 2 - s1 * (seg.y1 - camY) * H / 2,
      w1: s1 * ROAD.width * W / 2,
      x2: W / 2 + s2 * (x + dx - camX) * W / 2,
      y2: H / 2 - s2 * (seg.y2 - camY) * H / 2,
      w2: s2 * ROAD.width * W / 2,
    };
    x += dx;
    dx += seg.curve;
    rows.push(row);
    if (z1 <= 1 || row.y2 >= row.y1 || row.y2 >= maxY) continue;
    drawSegment(ctx, spec, row, n);
    maxY = row.y2;
  }

  // Back to front: props, cars and their smoke.
  const cars = race.field.filter((d) => d !== player).map((d) => {
    let rel = ((d.distance - camZ) % track.length + track.length) % track.length;
    return { d, rel };
  }).filter(({ rel }) => rel > PLAYER_Z * 0.8); // cars behind the camera plane stay unseen
  for (let n = rows.length - 1; n >= 1; n--) {
    const row = rows[n];
    for (const prop of row.seg.props) drawProp(ctx, spec, row, prop, race);
    for (const { d, rel } of cars) {
      if (Math.floor(rel / L) !== n) continue;
      const f = rel / L - n;
      const next = rows[n + 1] ?? row;
      const scale = row.scale + (next.scale - row.scale) * f;
      const cx = row.x1 + (next.x1 - row.x1) * f + scale * d.x * ROAD.width * W / 2;
      const cy = row.y1 + (next.y1 - row.y1) * f;
      const width = scale * CAR_WORLD_WIDTH * W / 2;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, row.clip); ctx.clip();
      drawParticles(ctx, race, d, cx, cy, width);
      drawCar(ctx, d.car, cx, cy, width, { steer: d.steer, braking: d.speed > 0 && race.phase !== 'countdown' && racingBraking(d) });
      ctx.restore();
    }
  }

  drawSpeedLines(ctx, race);
  // The player's car, big and low in frame.
  const ratio = player.speed / PHYSICS.maxSpeedUnits;
  const bounce = Math.abs(player.x) > 1.05 ? Math.sin(race.clock * 50) * 3 : Math.sin(race.clock * 20) * ratio * 1.2;
  const px = W / 2;
  const py = H - 22;
  drawParticles(ctx, race, player, px, py, 420);
  drawCar(ctx, player.car, px, py, 420, { steer: player.steer, braking: !!race.playerBraking, bounce });
  if (race.trackIndex === 2) drawRain(ctx, race);
  ctx.restore();
}

function racingBraking(d) {
  return d.lastBrake === true;
}

function drawSegment(ctx, spec, r, n) {
  const ground = spec.ground[r.seg.band];
  ctx.fillStyle = ground;
  ctx.fillRect(0, r.y2, W, r.y1 - r.y2 + 1);
  const rumbleW1 = r.w1 * 1.16;
  const rumbleW2 = r.w2 * 1.16;
  quad(ctx, r.x1, r.y1, rumbleW1, r.x2, r.y2, rumbleW2, spec.rumble[r.seg.band]);
  quad(ctx, r.x1, r.y1, r.w1, r.x2, r.y2, r.w2, spec.road[r.seg.band]);
  if (r.seg.checker) {
    const cells = 10;
    for (let c = 0; c < cells; c++) {
      const t1 = -1 + (2 * c) / cells;
      const t2 = -1 + (2 * (c + 1)) / cells;
      const on = (c + r.seg.index) % 2 === 0;
      ctx.fillStyle = on ? '#f8f8f8' : '#111';
      ctx.beginPath();
      ctx.moveTo(r.x1 + r.w1 * t1, r.y1); ctx.lineTo(r.x1 + r.w1 * t2, r.y1);
      ctx.lineTo(r.x2 + r.w2 * t2, r.y2); ctx.lineTo(r.x2 + r.w2 * t1, r.y2);
      ctx.closePath(); ctx.fill();
    }
  } else if (r.seg.band === 0) {
    const lw1 = r.w1 * 0.025;
    const lw2 = r.w2 * 0.025;
    for (let lane = 1; lane < ROAD.lanes; lane++) {
      const t = -1 + (2 * lane) / ROAD.lanes;
      quad(ctx, r.x1 + r.w1 * t, r.y1, lw1, r.x2 + r.w2 * t, r.y2, lw2, spec.lane);
    }
  }
  if (r.seg.brakeZone) quad(ctx, r.x1, r.y1, r.w1, r.x2, r.y2, r.w2, 'rgba(214,58,58,0.35)');
  const fog = Math.pow(n / ROAD.drawDistance, 1.6) * 0.85;
  if (fog > 0.02) {
    ctx.globalAlpha = fog;
    ctx.fillStyle = spec.sky[spec.sky.length - 1];
    ctx.fillRect(0, r.y2, W, r.y1 - r.y2 + 1);
    ctx.globalAlpha = 1;
  }
}

// --------------------------------------------------------------- props

function drawProp(ctx, spec, row, prop, race) {
  const s = row.scale * W / 2;
  const x = row.x1 + s * prop.offset * ROAD.width;
  const y = row.y1;
  if (y > row.clip + 400 || s * 3000 < 1.5) return;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, row.clip); ctx.clip();
  switch (prop.kind) {
    case 'palm': drawPalm(ctx, x, y, s); break;
    case 'pine': drawPine(ctx, x, y, s, spec); break;
    case 'neon': drawNeon(ctx, x, y, s, row.seg.index); break;
    case 'post': ctx.fillStyle = '#f4f1ea'; ctx.fillRect(x - s * 40, y - s * 500, s * 80, s * 500);
      ctx.fillStyle = '#d63a3a'; ctx.fillRect(x - s * 40, y - s * 500, s * 80, s * 110); break;
    case 'board': drawBoard(ctx, x, y, s, prop.label); break;
    case 'chevron': drawChevron(ctx, x, y, s, prop.dir); break;
    case 'gantry': drawGantry(ctx, row, s, race); break;
    default: break;
  }
  ctx.restore();
}

function drawPalm(ctx, x, y, s) {
  ctx.strokeStyle = '#3b2430';
  ctx.lineWidth = Math.max(1, s * 90);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + s * 260, y - s * 1100, x + s * 120, y - s * 2100);
  ctx.stroke();
  ctx.fillStyle = '#2a1a33';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(x + s * 120 + Math.cos(a) * s * 420, y - s * 2100 + Math.sin(a) * s * 140 + s * 120, s * 460, s * 90, a, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPine(ctx, x, y, s, spec) {
  ctx.fillStyle = '#2b1d22';
  ctx.fillRect(x - s * 60, y - s * 400, s * 120, s * 400);
  ctx.fillStyle = spec.id === 'ridge' ? '#1f2d2a' : '#203020';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x - s * (620 - i * 150), y - s * (300 + i * 550));
    ctx.lineTo(x, y - s * (1250 + i * 550));
    ctx.lineTo(x + s * (620 - i * 150), y - s * (300 + i * 550));
    ctx.fill();
  }
}

function drawNeon(ctx, x, y, s, index) {
  const colours = ['#ff2e88', '#20e3ff', '#ffe45e', '#9b5cff'];
  const c = colours[index % colours.length];
  ctx.fillStyle = '#1a1530';
  ctx.fillRect(x - s * 900, y - s * 2600, s * 1800, s * 2600);
  ctx.fillStyle = c;
  ctx.shadowColor = c;
  ctx.shadowBlur = Math.min(30, s * 120);
  ctx.fillRect(x - s * 700, y - s * 2300, s * 1400, s * 70);
  ctx.fillRect(x - s * 700, y - s * 1700, s * 1400, s * 70);
  const words = ['NOODLE', 'HOTEL', 'GARAGE', 'DOCK 9'];
  if (s * 300 > 6) {
    ctx.font = `bold ${Math.round(s * 300)}px ${HUD_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(words[index % words.length], x, y - s * 1850);
  }
  ctx.shadowBlur = 0;
}

function drawBoard(ctx, x, y, s, label) {
  ctx.fillStyle = '#222';
  ctx.fillRect(x - s * 25, y - s * 900, s * 50, s * 900);
  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(x - s * 380, y - s * 1500, s * 760, s * 620);
  ctx.fillStyle = '#d63a3a';
  ctx.fillRect(x - s * 340, y - s * 1460, s * 680, s * 540);
  if (s * 400 > 5) {
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.round(s * 420)}px ${HUD_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${label}00`, x, y - s * 1190);
  }
}

function drawChevron(ctx, x, y, s, dir) {
  ctx.fillStyle = '#f4f1ea';
  ctx.fillRect(x - s * 420, y - s * 900, s * 840, s * 520);
  ctx.fillStyle = '#d63a3a';
  for (let k = -1; k <= 1; k++) {
    const cx = x + k * s * 260;
    ctx.beginPath();
    ctx.moveTo(cx - dir * s * 90, y - s * 860);
    ctx.lineTo(cx + dir * s * 90, y - s * 640);
    ctx.lineTo(cx - dir * s * 90, y - s * 420);
    ctx.lineTo(cx - dir * s * 30, y - s * 640);
    ctx.closePath();
    ctx.fill();
  }
}

// The start/finish gantry: chequered beam, FINISH banner, start lights.
function drawGantry(ctx, row, s, race) {
  const left = row.x1 - row.w1 * 1.3;
  const right = row.x1 + row.w1 * 1.3;
  const top = row.y1 - s * 2900;
  const beam = s * 520;
  ctx.fillStyle = '#2a2a33';
  ctx.fillRect(left - s * 120, top, s * 240, row.y1 - top);
  ctx.fillRect(right - s * 120, top, s * 240, row.y1 - top);
  const cells = 16;
  const cw = (right - left) / cells;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cells; c++) {
      ctx.fillStyle = (c + r) % 2 ? '#111' : '#f8f8f8';
      ctx.fillRect(left + c * cw, top + r * beam / 2, cw + 0.5, beam / 2 + 0.5);
    }
  }
  const lights = race.phase === 'countdown' ? Math.min(3, Math.floor(race.clock + RACE.countdownSeconds) + 1) : -1;
  const bw = (right - left) * 0.36;
  ctx.fillStyle = '#121218';
  ctx.fillRect((left + right) / 2 - bw / 2, top + beam, bw, beam * 0.9);
  for (let i = 0; i < 3; i++) {
    const lx = (left + right) / 2 + (i - 1) * bw * 0.3;
    const lit = lights === -1 ? (race.phase === 'racing' && race.clock < 2) : i < lights;
    const colour = lights === -1 ? (lit ? '#3dff6e' : '#24302a') : (lit ? '#ff2b2b' : '#3a2025');
    ctx.fillStyle = colour;
    if (lit) { ctx.shadowColor = colour; ctx.shadowBlur = Math.min(40, s * 400); }
    ctx.beginPath();
    ctx.arc(lx, top + beam * 1.45, Math.max(1, beam * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  if (s * 300 > 4) {
    const label = race.phase === 'countdown' ? 'START' : 'FINISH';
    const cx = (left + right) / 2;
    ctx.font = `bold ${Math.round(beam * 0.42)}px ${HUD_FONT}`;
    const tw = ctx.measureText(label).width + beam * 0.5;
    ctx.fillStyle = '#d63a3a';
    ctx.fillRect(cx - tw / 2, top + beam * 0.08, tw, beam * 0.84);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, top + beam * 0.52);
  }
}

// --------------------------------------------------------------- effects

function drawParticles(ctx, race, driver, x, y, width) {
  for (const p of race.particles) {
    if (p.owner !== driver) continue;
    const t = p.age / p.life;
    const px = x + p.dx * width * 2.2;
    const py = y - width * 0.1 - p.lift * width * 0.45;
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(235,228,240,${0.5 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(px, py, width * (0.08 + t * 0.22), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(255,${200 - t * 120},60,${1 - t})`;
      ctx.fillRect(px, py + width * 0.1, Math.max(2, width * 0.02), Math.max(2, width * 0.02));
    }
  }
}

function drawSpeedLines(ctx, race) {
  const ratio = race.player.speed / PHYSICS.maxSpeedUnits;
  if (ratio < 0.6) return;
  const strength = (ratio - 0.6) / 0.4;
  ctx.strokeStyle = `rgba(255,255,255,${0.35 * strength})`;
  ctx.lineWidth = 3;
  const cx = W / 2;
  const cy = HORIZON;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + Math.floor(race.clock * 20) * 0.37;
    const r1 = 520 + ((i * 131 + Math.floor(race.clock * 30) * 47) % 200);
    const r2 = r1 + 120 + strength * 160;
    const x1 = cx + Math.cos(a) * r1;
    const y1 = cy + Math.sin(a) * r1 * 0.6;
    if (y1 < HORIZON + 30 || (y1 > H * 0.62 && Math.abs(x1 - cx) < 380)) continue; // verges only, road clear
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2 * 0.6);
    ctx.stroke();
  }
}

function drawRain(ctx, race) {
  ctx.strokeStyle = 'rgba(170,200,255,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 110; i++) {
    const x = (i * 211 + race.clock * 900) % W;
    const y = (i * 137 + race.clock * 1500) % H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 8, y + 26);
    ctx.stroke();
  }
}
