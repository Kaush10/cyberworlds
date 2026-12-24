import { add, clamp, cross, dist, dot, eulerOf, norm, qEuler, scale, sub, v3, type Vec3 } from '../../sim/world/space';
import { curved } from '../../sim/world/path';
import type { Wind } from '../../sim/world/airs';
import type { Part, Place, RunLine, Shape, Solid, WorldPlan } from '../../sim/world/types';
import { BEAD, LEANS, NECK, swingAxis, WELLS } from './motion';
import places from './places.json';
import { curl, disc, engine, type Hull, type Hung, laid, LEVEL, limb, prof, town } from './shapes';

/**
 * World III as data: what is solid, what can be run along, what air moves. places.json is written from the files the
 * picture is drawn from, so what is felt and what is seen are one shape.
 */

type Kind = 'G' | 'M' | 'S' | 'C';
const isKind = (k: string): k is Kind => k === 'G' || k === 'M' || k === 'S' || k === 'C';
/** D is a great town whose lights are out. */
const kindOf = (k: string): Kind => (isKind(k) ? k : 'G');
const four = (a: readonly (string | number)[], from: number): [number, number, number, number] => [Number(a[from]), Number(a[from + 1]), Number(a[from + 2]), Number(a[from + 3])];
const hull = (k: Kind): Hull => ({ ...places.kinds[k], off: Uint8Array.from(atob(places.kinds[k].off), (c) => c.charCodeAt(0)) });

/** Metres over the stone at which the Voyager rides it. */
const OVER = 2.1;
const engineWay = (x: number, y: number, z: number): Vec3 => v3(x, z, -y);
/** Everything of the city itself, which leans as one; the towns hang from it, each a part of its own. */
export const CITY = 'city';
export const LOT = 'lot';
/** What stops the engine. */
export const STOP = 'stop';
export const townPart = (n: number): string => `town-${n}`;
/** The first run: down the back of the great town where the wind sets one down. */
export const FIRST = 16;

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

