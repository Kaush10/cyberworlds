import { add, cross, dist, dot, eulerOf, norm, qEuler, scale, sub, v3, type Vec3 } from '../../sim/world/space';
import type { Part, Place, Shape, Solid, WorldPlan } from '../../sim/world/types';
import { NECK, swingAxis } from './motion';
import places from './places.json';
import { disc, engine, type Hull, type Hung, LEVEL, limb, town } from './shapes';

/**
 * World III as data: what is solid, and what listens. places.json is written from the files the
 * picture is drawn from, so what is felt and what is seen are one shape.
 */

type Kind = 'G' | 'M' | 'S' | 'C';
const isKind = (k: string): k is Kind => k === 'G' || k === 'M' || k === 'S' || k === 'C';
/** D is a great town whose lights are out. */
const kindOf = (k: string): Kind => (isKind(k) ? k : 'G');
const four = (a: readonly (string | number)[], from: number): [number, number, number, number] => [Number(a[from]), Number(a[from + 1]), Number(a[from + 2]), Number(a[from + 3])];
const hull = (k: Kind): Hull => ({ ...places.kinds[k], off: Uint8Array.from(atob(places.kinds[k].off), (c) => c.charCodeAt(0)) });

const engineWay = (x: number, y: number, z: number): Vec3 => v3(x, z, -y);
/** Everything of the city itself; the towns hang from it, each a part of its own. */
export const CITY = 'city';
export const LOT = 'lot';
/** What stops the engine. */
export const STOP = 'stop';
export const townPart = (n: number): string => `town-${n}`;
export interface HeldTown {
  n: number;
  kind: Kind;
  size: number;
  mouth: Vec3;
  /** Its own length, and the way its back looks. */
  L: number;
  out: Vec3;
}

/** The two edges and the middle of a flat walk, as boxes one can stand on. */
function floors(points: readonly Vec3[], half: number, is: string): Solid[] {
  return points.slice(1).map((b, i) => {
    const a = points[i]!, along = norm(sub(b, a)), side = norm(cross(along, v3(0, 1, 0))), up = cross(side, along);
    return { is, at: add(scale(add(a, b), 0.5), scale(up, -1.2)), size: v3(half * 2, 2.4, dist(a, b) + 0.6), rot: eulerOf(side, up, scale(along, -1)) };
  });
}

/** Where the sixth thread comes down, in the design's axes. The people of its crown let go of every town it held. */
const SIXTH = [-1500, -7300] as const;
const bare = (x: number, y: number, z: number): Vec3 => engine(SIXTH[0] + x, SIXTH[1] + y, z);
export const BARE = 'bare';
export const bareTop = bare(0, 0, 4600);
/** What is left of that crown: five stumps side by side at the thread, each bent out and down to its open mouth. From its place, metres, and how thick. */
const STUMPS: readonly (readonly (readonly [x: number, y: number, z: number, r: number])[])[] = [
  [[0, 0, 4775, 31], [37, -5, 4668, 28], [79, -4, 4594, 30], [130, -1, 4552, 30], [190, 0, 4511, 28], [250, 0, 4490, 22], [310, 0, 4467, 21], [370, 0, 4450, 20], [460, 0, 4436, 19], [550, 0, 4420, 17], [620, 0, 4413, 16]],
  [[0, 0, 4775, 32], [-16, 17, 4670, 29], [-43, 34, 4596, 27], [-92, 59, 4536, 27], [-144, 89, 4492, 23], [-201, 124, 4462, 23], [-260, 159, 4442, 21], [-310, 189, 4431, 19], [-359, 217, 4425, 18]],
  [[0, 0, 4775, 36], [2, -18, 4672, 29], [4, -45, 4585, 28], [15, -95, 4507, 25], [27, -153, 4461, 22], [37, -208, 4441, 20], [46, -251, 4435, 20]],
  [[0, 0, 4775, 34], [13, 8, 4673, 30], [30, 30, 4571, 27], [49, 57, 4495, 25], [75, 90, 4454, 22], [105, 130, 4440, 18]],
  [[0, 0, 4775, 30], [-15, 5, 4664, 31], [-35, -2, 4557, 27], [-62, -7, 4477, 23], [-109, -17, 4443, 20]],
];
/** Where the city's heart lets its vapour go. */
export const HEART = engine(0, 0, 2680);

