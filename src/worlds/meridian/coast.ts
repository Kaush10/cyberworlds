import { clamp, rng, smooth, v3, type Vec3 } from '../../sim/world/space';
import type { Shape, Solid } from '../../sim/world/types';

/**
 * The coast the observatory was built along: islands cut into terraces on their sheltered side and left as rock on the
 * weather side, the aqueducts that watered them, the dials in the shallows and the lights of the fairway. The picture
 * draws exactly what stands here, and the rules stand on it. The way in from the open sea to the tear stays clear.
 */

export interface Isle {
  x: number;
  z: number;
  /** From the middle to the water's edge, more or less, and its height, metres. */
  r: number;
  high: number;
  /** Bearing of the front: its stairs and its town look that way. Bearings here run from east toward south. */
  front: number;
  steps: number;
  seed: number;
  crown?: 'rotunda' | 'tower';
  /** Share of the sheltered side that is built on. */
  town?: number;
  /** How far the sea has risen over it, metres: a shoal shows only as pale water. */
  sunk?: number;
}

/** The way in: from where the Voyager wakes, toward the tear. */
export const WAY = { from: { x: 2488, z: 1634 }, along: { x: -0.636, z: -0.772 } };
/** `a` metres on along it, `b` to the right of it. */
export const onWay = (a: number, b: number) => ({ x: WAY.from.x + WAY.along.x * a - WAY.along.z * b, z: WAY.from.z + WAY.along.z * a + WAY.along.x * b });
/** How far along it a place lies. */
export const wayTo = (x: number, z: number) => (x - WAY.from.x) * WAY.along.x + (z - WAY.from.z) * WAY.along.z;
/** The bearing of the way in, and of the way back along it. */
const ON = Math.atan2(WAY.along.z, WAY.along.x);

export const ISLES: readonly Isle[] = [
  // Either side of the way in: the readers' isle to port, the town to starboard, and a gate isle before the ring.
  { ...onWay(735, -420), r: 172, high: 66, front: ON + 2.2, steps: 4, seed: 3, crown: 'rotunda', town: 0.55 },
  { ...onWay(1250, 745), r: 262, high: 112, front: ON - 2.4, steps: 6, seed: 11, crown: 'tower', town: 0.85 },
  { ...onWay(1960, -500), r: 118, high: 40, front: ON + 1.9, steps: 3, seed: 5, crown: 'tower', town: 0.4 },
  // Reefs that hardly break the water.
  { ...onWay(180, -215), r: 74, high: 6.5, front: 0.4, steps: 2, seed: 21 },
  { ...onWay(330, 205), r: 88, high: 8, front: 2.2, steps: 2, seed: 23 },
  { ...onWay(1420, -235), r: 66, high: 5.5, front: 1, steps: 2, seed: 25 },
  { ...onWay(-330, 330), r: 112, high: 17, front: ON, steps: 3, seed: 27 },
  { ...onWay(560, 60), r: 128, high: 4, front: 0, steps: 0, seed: 51, sunk: 6.5 },
  { ...onWay(930, -110), r: 104, high: 4, front: 1, steps: 0, seed: 53, sunk: 6 },
  { ...onWay(1290, 90), r: 118, high: 4, front: 2, steps: 0, seed: 55, sunk: 7 },
  { ...onWay(60, 60), r: 96, high: 4, front: 2, steps: 0, seed: 57, sunk: 7 },
  // Leeward, round the lagoon behind the ring.
  { x: 2330, z: -880, r: 285, high: 128, front: 2.7, steps: 6, seed: 31, crown: 'rotunda', town: 0.7 },
  { x: 640, z: -1330, r: 176, high: 70, front: -1.2, steps: 4, seed: 33, crown: 'tower', town: 0.7 },
  { x: -250, z: -610, r: 118, high: 38, front: 0.5, steps: 3, seed: 35, town: 0.5 },
  { x: -1760, z: 520, r: 270, high: 118, front: -0.5, steps: 6, seed: 37, crown: 'rotunda', town: 0.7 },
  { x: -860, z: 1420, r: 300, high: 134, front: -0.9, steps: 6, seed: 39, crown: 'tower', town: 0.75 },
  { x: -1500, z: -1240, r: 220, high: 104, front: 0.7, steps: 5, seed: 41, crown: 'rotunda', town: 0.6 },
  // Behind and beside the start, toward the open sea.
  { x: 2560, z: 2680, r: 262, high: 108, front: -1.5, steps: 5, seed: 43, crown: 'rotunda', town: 0.8 },
  { x: 3390, z: 1230, r: 236, high: 96, front: 2.8, steps: 5, seed: 45, crown: 'tower', town: 0.75 },
  { x: 1180, z: 2420, r: 150, high: 58, front: -0.6, steps: 4, seed: 47, crown: 'tower', town: 0.6 },
];

