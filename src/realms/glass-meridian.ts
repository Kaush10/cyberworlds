import type { Gate } from '../sim/flow';
import { vec } from '../sim/math';
import { placeSolid, type Placement, type Solid } from '../sim/solids';
import archSolids from './colliders/r1-observatory-arch.json';
import astrolabeSolids from './colliders/r1-sunken-astrolabe.json';
import bridgeSolids from './colliders/r1-wayfinder-bridge.json';
import gateSolids from './colliders/meridian-gate.json';
import spireSolids from './colliders/r1-thermal-spire.json';
import { RELAY_CORE } from './relay';
import { islands, type Islet } from './terrain';
import type { RealmDefinition, Structure } from './types';

const at = (x: number, z: number, y = 0, yaw = 0, scale = 1): Placement => ({ x, y, z, yaw, scale });
const solids = (list: unknown, where: Placement): Solid[] => (list as Solid[]).map((s) => placeSolid(s, where));

const ARCH = at(0, 560);
const CROWN = at(0, 560, 214);
const TIDE = at(-430, 210, 1.2);
const CHORD = at(470, -120, 1.2, 0.35);
const GATE = at(0, -760);

const ISLETS: readonly Islet[] = [
  { x: TIDE.x, z: TIDE.z, radius: 34, peak: 1.2 },
  { x: CHORD.x, z: CHORD.z, radius: 30, peak: 1.2 },
  { x: -640, z: 520, radius: 150, peak: 30 },
  { x: -300, z: 470, radius: 46, peak: 5 },
  { x: 590, z: 470, radius: 135, peak: 26 },
  { x: 330, z: 610, radius: 52, peak: 7 },
  { x: -590, z: -270, radius: 170, peak: 38 },
  { x: -250, z: -470, radius: 74, peak: 11 },
  { x: 250, z: -500, radius: 88, peak: 15 },
  { x: 700, z: -430, radius: 160, peak: 34 },
  { x: 205, z: 210, radius: 38, peak: 3.5 },
  { x: -185, z: 150, radius: 30, peak: 2.4 },
  { x: 800, z: 110, radius: 96, peak: 18 },
  { x: -840, z: 110, radius: 110, peak: 20 },
  { x: -150, z: 830, radius: 44, peak: 5 },
  { x: 190, z: 905, radius: 58, peak: 8 },
  { x: -330, z: -870, radius: 120, peak: 24 },
  { x: 370, z: -920, radius: 105, peak: 20 },
  // The mainland, beyond the homeward wind.
  { x: 1720, z: 420, radius: 620, peak: 190 },
  { x: 1500, z: -900, radius: 460, peak: 140 },
  { x: -1760, z: -160, radius: 640, peak: 210 },
  { x: -1380, z: 1080, radius: 430, peak: 120 },
  { x: -1120, z: -1420, radius: 380, peak: 130 },
  { x: 1050, z: 1480, radius: 420, peak: 110 },
];

const CONDUITS: readonly Placement[] = [at(330, -40, -0.6, 0.4, 0.34), at(560, 20, -0.6, 1.9, 0.34), at(585, -235, -0.6, 3.1, 0.34)];

const obelisk = (id: string, node: 'a' | 'b' | 'c', x: number, z: number, yaw: number, wakes: Gate = 0): Structure => {
  const where = at(x, z, 0, yaw);
  const [height, radius] = { a: [78, 7.4], b: [56, 5.8], c: [39.2, 4.9] }[node] as [number, number];
  return {
    id,
    model: 'r1-tide-obelisks',
    node: `obelisk_${node}`,
    at: where,
    solids: [placeSolid({ kind: 'capsule', a: [0, -14, 0], b: [0, height - radius, 0], r: radius }, where)],
    wakes,
  };
};

const spire = (id: string, x: number, z: number, scale: number, wakes: Gate): Structure => {
  const where = at(x, z, 0, id.length, scale);
  return { id, model: 'r1-thermal-spire', at: where, solids: solids(spireSolids, where), wakes };
};

