// The renderer: pseudo-3D road projection, sky, sea, mountains,
// roadside sprites, rival cars, speed lines and rain. Canvas 2D only.
// Everything here reads the race state and paints one frame.
import {
  VIEW_W, VIEW_H, SEG_LEN, RUMBLE, LANES, ROAD_HALF, CAM_HEIGHT,
  CAM_DEPTH, DRAW_DIST, PLAYER_Z, PALETTES,
} from './config.js';
import { drawCar, carHeight } from './cars.js';
import { segmentAt } from './track.js';

// Project one world point into screen space.
function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  const scale = CAM_DEPTH / Math.max(p.camera.z, 0.0001);
  p.screen.x = Math.round(width / 2 + scale * p.camera.x * (width / 2));
  p.screen.y = Math.round(height / 2 - scale * p.camera.y * (height / 2));
  p.screen.w = Math.round(scale * ROAD_HALF * (width / 2));
  return p;
}

function makePoint(wx, wy, wz) {
  return {
    world: { x: wx, y: wy, z: wz },
    camera: { x: 0, y: 0, z: 0 },
    screen: { x: 0, y: 0, w: 0 },
  };
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

// Paint the sky, sun, mountains and sea for this frame. `pal` is the
// track palette, `sunX` the sun's screen position (-1..1 across).
function paintBackdrop(ctx, pal, sunX, skyOffset, isNight) {
  const horizon = Math.round(VIEW_H * 0.42) + skyOffset;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(0.62, pal.skyMid);
  sky.addColorStop(1, pal.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, horizon + 1);
  // Sun / moon, low ahead, half-sunk into the horizon glow.
  const sx = VIEW_W / 2 + sunX * VIEW_W * 0.32;
  const sy = horizon - 26;
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 150);
  glow.addColorStop(0, pal.sunCore);
  glow.addColorStop(0.35, pal.sun);
  glow.addColorStop(1, 'rgba(255,120,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 150, sy - 150, 300, 300);
  ctx.fillStyle = pal.sunCore;
  ctx.beginPath();
  ctx.arc(sx, sy, isNight ? 30 : 42, 0, Math.PI * 2);
  ctx.fill();
  // Mountain silhouettes, two ridges for depth.
  ctx.fillStyle = pal.mountain;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let x = 0; x <= VIEW_W; x += 64) {
    const h = 34 + 26 * Math.sin((x + skyOffset * 7) * 0.011) + 14 * Math.sin(x * 0.031 + 2);
    ctx.lineTo(x, horizon - h);
  }
  ctx.lineTo(VIEW_W, horizon);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = pal.hill;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let x = 0; x <= VIEW_W; x += 48) {
    const h = 16 + 12 * Math.sin((x + skyOffset * 11) * 0.017 + 5) + 8 * Math.sin(x * 0.043);
    ctx.lineTo(x, horizon - h);
  }
  ctx.lineTo(VIEW_W, horizon);
  ctx.closePath();
  ctx.fill();
  // Ground below the horizon: sea / slopes / city blocks.
  ctx.fillStyle = pal.ground;
  ctx.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
  // A glinting sea band on the coast track.
  if (pal === PALETTES.dusk) {
    const sea = ctx.createLinearGradient(0, horizon, 0, VIEW_H);
    sea.addColorStop(0, '#ff9a5a');
    sea.addColorStop(0.25, '#1a6a7a');
    sea.addColorStop(1, '#0d3542');
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
    ctx.strokeStyle = 'rgba(255,220,170,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const yy = horizon + 26 + i * 52;
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.bezierCurveTo(220, yy - 8, 480, yy + 8, VIEW_W, yy - 4);
      ctx.stroke();
    }
  }
}

