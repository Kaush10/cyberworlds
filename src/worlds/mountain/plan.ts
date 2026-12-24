import type { Wind } from '../../sim/world/airs';
import { add, clamp, dist, dot, norm, scale, sub, v3, type Vec3 } from '../../sim/world/space';
import type { Ear, Line, Part, Place, RunLine, Shape, WorldPlan } from '../../sim/world/types';
import { FLOOR, gapAt, type Rock, SEAMS } from './rock';
import { drumShape, mountainShape, soleAt, stumpShape } from './solids';

/**
 * World V, the Crystalline Conduit, as data: the mountain and its stump as the picture's own grid of heights, the drums
 * between them, and the lines a body runs along, laid on that. Nothing of how it looks. North is -z. The lake is y = 0,
 * the slit's floor FLOOR over it, and the mountain moves only up and down: it turns about a line so far off that a turn
 * is a lift.
 */

export const MOUNTAIN = 'mountain';
export const STUMP = 'stump';
const AXIS = 1e7;
/** The turn that lifts the mountain by `m` metres. */
export const lifted = (m: number): number => m / AXIS;
/** The middle of the stump, the recipes' x east and y north. */
const MIDDLE = { x: -50, y: 0 };
/** How far out from stone a line runs. */
const CLEAR = 5;
/** Metres the mountain rises once every river is given to the drums: the east comes clear of the stump. */
export const RISE = 50;
/** Where the light runs through the slit once it is open, west to east: north of it and south of it no drum stands. */
export const LANE = { z: 80, y: FLOOR + 8 } as const;

/**
 * A smooth line through a few points, one about every `step` metres; its corners eased round over `soft` points either
 * side, and stood off the stones given; then only as many points as keep its bends.
 */
export function through(points: readonly Vec3[], step = 6, off?: readonly Shape[], soft = 0): Vec3[] {
  const at = (i: number) => points[clamp(i, 0, points.length - 1)]!;
  const out: Vec3[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const n = Math.max(1, Math.round(dist(b, c) / step));
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      // Catmull-Rom, with its pull halved where the points lie unevenly, so it never overshoots a short leg.
      const k = Math.min(1, (2 * dist(b, c)) / Math.max(dist(a, b) + dist(c, d), 1e-3));
      const m1 = scale(sub(c, a), 0.5 * k), m2 = scale(sub(d, b), 0.5 * k);
      out.push(add(add(scale(b, 2 * t3 - 3 * t2 + 1), scale(m1, t3 - 2 * t2 + t)), add(scale(c, 3 * t2 - 2 * t3), scale(m2, t3 - t2))));
    }
  }
  out.push(at(points.length - 1));
  let eased = out;
  for (let pass = 0; pass < (soft ? 3 : 0); pass++)
    eased = eased.map((p, i) => {
      const a = Math.max(0, i - soft), b = Math.min(eased.length - 1, i + soft), n = Math.min(i - a, b - i);
      if (n === 0) return p;
      let sum = v3();
      for (let j = i - n; j <= i + n; j++) sum = add(sum, eased[j]!);
      return scale(sum, 1 / (2 * n + 1));
    });
  return thin(off ? standOff(eased, off) : eased);
}

/** Nearest any of the stones comes to a point, and the way out from it. */
function nearest(shapes: readonly Shape[], p: Vec3, way: Vec3): number {
  let best = Infinity;
  const n = v3();
  for (const s of shapes) {
    const d = s.near(p, n);
    if (d < best) (best = d), Object.assign(way, n);
  }
  return best;
}

/** Points pushed out from the stone till they stand CLEAR off it, eased between pushes so a stepped face leaves no kinks. */
function standOff(points: readonly Vec3[], shapes: readonly Shape[]): Vec3[] {
  const n = v3();
  let pts = [...points];
  for (let round = 0; round < 4; round++) {
    pts = pts.map((p) => {
      for (let k = 0; k < 8; k++) {
        const d = nearest(shapes, p, n);
        if (d >= CLEAR) break;
        p = add(p, scale(n, CLEAR - d + 0.25));
      }
      return p;
    });
    if (round < 3) pts = pts.map((p, i) => (i === 0 || i === pts.length - 1 ? p : scale(add(add(pts[i - 1]!, pts[i + 1]!), scale(p, 2)), 0.25)));
  }
  return pts;
}

