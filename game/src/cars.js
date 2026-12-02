// Car silhouettes: three original rear-view cars, drawn from paths,
// scaled by the renderer. No images, no assets — pure canvas.
import { VIEW_H } from './config.js';

// Draw one car rear view. (x, y) is the centre of the road contact
// patch; `s` scales the car (1 = the player's car on screen).
// `shape` is wedge | open | hatch; `tilt` leans the body in a drift.
export function drawCar(ctx, x, y, s, shape, body, dark, glass, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(tilt);
  const W = 150; // body half-width at the base, in car units
  // Shadow on the road.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, W * 1.02, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#101014';
  roundRect(ctx, -W - 6, -34, 22, 46, 6); ctx.fill();
  roundRect(ctx, W - 16, -34, 22, 46, 6); ctx.fill();
  // Body: silhouette differs per shape.
  ctx.fillStyle = body;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (shape === 'wedge') {
    // Low wide wedge coupe: long nose-down deck, thin glasshouse.
    ctx.moveTo(-W, -8);
    ctx.lineTo(-W + 14, -52);
    ctx.lineTo(-W + 52, -66);
    ctx.lineTo(W - 52, -66);
    ctx.lineTo(W - 14, -52);
    ctx.lineTo(W, -8);
    ctx.lineTo(W - 8, 6);
    ctx.lineTo(-W + 8, 6);
    ctx.closePath();
  } else if (shape === 'open') {
    // Open-wheel roadster: narrow cockpit, exposed wheels, big wing.
    ctx.moveTo(-W * 0.72, -6);
    ctx.lineTo(-W * 0.62, -44);
    ctx.lineTo(-W * 0.34, -58);
    ctx.lineTo(W * 0.34, -58);
    ctx.lineTo(W * 0.62, -44);
    ctx.lineTo(W * 0.72, -6);
    ctx.lineTo(W * 0.62, 6);
    ctx.lineTo(-W * 0.62, 6);
    ctx.closePath();
  } else {
    // Boxy hatch: tall roof, upright tailgate.
    ctx.moveTo(-W * 0.94, -6);
    ctx.lineTo(-W * 0.9, -72);
    ctx.lineTo(-W * 0.62, -96);
    ctx.lineTo(W * 0.62, -96);
    ctx.lineTo(W * 0.9, -72);
    ctx.lineTo(W * 0.94, -6);
    ctx.lineTo(W * 0.82, 6);
    ctx.lineTo(-W * 0.82, 6);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  // Rear glass.
  ctx.fillStyle = glass;
  ctx.beginPath();
  if (shape === 'wedge') {
    ctx.moveTo(-W + 44, -58);
    ctx.lineTo(-W + 58, -64);
    ctx.lineTo(W - 58, -64);
    ctx.lineTo(W - 44, -58);
    ctx.lineTo(W - 40, -40);
    ctx.lineTo(-W + 40, -40);
    ctx.closePath();
  } else if (shape === 'open') {
    ctx.moveTo(-W * 0.3, -54);
    ctx.lineTo(W * 0.3, -54);
    ctx.lineTo(W * 0.26, -34);
    ctx.lineTo(-W * 0.26, -34);
    ctx.closePath();
  } else {
    ctx.moveTo(-W * 0.6, -90);
    ctx.lineTo(W * 0.6, -90);
    ctx.lineTo(W * 0.66, -48);
    ctx.lineTo(-W * 0.66, -48);
    ctx.closePath();
  }
  ctx.fill();
  // Spoiler / wing.
  ctx.fillStyle = dark;
  if (shape === 'open') {
    roundRect(ctx, -W * 1.05, -66, W * 2.1, 12, 4); ctx.fill();
    roundRect(ctx, -W * 0.7, -56, 10, 26, 3); ctx.fill();
    roundRect(ctx, W * 0.7 - 10, -56, 10, 26, 3); ctx.fill();
  } else if (shape === 'wedge') {
    roundRect(ctx, -W * 0.92, -58, W * 1.84, 10, 4); ctx.fill();
  } else {
    roundRect(ctx, -W * 0.88, -100, W * 1.76, 12, 5); ctx.fill();
  }
  // Taillights: full-width bar on wedge/hatch, twin pods on open.
  ctx.fillStyle = '#ff2a1e';
  ctx.shadowColor = '#ff2a1e';
  ctx.shadowBlur = 12;
  if (shape === 'open') {
    roundRect(ctx, -W * 0.66, -26, 34, 10, 4); ctx.fill();
    roundRect(ctx, W * 0.66 - 34, -26, 34, 10, 4); ctx.fill();
  } else {
    roundRect(ctx, -W * 0.86, -26, W * 1.72, 10, 4); ctx.fill();
  }
  ctx.shadowBlur = 0;
  // Bumper + exhausts.
  ctx.fillStyle = dark;
  roundRect(ctx, -W * 0.9, -8, W * 1.8, 12, 4); ctx.fill();
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath(); ctx.arc(-W * 0.32, -2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(W * 0.32, -2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// How tall a car of this shape stands on screen, in car units —
// used to place the sprite so its wheels sit on the road.
export function carHeight(shape) {
  return shape === 'hatch' ? 100 : shape === 'open' ? 78 : 72;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The player's car sits this far up from the bottom of the frame.
export function playerCarY() {
  return VIEW_H - 96;
}