// Draw the road for one frame. Returns the projected segments (far to
// near order is handled inside) so the caller can draw cars on top.
export function renderRoad(ctx, race) {
  const { track, pal, player, trackDef } = race;
  const baseSeg = segmentAt(track, player.z);
  const basePct = ((player.z % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
  const playerSeg = track.segments[baseSeg];
  const cameraY = playerSeg.y + CAM_HEIGHT;
  const cameraX = player.x * ROAD_HALF;
  const cameraZ = player.z - PLAYER_Z;
  // Sky follows the curve a little so the horizon leans into corners.
  paintBackdrop(ctx, pal, -playerSeg.curve * 0.12, Math.round(-playerSeg.curve * 2.2), trackDef.id === 'harbour');
  // Project every visible segment, near to far, accumulating the
  // curve offset as we go (the road bends in screen space).
  let x = 0;
  let dx = -(playerSeg.curve * basePct);
  const proj = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseSeg + n) % track.count];
    const looped = seg.index < baseSeg;
    const zOff = looped ? track.length : 0;
    const next = track.segments[(seg.index + 1) % track.count];
    const p1 = makePoint(0, seg.y, seg.index * SEG_LEN + zOff);
    const p2 = makePoint(0, next.y, (seg.index + 1) * SEG_LEN + zOff);
    project(p1, cameraX - x, cameraY, cameraZ, VIEW_W, VIEW_H);
    project(p2, cameraX - x - dx, cameraY, cameraZ, VIEW_W, VIEW_H);
    x += dx;
    dx += seg.curve;
    if (p1.camera.z <= CAM_DEPTH || p2.screen.y >= p1.screen.y || p2.screen.y >= VIEW_H) continue;
    proj.push({ seg, p1, p2, n, fog: Math.min(1, n / DRAW_DIST), clip: null });
  }
  // Hills clip what is behind them: walk near to far, keeping the
  // highest road edge seen so far. A segment whose far edge sits
  // below that edge is hidden behind a crest.
  let maxy = VIEW_H;
  for (let i = 0; i < proj.length; i++) {
    proj[i].clip = maxy;
    if (proj[i].p2.screen.y >= maxy) {
      proj[i].hidden = true;
      continue;
    }
    maxy = proj[i].p1.screen.y;
  }
  // Paint far to near.
  for (let i = proj.length - 1; i >= 0; i--) {
    if (proj[i].hidden) continue;
    paintSegment(ctx, proj[i], race);
  }
  return proj;
}

function paintSegment(ctx, pr, race) {
  const { pal, trackDef } = race;
  const { seg, p1, p2 } = pr;
  const alt = Math.floor(seg.index / RUMBLE) % 2 === 0;
  const grass = alt ? pal.ground : pal.groundAlt;
  const road = alt ? pal.road : pal.roadAlt;
  const rumble = alt ? pal.rumbleA : pal.rumbleB;
  const y1 = Math.min(p1.screen.y, pr.clip);
  const y2 = p2.screen.y;
  if (y1 <= y2) return;
  // Ground band across the whole frame.
  ctx.fillStyle = grass;
  ctx.fillRect(0, y2, VIEW_W, y1 - y2);
  // Shoulder sand strip on the coast track.
  if (trackDef.id === 'coast') {
    const sand = alt ? pal.sand : pal.sandAlt;
    polygon(ctx,
      p1.screen.x - p1.screen.w * 1.5, y1,
      p1.screen.x + p1.screen.w * 1.5, y1,
      p2.screen.x + p2.screen.w * 1.5, y2,
      p2.screen.x - p2.screen.w * 1.5, y2, sand);
  }
  // Rumble strips, road, lane markers.
  const r1 = p1.screen.w / 5.2;
  const r2 = p2.screen.w / 5.2;
  const l1 = p1.screen.w / 32;
  const l2 = p2.screen.w / 32;
  polygon(ctx,
    p1.screen.x - p1.screen.w - r1, y1, p1.screen.x - p1.screen.w, y1,
    p2.screen.x - p2.screen.w, y2, p2.screen.x - p2.screen.w - r2, y2, rumble);
  polygon(ctx,
    p1.screen.x + p1.screen.w + r1, y1, p1.screen.x + p1.screen.w, y1,
    p2.screen.x + p2.screen.w, y2, p2.screen.x + p2.screen.w + r2, y2, rumble);
  polygon(ctx,
    p1.screen.x - p1.screen.w, y1, p1.screen.x + p1.screen.w, y1,
    p2.screen.x + p2.screen.w, y2, p2.screen.x - p2.screen.w, y2, road);
  if (alt) {
    const lw1 = p1.screen.w * 2 / LANES;
    const lw2 = p2.screen.w * 2 / LANES;
    for (let lane = 1; lane < LANES; lane++) {
      const lx1 = p1.screen.x - p1.screen.w + lw1 * lane;
      const lx2 = p2.screen.x - p2.screen.w + lw2 * lane;
      polygon(ctx, lx1 - l1, y1, lx1 + l1, y1, lx2 + l2, y2, lx2 - l2, y2, pal.lane);
    }
  }
  // Fog: far segments fade toward the horizon colour.
  if (pr.fog > 0.45) {
    ctx.globalAlpha = (pr.fog - 0.45) * 1.4;
    ctx.fillStyle = pal.fog;
    ctx.fillRect(0, y2, VIEW_W, y1 - y2);
    ctx.globalAlpha = 1;
  }
  // Roadside sprites and the finish gantry (skipped when the
  // segment's near edge sits behind a crest).
  if (p1.screen.y <= pr.clip) paintRoadside(ctx, pr, race);
}