/** Straight, one point in 60 m; bending, one for each turn of 0.04 radians. */
function thin(out: readonly Vec3[]): Vec3[] {
  const kept = [out[0]!];
  let turned = 0, gone = 0;
  for (let i = 1; i < out.length - 1; i++) {
    const [a, b, c] = [out[i - 1]!, out[i]!, out[i + 1]!];
    turned += Math.acos(clamp(dot(norm(sub(b, a)), norm(sub(c, b))), -1, 1));
    gone += dist(a, b);
    if (turned < 0.04 && gone < 60) continue;
    kept.push(b);
    turned = gone = 0;
  }
  kept.push(out.at(-1)!);
  return kept;
}

/** The way out from the stone at each point, squared to the line and eased along it. */
function ups(points: readonly Vec3[], out: (p: Vec3) => Vec3): Vec3[] {
  const raw = points.map(out);
  return points.map((_, i) => {
    const t = norm(sub(points[Math.min(points.length - 1, i + 1)]!, points[Math.max(0, i - 1)]!));
    const o = norm(raw.slice(Math.max(0, i - 2), i + 3).reduce((s, q) => add(s, q), v3()));
    return norm(sub(o, scale(t, dot(o, t))));
  });
}

/** Way out from whichever of the stones is nearer. */
const outOf = (shapes: readonly Shape[]) => (p: Vec3): Vec3 => {
  const way = v3(0, 1, 0);
  nearest(shapes, p, way);
  return way;
};

const world = (r: number, t: number, y: number): Vec3 => v3(MIDDLE.x + Math.cos(t) * r, y, -(MIDDLE.y + Math.sin(t) * r));

/**
 * A climb: off the lake, up the stump's torn face between its columns, and over the rim onto the floor, where it stops.
 * The face's outline at each height is read off the grid along three lines a few metres apart, and the climb keeps outside all three.
 */
function climb(rock: Rock, t: number, n: number, stump: Shape): RunLine {
  const [x0, y0, dx, nx, ny] = rock.info.grid;
  const at = (r: number, side: number): number => {
    const x = MIDDLE.x + Math.cos(t) * r - Math.sin(t) * side, y = MIDDLE.y + Math.sin(t) * r + Math.cos(t) * side;
    const i = Math.round((x - x0) / dx), j = Math.round((y - y0) / dx);
    if (i < 0 || j < 0 || i >= nx || j >= ny) return -999;
    const h = rock.stump[j * nx + i]!;
    return Number.isNaN(h) ? 0 : h;
  };
  /** The farthest out the face stands at height h. */
  const reach = (h: number) => {
    let most = 0;
    for (const side of [-7, 0, 7]) for (let r = 400; r < 2900; r += 2) if (at(r, side) >= h) most = Math.max(most, r);
    return most;
  };
  const rim = reach(-1);
  const foot = reach(-190) + CLEAR;
  const pts: Vec3[] = [world(foot + 110, t, 1.6), world(foot + 55, t, 1.8), world(foot + 22, t, 6), world(foot + 7, t, 17)];
  for (let h = -176; h <= -8; h += 12) pts.push(world(reach(h) + CLEAR + 1, t, FLOOR + h));
  pts.push(world(rim + 2, t, FLOOR + 3), world(rim - 14, t, FLOOR + 3), world(rim - 45, t, FLOOR + 2.6), world(rim - 80, t, FLOOR + 2.6));
  const points = through(pts, 6, [stump]);
  return { id: `climb-${n}`, part: STUMP, points, width: 18, stop: true, up: ups(points, outOf([stump])), sway: points.map((p) => (p.y < 8 || p.y > FLOOR ? 3 : 7)), sight: v3(MIDDLE.x, 400, 0) };
}

