import type { Gate, Stream } from '../sim/flow';
import { vec } from '../sim/math';
import { movingColliders, placeColliders, type Colliders, type Placement } from '../sim/solids';
import arch from './colliders/r1-observatory-arch.json';
import astrolabe from './colliders/r1-sunken-astrolabe.json';
import bridge from './colliders/r1-wayfinder-bridge.json';
import gate from './colliders/meridian-gate.json';
import obelisks from './colliders/r1-tide-obelisks.json';
import spireStone from './colliders/r1-thermal-spire.json';
import { cliffSolids } from './cliffs';
import { RELAY_CORE } from './relay';
import { shore, type Islet, type Landform, type Stack } from './terrain';
import type { Planting, RealmDefinition, Structure } from './types';

const at = (x: number, z: number, y = 0, yaw = 0, scale = 1): Placement => ({ x, y, z, yaw, scale });
/** A sculpted structure's stone, still and moving, where it stands. */
const stone = (colliders: unknown, where: Placement) => {
  const moving = movingColliders(colliders as Colliders, where);
  return { solids: placeColliders(colliders as Colliders, where), ...(moving && { moving }) };
};

const ARCH = at(0, 560);
const CROWN = at(0, 560, 214);
const TIDE = at(-430, 210, 1.2);
const CHORD = at(470, -120, 1.2, 0.35);
const GATE = at(0, -760);

const ISLETS: readonly Islet[] = [
  { x: TIDE.x, z: TIDE.z, radius: 34, peak: 0.15, beach: 14, plaza: { radius: 12.5, level: 1.55, stairs: 0.25 } },
  { x: CHORD.x, z: CHORD.z, radius: 30, peak: 0.15, beach: 12, plaza: { radius: 12, level: 1.55, stairs: 3.07 } },
  { x: -640, z: 520, radius: 150, peak: 30, headland: 2.46, quay: -0.75 },
  { x: -300, z: 470, radius: 46, peak: 5 },
  { x: 590, z: 470, radius: 135, peak: 26, headland: 0.67 },
  { x: 330, z: 610, radius: 52, peak: 7, quay: -2.99 },
  { x: -590, z: -270, radius: 170, peak: 38, headland: -2.71 },
  { x: -250, z: -470, radius: 74, peak: 11, quay: -0.35 },
  { x: 250, z: -500, radius: 88, peak: 15, quay: 3.1 },
  { x: 700, z: -430, radius: 160, peak: 34, headland: -0.55 },
  { x: 205, z: 210, radius: 38, peak: 3.5 },
  { x: -185, z: 150, radius: 30, peak: 2.4 },
  { x: 800, z: 110, radius: 96, peak: 18, headland: 0.14 },
  { x: -840, z: 110, radius: 110, peak: 20, headland: 3.0 },
  { x: -150, z: 830, radius: 44, peak: 5 },
  { x: 190, z: 905, radius: 58, peak: 8, quay: -2.6 },
  { x: -330, z: -870, radius: 120, peak: 24, headland: -1.93 },
  { x: 370, z: -920, radius: 105, peak: 20, headland: -1.19 },
  // Behind the start: a sandbar combed long by the wind, a drowned terrace, and a line of isles that points back at the arch.
  { x: -150, z: 1110, radius: 13, peak: 0.25, beach: 9, stretch: 4, heading: 0.64 },
  { x: 40, z: 1060, radius: 30, peak: 0.3, beach: 10, drowned: 3.4, plaza: { radius: 16, level: 1.3, stairs: -1.9 } },
  { x: 250, z: 1045, radius: 21, peak: 5 },
  { x: 318, z: 1150, radius: 15, peak: 3.2 },
  { x: 372, z: 1245, radius: 10, peak: 2 },
  { x: 410, z: 1330, radius: 7, peak: 1.2 },
];

/** Sea stacks stand off the headlands, away from every lane. */
const STACKS: readonly Stack[] = [
  { x: -840, z: -372, radius: 9, height: 24 },
  { x: -812, z: -420, radius: 6, height: 15 },
  { x: 752, z: 598, radius: 8, height: 19 },
  { x: 910, z: -560, radius: 10, height: 27 },
  { x: 880, z: -608, radius: 5.5, height: 12 },
  { x: -396, z: -1046, radius: 8, height: 20 },
  { x: 1000, z: 140, radius: 7, height: 16 },
];