/** An aqueduct: where its first pier stands, the way it runs, pier to pier, the height its arches crown at, and which of
 * its bays still stand. */
export interface Works {
  x: number;
  z: number;
  yaw: number;
  span: number;
  high: number;
  bays: string;
}
export const WORKS: readonly Works[] = [
  { ...onWay(872, -330), yaw: 0.035 - ON, span: 108, high: 82, bays: '|||..||||' },
  { x: 2392, z: -46, yaw: 1.63, span: 104, high: 78, bays: '||.||' },
  { x: 2200, z: -640, yaw: 2.75, span: 118, high: 92, bays: '||||..|||' },
  { x: 440, z: -1290, yaw: 2.62, span: 100, high: 76, bays: '||.|||' },
  { x: -560, z: 1190, yaw: 1.25, span: 124, high: 98, bays: '|||..||' },
  { x: -1690, z: 250, yaw: 1.75, span: 116, high: 90, bays: '||||.||' },
  { x: 2740, z: 2480, yaw: 0.72, span: 112, high: 86, bays: '|||.||||' },
  { x: 3240, z: 1430, yaw: -1.95, span: 104, high: 78, bays: '||.||' },
];

export const DIALS = [
  { ...onWay(1010, 560), yaw: 0.35, radius: 68 },
  { ...onWay(1690, -300), yaw: 0.5, radius: 96 },
  { x: 100, z: -830, yaw: 0.4, radius: 52 },
  { x: -760, z: -1250, yaw: 0.1, radius: 190 },
  { x: 2960, z: 2040, yaw: 1.05, radius: 120 },
];

/** Metres under the sea past which no island reaches. */
export const SEABED = -30;
const REACH = 2.3;

const lattice = (i: number, j: number) => {
  const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
/** Smooth noise over the ground, 0 to 1. */
function rough(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z);
  const u = smooth(x - i), v = smooth(z - j);
  const a = lattice(i, j) + (lattice(i + 1, j) - lattice(i, j)) * u;
  return a + (lattice(i, j + 1) + (lattice(i + 1, j + 1) - lattice(i, j + 1)) * u - a) * v;
}

/** The water's edge on a bearing, as a share of the isle's r. */
const edge = ({ seed: s }: Isle, a: number) => 1 + 0.13 * Math.sin(2 * a + s) + 0.075 * Math.sin(3 * a + 2.1 * s) + 0.04 * Math.sin(5 * a + 1.3 * s) + 0.018 * Math.sin(9 * a + s);
/** 0 on the sheltered side, 1 where the weather comes in. */
export const wildness = (isle: Isle, a: number) => smooth((0.02 - Math.cos(a - isle.front + 0.35 * Math.sin(3 * a + isle.seed))) / 0.42);

/** The isle cut through on one bearing: from the sea bed in, how far out each knot lies (1 at the water's edge) and its
 * height. Every isle's cuts have the same knots, so a terrace is a ring of them. */