export const glassMeridian: RealmDefinition = {
  id: 'glass-meridian',
  spawn: { x: 0, z: 800, yaw: 0 },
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
  ground: islands(ISLETS, { inner: -16, outer: -52, from: 760, to: 1250 }),
  islets: ISLETS.slice(2),
  flora: {
    model: 'r1-islet-flora',
    scatter: [
      { node: 'tree_a', perIslet: 7, low: 3, high: 60, scale: [0.75, 1.35] },
      { node: 'tree_b', perIslet: 6, low: 2.4, high: 80, scale: [0.7, 1.3] },
      { node: 'shrub', perIslet: 16, low: 1.6, high: 90, scale: [0.7, 1.5] },
      { node: 'rock_a', perIslet: 4, low: -5, high: 1.2, scale: [0.5, 1.5] },
      { node: 'rock_b', perIslet: 4, low: -4, high: 3, scale: [0.5, 1.4] },
      { node: 'rock_c', perIslet: 5, low: -6, high: 40, scale: [0.35, 1.2] },
      { node: 'ruin_a', perIslet: 1, low: -1.5, high: 9, scale: [0.8, 1.2] },
      { node: 'ruin_b', perIslet: 1, low: -2, high: 5, scale: [0.8, 1.3] },
    ],
  },
  sun: vec(-0.672, 0.292, -0.68),
  structures: [
    { id: 'arch', model: 'r1-observatory-arch', at: ARCH, solids: solids(archSolids, ARCH), wakes: 2 },
    {
      id: 'astrolabe',
      model: 'r1-sunken-astrolabe',
      at: at(0, 0),
      solids: solids(astrolabeSolids, at(0, 0)),
      wakes: 0,
      clip: 'awaken',
      clipSeconds: 14,
    },
    { id: 'bridge', model: 'r1-wayfinder-bridge', at: CHORD_BRIDGE(), solids: solids(bridgeSolids, CHORD_BRIDGE()), wakes: 1 },
    { id: 'gate', model: 'meridian-gate', at: GATE, solids: solids(gateSolids, GATE), wakes: 'all', clip: 'open', clipSeconds: 9 },
    obelisk('tide-1', 'b', -92, 418, 0.3),
    obelisk('tide-2', 'c', -196, 452, 1.2),
    obelisk('tide-3', 'a', -232, 282, 0.7),
    obelisk('tide-4', 'b', -338, 338, 2.2),
    obelisk('tide-5', 'c', -372, 168, 1.7),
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
  relays: [
    {
      id: 'tide',
      at: TIDE,
      core: RELAY_CORE,
      conduits: [],
      reveal: vec(0, 60, 0),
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
      reveal: vec(0, 90, -760),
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
      reveal: vec(0, 60, -500),
      echo: {
        title: 'What the Arch Was For',
        lines: ['It never held anything up.', 'We built it so that anyone coming home', 'would know which way home was.'],
      },
    },
  ],
  gate: { at: GATE, centre: 56, radius: 60 },
  streams: [
    {
      id: 'harbour',
      medium: 'water',
      path: [vec(0, 0, 690), vec(-20, 0, 540), vec(-100, 0, 370), vec(-235, 0, 368), vec(-350, 0, 262), vec(-396, 0, 224)],
      radius: 24,
      push: 17,
      opens: 'always',
    },
    {
      id: 'crossing',
      medium: 'water',
      path: [vec(-380, 0, 150), vec(-250, 0, 20), vec(-170, 0, -130), vec(0, 0, -190), vec(190, 0, -150), vec(330, 0, -100), vec(420, 0, -112)],
      radius: 26,
      push: 20,
      opens: 0,
    },
    {
      id: 'return',
      medium: 'water',
      path: [vec(430, 0, -60), vec(400, 0, 120), vec(300, 0, 300), vec(200, 0, 372)],
      radius: 26,
      push: 20,
      opens: 1,
    },
    {
      id: 'skyway',
      medium: 'sky',
      path: [vec(0, 232, 520), vec(0, 214, 330), vec(-30, 168, 140), vec(0, 92, 0), vec(20, 96, -200), vec(10, 78, -480), vec(0, 58, -740), vec(0, 60, -900)],
      radius: 34,
      push: 26,
      opens: 2,
    },
  ],
  thermals: [
    { id: 'south', x: 168, z: 398, radius: 46, top: 268, lift: 27, opens: 'always' },
    { id: 'west', x: -255, z: 640, radius: 42, top: 250, lift: 24, opens: 'always' },
    { id: 'north', x: -330, z: -250, radius: 46, top: 280, lift: 28, opens: 1 },
    { id: 'east', x: 250, z: -300, radius: 42, top: 260, lift: 26, opens: 1 },
  ],
  vistas: [
    { x: 0, z: 740, radius: 190, look: vec(0, 120, 560), pull: 5 },
    { x: 0, z: 210, radius: 190, look: vec(0, 60, 0), pull: 8 },
    { x: 330, z: 20, radius: 180, look: vec(470, 50, -120), pull: 6 },
    { x: 0, z: -470, radius: 240, look: vec(0, 60, -760), pull: 10 },
  ],
  dormant: {
    zenith: [0.16, 0.27, 0.36],
    mid: [0.4, 0.52, 0.58],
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
  awake: {
    zenith: [0.075, 0.23, 0.44],
    mid: [0.3, 0.53, 0.66],
    horizon: [1.05, 0.78, 0.52],
    sun: [1, 0.74, 0.45],
    sunIntensity: 4.6,
    ambient: 1,
    fog: 0.00036,
    fogHeight: 120,
    cloud: 0.5,
    waterDeep: [0.006, 0.075, 0.11],
    waterShallow: [0.07, 0.42, 0.42],
    exposure: 1,
  },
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