/**
 * Open sea runs to the horizon round most of the circle, and toward the sun. To the north east stand a table
 * mountain and a broken needle, behind them a range of hills and, palest, a far range; the long low cape
 * closes the east. Far beyond the gate stands the ghost of another colossal ruin.
 */
const HORIZON: readonly Landform[] = [
  { kind: 'range', path: [{ x: 2620, z: -260 }, { x: 2520, z: 660 }, { x: 2560, z: 1640 }, { x: 2400, z: 2520 }, { x: 1700, z: 2860 }], width: 250, height: 74, cliff: 42 },
  { kind: 'mesa', x: 1900, z: -2820, radius: 380, height: 230 },
  { kind: 'needle', x: 1040, z: -4170, radius: 78, height: 360, broken: 0.4 },
  { kind: 'needle', x: 1250, z: -3960, radius: 42, height: 170, broken: 2.6 },
  { kind: 'range', path: [{ x: 4140, z: -1500 }, { x: 4580, z: 400 }, { x: 4330, z: 2300 }], width: 600, height: 260, cliff: 50 },
  { kind: 'range', path: [{ x: 4630, z: -5520 }, { x: 6530, z: -3470 }, { x: 7560, z: -800 }], width: 900, height: 430, cliff: 0 },
  { kind: 'ruin', x: -2390, z: -6580, size: 250, height: 520, yaw: 0.4 },
];

/**
 * Behind the start: a drowned colonnade walks toward the arch across its sunken terrace, and a lone pine holds the sandbar.
 * Each column is sunk to put the still sea at the waterline its model was weathered for.
 */
const LAGOON: readonly Planting[] = [
  { node: 'column_capital', x: 50.1, z: 1072.4, yaw: 0.4, scale: 1.7, sink: 0.78 },
  { node: 'column', x: 39.6, z: 1076.0, yaw: 2.3, scale: 1.7, sink: 2.32 },
  { node: 'column_leaning', x: 47.6, z: 1065.3, yaw: -1.9, scale: 1.6, sink: 2.93 },
  { node: 'column_fallen', x: 37.2, z: 1068.9, yaw: -0.1, scale: 1.7, sink: 0.2 },
  { node: 'column_tall', x: 45.2, z: 1058.2, yaw: -0.8, scale: 1.7, sink: 0.45 },
  { node: 'column_stump', x: 34.8, z: 1061.8, yaw: 1.2, scale: 1.7, sink: 4.53 },
  { node: 'column_fallen', x: 42.8, z: 1051.1, yaw: 1.7, scale: 1.7, sink: 0.9 },
  { node: 'column', x: 32.4, z: 1054.7, yaw: -2.6, scale: 1.7, sink: 2.32 },
  { node: 'column_stump', x: 40.4, z: 1044.0, yaw: 2.9, scale: 1.7, sink: 4.53 },
  { node: 'column_capital', x: 29.9, z: 1047.6, yaw: 1.0, scale: 1.6, sink: 0.3 },
  { node: 'tree_a', x: -142, z: 1114, yaw: 2.2, scale: 1.7 },
];

/** Currents stop short of the relays, so a skiff that has just woken one rests in calm water and can watch. */
const STREAMS: readonly Stream[] = [
  {
    id: 'harbour',
    medium: 'water',
    path: [vec(0, 0, 830), vec(-12, 0, 560), vec(-50, 0, 425), vec(-122, 0, 368), vec(-235, 0, 358), vec(-330, 0, 284), vec(-364, 0, 256)],
    radius: 24,
    push: 17,
    opens: 'always',
  },
  {
    id: 'crossing',
    medium: 'water',
    path: [vec(-380, 0, 150), vec(-280, 0, 42), vec(-196, 0, -44), vec(-104, 0, -72), vec(0, 0, -58), vec(112, 0, -78), vec(216, 0, -124), vec(330, 0, -112), vec(396, 0, -115)],
    radius: 26,
    push: 20,
    opens: 0,
  },
  {
    id: 'return',
    medium: 'water',
    path: [vec(516, 0, -14), vec(486, 0, 52), vec(424, 0, 150), vec(320, 0, 290), vec(212, 0, 372)],
    radius: 26,
    push: 20,
    opens: 1,
  },
  {
    id: 'skyway',
    medium: 'sky',
    path: [vec(0, 232, 520), vec(-14, 218, 350), vec(-96, 190, 190), vec(-172, 152, 24), vec(-138, 116, -150), vec(-34, 90, -300), vec(6, 72, -480), vec(0, 57, -700), vec(0, 60, -900)],
    radius: 34,
    push: 26,
    opens: 2,
  },
];