export function section(isle: Isle, a: number): { out: number[]; y: number[]; wild: number } {
  const w = wildness(isle, a);
  const s = isle.seed;
  const out = [REACH, 1.72, 1.36, 1.12, 1, 0.955];
  const y = [SEABED, -13, -5.4 - 3 * w, -1.9 - 3.4 * w, 0, 1.1 + 1.2 * w];
  let last = 0.95;
  let floor = y[5]!;
  for (let k = 0; k < isle.steps; k++) {
    const t = k / isle.steps;
    const built = 0.93 - 0.8 * t + 0.03 * Math.sin(2 * a + 1.7 * k + s) * Math.min(k, 1);
    const cliff = 0.95 - 0.36 * t ** 1.2 + 0.035 * Math.sin(5 * a + 2.3 * k + s) + 0.02 * Math.sin(11 * a + k + s);
    const foot = Math.min(built + (cliff - built) * w, last - 0.012);
    const run = 0.007 + 0.05 * w;
    const top = Math.min(3.8, isle.high * 0.5) + (isle.high - Math.min(3.8, isle.high * 0.5)) * (isle.steps > 1 ? k / (isle.steps - 1) : 1) ** 1.12;
    out.push(foot, foot - run);
    y.push(floor + 0.35 + (top - floor) * 0.1 * w, top);
    floor = top;
    last = foot - run;
  }
  out.push(0);
  y.push(isle.high + 0.4);
  if (isle.sunk) for (let k = 1; k < y.length; k++) y[k]! -= isle.sunk;
  return { out, y, wild: w };
}

const crag = (isle: Isle, x: number, z: number, out: number, wild: number) =>
  wild * smooth((1 - out) / 0.12) * smooth(out / 0.3) * ((rough(x * 0.021, z * 0.021) - 0.5) * 0.26 + (rough(x * 0.061, z * 0.061) - 0.5) * 0.12) * isle.high;

/** A point of the isle: bearing `a`, `out` of the way to the water's edge, on its ground. */
export function onIsle(isle: Isle, a: number, out: number, cut = section(isle, a)): Vec3 {
  const d = out * isle.r * edge(isle, a);
  const x = isle.x + d * Math.cos(a);
  const z = isle.z + d * Math.sin(a);
  let k = 1;
  while (k < cut.out.length - 1 && cut.out[k]! > out) k++;
  const [o0, o1] = [cut.out[k - 1]!, cut.out[k]!];
  const t = clamp((o0 - out) / Math.max(o0 - o1, 1e-6), 0, 1);
  return v3(x, cut.y[k - 1]! + (cut.y[k]! - cut.y[k - 1]!) * t + crag(isle, x, z, out, cut.wild), z);
}

const secOut = new Float64Array(32);
const secY = new Float64Array(32);

function groundOf(isle: Isle, x: number, z: number): number {
  const dx = x - isle.x, dz = z - isle.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > isle.r * REACH * 1.27) return SEABED;
  const a = Math.atan2(dz, dx);
  const out = Math.min(d / (isle.r * edge(isle, a)), REACH);
  const w = wildness(isle, a);
  const s = isle.seed;
  secOut[0] = REACH; secOut[1] = 1.72; secOut[2] = 1.36; secOut[3] = 1.12; secOut[4] = 1; secOut[5] = 0.955;
  secY[0] = SEABED; secY[1] = -13; secY[2] = -5.4 - 3 * w; secY[3] = -1.9 - 3.4 * w; secY[4] = 0; secY[5] = 1.1 + 1.2 * w;
  let len = 6;
  let last = 0.95;
  let floor = secY[5]!;
  for (let k = 0; k < isle.steps; k++) {
    const t = k / isle.steps;
    const built = 0.93 - 0.8 * t + 0.03 * Math.sin(2 * a + 1.7 * k + s) * (k < 1 ? k : 1);
    const cliff = 0.95 - 0.36 * t ** 1.2 + 0.035 * Math.sin(5 * a + 2.3 * k + s) + 0.02 * Math.sin(11 * a + k + s);
    const foot = Math.min(built + (cliff - built) * w, last - 0.012);
    const run = 0.007 + 0.05 * w;
    const baseTop = Math.min(3.8, isle.high * 0.5);
    const top = baseTop + (isle.high - baseTop) * (isle.steps > 1 ? k / (isle.steps - 1) : 1) ** 1.12;
    secOut[len] = foot; secY[len] = floor + 0.35 + (top - floor) * 0.1 * w; len++;
    secOut[len] = foot - run; secY[len] = top; len++;
    floor = top;
    last = foot - run;
  }
  secOut[len] = 0; secY[len] = isle.high + 0.4; len++;
  if (isle.sunk) for (let k = 1; k < len; k++) secY[k]! -= isle.sunk;
  let k = 1;
  while (k < len - 1 && secOut[k]! > out) k++;
  const o0 = secOut[k - 1]!, o1 = secOut[k]!;
  const t = clamp((o0 - out) / Math.max(o0 - o1, 1e-6), 0, 1);
  return secY[k - 1]! + (secY[k]! - secY[k - 1]!) * t + crag(isle, x, z, out, w);
}
/** Height of the ground, from the floor of the shallows to the top of an isle. */
export const landAt = (x: number, z: number): number => ISLES.reduce((top, isle) => Math.max(top, groundOf(isle, x, z)), SEABED);

