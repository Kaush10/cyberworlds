import { DEG, rng, v3, type Vec3 } from '../../sim/world/space';
import { LEAN_NOW, onRing, TILT_NOW } from './ring';
import laid from './shards.json';

/**
 * World I's glass that a player can touch, as data: the level panes that hold the rain, the fallen shards and the
 * sheets of the bays. Each says where it is, how large, how it is turned and where its edges are. Nothing of how it
 * looks is here; `lakes.ts`, `shards.ts` and `bays.ts` draw from it.
 */

/** Half the depth of a pane with its frame, and how high the iron curb stands on its low side, metres. */
export const HALF = 16.4;
export const CURB = 1.25;
/** Water stands this far up the curb. */
const FILL = 1.025;
/** The highest water reaches up a pane from its middle. */
const BRIM = 15.6;

/**
 * A pane that swung level by its own weight and filled with rain. It rides the ring: its middle is (x, s, n) in ring
 * space, its long side runs along x, and `slope` is how far off level it lies now, its north edge the higher.
 */
export interface Lake {
  id: string;
  x0: number;
  x1: number;
  s: number;
  n: number;
  slope: number;
  /** The glass ends broken at x1 (east) or x0 (west), and the water runs out there. */
  torn: 'east' | 'west' | null;
  /** The slat of the lens it takes the place of. */
  slat: string | null;
}

/** Off level, degrees: five rows up the plane, the two bays west of M+900. */
const BLOCK: Record<number, [number, number]> = { 466: [3.39, 1.69], 498: [4.21, 4.11], 530: [3.86, 2.26], 562: [1.71, 1.92], 594: [4.25, 4.56] };
/** The last panes of the broken rows: row, x from, x to, the mullion each hangs from. */
const TORN: readonly [number, number, number, number][] = [
  [658, 303, 360, 300], [690, 3, 92, 0], [722, 3, 107, 0], [754, -297, -220, -300], [786, -597, -416, -600], [850, -597, -510, -600],
  [882, -597, -357, -600], [914, -597, -401, -600], [978, -297, -240, -300], [1010, -297, -230, -300], [1042, -297, -186, -300],
  [1106, 3, 72, 0], [1138, 3, 137, 0], [1202, 3, 245, 0], [1234, 3, 234, 0], [1298, 303, 530, 300], [1394, 909, 1084, 900],
];

function lakes(): Lake[] {
  const out: Lake[] = [];
  for (const [row, slopes] of Object.entries(BLOCK))
    slopes.forEach((slope, i) => {
      const x0 = 303 + 300 * i;
      out.push({ id: `lake-${row}-${x0}`, x0, x1: x0 + 294, s: Number(row), n: 0, slope: slope * DEG, torn: null, slat: `slat-${row}-c${x0 - 3}` });
    });
  const r = rng(21);
  for (const [row, x0, x1, post] of TORN) out.push({ id: `lake-${row}-${x0}`, x0, x1, s: row, n: 0, slope: (1.6 + 3 * r()) * DEG, torn: 'east', slat: `slat-${row}-c${post}` });
  // Where the run up the rib comes over the tear's lower lip: one pane between the stump of M+1200 and the rim.
  const at = v3(0, 400.35, -459.6);
  const c = Math.cos(LEAN_NOW);
  const k = Math.sin(LEAN_NOW);
  out.push({ id: 'landing', x0: 1262, x1: 1399, s: at.y * c - at.z * k, n: at.y * k + at.z * c, slope: 2 * DEG, torn: 'west', slat: null });
  return out;
}
export const LAKES: readonly Lake[] = lakes();

/** A point over a lake at the present lean: at x, `t` metres north of its middle, `up` metres above the glass. */
export function onLake(l: Lake, x: number, t: number, up = 0): Vec3 {
  const c = onRing(x, l.s, l.n);
  return v3(x, c.y + t * Math.sin(l.slope) + up, c.z - t * Math.cos(l.slope));
}
/** Height of a lake's water over the sea. */
export const waterOf = (l: Lake): number => onLake(l, 0, -HALF).y + FILL;
/** How far north of the middle its water reaches: past this the glass is dry. */
export const shoreOf = (l: Lake): number => Math.min(-HALF + FILL / Math.sin(l.slope), BRIM);