/**
 * One water, as two rides. On the mountain, from a few metres out past the brink of its torn edge up its slope to the
 * spring, where it slows and stops. Then from the brink down through the air, the gap and the stump's face, to run out
 * over the lake. Both ends are met level, as a body comes to them; the drop between belongs to the second ride alone.
 */
function fall(rock: Rock, i: number, shapes: { mountain: Shape; stump: Shape }): RunLine[] {
  const pts = rock.info.falls[i]!.pts;
  const lip = pts.findIndex((p) => p[3]! < 1);
  const place = (p: number[]) => v3(p[0]!, FLOOR + p[3]! * gapAt(p[0]!, 0) + p[2]! + CLEAR, -p[1]!);
  const flat = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
  // The brink: back up the water from the lip till the ground above it is no steeper than one in one.
  let brink = lip - 1;
  while (brink > 6 && pts[brink - 6]![2]! - pts[brink]![2]! > flat(pts[brink - 6]!, pts[brink]!)) brink--;
  const top = place(pts[brink]!);
  // Out from the stump's middle: the torn faces stand square to it, and lean out as they go down.
  const out = norm(v3(pts[lip]![0]! - MIDDLE.x, 0, MIDDLE.y - pts[lip]![1]!));
  const every = (from: number, to: number, n: number) => pts.slice(from, to).filter((_, k, a) => k % n === 0 || k === a.length - 1).map(place);
  const stone = [shapes.mountain, shapes.stump];
  // Room round a point: from the stone as it is, and from the mountain lifted as high as it goes.
  const room = (p: Vec3) => Math.min(nearest(stone, p, v3()), shapes.mountain.near(add(p, v3(0, -RISE, 0)), v3()));
  const march = (p: Vec3, clear: number) => {
    for (let k = 0; k < 80 && room(p) < clear; k++) p = add(p, scale(out, 2));
    return p;
  };
  // The rides meet past the brink, as far out as the face would stand there were the mountain lifted.
  const over = march(add(top, scale(out, 8)), CLEAR);
  // At the spring it lifts off the slope, so whoever runs up past its end is thrown out into the air, clear of the stone.
  const first = place(pts[0]!);
  const spring = add(first, add(scale(norm(sub(first, place(pts[6]!))), 30), scale(outOf([shapes.mountain])(first), 14)));
  const high = through([spring, ...every(0, brink + 1, 9), over], 8, [shapes.mountain], 3).reverse();
  // Down the faces, far enough out in front of the water to bend over the brink without a jolt, to a few metres over
  // the lake, then out across it.
  const down = every(brink + 2, pts.length, 4)
    .filter((p) => p.y > 30)
    .map((p) => march(p, 18));
  const foot = down.at(-1) ?? over;
  const lake = [[18, 9], [44, 3], [80, 2], [130, 1.8]].map(([m, y]) => add(v3(foot.x, y!, foot.z), scale(out, m!)));
  const low = through([over, ...down, ...lake], 6, stone, 3);
  // As wide as the water, but narrow at the brink where one ride hands over to the other, so neither pulls a body across.
  const wide = (p: number[]) => clamp(p[4]! * 0.35, 3, 22);
  const sway = (line: Vec3[], from: number, to: number) => {
    let gone = 0;
    const along = line.map((p, k) => (gone += k ? dist(p, line[k - 1]!) : 0));
    return line.map((_, k) => {
      const w = wide(pts[Math.round(from + ((to - from) * k) / Math.max(line.length - 1, 1))]!);
      return 1 + (w - 1) * clamp(along[k]! / 80, 0, 1);
    });
  };
  const sight = v3(MIDDLE.x, 300, 0);
  return [
    { id: `fall-${i}-high`, part: MOUNTAIN, points: high, width: 18, stop: true, up: ups(high, (p) => norm(add(outOf([shapes.mountain])(p), v3(0, 3 * clamp(1 - dist(p, over) / 60, 0, 1), 0)))), sway: sway(high, brink, 0), sight },
    { id: `fall-${i}-low`, part: STUMP, points: low, width: 18, up: ups(low, () => norm(add(out, v3(0, 1, 0)))), sway: sway(low, brink, pts.length - 1), sight },
  ];
}