/** The isle as a body meets it. */
function landShape(isle: Isle): Shape {
  const e = 0.6;
  return {
    at: v3(isle.x, 0, isle.z),
    radius: Math.max(isle.r * 1.3, isle.high) + 8,
    is: 'isle',
    near(p, out) {
      const y = groundOf(isle, p.x, p.z);
      const nx = groundOf(isle, p.x - e, p.z) - groundOf(isle, p.x + e, p.z);
      const ny = 2 * e;
      const nz = groundOf(isle, p.x, p.z - e) - groundOf(isle, p.x, p.z + e);
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (l > 1e-9) { out.x = nx / l; out.y = ny / l; out.z = nz / l; }
      else { out.x = 0; out.y = 1; out.z = 0; }
      return (p.y - y) * out.y;
    },
  };
}

/** A round tower with a round top. */
function drum(at: Vec3, r: number, high: number, is: string): Shape {
  const body = Math.max(high - r, 0);
  const ax = at.x, ay = at.y, az = at.z;
  return {
    at: v3(ax, ay + high / 2, az),
    radius: Math.hypot(r, high / 2) + 1,
    is,
    near(p, out) {
      const dx = p.x - ax;
      const dy = p.y - ay - clamp(p.y - ay, -8, body);
      const dz = p.z - az;
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (l > 1e-9) { out.x = dx / l; out.y = dy / l; out.z = dz / l; }
      else { out.x = 0; out.y = 1; out.z = 0; }
      return l - r;
    },
  };
}

export type Piece =
  | 'span' | 'pier' | 'impost' | 'foot' | 'ruin' | 'rotunda' | 'tower' | 'stoa' | 'house0' | 'house1' | 'house2' | 'house3'
  | 'stair' | 'lantern' | 'dial' | 'rock0' | 'rock1' | 'rock2' | 'cypress' | 'pine' | 'bush' | 'reed' | 'grass' | 'kelp' | 'tholos';

export interface Placed {
  piece: Piece;
  at: Vec3;
  yaw: number;
  size: Vec3;
}

/** What is seen, and left out, together: an isle with all that stands on it, or an aqueduct. */
export interface Site {
  at: Vec3;
  radius: number;
  isle?: Isle;
  placed: Placed[];
  /** Lit windows and lanterns. */
  lights: Vec3[];
  /** Where a broken channel lets its water go: the lip, the way it runs, how wide. */
  falls: { lip: Vec3; yaw: number; wide: number }[];
}

export const along = ({ x, z, yaw }: { x: number; z: number; yaw: number }, u: number, y: number, v = 0) =>
  v3(x + u * Math.cos(yaw) + v * Math.sin(yaw), y, z - u * Math.sin(yaw) + v * Math.cos(yaw));

/** Where each kind of house has a window on its front, in its own metres. */
const WINDOWS = [[[3.2, 4.8, 5.7], [-2.6, 12.7, 2.1]], [[-3.4, 4.5, 5.5]], [[0, 8.9, 4.7], [0, 14.3, 4.7]], [[0, 2.6, 7.3]]] as const;

const even = (s: number) => v3(s, s, s);

