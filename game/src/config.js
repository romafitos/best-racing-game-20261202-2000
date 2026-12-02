// DUSK GRAND TOUR — every tuning number and every colour lives here.

export const VIEW = { width: 1280, height: 720 };

export const STEP = 1 / 60; // fixed simulation timestep (seconds)

export const ROAD = {
  segmentLength: 200, // world units per road segment
  width: 2000, // half-width of the tarmac in world units
  rumbleLength: 3, // segments per rumble-strip colour band
  lanes: 3,
  drawDistance: 240, // segments drawn ahead of the camera
  cameraHeight: 1000,
  fieldOfView: 100, // degrees
};

export const RACE = {
  laps: 3,
  rivals: 7,
  countdownSeconds: 3, // red lights before GO
  gridGap: 7, // segments between grid rows
};

// Three cars that drive differently (top speed, grip, acceleration).
export const CARS = [
  { id: 'vesper', name: 'VESPER GT', kind: 'coupe', paint: '#e8432e', trim: '#ffd166',
    topKmh: 302, accel: 0.62, grip: 1.0, note: 'BALANCED WEDGE COUPE' },
  { id: 'comet', name: 'COMET ROADSTER', kind: 'roadster', paint: '#1fb5d6', trim: '#f7f7f2',
    topKmh: 324, accel: 0.58, grip: 0.84, note: 'FASTEST, LEAST GRIP' },
  { id: 'terrier', name: 'TERRIER HATCH', kind: 'hatch', paint: '#f2b134', trim: '#2b2d42',
    topKmh: 281, accel: 0.70, grip: 1.18, note: 'GRIPPIEST, SHORT GEARS' },
];

// Paint and names for the seven AI rivals.
export const RIVAL_PAINT = ['#7b2ff7', '#2ec27e', '#ff5fa2', '#3d7bff', '#ff8c1a', '#d7d7d7', '#00c2a8'];
export const RIVAL_NAMES = ['MARA', 'IKE', 'SOLENNE', 'BRAM', 'TOVA', 'KASPER', 'NILU'];

// Three tracks: sections of [segments, curve, hill] and a palette each.
export const TRACKS = [
  { id: 'coast', name: 'SUNSET COAST', blurb: 'LONG SWEEPERS + ONE HAIRPIN',
    sections: [
      [40, 0, 0], [70, 2.2, 10], [50, 0, -10], [60, -3.2, 0], [40, 0, 20], [80, 4.0, -20],
      [30, 0, 0], [45, -6.4, 0], [55, 0, 15], [70, -2.4, -15], [50, 3.0, 0], [60, 0, 0],
    ],
    sky: ['#2a1848', '#a63d6b', '#f68a4b', '#ffd38a'], sun: '#fff1b8',
    far: '#6a3466', near: '#3a2350', ground: ['#c8925a', '#bb8551'], sea: '#1d7f8c',
    road: ['#5a5560', '#55505b'], rumble: ['#f4f1ea', '#d63a3a'], lane: '#f4f1ea',
    prop: 'palm' },
  { id: 'ridge', name: 'RIDGE PASS', blurb: 'HAIRPINS + BLIND CRESTS',
    sections: [
      [40, 0, 0], [40, 0, 40], [35, 5.6, 0], [30, 0, -30], [35, -6.4, 20], [40, 0, 40],
      [30, 4.2, -40], [40, -3.0, 0], [30, 0, -30], [40, 6.0, 20], [40, -2.0, -20], [50, 0, 0],
    ],
    sky: ['#1b1036', '#4b2a74', '#b45b8c', '#f2a07b'], sun: '#ffe0c2',
    far: '#4a3478', near: '#2a1c48', ground: ['#3f5a3a', '#385334'], sea: null,
    road: ['#4d4a57', '#484552'], rumble: ['#f4f1ea', '#2c2c2c'], lane: '#e9e4d8',
    prop: 'pine' },
  { id: 'harbour', name: 'NEON HARBOUR', blurb: 'NIGHT CITY, WET TARMAC',
    sections: [
      [40, 0, 0], [50, -3.0, 0], [60, 0, 0], [40, 5.0, 0], [60, 0, 10], [50, -4.6, -10],
      [40, 0, 0], [50, 2.6, 0], [40, -5.6, 0], [60, 0, 0], [40, 3.6, 0], [50, 0, 0],
    ],
    sky: ['#05040f', '#120b2e', '#2b1556', '#5a1f6b'], sun: null,
    far: '#1c1240', near: '#0f0a28', ground: ['#16142a', '#121022'], sea: '#0b1a33',
    road: ['#2e2b3d', '#2a2738'], rumble: ['#ff2e88', '#20e3ff'], lane: '#ffe45e',
    prop: 'neon' },
];

export const PHYSICS = {
  maxSpeedUnits: 200 * 60, // world units per second at full speed (top car = 1.0)
  braking: 1.3, // fraction of top speed shed per second on the brakes
  coast: 0.22,
  offroadDrag: 1.1,
  offroadLimit: 0.45, // fraction of top speed allowed on the verge
  centrifugal: 0.30,
  steerRate: 2.4,
  barrier: 1.32, // |x| where the wall stops you
  scrapeLoss: 0.99, // speed kept per step while scraping the wall
  driftSpeed: 0.72, // fraction of top speed needed to kick the tail out
  driftCurve: 3.0, // curve strength needed to drift
  slipstreamGain: 0.05,
  wearPerDrift: 0.0009,
  wearPerScrape: 0.0016,
};

export const HUD_FONT = '"Arial Black", "Helvetica Neue", Arial, sans-serif';
