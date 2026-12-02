// Car silhouettes seen from behind: three body kinds that read apart at a glance.
// All drawn from paths, no image files.

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v + amount * 255)));
  const r = ch(n >> 16), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `rgb(${r},${g},${b})`;
}

function wheel(ctx, x, y, w, h) {
  ctx.fillStyle = '#121216';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h, w, h, w * 0.25);
  ctx.fill();
  ctx.fillStyle = '#3a3a44';
  ctx.fillRect(x - w * 0.3, y - h * 0.8, w * 0.6, h * 0.12);
}

function taillights(ctx, left, right, y, w, h, braking) {
  ctx.fillStyle = braking ? '#ff3b30' : '#b3141c';
  ctx.fillRect(left, y, w, h);
  ctx.fillRect(right - w, y, w, h);
  if (braking) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ff6b5e';
    ctx.beginPath();
    ctx.ellipse(left + w / 2, y + h / 2, w * 1.3, h * 2.2, 0, 0, Math.PI * 2);
    ctx.ellipse(right - w / 2, y + h / 2, w * 1.3, h * 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawCoupe(ctx, car, w, braking) {
  const h = w * 0.42;
  wheel(ctx, -w * 0.38, 0, w * 0.2, h * 0.42);
  wheel(ctx, w * 0.38, 0, w * 0.2, h * 0.42);
  ctx.fillStyle = car.paint;
  ctx.beginPath(); // low wedge body
  ctx.moveTo(-w * 0.5, -h * 0.18);
  ctx.lineTo(-w * 0.47, -h * 0.62);
  ctx.lineTo(-w * 0.26, -h * 0.98);
  ctx.lineTo(w * 0.26, -h * 0.98);
  ctx.lineTo(w * 0.47, -h * 0.62);
  ctx.lineTo(w * 0.5, -h * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a2233'; // raked rear glass
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, -h * 0.66); ctx.lineTo(-w * 0.22, -h * 0.92);
  ctx.lineTo(w * 0.22, -h * 0.92); ctx.lineTo(w * 0.3, -h * 0.66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = car.trim; // wing
  ctx.fillRect(-w * 0.46, -h * 1.12, w * 0.92, h * 0.09);
  ctx.fillRect(-w * 0.34, -h * 1.05, w * 0.04, h * 0.2);
  ctx.fillRect(w * 0.3, -h * 1.05, w * 0.04, h * 0.2);
  ctx.fillStyle = shade(car.paint, -0.25);
  ctx.fillRect(-w * 0.5, -h * 0.3, w, h * 0.12);
  taillights(ctx, -w * 0.46, w * 0.46, -h * 0.56, w * 0.17, h * 0.09, braking);
  ctx.fillStyle = '#111';
  ctx.fillRect(-w * 0.12, -h * 0.4, w * 0.24, h * 0.1); // plate
}

function drawRoadster(ctx, car, w, braking) {
  const h = w * 0.44;
  wheel(ctx, -w * 0.4, 0, w * 0.22, h * 0.6); // exposed wheels stand proud
  wheel(ctx, w * 0.4, 0, w * 0.22, h * 0.6);
  ctx.fillStyle = car.paint;
  ctx.beginPath(); // narrow tub between the wheels
  ctx.moveTo(-w * 0.27, -h * 0.12);
  ctx.lineTo(-w * 0.22, -h * 0.62);
  ctx.lineTo(w * 0.22, -h * 0.62);
  ctx.lineTo(w * 0.27, -h * 0.12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(car.paint, -0.2); // sidepods
  ctx.fillRect(-w * 0.3, -h * 0.36, w * 0.6, h * 0.14);
  ctx.strokeStyle = car.trim; // roll hoop
  ctx.lineWidth = w * 0.035;
  ctx.beginPath();
  ctx.moveTo(-w * 0.1, -h * 0.62); ctx.lineTo(-w * 0.07, -h * 0.98);
  ctx.lineTo(w * 0.07, -h * 0.98); ctx.lineTo(w * 0.1, -h * 0.62);
  ctx.stroke();
  ctx.fillStyle = '#f7f7f2'; // helmet
  ctx.beginPath(); ctx.arc(0, -h * 0.8, w * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = car.paint;
  ctx.fillRect(-w * 0.07, -h * 0.82, w * 0.14, h * 0.04);
  ctx.fillStyle = car.trim; // tall rear wing on struts
  ctx.fillRect(-w * 0.32, -h * 1.22, w * 0.64, h * 0.1);
  ctx.fillRect(-w * 0.02, -h * 1.12, w * 0.04, h * 0.5);
  taillights(ctx, -w * 0.06, w * 0.06, -h * 0.3, w * 0.12, h * 0.07, braking);
}

function drawHatch(ctx, car, w, braking) {
  const h = w * 0.62;
  wheel(ctx, -w * 0.36, 0, w * 0.18, h * 0.3);
  wheel(ctx, w * 0.36, 0, w * 0.18, h * 0.3);
  ctx.fillStyle = car.paint;
  ctx.beginPath(); // tall, square-backed box
  ctx.roundRect(-w * 0.45, -h * 0.96, w * 0.9, h * 0.86, w * 0.06);
  ctx.fill();
  ctx.fillStyle = '#1a2233'; // upright rear window
  ctx.fillRect(-w * 0.34, -h * 0.88, w * 0.68, h * 0.3);
  ctx.fillStyle = car.trim; // roof spoiler + black bumper
  ctx.fillRect(-w * 0.38, -h * 1.0, w * 0.76, h * 0.06);
  ctx.fillRect(-w * 0.47, -h * 0.24, w * 0.94, h * 0.12);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-w * 0.04, -h * 0.96, w * 0.08, h * 0.86); // racing stripe
  taillights(ctx, -w * 0.43, w * 0.43, -h * 0.52, w * 0.1, h * 0.16, braking);
}

const BODIES = { coupe: drawCoupe, roadster: drawRoadster, hatch: drawHatch };

// Draw a car whose rear bumper sits at (x, y), `width` pixels across.
export function drawCar(ctx, car, x, y, width, { steer = 0, braking = false, bounce = 0 } = {}) {
  if (width < 2) return;
  ctx.save();
  ctx.translate(x, y + bounce);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 0, width * 0.56, width * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(steer * 0.035);
  BODIES[car.kind](ctx, car, width, braking);
  ctx.restore();
}