function paintRoadside(ctx, pr, race) {
  const { pal, trackDef } = race;
  const { seg, p1 } = pr;
  if (p1.screen.w < 6) return;
  const y = p1.screen.y;
  // Start/finish gantry: checkered beam across the road.
  if (seg.gantry) {
    const w = p1.screen.w * 1.28;
    const h = Math.max(8, p1.screen.w * 0.12);
    const x0 = p1.screen.x - w;
    const sq = w * 2 / 12;
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#111' : '#f5f5f5';
      ctx.fillRect(x0 + i * sq, y - h - p1.screen.w * 0.34, sq, h);
    }
    ctx.fillStyle = '#222';
    ctx.fillRect(x0 - 8, y - h - p1.screen.w * 0.34, 8, h + p1.screen.w * 0.34);
    ctx.fillRect(x0 + w * 2, y - h - p1.screen.w * 0.34, 8, h + p1.screen.w * 0.34);
  }
  // Brake boards: red/white chevrons before a hairpin.
  if (seg.brakeBoard) {
    const dir = seg.brakeBoard === 1 ? -1 : 1;
    const bx = p1.screen.x + dir * p1.screen.w * 1.35;
    const bw = p1.screen.w * 0.42;
    const bh = p1.screen.w * 0.3;
    ctx.fillStyle = '#fff';
    ctx.fillRect(bx - bw / 2, y - bh, bw, bh);
    ctx.fillStyle = '#d21f1f';
    ctx.beginPath();
    ctx.moveTo(bx - bw / 2, y - bh * 0.2);
    ctx.lineTo(bx, y - bh);
    ctx.lineTo(bx + bw / 2, y - bh * 0.2);
    ctx.lineTo(bx, y);
    ctx.closePath();
    ctx.fill();
  }
  // Trees, lamps, signs, neon — one billboard per segment at most.
  if (seg.tree) {
    const side = seg.treeSide;
    const tx = p1.screen.x + side * p1.screen.w * (2.3 + (seg.index % 3) * 0.7);
    const th = p1.screen.w * 0.55;
    if (seg.tree === 1) {
      // Palm / pine: trunk + canopy.
      ctx.strokeStyle = '#5a3a22';
      ctx.lineWidth = Math.max(2, p1.screen.w * 0.06);
      ctx.beginPath();
      ctx.moveTo(tx, y);
      ctx.lineTo(tx + p1.screen.w * 0.08, y - th * 0.7);
      ctx.stroke();
      ctx.fillStyle = trackDef.id === 'ridge' ? '#1e4d2a' : '#1f6e3a';
      ctx.beginPath();
      ctx.arc(tx + p1.screen.w * 0.08, y - th * 0.85, th * 0.42, 0, Math.PI * 2);
      ctx.fill();
    } else if (seg.tree === 2) {
      // Lamp post, glowing at night.
      ctx.strokeStyle = '#2a2a33';
      ctx.lineWidth = Math.max(2, p1.screen.w * 0.05);
      ctx.beginPath();
      ctx.moveTo(tx, y);
      ctx.lineTo(tx, y - th);
      ctx.stroke();
      ctx.fillStyle = trackDef.id === 'harbour' ? '#ffe9a8' : '#fff2c8';
      ctx.beginPath();
      ctx.arc(tx, y - th, Math.max(2, p1.screen.w * 0.09), 0, Math.PI * 2);
      ctx.fill();
    } else if (seg.tree === 3) {
      // Direction sign.
      ctx.fillStyle = '#14335c';
      ctx.fillRect(tx - p1.screen.w * 0.3, y - th * 0.8, p1.screen.w * 0.6, th * 0.42);
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.max(6, Math.round(p1.screen.w * 0.16))}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(trackDef.id === 'coast' ? 'COAST' : 'PASS', tx, y - th * 0.59);
    } else {
      // Neon sign (night track).
      const colors = ['#ff2e88', '#22d3ee', '#facc15'];
      const c = colors[seg.index % 3];
      ctx.fillStyle = c;
      ctx.shadowColor = c;
      ctx.shadowBlur = 14;
      ctx.fillRect(tx - p1.screen.w * 0.32, y - th * 0.9, p1.screen.w * 0.64, th * 0.5);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0b0b18';
      ctx.font = `bold ${Math.max(6, Math.round(p1.screen.w * 0.18))}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(['RAMEN', 'HOTEL', 'PIER'][seg.index % 3], tx, y - th * 0.65);
    }
  }
}

// Rivals as scaled billboards, far to near. `proj` is the array
// renderRoad returned; each entry knows its segment's projection.
export function paintCars(ctx, race, proj) {
  const { player, rivals, track } = race;
  const bySeg = new Map();
  for (const pr of proj) bySeg.set(pr.seg.index, pr);
  const cars = [];
  for (const r of rivals) {
    const st = r.state;
    if (st.finished) continue;
    let rel = st.z - player.z;
    if (rel < -track.length / 2) rel += track.length;
    if (rel > track.length / 2) rel -= track.length;
    if (rel < -SEG_LEN * 0.5 || rel > SEG_LEN * DRAW_DIST) continue;
    cars.push({ def: r.def, st, rel });
  }
  cars.sort((a, b) => b.rel - a.rel);
  for (const { def, st } of cars) {
    const segIdx = segmentAt(track, st.z);
    const pr = bySeg.get(segIdx);
    if (!pr) continue;
    const pct = ((st.z % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
    const x = pr.p1.screen.x + (pr.p2.screen.x - pr.p1.screen.x) * pct
      + st.x * (pr.p1.screen.w + (pr.p2.screen.w - pr.p1.screen.w) * pct);
    const y = pr.p1.screen.y + (pr.p2.screen.y - pr.p1.screen.y) * pct;
    const w = pr.p1.screen.w + (pr.p2.screen.w - pr.p1.screen.w) * pct;
    if (w < 4) continue;
    // Car body half-width is 150 car units; a car is ~300 world units
    // wide against a 2100-unit road half-width, so scale by w/1050.
    const s = Math.max(0.05, w / 1050);
    const driftTilt = st.drifting ? (st.x > 0 ? -1 : 1) * 0.06 * st.drift : 0;
    drawCar(ctx, x, y, s, def.shape, def.body, def.dark, '#1c2733', driftTilt);
    if (st.drifting) paintSmoke(ctx, x, y - carHeight(def.shape) * s * 0.4, s);
  }
}

// Drift smoke puffs: soft grey circles that read as motion.
export function paintSmoke(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(220,220,220,0.5)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(x - 30 * s + i * 18 * s, y - i * 9 * s, (10 + i * 5) * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Speed lines at the frame edges when the player is flat out.
export function paintSpeedLines(ctx, speedRatio, frame) {
  if (speedRatio < 0.55) return;
  const alpha = Math.min(0.5, (speedRatio - 0.55) * 1.1);
  ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
  ctx.lineWidth = 3;
  const n = 7;
  for (let i = 0; i < n; i++) {
    const side = i % 2 === 0 ? 0 : 1;
    const yy = (frame * 9 + i * 97) % 720;
    const len = 40 + speedRatio * 90;
    const x0 = side === 0 ? 8 + (i % 3) * 14 : VIEW_W - 8 - (i % 3) * 14;
    ctx.beginPath();
    ctx.moveTo(x0, yy);
    ctx.lineTo(x0, yy + len);
    ctx.stroke();
  }
}

// Rain streaks on the night track.
export function paintRain(ctx, frame, seed) {
  ctx.strokeStyle = 'rgba(180,200,255,0.28)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 42; i++) {
    const rx = (i * 173 + seed * 31 + frame * 14) % VIEW_W;
    const ry = (i * 211 + frame * 22) % VIEW_H;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 7, ry + 22);
    ctx.stroke();
  }
}