const TERRAIN = shore({
  islets: ISLETS,
  stacks: STACKS,
  lanes: STREAMS.filter((s) => s.medium === 'water').map((s) => ({ path: s.path, radius: s.radius })),
  floor: {
    inner: -16,
    outer: -52,
    from: 760,
    to: 1250,
    silt: [
      ...[[-92, 418, 5.8], [-196, 452, 4.9], [-232, 282, 7.4], [-338, 338, 5.8], [-372, 168, 4.9], [-500, 268, 7.4], [-478, 122, 5.8]],
      ...[[-150, -640, 7.4], [150, -640, 7.4], [-120, -540, 5.8], [120, -540, 5.8], [168, 398, 9], [-255, 640, 7], [-330, -250, 10], [250, -300, 8]],
    ].map(([x, z, radius]) => ({ x: x!, z: z!, radius: radius! })),
  },
  wind: { x: 0.8, z: 0.6 },
  horizon: HORIZON,
});

/**
 * After the crossing: a wide climbing wheel out beyond the gate, home past its eastern shoulder with the low sun behind,
 * between the east spire and the astrolabe's turning rings, then down onto the water to rest facing the arch.
 */
const HOMEWARD = [
  vec(20, 66, -860), vec(90, 80, -935), vec(185, 86, -950), vec(255, 84, -880), vec(275, 80, -760), vec(250, 76, -600),
  vec(215, 70, -450), vec(205, 62, -300), vec(215, 48, -140), vec(215, 30, 0), vec(195, 10, 70), vec(160, 0.4, 110),
  vec(138, 0.4, 165), vec(108, 0.4, 270),
];

const CONDUITS: readonly Placement[] = [at(330, -40, -0.6, 0.4, 0.34), at(560, 20, -0.6, 1.9, 0.34), at(585, -235, -0.6, 3.1, 0.34)];

const obelisk = (id: string, node: 'a' | 'b' | 'c', x: number, z: number, yaw: number, wakes: Gate = 0, y = 0): Structure => {
  const where = at(x, z, y, yaw);
  return { id, model: 'r1-tide-obelisks', node: `obelisk_${node}`, at: where, solids: placeColliders(obelisks as unknown as Colliders, where, `obelisk_${node}`), wakes };
};

const spire = (id: string, x: number, z: number, scale: number, wakes: Gate): Structure => {
  const where = at(x, z, 0, id.length, scale);
  return { id, model: 'r1-thermal-spire', at: where, ...stone(spireStone, where), wakes };
};

