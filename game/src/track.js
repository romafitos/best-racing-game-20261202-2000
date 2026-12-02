// Track tables: turn a track's sections into road segments, and give
// the minimap the track's top-down shape. No drawing here.
import { SEG_LEN, RUMBLE, SHARP_CURVE, BRAKE_BOARD_LEAD } from './config.js';
import { makeRng, chance, range } from './random.js';

// Ease a curve or hill in and out so the road never kinks.
function easeIn(a, b, t) {
  return a + (b - a) * t * t;
}
function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

// One segment of road. p1/p2 are world points, filled by the renderer.
export function makeSegment(index) {
  return {
    index,
    curve: 0,
    y: 0,
    // Roadside dressing, decided once per segment at build time.
    tree: 0, // 0 none, 1 palm/tree, 2 lamp, 3 sign, 4 neon sign
    treeSide: 1,
    brakeBoard: 0, // 0 none, 1 left chevrons, 2 right chevrons
    gantry: false, // start/finish gantry across the road
    p1: { x: 0, y: 0, z: 0 },
    p2: { x: 0, y: 0, z: 0 },
  };
}

// Build the segment list for a track definition. `seed` fixes the
// roadside dressing so the same track always looks the same.
export function buildTrack(trackDef, seed) {
  const rng = makeRng(seed);
  const segments = [];
  let y = 0;
  for (const [length, curve, hill] of trackDef.sections) {
    const startY = y;
    const endY = startY + hill * SEG_LEN;
    for (let n = 0; n < length; n++) {
      const seg = makeSegment(segments.length);
      const t = n / length;
      seg.curve = easeInOut(0, curve, t);
      seg.y = easeInOut(startY, endY, t);
      segments.push(seg);
    }
    y = endY;
  }
  // The road must close smoothly: force the last stretch flat, then
  // ramp the elevation back to zero so the start line has no cliff:
  // the sections' hills sum to a residual, and without the ramp the
  // last segment would sit thousands of units above segment 0.
  for (let i = 0; i < 8; i++) {
    const seg = segments[segments.length - 1 - i];
    seg.curve = easeIn(seg.curve, 0, i / 8);
    seg.y = easeIn(seg.y, y, i / 8);
  }
  const endY = y;
  const total = segments.length;
  for (const seg of segments) seg.y -= endY * (seg.index / total);
  // World positions, cumulative along the road.
  let z = 0;
  for (const seg of segments) {
    seg.p1.z = z;
    seg.p2.z = z + SEG_LEN;
    seg.p1.y = seg.y;
    seg.p2.y = seg.y;
    z += SEG_LEN;
  }
  // Start/finish gantry on segment 0.
  segments[0].gantry = true;
  // Brake boards before sharp corners, roadside trees/signs elsewhere.
  for (let i = 0; i < total; i++) {
    const seg = segments[i];
    const ahead = segments[(i + BRAKE_BOARD_LEAD) % total];
    if (Math.abs(ahead.curve) >= SHARP_CURVE && seg.brakeBoard === 0) {
      seg.brakeBoard = ahead.curve > 0 ? 1 : 2;
    }
    if (seg.brakeBoard === 0 && i % 3 === 0 && chance(rng, 0.55)) {
      seg.tree = chance(rng, 0.3) ? 2 : 1;
      seg.treeSide = chance(rng, 0.5) ? -1 : 1;
    }
    if (seg.tree === 0 && i % 11 === 0 && chance(rng, 0.6)) {
      seg.tree = trackDef.id === 'harbour' ? 4 : 3;
      seg.treeSide = chance(rng, 0.5) ? -1 : 1;
    }
  }
  return { segments, length: total * SEG_LEN, count: total };
}

// Top-down outline of the track for the minimap: integrate the curve
// into a heading and walk it. x and z are normalised separately so
// the shape fills the minimap instead of collapsing to a line.
export function trackOutline(track) {
  const pts = [];
  let heading = 0;
  let x = 0;
  let z = 0;
  for (const seg of track.segments) {
    heading += seg.curve * 0.004;
    x += Math.sin(heading) * SEG_LEN;
    z += Math.cos(heading) * SEG_LEN;
    pts.push([x, z]);
  }
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [px, pz] of pts) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  }
  const spanX = Math.max(maxX - minX, 1);
  const spanZ = Math.max(maxZ - minZ, 1);
  return pts.map(([px, pz]) => [
    (px - (minX + maxX) / 2) / spanX * 2,
    (pz - (minZ + maxZ) / 2) / spanZ * 2,
  ]);
}

// The curve a few segments ahead, for AI braking and the autopilot.
export function curveAhead(track, segmentIndex, look) {
  let worst = 0;
  for (let i = 1; i <= look; i++) {
    const c = track.segments[(segmentIndex + i) % track.count].curve;
    if (Math.abs(c) > Math.abs(worst)) worst = c;
  }
  return worst;
}

// Segment index for a distance along the track (wraps).
export function segmentAt(track, distance) {
  const d = ((distance % track.length) + track.length) % track.length;
  return Math.floor(d / SEG_LEN) % track.count;
}