/** Round a drum and up it, in its thread: from a man's height off the floor to well under the roof. */
export const PITCH = 24;
function thread(rock: Rock, j: number): RunLine {
  const [x, y, r] = rock.info.jacks[j]!;
  const R = r + CLEAR + 1;
  const turns = (gapAt(x, 0) - 26) / PITCH;
  const points: Vec3[] = [];
  const up: Vec3[] = [];
  for (let a = 0; a <= turns * Math.PI * 2; a += 0.12) {
    points.push(v3(x + Math.cos(a) * R, FLOOR + 6 + (a / (Math.PI * 2)) * PITCH, -(y + Math.sin(a) * R)));
    up.push(v3(Math.cos(a), 0, -Math.sin(a)));
  }
  return { id: `thread-${j}`, part: STUMP, points, width: 14, up, sway: points.map(() => 2.5), hub: points.map(() => 0), sight: v3(x, FLOOR + 30, -y) };
}

/** The air that climbs the mountain's west flank, off the lake by the west lip to the summit, a hundred metres over the stone. */
function flank(rock: Rock, mountain: Shape): Wind {
  const [px, py] = rock.info.peak;
  const from = { x: -2420, y: 60 };
  const points: Wind['points'] = [{ at: v3(from.x, 40, -from.y), speed: 26, reach: 70 }];
  for (let k = 1; k <= 12; k++) {
    const s = k / 12;
    const x = from.x + (px! - from.x) * s, y = from.y + (py! - from.y) * s;
    // The stone under it, felt for from above.
    let h = 2400;
    while (h > 0 && mountain.near(v3(x, h, -y), v3()) > 2) h -= Math.max(mountain.near(v3(x, h, -y), v3()), 2);
    points.push({ at: v3(x, Math.max(h, soleAt(x)) + 100 + 40 * s, -y), speed: 26 + 4 * s, reach: 70 });
  }
  return { id: 'flank', points };
}

export interface MountainPlan extends WorldPlan {
  rock: Rock;
  /** The drum the people turn first, and where its ear is. */
  crown: number;
  /** Where the Voyager is carried in from, over the salt, and where the hands take it: out from the foot of the first climb. */
  comes: { from: Vec3; to: Vec3 };
  climb: string;
}

const WORDS: Line[] = [
  { id: 'instructions', text: 'Instructions: find out what holds it up. Record what was tried.' },
  { id: 'gap', text: 'A mountain, cut off at the knees and lifted. There are lamps under it.' },
  { id: 'slit', text: 'A roof four kilometres wide, and people living under all of it.' },
  { id: 'lent', text: 'It came down a metre while I watched. They marked the floor.' },
  { id: 'people', text: 'I tapped the floor. Forty lamps went up, to see who it was.' },
  { id: 'sluice', text: 'They catch a river at the lip and pour it into a drum.' },
  { id: 'up', text: 'It went up. Two thousand metres of stone, and seven rivers with it.' },
  { id: 'dry', text: 'Under the lip the falls are threads. The lake is not filling.' },
  { id: 'through', text: 'The light went all the way through. They had never seen the east.' },
  { id: 'chose', text: 'Recorded: they chose to hold it up. It cost them the rivers.' },
];

/** Which drum stands nearest a point, recipes' axes. */
const nearestDrum = (rock: Rock, x: number, y: number) =>
  rock.info.jacks.reduce((best, j, k) => (Math.hypot(j[0] - x, j[1] - y) < Math.hypot(rock.info.jacks[best]![0] - x, rock.info.jacks[best]![1] - y) ? k : best), 0);