/** A thread of rain off a lake's low curb at x, `wide` metres across, down 20.6 m onto the next. */
export interface Rain {
  from: Lake;
  x: number;
  wide: number;
}
/** The two the way up the stair goes by: from row to the row under it. They are wide, and hang against the sunset. */
export const CLIMBS = [{ row: 562, x: 738, wide: 4.2 }, { row: 594, x: 700, wide: 4.2 }] as const;
export const RAINS: readonly Rain[] = (() => {
  const r = rng(77);
  const out: Rain[] = LAKES.flatMap((from) => Array.from({ length: Math.floor(r() * 3.4) }, () => ({ from, x: from.x0 + 12 + r() * (from.x1 - from.x0 - 40), wide: 0.7 + 2.6 * r() })));
  for (const { row, x, wide } of CLIMBS) out.push({ from: LAKES.find((l) => l.s === row && l.x0 < x && l.x1 > x)!, x, wide });
  return out;
})();

/** A flat surface to stand on or strike: a box in the world, turned about x, then z, then y, as the plan's solids are. */
export interface Surface {
  id: string;
  at: Vec3;
  size: Vec3;
  rot: Vec3;
  /** The corners of the pane's upper face, in order round it. */
  edge: Vec3[];
}

/** The lakes' glass as surfaces. A body on one stands on the water where `waterOf` is over the glass. */
export const lakeSurfaces = (): Surface[] =>
  LAKES.map((l) => {
    const mid = (l.x0 + l.x1) / 2;
    return {
      id: l.id,
      at: onLake(l, mid, 0, -0.25),
      size: v3(l.x1 - l.x0, 0.5, HALF * 2),
      rot: v3(l.slope, 0, 0),
      edge: [onLake(l, l.x0, -HALF), onLake(l, l.x1, -HALF), onLake(l, l.x1, HALF), onLake(l, l.x0, HALF)],
    };
  });

/** A piece of the fallen lens. `foot` is the middle of its lower edge; the outline runs along `along` and up `up`. */
export interface Shard {
  foot: Vec3;
  along: Vec3;
  up: Vec3;
  /** Toward the side it faces. */
  face: Vec3;
  /** Its outline, metres along and up from the foot. */
  outline: [number, number][];
  /** It stands in an iron shoe. */
  shod: boolean;
  /** Which sky it holds, 0 ember to 1 green, and how high the stars run in it. */
  sky: [number, number];
}

/** Each row of shards.json: foot east, north and up; heading, lean and roll in degrees; shod; sky; outline. */
type Row = [number, number, number, number, number, number, number, number, number, number[]];

export const SHARDS: readonly Shard[] = (laid as Row[]).map(([x, y, z, heading, lean, roll, shod, hue, river, flat]) => {
  const [ch, sh] = [Math.cos(-heading * DEG), Math.sin(-heading * DEG)];
  const [cl, sl] = [Math.cos(lean * DEG), Math.sin(lean * DEG)];
  const [cr, sr] = [Math.cos(roll * DEG), Math.sin(roll * DEG)];
  // Rolled in its own plane, leaned back, then turned to its heading; east, north, up becomes x, y, -z.
  const turn = (a: number, b: number, c: number): Vec3 => {
    const [x1, z1] = [a * cr + c * sr, -a * sr + c * cr];
    const [y2, z2] = [b * cl - z1 * sl, b * sl + z1 * cl];
    return v3(x1 * ch - y2 * sh, z2, -(x1 * sh + y2 * ch));
  };
  const outline = Array.from({ length: flat.length / 2 }, (_, i): [number, number] => [flat[2 * i]!, flat[2 * i + 1]!]);
  return { foot: v3(x, z, -y), along: turn(1, 0, 0), up: turn(0, 0, 1), face: turn(0, 1, 0), outline, shod: shod === 1, sky: [hue, river] };
});

/** The rows of the lens that stand on edge east of M+900, and how far each is turned out of the lens: a street of glass. */
export const BAYS = { x0: 903, x1: 1197, sheets: 5, half: 14, rows: [498, 530, 562, 594], turned: [78, 90, 90, 96] } as const;
/** The two sheets that stand true to each other: rows 530 and 562, from x to x. */
export const TRUE_SHEET = { x0: 961.8, x1: 1020.6 } as const;
/** The tilt a bay's sheets have in ring space when they stand as `turned` says; a slat's angle in the plan. */
export const bayAngle = (i: number): number => (90 - BAYS.turned[i]!) * DEG;
export const LEVEL = -TILT_NOW;
