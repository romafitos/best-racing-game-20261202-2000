// The HUD: LAP, position, speed, clock, minimap, messages — all on
// canvas, all huge, all off the road. Plus the countdown lights and
// the results table. One job: paint information over a race frame.
import { VIEW_W, VIEW_H, LAPS, MAX_SPEED } from './config.js';
import { kmh, fmtTime } from './physics.js';

const FONT = 'Arial, Helvetica, sans-serif';
const OUTLINE = 6; // dark outline width for text (reads at 300 px)

// Big text with a dark outline so it survives the sunset.
function bigText(ctx, text, x, y, size, color, align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = 'rgba(8,8,16,0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// A translucent dark chip behind a HUD block.
function chip(ctx, x, y, w, h, alpha = 0.42) {
  ctx.fillStyle = `rgba(8,10,20,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
}

// The in-race HUD. `race` carries player/rivals/clock; `msg` is a
// transient centre banner (FINAL LAP, SLIPSTREAM, BRAKE!).
export function paintHud(ctx, race, msg) {
  const { player, car, trackDef, clock, bestLap, position, tyre } = race;
  // Top-left: LAP + position, the two numbers that matter most.
  chip(ctx, 18, 16, 300, 108);
  bigText(ctx, `LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 36, 68, 56, '#ffffff');
  bigText(ctx, `P${position}/8`, 36, 116, 44, position <= 3 ? '#ffd94d' : '#ffffff');
  // Top-centre: race clock + best lap.
  chip(ctx, VIEW_W / 2 - 150, 16, 300, 76);
  bigText(ctx, fmtTime(clock), VIEW_W / 2, 52, 34, '#ffffff', 'center');
  bigText(ctx, `BEST ${fmtTime(bestLap)}`, VIEW_W / 2, 82, 22, '#c8d4e8', 'center', 700);
  // Top-right: minimap of the whole track with 8 dots.
  paintMinimap(ctx, race);
  // Bottom-right: speed, huge.
  const speed = kmh(player.speed);
  chip(ctx, VIEW_W - 330, VIEW_H - 128, 312, 112);
  bigText(ctx, `${speed}`, VIEW_W - 138, VIEW_H - 34, 84, '#ffffff', 'right');
  bigText(ctx, 'km/h', VIEW_W - 44, VIEW_H - 40, 30, '#ffd94d', 'right', 800);
  // Speedometer arc under the number.
  const arcX = VIEW_W - 174;
  const arcY = VIEW_H - 22;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(arcX, arcY, 52, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.arc(arcX, arcY, 52, Math.PI, Math.PI + Math.PI * (speed / 320));
  ctx.stroke();
  // Bottom-left: car name + tyre wear bar.
  chip(ctx, 18, VIEW_H - 108, 330, 92);
  bigText(ctx, car.name, 36, VIEW_H - 62, 30, '#ffffff');
  bigText(ctx, `${trackDef.name}  ·  ${car.desc}`, 36, VIEW_H - 30, 20, '#c8d4e8', 'left', 700);
  // Tyre bar: fades on lap 3 unless you brake cleanly.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(36, VIEW_H - 22, 120, 8);
  ctx.fillStyle = tyre > 0.6 ? '#37d67a' : tyre > 0.35 ? '#ffd94d' : '#ff5a3c';
  ctx.fillRect(36, VIEW_H - 22, 120 * tyre, 8);
  bigText(ctx, 'TYRES', 164, VIEW_H - 14, 15, '#c8d4e8', 'left', 700);
  // Centre banner for race events.
  if (msg) {
    bigText(ctx, msg, VIEW_W / 2, 190, 54, msg === 'BRAKE!' ? '#ff5a3c' : '#ffd94d', 'center');
  }
}

// Minimap: track outline + dots for the player (white) and rivals.
function paintMinimap(ctx, race) {
  const { outline, player, rivals, track } = race;
  const bx = VIEW_W - 258;
  const by = 16;
  const bw = 240;
  const bh = 108;
  chip(ctx, bx, by, bw, bh, 0.5);
  const cx = bx + bw / 2;
  const cy = by + bh / 2;
  const sc = Math.min(bw, bh) * 0.44;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  outline.forEach(([ox, oy], i) => {
    const px = cx + ox * sc;
    const py = cy + oy * sc;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  // Dots: rivals first, player on top.
  for (const r of race.rivals) {
    const st = r.state;
    const d = dotFor(ctx, outline, track, st, cx, cy, sc, r.def.body);
    void d;
  }
  dotFor(ctx, outline, track, player, cx, cy, sc, '#ffffff', 5);
}

function dotFor(ctx, outline, track, st, cx, cy, sc, color, rad = 4) {
  const frac = ((st.z / track.length) % 1 + 1) % 1;
  const idx = Math.floor(frac * (outline.length - 1));
  const [ox, oy] = outline[idx];
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx + ox * sc, cy + oy * sc, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// Countdown: giant numeral + three gantry lights over the road.
export function paintCountdown(ctx, light) {
  // light: 0 = lights out, 1..3 = reds lit, 4 = GO.
  const cx = VIEW_W / 2;
  const cy = 300;
  if (light >= 1 && light <= 3) {
    bigText(ctx, `${4 - light}`, cx, cy + 40, 150, '#ffffff', 'center');
  } else if (light === 4) {
    bigText(ctx, 'GO!', cx, cy + 40, 150, '#37d67a', 'center');
  }
  // The gantry lights row, top centre.
  const lx = cx - 90;
  const ly = 150;
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#101018';
    ctx.beginPath();
    ctx.arc(lx + i * 90, ly, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < light && light < 4 ? '#ff2a1e' : i < 3 && light === 4 ? '#37d67a' : '#3a0a0a';
    ctx.beginPath();
    ctx.arc(lx + i * 90, ly, 22, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Title / select screen: name, car cards, track cards, controls.
export function paintTitle(ctx, race, sel) {
  const { car, trackDef } = race;
  ctx.fillStyle = 'rgba(10,8,24,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  bigText(ctx, 'DUSK GRAND TOUR', VIEW_W / 2, 118, 84, '#ffd94d', 'center');
  bigText(ctx, '3 CARS  ·  3 TRACKS  ·  8 DRIVERS  ·  3 LAPS', VIEW_W / 2, 168, 26, '#ffffff', 'center', 700);
  // Car cards.
  race.cars.forEach((c, i) => {
    const x = 190 + i * 300;
    const y = 230;
    const hot = c === car;
    chip(ctx, x, y, 260, 150, hot ? 0.72 : 0.4);
    if (hot) {
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x, y, 260, 150, 12);
      ctx.stroke();
    }
    bigText(ctx, c.name, x + 130, y + 52, 26, c.body === '#e5e7eb' ? '#fff' : c.body, 'center');
    bigText(ctx, c.desc, x + 130, y + 92, 20, '#c8d4e8', 'center', 700);
    bigText(ctx, `[${i + 1}]`, x + 130, y + 130, 20, '#ffd94d', 'center', 700);
  });
  // Track cards.
  race.tracks.forEach((t, i) => {
    const x = 190 + i * 300;
    const y = 410;
    const hot = t === trackDef;
    chip(ctx, x, y, 260, 120, hot ? 0.72 : 0.4);
    if (hot) {
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(x, y, 260, 120, 12);
      ctx.stroke();
    }
    bigText(ctx, t.name, x + 130, y + 48, 24, '#ffffff', 'center');
    bigText(ctx, t.tag, x + 130, y + 82, 17, '#c8d4e8', 'center', 700);
    bigText(ctx, `[${['Q', 'W', 'E'][i]}]`, x + 130, y + 112, 18, '#ffd94d', 'center', 700);
  });
  bigText(ctx, 'ARROWS / WASD drive  ·  SPACE brake  ·  ENTER race  ·  R restart', VIEW_W / 2, 600, 22, '#ffffff', 'center', 700);
  bigText(ctx, 'Brake early for the hairpins. Draft a rival for SLIPSTREAM. Tyres fade on lap 3.', VIEW_W / 2, 636, 20, '#ffd94d', 'center', 700);
  void sel;
}

// Results screen: standings table, lap times, best lap.
export function paintResults(ctx, race) {
  const { rows, playerName, bestLap, totalTime, trackDef, car } = race;
  ctx.fillStyle = 'rgba(10,8,24,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const myRow = rows.findIndex((r) => r.name === playerName);
  bigText(ctx, `RACE COMPLETE — P${myRow + 1}/8`, VIEW_W / 2, 96, 58, '#ffd94d', 'center');
  bigText(ctx, `${trackDef.name}  ·  ${car.name}  ·  TOTAL ${fmtTime(totalTime)}  ·  BEST LAP ${fmtTime(bestLap)}`, VIEW_W / 2, 140, 24, '#ffffff', 'center', 700);
  // Table header.
  const tx = 330;
  const ty = 190;
  bigText(ctx, 'POS', tx, ty, 22, '#c8d4e8', 'left', 700);
  bigText(ctx, 'DRIVER', tx + 90, ty, 22, '#c8d4e8', 'left', 700);
  bigText(ctx, 'TIME', tx + 430, ty, 22, '#c8d4e8', 'left', 700);
  bigText(ctx, 'GAP', tx + 560, ty, 22, '#c8d4e8', 'left', 700);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tx, ty + 12);
  ctx.lineTo(tx + 640, ty + 12);
  ctx.stroke();
  const winner = rows[0];
  rows.forEach((r, i) => {
    const y = ty + 48 + i * 44;
    const mine = r.name === playerName;
    if (mine) {
      ctx.fillStyle = 'rgba(255,217,77,0.16)';
      ctx.fillRect(tx - 16, y - 28, 672, 40);
    }
    bigText(ctx, `${i + 1}`, tx, y, 26, mine ? '#ffd94d' : '#ffffff');
    bigText(ctx, r.name, tx + 90, y, 26, mine ? '#ffd94d' : '#ffffff');
    bigText(ctx, r.finished ? fmtTime(r.time) : 'DNF', tx + 430, y, 26, '#ffffff');
    const gap = r.finished && winner.finished ? `+${(r.time - winner.time).toFixed(3)}` : '—';
    bigText(ctx, i === 0 ? '—' : gap, tx + 560, y, 26, '#c8d4e8', 'left', 700);
  });
  bigText(ctx, 'ENTER — race again   ·   T — change track', VIEW_W / 2, 640, 22, '#ffffff', 'center', 700);
}