export const glassMeridian: RealmDefinition = {
  id: 'glass-meridian',
  spawn: { x: 0, z: 930, yaw: 0 },
  bounds: { soft: 1080, hard: 1420 },
  sea: {
    feltLength: 24,
    calm: 0.16,
    shelter: { x: 0, z: 100, inner: 520, outer: 1050 },
    waves: [
      { heading: 0.5, length: 92, amplitude: 1.15, steepness: 0.7 },
      { heading: 0.95, length: 61, amplitude: 0.72, steepness: 0.75 },
      { heading: 0.12, length: 37, amplitude: 0.42, steepness: 0.7 },
      { heading: 1.5, length: 25, amplitude: 0.24, steepness: 0.65 },
      { heading: -0.4, length: 15.5, amplitude: 0.16, steepness: 0.6 },
      { heading: 2.1, length: 9.7, amplitude: 0.1, steepness: 0.5 },
      { heading: 0.7, length: 6.1, amplitude: 0.06, steepness: 0.45 },
      { heading: -1.1, length: 3.9, amplitude: 0.035, steepness: 0.4 },
    ],
  },
  ground: TERRAIN.ground,
  paint: TERRAIN.paint,
  islets: ISLETS.slice(2),
  flora: {
    model: 'r1-islet-flora',
    placed: LAGOON,
    finds: ['find_shrine', 'find_gear', 'find_bell', 'find_lens'],
    scatter: [
      { node: 'tree_a', perIslet: 7, low: 3, high: 60, scale: [0.75, 1.35] },
      { node: 'tree_b', perIslet: 6, low: 2.4, high: 80, scale: [0.7, 1.3] },
      { node: 'shrub', perIslet: 16, low: 1.6, high: 90, scale: [0.7, 1.5] },
      { node: 'rock_a', perIslet: 4, low: -3, high: 0.8, scale: [0.25, 0.75] },
      { node: 'rock_b', perIslet: 4, low: -2.5, high: 1.5, scale: [0.25, 0.7] },
      { node: 'rock_c', perIslet: 4, low: -6, high: 40, scale: [0.2, 0.6] },
      { node: 'ruin_a', perIslet: 1, low: -1.5, high: 9, scale: [0.8, 1.2] },
      { node: 'ruin_b', perIslet: 1, low: -2, high: 5, scale: [0.8, 1.3] },
    ],
  },
  sun: vec(-0.672, 0.292, -0.68),
  structures: [
    { id: 'arch', model: 'r1-observatory-arch', at: ARCH, ...stone(arch, ARCH), wakes: 2 },
    {
      id: 'astrolabe',
      model: 'r1-sunken-astrolabe',
      at: at(0, 0),
      ...stone(astrolabe, at(0, 0)),
      wakes: 0,
      clip: 'awaken',
      clipSeconds: 14,
    },
    { id: 'bridge', model: 'r1-wayfinder-bridge', at: CHORD_BRIDGE(), ...stone(bridge, CHORD_BRIDGE()), wakes: 1 },
    { id: 'gate', model: 'meridian-gate', at: GATE, ...stone(gate, GATE), wakes: 'all', clip: 'open', clipSeconds: 9 },
    obelisk('tide-1', 'b', -92, 418, 0.3),
    obelisk('tide-2', 'c', -196, 452, 1.2),
    obelisk('tide-3', 'a', -232, 282, 0.7),
    obelisk('tide-4', 'b', -338, 338, 2.2),
    // It stands between the tide relay and the astrolabe that relay raises, so it has sunk until the eye passes over it.
    obelisk('tide-5', 'c', -372, 168, 1.7, 0, -25),
    obelisk('tide-6', 'a', -500, 268, 0.2),
    obelisk('tide-7', 'b', -478, 122, 2.9),
    obelisk('north-1', 'a', -150, -640, 0.4, 'all'),
    obelisk('north-2', 'a', 150, -640, 1.1, 'all'),
    obelisk('north-3', 'b', -120, -540, 2.4, 'all'),
    obelisk('north-4', 'b', 120, -540, 0.9, 'all'),
    spire('spire-south', 168, 398, 1, 'always'),
    spire('spire-west', -255, 640, 0.8, 'always'),
    spire('spire-north', -330, -250, 1.1, 1),
    spire('spire-east', 250, -300, 0.9, 1),
  ],
  cliffs: cliffSolids(TERRAIN.ground, [
    ...ISLETS.map((i) => ({ x: i.x, z: i.z, reach: i.radius * 1.3 })),
    ...STACKS.map((s) => ({ x: s.x, z: s.z, reach: s.radius * 1.8 + 4 })),
  ]),
  relays: [
    {
      id: 'tide',
      at: TIDE,
      core: RELAY_CORE,
      conduits: [],
      reveal: vec(0, 135, 0),
      revealSeconds: 17,
      echo: {
        title: 'The Tide Ledger',
        lines: ['We timed the harbour by the moon', 'until the moon came late.', 'After that we timed the moon.'],
      },
    },
    {
      id: 'chord',
      at: CHORD,
      core: RELAY_CORE,
      conduits: CONDUITS,
      reveal: vec(250, 120, -300),
      revealSeconds: 12,
      echo: {
        title: 'Half a Bridge',
        lines: ['Both shores were built to meet at noon.', 'The east crew came. They waited a year,', 'and lit the beacon every night of it.'],
      },
    },
    {
      id: 'sky',
      at: CROWN,
      core: RELAY_CORE,
      conduits: [],
      reveal: vec(-120, 130, -60),
      revealSeconds: 12,
      echo: {
        title: 'What the Arch Was For',
        lines: ['It never held anything up.', 'We built it so that anyone coming home', 'would know which way home was.'],
      },
    },
  ],
  gate: { at: GATE, centre: 56, radius: 60, homeward: HOMEWARD },
  streams: STREAMS,
  tideRay: { crossing: 'crossing', waits: { x: 246, z: -160, radius: 32 } },
  thermals: [
    { id: 'south', x: 168, z: 398, radius: 46, top: 268, lift: 27, opens: 'always' },
    { id: 'west', x: -255, z: 640, radius: 42, top: 250, lift: 24, opens: 'always' },
    { id: 'north', x: -330, z: -250, radius: 46, top: 280, lift: 28, opens: 1 },
    { id: 'east', x: 250, z: -300, radius: 42, top: 260, lift: 26, opens: 1 },
  ],
  vistas: [
    { x: 0, z: 760, radius: 320, look: vec(0, 120, 560), pull: 5, top: 250 },
    { x: 0, z: 210, radius: 190, look: vec(0, 60, 0), pull: 8 },
    { x: 330, z: 20, radius: 180, look: vec(470, 50, -120), pull: 6 },
    { x: 0, z: -520, radius: 280, look: vec(0, 60, -760), pull: 10, top: 190 },
  ],
  moods: [
    // Asleep: pewter sea and silver-teal mist, the sun a pearl behind silk, with one thin warm seam at the horizon.
    {
      zenith: [0.13, 0.25, 0.37],
      mid: [0.38, 0.51, 0.58],
      horizon: [0.74, 0.76, 0.74],
      sun: [1, 0.9, 0.78],
      sunIntensity: 1.9,
      ambient: 1.05,
      fog: 0.00115,
      fogHeight: 95,
      cloud: 0.72,
      waterDeep: [0.012, 0.06, 0.075],
      waterShallow: [0.11, 0.3, 0.3],
      exposure: 0.92,
    },
    // One relay: first light. Still misted, but the sun has warmth and weight now: gold on the stone, cool
    // shade, an apricot blush through the thinning sheet, and the sea turning from pewter to jade.
    {
      zenith: [0.11, 0.24, 0.4],
      mid: [0.36, 0.48, 0.56],
      horizon: [0.95, 0.73, 0.56],
      sun: [1, 0.76, 0.52],
      sunIntensity: 3,
      ambient: 0.95,
      fog: 0.00078,
      fogHeight: 100,
      cloud: 0.6,
      waterDeep: [0.01, 0.065, 0.085],
      waterShallow: [0.09, 0.35, 0.34],
      exposure: 0.9,
    },
    // Two relays: amber haze. The mist has turned to gold dust in the low sun, the horizon burns, the sky
    // above begins to clear toward blue and the shallows warm to turquoise.
    {
      zenith: [0.08, 0.2, 0.42],
      mid: [0.28, 0.46, 0.62],
      horizon: [1, 0.66, 0.4],
      sun: [1, 0.72, 0.46],
      sunIntensity: 3.8,
      ambient: 0.95,
      fog: 0.00058,
      fogHeight: 110,
      cloud: 0.54,
      waterDeep: [0.008, 0.07, 0.1],
      waterShallow: [0.08, 0.39, 0.39],
      exposure: 0.86,
    },
    // Awake: a low golden sun, peach horizon, deep clear zenith and turquoise shallows.
    {
      zenith: [0.05, 0.17, 0.4],
      mid: [0.24, 0.45, 0.63],
      horizon: [0.9, 0.6, 0.36],
      sun: [1, 0.74, 0.45],
      sunIntensity: 4.6,
      ambient: 0.85,
      fog: 0.00036,
      fogHeight: 120,
      cloud: 0.5,
      waterDeep: [0.006, 0.075, 0.11],
      waterShallow: [0.07, 0.42, 0.42],
      exposure: 0.84,
    },
  ],
  score: {
    tonic: 73.42,
    mode: [0, 2, 4, 6, 7, 9, 11],
    chords: [
      [0, 2, 4, 8],
      [1, 4, 6, 8],
      [5, 7, 9, 11],
      [3, 5, 7, 9],
    ],
    chordSeconds: 12,
    tempo: 63,
  },
};

/** The torn bridge spans the relay islet, turned so both ends show from the lagoon. */
function CHORD_BRIDGE(): Placement {
  return at(CHORD.x, CHORD.z, 0, 0.95);
}