const way = (id: string, at: readonly (readonly [x: number, y: number, z: number, speed: number, reach: number])[]): Wind => {
  const line = curved(at.map(([x, y, z]) => engine(x, y, z)), 4);
  return {
    id,
    points: line.map((p, i) => {
      const k = Math.min(Math.floor(i / 4), at.length - 2), t = i / 4 - k, of = (j: 3 | 4) => at[k]![j] + (at[k + 1]![j] - at[k]![j]) * t;
      return { at: p, speed: of(3), reach: of(4) };
    }),
  };
};
export const WINDS: Wind[] = [
  // The way in: over the tops of the cloud, up past the front of the city, round its thread, and down onto a great arm's back.
  way('in', [
    [760, -8500, 760, 60, 420], [720, -7900, 900, 96, 420], [600, -7000, 1220, 140, 420], [470, -6000, 1700, 162, 420], [420, -4700, 2560, 160, 360], [760, -3100, 3700, 140, 270], [980, -2000, 5050, 128, 230],
    [560, -900, 5700, 118, 220], [-180, -420, 5760, 104, 210], [-720, -560, 5450, 82, 190], [-1060, -850, 5140, 64, 160], [-1270, -1070, 4950, 54, 140], [-1420, -1230, 4770, 44, 120], [-1560, -1370, 4630, 34, 110],
  ]),
  // From the cloud up past the point of the first town, and out to the terrace: whoever has run down it, or fallen, is taken there.
  way('up', [
    [-950, -1200, -80, 70, 900], [-950, -1200, 1200, 112, 750], [-980, -1250, 2200, 108, 700], [-1000, -1560, 2760, 100, 700], [-960, -2350, 3160, 104, 420], [-930, -3350, 3560, 100, 290],
    [-820, -4300, 3960, 78, 210], [-700, -4680, 4120, 56, 170], [-860, -4610, 4160, 32, 130], [-955, -4440, 4146, 14, 70],
  ]),
  // From the terrace to the sixth thread, round its longest stump and down onto that.
  way('over', [
    [-1000, -4310, 4142, 40, 170], [-760, -4720, 4240, 70, 230], [-520, -5600, 4420, 104, 260], [-330, -6550, 4620, 104, 250], [-360, -7060, 4610, 78, 210],
    [-620, -7290, 4530, 52, 170], [-880, -7302, 4470, 34, 130], [-1010, -7300, 4468, 20, 90],
  ]),
  // The same from the cloud under it, for whoever has fallen.
  way('lifts', [
    [-760, -6500, -80, 70, 900], [-500, -6600, 1300, 112, 650], [-330, -6800, 3000, 108, 400], [-300, -7050, 4200, 84, 260], [-420, -7240, 4590, 60, 200],
    [-700, -7302, 4500, 42, 150], [-900, -7302, 4468, 30, 120], [-1010, -7300, 4468, 20, 90],
  ]),
  // Back, once the floor is gone: down over what it hid, and up past the front of the city to its thread.
  way('back', [
    [-1262, -7285, 4530, 40, 200], [-1120, -6800, 4350, 84, 300], [-660, -5700, 3560, 104, 360], [-80, -4900, 2880, 110, 380], [400, -4250, 2620, 116, 380], [720, -3650, 2800, 120, 330],
    [860, -2950, 3520, 122, 260], [1000, -1950, 5000, 116, 220], [820, -700, 5760, 96, 210], [460, -140, 6080, 60, 190], [190, 20, 6260, 26, 150],
  ]),
];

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
  const rails = walks.map((w) => limb(w.points.map((p) => ({ at: add(p, v3(0, -1.2, 0)), r: w.half })), 'walk'));

  const held: HeldTown[] = [];
  const parts: Part[] = [], lines: RunLine[] = [];
  /** The city's own stone, which every line keeps clear of; the mouth the lot hangs from is the lot's. */
  const stone: Shape[] = [...limbs, ...empties];
  /** What is left of a way when the ends that lie inside other stone are cut off. */
  const outside = (way: Vec3[], of: Shape | undefined, on = stone): Vec3[] => {
    const n = v3(), inside = way.map((p) => on.some((s) => s !== of && dist(p, s.at) < s.radius && s.near(p, n) < OVER - 0.5));
    const half = way.length / 2, from = inside.findLastIndex((buried, i) => buried && i < half) + 1, to = inside.findIndex((buried, i) => buried && i >= half);
    return way.slice(from, to < 0 ? undefined : to);
  };
  /** Down an arm, over the mouth and down the town's back to its point. */
  const fall = (id: string, part: string, h: Hung, kind: Kind, size: number, own: Shape[]) => {
    const H = hulls[kind], out = v3(Math.cos(h.turn), 0, -Math.sin(h.turn)), at = engine(h.x, h.y, h.z);
    const from = arms.findIndex((a) => dist(a[a.length - 1]!.at, at) < 150 * size + 40), arm = arms[from];
    const down = (z: number, off: number) => add(add(at, v3(0, z, 0)), scale(out, off));
    const over: Vec3[] = [];
    if (arm) {
      let run = 0;
      for (let i = arm.length - 1; i > 0 && run < 620 * size + 60; i--) {
        run += dist(arm[i]!.at, arm[i - 1]!.at);
        const t = norm(sub(arm[i]!.at, arm[i - 1]!.at)), side = norm(cross(t, v3(0, 1, 0))), up = cross(side, t);
        over.unshift(add(arm[i]!.at, scale(up, arm[i]!.r)));
      }
      over.splice(0, over.length, ...outside(over, limbs[from]));
    }
    over.push(down(34 * size, 112 * size), down(-60 * size, 112 * size));
    const ribs = Array.from({ length: Math.ceil(H.L / 30) }, (_, i, a = Math.ceil(H.L / 30)) => {
      const t = 0.012 + (0.968 * i) / (a - 1), taper = 0.32 + 0.68 * Math.sqrt(prof(t));
      return { at: down(-NECK * size - t * H.L, curl(H, t) + H.A * prof(t) + 9 + H.rib * taper), wide: 1.9 * H.rib * taper, t };
    });
    const { points, up } = laid([...over, ...ribs.map((r) => r.at)], [...own, ...stone, ...rails], OVER);
    const rib = (p: Vec3) => ribs.reduce((a, b) => (dist(a.at, p) < dist(b.at, p) ? a : b));
    const wide = points.map((p) => (p.y < at.y - NECK * size * 0.7 ? rib(p).wide : arm && p.y > at.y + 60 * size ? arm[arm.length - 1]!.r * 0.6 : 20 * size));
    // At its ends it is held in the middle.
    const ends = (i: number) => clamp(Math.min(i, points.length - 1 - i) / 5, 0, 1);
    lines.push({ id, part, points, width: 10, up, sway: wide.map((w, i) => (w * 0.72 - 1.5) * ends(i)), hub: wide.map((w) => 1 / (1.9 * w)) });
  };

  places.held.forEach((row, n) => {
    const kind = kindOf(String(row[0])), H = hulls[kind], [x, y, z, turn] = four(row, 1), size = (0.4 * H.A) / 94, h = { x, y, z, turn };
    const own = [town(H, { ...h, z: z - NECK * size }), collar(h, size)], part = townPart(n), mouth = engine(x, y, z);
    held.push({ n, kind, size, mouth, L: H.L, out: v3(Math.cos(turn), 0, -Math.sin(turn)) });
    parts.push({ id: part, parent: CITY, pivot: { at: mouth, axis: swingAxis(n) }, angle: 0, solids: [], shapes: own });
    if (kind !== 'C') fall(`fall-${n}`, part, h, kind, size, own);
  });

  // The town of the lot hangs at the empty great mouth nearest to where the design has it fall.
  const lotAt = v3(places.lot[3]!, places.lot[7]!, 0), flat = (e: readonly number[]) => Math.hypot(e[0]! - lotAt.x, e[1]! - lotAt.y);
  const mouths = places.empty.filter((e) => e[6]! > 90), own = mouths.reduce((a, b) => (flat(a) < flat(b) ? a : b));
  empties.splice(places.empty.indexOf(own), 1);
  stone.splice(0, stone.length, ...limbs, ...empties);
  const lot: Hung = { x: own[0]!, y: own[1]!, z: own[2]!, turn: Math.atan2(own[1]!, own[0]!) }, body = [town(hulls.G, { ...lot, z: lot.z - NECK }), collar(lot, 1)];
  const lotMouth = engine(lot.x, lot.y, lot.z);
  // How it lies some seconds into its fall, turned from how it hung, as the design has it.
  const column = (k: number) => engineWay(places.lot[k]!, places.lot[4 + k]!, places.lot[8 + k]!), c = Math.cos(lot.turn), s = Math.sin(lot.turn);
  const hung = [engineWay(c, s, 0), engineWay(-s, c, 0), engineWay(0, 0, 1)], lies = [column(0), column(1), column(2)];
  const turned = (v: Vec3) => lies.reduce((sum, l, k) => add(sum, scale(l, dot(hung[k]!, v))), v3());
  const lotLeans = qEuler(eulerOf(turned(v3(1, 0, 0)), turned(v3(0, 1, 0)), turned(v3(0, 0, 1))));
  parts.push({ id: LOT, parent: CITY, pivot: { at: lotMouth, axis: swingAxis(places.held.length) }, angle: 0, solids: [], shapes: body });
  fall('fall-lot', LOT, lot, 'G', 1, body);

  const stumps = STUMPS.map((at) => limb(at.map(([x, y, z, r]) => ({ at: bare(x, y, z), r })), 'stump'));
  // Along the longest one's back from its mouth, to where one stands before the stop.
  const back = STUMPS[0]!.filter(([x]) => x > 240).map(([x, y, z, r]) => bare(x, y, z + r + OVER)).reverse();
  parts.push({ id: BARE, solids: [], shapes: stumps });
  lines.push({ id: 'stump', part: BARE, points: back, width: 14, faces: back.map(() => v3(0, 1, 0)), stop: true });

  // Eight lamps go up the stone before it, one for each second a call is held.
  const row = Array.from({ length: 8 }, (_, i) => {
    const z = 4572 + 24 * i, k = STUMPS[0]!.findIndex((p) => p[2] <= z), a = STUMPS[0]![k - 1]!, b = STUMPS[0]![k]!, t = (a[2] - z) / (a[2] - b[2]);
    return bare(a[0] + (b[0] - a[0]) * t + (a[3] + (b[3] - a[3]) * t) * 1.08, a[1] + (b[1] - a[1]) * t, z);
  });

  const thread = limb([{ at: engine(0, 0, 4680), r: 62 }, { at: engine(0, 0, 5150), r: 60 }, { at: engine(0, 0, 5550), r: 34 }, { at: engine(0, 0, 5900), r: 18 }, { at: engine(0, 0, 9000), r: 17 }], 'thread');
  const terrace = ([x, y, z, turn]: number[], r: number, back: number) => ({ at: engine(x!, y!, z!), turn: turn!, shape: disc(engine(x!, y!, z!), r, 4.5, { way: v3(-Math.cos(turn!), 0, Math.sin(turn!)), at: back }) });
  const terraces = { great: terrace(places.terraces.great, 17.4, 12.6), cost: terrace(places.terraces.cost, 26.5, 11) };
  parts.unshift(
    { id: 'bead', pivot: { at: BEAD, axis: LEANS.south }, angle: 0, solids: [] },
    { id: CITY, parent: 'bead', pivot: { at: BEAD, axis: LEANS.east }, angle: 0, solids: walks.flatMap((w) => floors(w.points, w.half, 'walk')), shapes: [...limbs, ...empties, thread, terraces.great.shape, terraces.cost.shape] },
  );

  // Whoever comes in to the terrace of the lot is set down on it, at the edge, with the others.
  const { cost } = terraces, edge = scale(norm(v3(-Math.cos(cost.turn), 0, Math.sin(cost.turn))), -7);
  const down = [engine(-955, -4440, 4146), engine(-978, -4370, 4139), add(cost.at, v3(4, 1.6, 10)), add(cost.at, add(edge, v3(0, 1.4, 0)))];
  lines.push({ id: 'landing', part: CITY, points: curved(down, 4), width: 14, faces: curved(down, 4).map(() => v3(0, 1, 0)), stop: true });

  const all = [...stone, ...parts.flatMap((p) => (p.id === CITY ? [] : p.shapes ?? []))];
  // Every arm is a road. Those that end over a town are the head of its fall line; the rest end over open air.
  arms.forEach((arm, i) => {
    if (held.some((t) => dist(arm[arm.length - 1]!.at, t.mouth) < 150 * t.size + 40) || dist(arm[arm.length - 1]!.at, lotMouth) < 190) return;
    const top = arm.slice(1).map((p, k) => {
      const t = norm(sub(p.at, arm[k]!.at)), side = norm(cross(t, v3(0, 1, 0)));
      return add(p.at, scale(cross(side, t), p.r + OVER));
    });
    const free = outside(top.filter((p) => Math.hypot(p.x, p.z) > 260), limbs[i], all);
    if (free.length < 4) return;
    const { points, up } = laid(free, [...all, ...rails], OVER);
    const r = arm[arm.length - 1]!.r;
    lines.push({ id: `arm-${i}`, part: CITY, points, width: 10, up, sway: points.map((_, k) => r * 0.42 * clamp(Math.min(k, points.length - 1 - k) / 5, 0, 1)), hub: points.map(() => 1 / r) });
  });
  // The long thin ways between towns; the three that people walk on are theirs.
  for (const w of walks) if (w.id.startsWith('way')) lines.push({ id: w.id, part: CITY, points: w.points.map((p) => add(p, v3(0, 1.75, 0))), width: 6, faces: w.points.map(() => v3(0, 1, 0)) });

  // A well at the end of each great arm takes water.
  const mains = places.arms.flatMap((a, i) => (a.main ? [i] : [])).slice(0, WELLS);
  const wells = mains.map((i) => {
    const arm = arms[i]!, at = arm[arm.length - 4]!, end = arm[arm.length - 1]!.at;
    return { at: add(at.at, v3(0, at.r, 0)), way: norm(v3(end.x, 0, end.z)) };
  });
  const around: Place[] = [
    { id: 'terrace', part: CITY, at: add(terraces.cost.at, v3(0, 20, 0)), half: v3(90, 60, 90) },
    { id: 'city', at: engine(0, 0, 4200), half: v3(3600, 1700, 3600) },
    { id: 'sixth', at: bare(0, 0, 4500), half: v3(1000, 700, 1000) },
  ];
  const az = (-62 * Math.PI) / 180, el = (4.5 * Math.PI) / 180;
  const plan = {
    id: 'zenith',
    parts,
    // A town hangs from the city by bone all the way.
    links: parts.flatMap((p) => (p.parent === CITY ? [{ a: CITY, b: p.id, metres: NECK }] : [])),
    lines,
    ears: [
      ...wells.map((w, i) => ({ id: `well-${i}`, part: CITY, at: w.at, job: 'water', hold: 200, tone: 220 + 27.5 * i })),
      { id: STOP, part: BARE, at: bare(66, -4, 4650), job: 'stop', hold: 420, latchSeconds: 8, tone: 174.61 },
    ],
    places: around,
    seats: [],
    words: WORDS,
    start: { at: engine(765, -8560, 780), yaw: 0.06, mode: 'air', pace: 40 },
    winds: WINDS,
    bound: { at: engine(0, -3600, 0), radius: 8300 },
    rises: { id: 'floor', top: LEVEL + 60, speed: 62 },
    airless: Infinity,
    sun: v3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)),
  } satisfies WorldPlan;
  return { ...plan, held, listening: { wells: wells.map((w) => add(w.at, v3(0, 3, 0))), row }, thread: engine(0, 0, 6260), wells, terraces, lotMouth, lotLeans, lotOut: v3(Math.cos(lot.turn), 0, -Math.sin(lot.turn)), firstRun: `fall-${FIRST}` };
}
export type ZenithPlan = ReturnType<typeof buildZenith>;

export const WORDS = [
  { id: 'instructions', text: 'Instructions: find what it stands on. Record what was tried.' },
  { id: 'floor', text: 'Cloud, made by an engine. It has not been switched off in nine hundred years.' },
  { id: 'five', text: 'Five cities, each on one thread. One thread holds nothing.' },
  { id: 'lot', text: 'They let one go so the others weigh less. They draw lots for it.' },
  { id: 'gone', text: 'Forty thousand lamps, still lit. Nobody up here looks down.' },
  { id: 'leans', text: 'It moved. Seven kilometres of it, for a little water.' },
  { id: 'sixth', text: 'The sixth let all of theirs go. They left the stop here.' },
  { id: 'below', text: 'Seventy-four towns, standing. Their lamps are lit. There are boats between them.' },
  { id: 'chose', text: 'Recorded: they chose to look down. It cost them the floor.' },
];