export function buildZenith() {
  const hulls: Record<Kind, Hull> = { G: hull('G'), M: hull('M'), S: hull('S'), C: hull('C') };
  const arms = places.arms.map(({ at }) => at.map((p) => ({ at: engine(p[0]!, p[1]!, p[2]!), r: p[3]! })));
  const limbs = arms.map((a) => limb(a, 'arm'));
  const collar = (h: Hung, size: number): Shape => {
    const wide = 104 * size;
    return limb([{ at: engine(h.x, h.y, h.z + 40 * size), r: wide }, { at: engine(h.x, h.y, h.z - 60 * size), r: wide }, { at: engine(h.x, h.y, h.z - NECK * size), r: 92 * size }], 'mouth');
  };

  const empties = places.empty.map((e) => {
    const axis = v3(e[3]!, e[5]!, -e[4]!), at = engine(e[0]!, e[1]!, e[2]!), r = e[6]!;
    return limb([{ at: add(at, scale(axis, 0.3 * r)), r: 0.95 * r }, { at: add(at, scale(axis, -0.9 * r)), r: 0.8 * r }], 'open mouth');
  });

  const walks = places.walks.map((w) => ({ id: w.id, half: w.half, points: w.at.map((p) => engine(p[0]!, p[1]!, p[2]!)) }));

  const held: HeldTown[] = [];
  const parts: Part[] = [];

  places.held.forEach((row, n) => {
    const kind = kindOf(String(row[0])), H = hulls[kind], [x, y, z, turn] = four(row, 1), size = (0.4 * H.A) / 94, h = { x, y, z, turn };
    const own = [town(H, { ...h, z: z - NECK * size }), collar(h, size)], part = townPart(n), mouth = engine(x, y, z);
    held.push({ n, kind, size, mouth, L: H.L, out: v3(Math.cos(turn), 0, -Math.sin(turn)) });
    parts.push({ id: part, parent: CITY, pivot: { at: mouth, axis: swingAxis(n) }, angle: 0, solids: [], shapes: own });
  });

  // The town of the lot hangs at the empty great mouth nearest to where the design has it fall.
  const lotAt = v3(places.lot[3]!, places.lot[7]!, 0), flat = (e: readonly number[]) => Math.hypot(e[0]! - lotAt.x, e[1]! - lotAt.y);
  const mouths = places.empty.filter((e) => e[6]! > 90), own = mouths.reduce((a, b) => (flat(a) < flat(b) ? a : b));
  empties.splice(places.empty.indexOf(own), 1);
  const lot: Hung = { x: own[0]!, y: own[1]!, z: own[2]!, turn: Math.atan2(own[1]!, own[0]!) }, body = [town(hulls.G, { ...lot, z: lot.z - NECK }), collar(lot, 1)];
  const lotMouth = engine(lot.x, lot.y, lot.z);
  // How it lies some seconds into its fall, turned from how it hung, as the design has it.
  const column = (k: number) => engineWay(places.lot[k]!, places.lot[4 + k]!, places.lot[8 + k]!), c = Math.cos(lot.turn), s = Math.sin(lot.turn);
  const hung = [engineWay(c, s, 0), engineWay(-s, c, 0), engineWay(0, 0, 1)], lies = [column(0), column(1), column(2)];
  const turned = (v: Vec3) => lies.reduce((sum, l, k) => add(sum, scale(l, dot(hung[k]!, v))), v3());
  const lotLeans = qEuler(eulerOf(turned(v3(1, 0, 0)), turned(v3(0, 1, 0)), turned(v3(0, 0, 1))));
  parts.push({ id: LOT, parent: CITY, pivot: { at: lotMouth, axis: swingAxis(places.held.length) }, angle: 0, solids: [], shapes: body });

  const stumps = STUMPS.map((at) => limb(at.map(([x, y, z, r]) => ({ at: bare(x, y, z), r })), 'stump'));
  parts.push({ id: BARE, solids: [], shapes: stumps });

  // Eight lamps go up the stone before it, one for each second a call is held.
  const row = Array.from({ length: 8 }, (_, i) => {
    const z = 4572 + 24 * i, k = STUMPS[0]!.findIndex((p) => p[2] <= z), a = STUMPS[0]![k - 1]!, b = STUMPS[0]![k]!, t = (a[2] - z) / (a[2] - b[2]);
    return bare(a[0] + (b[0] - a[0]) * t + (a[3] + (b[3] - a[3]) * t) * 1.08, a[1] + (b[1] - a[1]) * t, z);
  });

  const thread = limb([{ at: engine(0, 0, 4680), r: 62 }, { at: engine(0, 0, 5150), r: 60 }, { at: engine(0, 0, 5550), r: 34 }, { at: engine(0, 0, 5900), r: 18 }, { at: engine(0, 0, 9000), r: 17 }], 'thread');
  const terrace = ([x, y, z, turn]: number[], r: number, back: number) => ({ at: engine(x!, y!, z!), turn: turn!, shape: disc(engine(x!, y!, z!), r, 4.5, { way: v3(-Math.cos(turn!), 0, Math.sin(turn!)), at: back }) });
  const terraces = { great: terrace(places.terraces.great, 17.4, 12.6), cost: terrace(places.terraces.cost, 26.5, 11) };
  parts.unshift(
    { id: CITY, solids: walks.flatMap((w) => floors(w.points, w.half, 'walk')), shapes: [...limbs, ...empties, thread, terraces.great.shape, terraces.cost.shape] },
  );

  const around: Place[] = [
    { id: 'terrace', part: CITY, at: add(terraces.cost.at, v3(0, 20, 0)), half: v3(90, 60, 90) },
    { id: 'city', at: engine(0, 0, 4200), half: v3(3600, 1700, 3600) },
    { id: 'sixth', at: bare(0, 0, 4500), half: v3(1000, 700, 1000) },
  ];
  const az = (-62 * Math.PI) / 180, el = (4.5 * Math.PI) / 180;
  const plan = {
    id: 'zenith',
    parts,
    ears: [
      { id: STOP, part: BARE, at: bare(66, -4, 4650), job: 'stop', reach: 420, latchSeconds: 8, tone: 174.61 },
    ],
    places: around,
    words: WORDS,
    // The sun on the cloud floor sends the air up between the towns.
    thermals: [
      { at: v3(300, 4600, 6900), radius: 250, high: 1100, rises: 30 },
      { at: v3(-1000, 6850, 5900), radius: 270, high: 1200, rises: 30 },
      { at: v3(-900, 8000, 4300), radius: 260, high: 1300, rises: 32 },
    ],
    start: { at: engine(700, -7400, 2100), yaw: 0.06, mode: 'air', pace: 70 },
    bound: { at: engine(0, -3600, 0), radius: 8300 },
    floor: LEVEL + 60,
    pace: 1.7,
    sun: v3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)),
  } satisfies WorldPlan;
  return { ...plan, held, row, thread: engine(0, 0, 6260), terraces, lotMouth, lotLeans, lotOut: v3(Math.cos(lot.turn), 0, -Math.sin(lot.turn)) };
}
export type ZenithPlan = ReturnType<typeof buildZenith>;

export const WORDS = [
  { id: 'instructions', text: 'A city hangs here. Find what holds it.' },
  { id: 'floor', text: 'Cloud, made by an engine. It has not been switched off in nine hundred years.' },
  { id: 'five', text: 'Five cities, each on one thread. One thread holds nothing.' },
  { id: 'lot', text: 'They let one go so the others weigh less. They draw lots for it.' },
  { id: 'gone', text: 'Forty thousand lamps, still lit. Nobody up here looks down.' },
  { id: 'sixth', text: 'The sixth let all of theirs go. They left the stop here.' },
  { id: 'below', text: 'Seventy-four towns, standing. Their lamps are lit. There are boats between them.' },
  { id: 'chose', text: 'Recorded: they chose to look down. It cost them the floor.' },
];