function build() {
  const sites: Site[] = [];
  const solids: Solid[] = [];
  const shapes: Shape[] = [];

  for (const isle of ISLES) {
    const random = rng(700 + isle.seed);
    const site: Site = { at: v3(isle.x, isle.high * 0.4, isle.z), radius: isle.r * 1.3 + (isle.crown === 'tower' ? 90 : 30), isle, placed: [], lights: [], falls: [] };
    sites.push(site);
    shapes.push(landShape(isle));
    const put = (piece: Piece, at: Vec3, yaw: number, size: Vec3 | number = 1) => site.placed.push({ piece, at, yaw, size: typeof size === 'number' ? even(size) : size });
    /** Turns a piece's front down the slope on that bearing. */
    const facing = (a: number) => Math.PI / 2 - a;
    const box = (at: Vec3, size: Vec3, yaw: number, is: string) => solids.push({ at, size, rot: v3(0, yaw, 0), is });

    const summit = onIsle(isle, isle.front, 0);
    const s = clamp(isle.r / 230, 0.62, 1.2);
    if (isle.crown === 'rotunda') {
      put('rotunda', summit, facing(isle.front), s * 1.05);
      shapes.push(drum(summit, 27 * s, 56 * s, 'rotunda'));
      site.lights.push(v3(summit.x, summit.y + 30 * s, summit.z));
    } else if (isle.crown === 'tower') {
      put('tower', summit, facing(isle.front), s);
      shapes.push(drum(summit, 13 * s, 146 * s, 'tower'));
      site.lights.push(v3(summit.x, summit.y + 107 * s, summit.z));
    }

    const cut = section(isle, isle.front);
    for (let k = 0; k < isle.steps; k++) {
      const [foot, head] = [6 + 2 * k, 7 + 2 * k];
      const inner = k < isle.steps - 1 ? cut.out[head + 1]! : 0.05;
      const rise = cut.y[head]! - cut.y[foot]!;
      if (!isle.town) continue;
      // The great stair runs up the front, terrace by terrace.
      const run = Math.min(rise * 1.5, 26);
      const at = onIsle(isle, isle.front, cut.out[foot]!);
      const c = v3(at.x + Math.cos(isle.front) * run * 0.36, cut.y[foot]! - 0.2, at.z + Math.sin(isle.front) * run * 0.36);
      put('stair', c, facing(isle.front), v3(0.9, rise / 12, run / 24));
      solids.push({ at: v3(c.x, c.y + rise / 2 - 1.2, c.z), size: v3(18, 2, Math.hypot(run, rise)), rot: v3(Math.atan2(rise, run), facing(isle.front), 0), is: 'stair' });

      const mid = (cut.out[head]! + inner) / 2;
      const ring = mid * isle.r;
      const count = Math.floor((2 * Math.PI * ring) / 15.5);
      for (let i = 0; i < count; i++) {
        const a = isle.front + ((i + 0.5) / count - 0.5) * 2 * Math.PI;
        const here = section(isle, a);
        const off = Math.abs(((i + 0.5) / count - 0.5) * 2 * Math.PI) * ring;
        const [lo, hi] = [k < isle.steps - 1 ? here.out[head + 1]! : 0.05, here.out[head]!];
        const wide = (hi - lo) * isle.r;
        const chance = random();
        if (here.wild > 0.35 || off < 15 || (k === isle.steps - 1 && isle.crown)) continue;
        const tree = () => {
          const p = onIsle(isle, a, hi - 4.2 / isle.r, here);
          put(random() < 0.74 ? 'cypress' : 'pine', v3(p.x, p.y - 0.4, p.z), random() * 6, 0.62 + random() * 0.5);
        };
        if (off < 28 || wide < 13) {
          if (wide > 7) tree();
          continue;
        }
        if (chance < isle.town * (1 - 0.5 * here.wild)) {
          const kind = k === 0 && random() < 0.35 ? 3 : Math.floor(random() * 3);
          const size = 0.86 + random() * 0.36;
          const p = onIsle(isle, a, lo + (kind === 3 ? 9.5 : 7.4) / isle.r, here);
          const yaw = facing(a) + (random() - 0.5) * 0.16;
          p.y -= 0.35;
          put(`house${kind}` as Piece, p, yaw, size);
          box(v3(p.x, p.y + [7.5, 6, 11, 4][kind]! * size, p.z), v3([13, 10.5, 12, 27][kind]! * size, [17, 13, 24, 8.4][kind]! * size, [11, 10.5, 9, 14][kind]! * size), yaw, 'house');
          for (const [u, y, v] of WINDOWS[kind]!) if (random() < 0.7) site.lights.push(along({ ...p, yaw }, u * size, p.y + y * size, v * size));
          if (wide > 24 && random() < 0.42) tree();
        } else if (chance > 0.62) tree();
      }
      // A walk under columns on the broadest terrace, to one side of the stair.
      if (k === 1) for (const side of [-1, 1]) {
        const a = isle.front + side * 52 / (cut.out[head]! * isle.r);
        const here = section(isle, a);
        const p = onIsle(isle, a, here.out[head]! - 8 / isle.r, here);
        if (here.wild > 0.2 || (here.out[head]! - here.out[head + 1]!) * isle.r < 26) continue;
        put('stoa', p, facing(a), 0.8);
        box(v3(p.x, p.y + 7.5, p.z), v3(40, 15, 10.5), facing(a), 'stoa');
      }
    }

    // Kelp in the clear water over the shoals, standing up to just under the surface.
    if (isle.sunk) {
      for (let bed = 0; bed < 5; bed++) {
        const a = random() * 2 * Math.PI, out = 0.35 + 0.75 * random();
        for (let i = 0; i < 15; i++) {
          const p = onIsle(isle, a + (12 * (random() + random() - 1)) / (isle.r * out), out + (16 * (random() + random() - 1)) / isle.r);
          if (p.y < -2.6 && p.y > -14) put('kelp', p, random() * 6.3, v3(1.3, (-p.y - 0.5) * (0.72 + 0.28 * random()), 1.3));
        }
      }
      continue;
    }

    const wild = isle.high <= 12;
    if (wild && isle.r > 70) {
      const p = onIsle(isle, isle.front + 0.9, 0.18);
      put('tholos', v3(p.x, p.y - 0.5, p.z), facing(isle.front) + 0.5);
      shapes.push(drum(p, 11.5, 12, 'ruin'));
    }

    // Scrub and leaning pines over the rock, boulders where the sea has brought it down.
    const girth = 2 * Math.PI * isle.r;
    for (let i = 0; i < girth / 13; i++) {
      const a = random() * 2 * Math.PI;
      const w = wildness(isle, a);
      const out = 0.12 + 0.8 * Math.sqrt(random());
      if (random() > 0.25 + 0.75 * w || (w < 0.6 && isle.town)) continue;
      const p = onIsle(isle, a, out);
      const flat = Math.abs(onIsle(isle, a, out - 0.02).y - p.y) < 0.02 * isle.r * 0.9;
      if (p.y < 2.5 || !flat) continue;
      if (Math.hypot(p.x - isle.x, p.z - isle.z) < 30 && wild) continue;
      if (random() < (wild ? 0.22 : 0.4)) put('pine', v3(p.x, p.y - 0.6, p.z), random() * 6.3, 0.7 + random() * 0.75);
      else put('bush', p, random() * 6.3, 0.8 + random() * 1.7);
    }
    // Dry grass wherever nobody walks, thick in some places and thin in others.
    for (let i = 0; i < girth / (wild ? 1.6 : 7); i++) {
      const a = random() * 2 * Math.PI, out = 0.9 * Math.sqrt(random());
      const p = onIsle(isle, a, out);
      if (p.y < 2 || rough(p.x * 0.05, p.z * 0.05) < 0.36 || (!wild && wildness(isle, a) < 0.7)) continue;
      put('grass', p, random() * 6.3, 0.7 + random() * 0.8);
    }
    for (let i = 0; i < girth / 22; i++) {
      const a = random() * 2 * Math.PI;
      if (random() > 0.18 + 0.82 * wildness(isle, a)) continue;
      const p = onIsle(isle, a, 0.97 + 0.2 * random() ** 2);
      const size = (1.6 + 7 * random() ** 3) * (isle.high > 12 ? 1 : 0.6);
      put(`rock${Math.floor(random() * 3)}` as Piece, v3(p.x, p.y + size * 0.1, p.z), random() * 6.3, v3(size, size * (0.8 + random() * 0.6), size));
    }
    // Reeds stand in beds along the sheltered water.
    for (let bed = 0; bed < girth / 70; bed++) {
      const a = isle.front + (random() - 0.5) * 3.6;
      const where = 0.985 + random() * 0.05;
      if (Math.abs(a - isle.front) * isle.r < 20) continue;
      for (let i = 0; i < 11; i++) {
        const p = onIsle(isle, a + ((random() - 0.5) * 24) / isle.r, where + ((random() - 0.5) * 7) / isle.r);
        if (p.y > -1.5 && p.y < 0.8) put('reed', v3(p.x, Math.max(p.y, -0.8), p.z), random() * 6.3, v3(1, 0.7 + random() * 0.6, 1));
      }
    }
    for (const p of site.placed) if (p.piece === 'rock1' && p.size.x > 5) shapes.push(drum(p.at, p.size.x * 0.75, p.size.y * 1.6, 'rock'));
  }

  for (const bank of WORKS) {
    const { yaw, span, high: h, bays } = bank;
    const k = span / 100;
    const spring = h - 46 * k;
    const stands = (i: number) => bays[i] === '|';
    const site: Site = { at: along(bank, (span * bays.length) / 2, h / 2), radius: (span * bays.length) / 2 + 40, placed: [], lights: [], falls: [] };
    sites.push(site);
    const put = (piece: Piece, u: number, y: number, size: Vec3, turned = 0) => site.placed.push({ piece, at: along(bank, u, y), yaw: yaw + turned, size });
    const box = (u: number, y: number, size: Vec3, roll = 0) => solids.push({ at: along(bank, u, y), size, rot: v3(0, yaw, roll), is: 'aqueduct' });
    for (let i = 0; i <= bays.length; i++) {
      const u = i * span;
      const [before, after] = [stands(i - 1), stands(i)];
      put('foot', u, 0, even(k));
      box(u, -1, v3(28 * k, 14, 40 * k));
      if (!before && !after) {
        const stump = (0.16 + 0.3 * lattice(i, bank.x)) * h;
        put('pier', u, stump, v3(k, stump, k));
        put('rock0', u, stump, v3(9 * k, 5 * k, 7 * k));
        box(u, stump / 2, v3(20 * k, stump, 16 * k));
        continue;
      }
      put('pier', u, spring, v3(k, spring, k));
      put('impost', u, spring, even(k));
      box(u, (h + 20 * k) / 2, v3(19 * k, h + 20 * k, 15 * k));
      for (const [gone, turned] of [[!after && i < bays.length, 0], [!before && i > 0, Math.PI]] as const) if (gone) {
        put('ruin', u, h, even(k), turned);
        site.falls.push({ lip: along(bank, u, h + 18.4 * k), yaw: yaw + turned, wide: 8.6 * k });
      }
      if (!after) continue;
      put('span', u, h, even(k));
      box(u + span / 2, h + 8 * k, v3(span, 24 * k, 15 * k));
      for (let j = 0; j < 8; j++) if (j !== 3 && j !== 4) {
        const a = ((j + 0.5) / 8) * Math.PI;
        const r = 46.5 * k;
        box(u + span / 2 + r * Math.cos(a), spring + r * Math.sin(a), v3(18 * k, 11 * k, 15 * k), a - Math.PI / 2);
      }
      site.lights.push(along(bank, u, h + 21 * k));
    }
  }

  const sea: Site = { at: v3(1600, 0, 600), radius: 2600, placed: [], lights: [], falls: [] };
  sites.push(sea);
  for (const dial of DIALS) {
    const { radius: r, yaw } = dial;
    sea.placed.push({ piece: 'dial', at: v3(dial.x, 0, dial.z), yaw, size: even(r / 100) });
    for (let k = 0; k < 20; k++) {
      const a = ((k + 0.5) / 20) * (Math.PI + 0.2) - 0.1;
      solids.push({ at: along(dial, Math.cos(a) * r, r * Math.sin(a)), size: v3(r * 0.17, r * 0.15, r * 0.1), rot: v3(0, yaw, a - Math.PI / 2), is: 'dial' });
    }
  }
  // Lights in pairs down the fairway, closing on the ring.
  for (let a = 120; a < 1880; a += 220) for (const side of [-1, 1]) {
    const { x, z } = onWay(a, side * (104 - a * 0.026) - 14);
    const at = v3(x, 0, z);
    sea.placed.push({ piece: 'lantern', at, yaw: a, size: even(1.15) });
    sea.lights.push(v3(x, 20.8, z));
  }
  return { sites, solids, shapes };
}

export const COAST = build();
