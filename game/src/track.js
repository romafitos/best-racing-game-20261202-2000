// Track builder: turns a section table into a looped list of road segments,
// places roadside props and brake boards, and traces the minimap outline.

import { ROAD } from './config.js';

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);

export const HAIRPIN = 4.5; // curve strength that earns brake boards

const STRETCH = 1.6; // every section is this much longer than its table entry

export function buildTrack(spec) {
  const segments = [];
  let height = 0;

  const addSegment = (curve, y) => {
    const index = segments.length;
    segments.push({
      index,
      curve,
      y1: height,
      y2: y,
      band: Math.floor(index / ROAD.rumbleLength) % 2,
      props: [],
      clip: 0,
      screen: null,
    });
    height = y;
  };

  for (const [rawCount, curve, hill] of spec.sections) {
    const count = Math.round(rawCount * STRETCH);
    const enter = Math.round(count / 4);
    const hold = Math.round(count / 2);
    const leave = count - enter - hold;
    const startY = height;
    const endY = startY + hill * 60;
    const total = enter + hold + leave;
    for (let i = 0; i < enter; i++) addSegment(easeIn(0, curve, i / enter), easeInOut(startY, endY, i / total));
    for (let i = 0; i < hold; i++) addSegment(curve, easeInOut(startY, endY, (enter + i) / total));
    for (let i = 0; i < leave; i++) addSegment(easeInOut(curve, 0, i / leave), easeInOut(startY, endY, (enter + hold + i) / total));
  }

  // Close the loop in height so lap 2 meets lap 1 without a step.
  const drop = height;
  segments.forEach((s, i) => {
    s.y1 -= drop * (i / segments.length);
    s.y2 -= drop * ((i + 1) / segments.length);
  });

  placeProps(segments, spec);
  let turn = 0;
  for (const s of segments) { s.turn = turn; turn += s.curve; } // for sky parallax
  return {
    spec,
    segments,
    length: segments.length * ROAD.segmentLength,
    outline: traceOutline(segments),
  };
}

function placeProps(segments, spec) {
  const n = segments.length;
  for (let i = 0; i < n; i++) {
    const s = segments[i];
    if (i % 6 === 3) {
      s.props.push({ kind: spec.prop, offset: -1.9 - (i % 12 === 3 ? 0.6 : 0) });
      s.props.push({ kind: spec.prop, offset: 1.9 + (i % 18 === 9 ? 0.7 : 0) });
    }
    if (i % 4 === 0) {
      s.props.push({ kind: 'post', offset: -1.42 });
      s.props.push({ kind: 'post', offset: 1.42 });
    }
  }
  // Brake boards on the outside of every hairpin, counting down 3-2-1.
  for (let i = 1; i < n; i++) {
    const here = segments[i].curve;
    const before = segments[i - 1].curve;
    if (Math.abs(here) >= 1 && Math.abs(before) < 1) {
      let peak = 0;
      for (let k = i; k < Math.min(n, i + 30); k++) peak = Math.max(peak, Math.abs(segments[k].curve));
      if (peak < HAIRPIN) continue;
      const side = here > 0 ? 1.62 : -1.62; // outside of the bend
      [36, 24, 12].forEach((back, j) => {
        const at = (i - back + n) % n;
        segments[at].props.push({ kind: 'board', offset: side, label: String(3 - j) });
      });
      for (let k = i; k < Math.min(n, i + 16); k += 2) segments[k].props.push({ kind: 'chevron', offset: side, dir: Math.sign(here) });
      segments[(i - 6 + n) % n].brakeZone = true;
    }
  }
  // Start / finish: chequered tarmac and the gantry above it.
  segments[0].checker = true;
  segments[1].checker = true;
  segments[1].props.push({ kind: 'gantry', offset: 0 });
}

// A flat outline of the circuit for the minimap: integrate heading along the
// segments, then spread the closing error so the loop meets itself.
function traceOutline(segments) {
  const points = [];
  let x = 0;
  let y = 0;
  let heading = -Math.PI / 2;
  const turnTotal = segments.reduce((sum, s) => sum + s.curve, 0);
  const turnFix = (Math.PI * 2 * Math.sign(turnTotal || 1) - turnTotal * 0.0105) / segments.length;
  for (const s of segments) {
    heading += s.curve * 0.0105 + turnFix;
    x += Math.cos(heading);
    y += Math.sin(heading);
    points.push([x, y]);
  }
  const [ex, ey] = points[points.length - 1];
  return points.map(([px, py], i) => [px - (ex * i) / points.length, py - (ey * i) / points.length]);
}

export function segmentAt(track, z) {
  const n = track.segments.length;
  const i = Math.floor(z / ROAD.segmentLength) % n;
  return track.segments[(i + n) % n];
}

export function wrapZ(track, z) {
  const L = track.length;
  return ((z % L) + L) % L;
}
