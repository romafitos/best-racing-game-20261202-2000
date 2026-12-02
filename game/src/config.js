// DUSK GRAND TOUR — every tuning number and palette in one place.
// One job: constants. Nothing here draws, moves or listens.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const SEG_LEN = 200; // world units per road segment
export const RUMBLE = 3; // segments per rumble-strip band
export const LANES = 3;
export const ROAD_HALF = 2100; // half road width in world units
export const CAM_HEIGHT = 1080; // camera height above the road
export const CAM_DEPTH = 0.84; // 1 / tan(fov/2)
export const DRAW_DIST = 170; // segments drawn ahead
export const PLAYER_Z = CAM_HEIGHT * CAM_DEPTH;
export const STEP = 1 / 60; // fixed simulation step (seconds)
export const MAX_SPEED = SEG_LEN / STEP; // world units per second at full tilt
export const TOP_KMH = 320; // speedometer ceiling
export const ACCEL = MAX_SPEED / 5.2; // seconds 0 -> top
export const BRAKE = -MAX_SPEED / 1.6;
export const DECEL = -MAX_SPEED / 6.5; // lift-off drag
export const OFFROAD_DECEL = -MAX_SPEED / 1.9;
export const OFFROAD_LIMIT = MAX_SPEED / 4.2; // fastest you can go on the shoulder
export const CENTRIFUGAL = 0.32; // curve shove on the player
export const LAPS = 3;
export const RIVALS = 7;
export const DRIFT_MIN_SPEED = MAX_SPEED * 0.42;

// Palettes, one per track. Sky is a top->horizon gradient, ground the
// off-road fill, road the asphalt, fog tints far segments.
export const PALETTES = {
  dusk: {
    skyTop: '#2b1e5e', skyMid: '#c94f2e', skyLow: '#ffb347',
    sun: '#ffd98a', sunCore: '#fff3c4',
    ground: '#123a4a', groundAlt: '#0f3240', // teal sea
    sand: '#c98a4b', sandAlt: '#bb7f42', // headland strip
    road: '#3a3a44', roadAlt: '#36363f',
    rumbleA: '#e8e4da', rumbleB: '#c0392b',
    lane: '#e8e4da', fog: '#e8906a',
    hill: '#4a2a6e', mountain: '#3a2058',
  },
  ridge: {
    skyTop: '#3a2a6e', skyMid: '#8a4a8e', skyLow: '#e8a06a',
    sun: '#ffd9a0', sunCore: '#fff3c4',
    ground: '#2e4a2e', groundAlt: '#294327', // pine slopes
    sand: '#6a5a4a', sandAlt: '#5f5142', // rock
    road: '#3c3c40', roadAlt: '#38383c',
    rumbleA: '#e8e4da', rumbleB: '#d8d3c8',
    lane: '#f0ead8', fog: '#b08aa8',
    hill: '#5a3a6e', mountain: '#46306e',
  },
  neon: {
    skyTop: '#070716', skyMid: '#141436', skyLow: '#2a1a4a',
    sun: '#ff5a8a', sunCore: '#ffb0c8', // low moon glow
    ground: '#101024', groundAlt: '#0d0d1f', // night city blocks
    sand: '#1e1e38', sandAlt: '#1a1a30',
    road: '#23232e', roadAlt: '#20202b',
    rumbleA: '#d8d3c8', rumbleB: '#ff2e88',
    lane: '#ffe14d', fog: '#1a1a3a',
    hill: '#14142e', mountain: '#0f0f26',
  },
};

// The three cars: silhouette + colour + handling, all different.
export const CARS = [
  {
    id: 'vesper', name: 'VESPER GT', shape: 'wedge',
    body: '#e8392e', dark: '#8f130c', glass: '#1c2733',
    topSpeed: 1.0, grip: 1.0, accel: 1.0, desc: 'BALANCED',
  },
  {
    id: 'comet', name: 'COMET ROADSTER', shape: 'open',
    body: '#f2b705', dark: '#9a7400', glass: '#20242e',
    topSpeed: 1.07, grip: 0.86, accel: 0.97, desc: 'TOP SPEED',
  },
  {
    id: 'terrier', name: 'TERRIER HATCH', shape: 'hatch',
    body: '#2e86de', dark: '#144a86', glass: '#1c2733',
    topSpeed: 0.93, grip: 1.14, accel: 1.05, desc: 'GRIP',
  },
];

// The three tracks: name, palette, shape summary, sections.
// A section is [segments, curve, hill]: curve bends the road,
// hill lifts (+) or drops (-) the road end over the section.
export const TRACKS = [
  {
    id: 'coast', name: 'SUNSET COAST', pal: 'dusk',
    tag: 'COASTAL HIGHWAY', desc: 'Long sweepers, one hairpin, sea on the left',
    sections: [
      [50, 0, 0], [60, 2, 12], [40, 0, -6], [50, -3, 0], [30, 0, 18],
      [60, 4, 0], [40, 0, -12], [35, -6, 0], [25, 0, 8], [55, 3, 0],
      [45, 0, -8], [60, -2, 14], [40, 0, 0], [50, 5, 0], [30, 0, -10],
    ],
  },
  {
    id: 'ridge', name: 'RIDGE PASS', pal: 'ridge',
    tag: 'MOUNTAIN PASS', desc: 'Tight hairpins and blind crests',
    sections: [
      [40, 0, 10], [30, 5, 8], [25, -6, -6], [35, 0, 16], [30, 6, 0],
      [25, -5, -10], [40, 0, 6], [30, -6, 12], [25, 5, 0], [35, 0, -14],
      [30, 6, 6], [25, -6, 0], [40, 0, 10], [30, 4, -8], [35, 0, 0],
    ],
  },
  {
    id: 'harbour', name: 'NEON HARBOUR', pal: 'neon',
    tag: 'NIGHT CITY', desc: 'Rain, neon and a harbour straight',
    sections: [
      [55, 0, 0], [45, 3, 4], [40, 0, -4], [50, -4, 0], [35, 0, 6],
      [45, 5, 0], [40, 0, -6], [30, -5, 4], [50, 0, 0], [45, 2, -4],
      [35, -3, 6], [55, 0, 0], [40, 4, 0], [30, 0, -6], [45, 0, 0],
    ],
  },
];

// Rivals: name, colour, shape, base pace (fraction of player top speed).
export const RIVAL_DEFS = [
  { name: 'MARA', body: '#7c3aed', dark: '#3f1a86', shape: 'wedge', pace: 0.985 },
  { name: 'JUNO', body: '#10b981', dark: '#065f46', shape: 'hatch', pace: 0.975 },
  { name: 'KAI', body: '#f97316', dark: '#7c2d12', shape: 'open', pace: 0.99 },
  { name: 'SABLE', body: '#e5e7eb', dark: '#6b7280', shape: 'wedge', pace: 0.965 },
  { name: 'ORIN', body: '#ec4899', dark: '#831843', shape: 'hatch', pace: 0.97 },
  { name: 'DUSK', body: '#06b6d4', dark: '#155e75', shape: 'open', pace: 0.98 },
  { name: 'REX', body: '#a3e635', dark: '#3f6212', shape: 'wedge', pace: 0.96 },
];

// Brake boards stand this far (segments) before a sharp corner.
export const BRAKE_BOARD_LEAD = 14;
// A corner is "sharp" at this |curve| and above.
export const SHARP_CURVE = 4.5;