export function buildMountain(rock: Rock): MountainPlan {
  const mountain = mountainShape(rock);
  const stump = stumpShape(rock);
  const { jacks, falls } = rock.info;
  const drums = jacks.map(([x, y, r]) => drumShape(x, y, r));
  const parts: Part[] = [
    { id: STUMP, solids: [], shapes: [stump, ...drums] },
    { id: MOUNTAIN, pivot: { at: v3(0, 0, -AXIS), axis: v3(-1, 0, 0) }, angle: 0, solids: [], shapes: [mountain] },
  ];
  // Climbs every so far round, wherever the gap at the rim gives room to stand and no water comes down.
  const lips = falls.map((f) => {
    const p = f.pts[f.pts.findIndex((q) => q[3]! < 1)]!;
    return Math.atan2(p[1]! - MIDDLE.y, p[0]! - MIDDLE.x);
  });
  const bearings = Array.from({ length: SEAMS }, (_, k) => Math.PI - (k * Math.PI * 2) / SEAMS).filter((t) => lips.every((l) => Math.abs(Math.atan2(Math.sin(t - l), Math.cos(t - l))) > 0.1) && gapAt(MIDDLE.x + Math.cos(t) * 2000, 0) > 12);
  const crown = nearestDrum(rock, -1120, 50);
  // Threads up the drums of the western half, where the roof is high enough to be worth climbing to.
  const threaded = jacks.map((_, k) => k).filter((k) => gapAt(jacks[k]![0], 0) > 60 && (k === crown || k % 3 === 0));
  const lines: RunLine[] = [
    ...bearings.map((t, n) => climb(rock, t, n, stump)),
    ...falls.flatMap((_, i) => fall(rock, i, { mountain, stump })),
    ...threaded.map((k) => thread(rock, k)),
  ];
  const [cx, cy] = jacks[crown]!;
  const lip6 = falls[6]!.pts[falls[6]!.pts.findIndex((q) => q[3]! < 1)]!;
  // The sluice stands just inside the rim where the westmost water comes over.
  const inward = norm(v3(MIDDLE.x - lip6[0]!, 0, lip6[1]! - MIDDLE.y));
  const sluice = add(v3(lip6[0]!, FLOOR + 3, -lip6[1]!), scale(inward, 70));
  const ears: Ear[] = [
    { id: 'sluice', part: STUMP, at: sluice, job: 'sluice', hold: 90, tone: 233 },
    { id: 'crown', part: STUMP, at: v3(cx, FLOOR + 6, -cy + 31), job: 'crown', hold: 120, latchSeconds: 8, tone: 117 },
  ];
  const places: Place[] = [{ id: 'slit', at: v3(MIDDLE.x, FLOOR + 60, 0), half: v3(2100, 62, 1750) }];
  // The first climb is the one that faces the way the Voyager comes in, from the south-west.
  const first = bearings.reduce((a, b) => (Math.abs(b + 2.55) < Math.abs(a + 2.55) ? b : a));
  const climbed = lines[bearings.indexOf(first)]!;
  const [p0, p1] = climbed.points as [Vec3, Vec3];
  const out = norm(v3(p0.x - p1.x, 0, p0.z - p1.z));
  const to = add(v3(p0.x, 1.5, p0.z), scale(out, 160));
  const from = add(to, add(scale(out, 2700), v3(-out.z * 500, 10, out.x * 500)));
  return {
    id: 'mountain',
    rock,
    crown,
    comes: { from, to },
    climb: climbed.id,
    parts,
    links: [{ a: STUMP, b: MOUNTAIN, metres: 0 }],
    lines,
    ears,
    places,
    seats: [],
    words: WORDS,
    start: { at: from, yaw: Math.atan2(-(to.x - from.x), -(to.z - from.z)), mode: 'air' },
    winds: [flank(rock, mountain)],
    bound: { at: v3(MIDDLE.x, 0, 0), radius: 6500 },
    sun: norm(v3(-0.88, -0.07, 0.47)),
  };
}

/** How the light from the west would run through the open slit and out of its east mouth, toward the last world. */
export const beamAt = (s: number): Vec3 => v3(-2400 + s, LANE.y, LANE.z);
