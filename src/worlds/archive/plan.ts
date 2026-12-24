import { Frame } from '../../sim/world/frame';
import { add, clamp, cross, dist, dot, lerpV, norm, scale, smooth, sub, v3, type Vec3 } from '../../sim/world/space';
import type { Ear, Line, Link, Part, Place, RunLine, Seat, Solid, WorldPlan } from '../../sim/world/types';
import { type Barge, barges } from './barges';
import { BACK, shellAt, solidsOf, wallLine, type ArchiveFiles } from './solids';
import type { WorldInfo } from './world';

/**
 * World IV, the Rust-Tide Archive, as data: what a body meets, read from the picture's own file, and the lines it runs
 * along, laid on that. Nothing of how it looks. North is -z: out to the red sea. The flood in the streets is y = 0.
 */

/** Everything stands on one part, so the whole city can rise when its flood falls: it turns about a line this far away. */
export const CITY = 'city';
const AXIS = 1e7;
/** Metres the flood falls when the pumps run, and the turn that lifts the city by as much. */
export const FLOOD = 26;
export const RISEN = FLOOD / AXIS;
/** What floats: it stays with the water when the city stands clear of it. */
const FLOODED = 'flood';
/** The six ribs, along the wall. */
export const RIBS = [-490, -292, -94, 104, 302, 500];
/** The middle of the canal that runs from the machine's feet to the Cut, and how far the Cut goes. */
export const CANAL = { x: 0, from: 1090, to: 3640, half: 11 } as const;

/** Over a surface a body runs this far out: on a steep face its bow and its stern reach nearer than its middle. */
const CLEAR = 3.1;

/** A smooth line through a few points, a point about every `step` metres. */
export function through(points: Vec3[], step = 8): Vec3[] {
  const out: Vec3[] = [];
  const at = (i: number) => points[clamp(i, 0, points.length - 1)]!;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    // Centripetal spacing: it never loops or overshoots where points lie unevenly.
    const k = (p: Vec3, q: Vec3) => Math.max(1e-3, Math.sqrt(dist(p, q)));
    const [ab, bc, cd] = [k(a, b), k(b, c), k(c, d)];
    const m1 = scale(add(sub(scale(sub(b, a), 1 / ab), scale(sub(c, a), 1 / (ab + bc))), scale(sub(c, b), 1 / bc)), bc);
    const m2 = scale(add(sub(scale(sub(c, b), 1 / bc), scale(sub(d, b), 1 / (bc + cd))), scale(sub(d, c), 1 / cd)), bc);
    const n = Math.max(1, Math.round(dist(b, c) / step));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const [t2, t3] = [t * t, t * t * t];
      out.push(add(add(scale(b, 2 * t3 - 3 * t2 + 1), scale(m1, t3 - 2 * t2 + t)), add(scale(c, 3 * t2 - 2 * t3), scale(m2, t3 - t2))));
    }
  }
  out.push(at(points.length - 1));
  return thinned(out);
}

/** The fewest of a line's points that keep its bends: straight, one in `far` metres; bending, one for each turn of `most`. */
function thinned(points: Vec3[], most = 0.035, far = 90): Vec3[] {
  const out = [points[0]!];
  let turned = 0;
  let gone = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1]!, points[i]!, points[i + 1]!];
    turned += Math.acos(clamp(dot(norm(sub(b, a)), norm(sub(c, b))), -1, 1));
    gone += dist(a, b);
    if (turned < most && gone < far) continue;
    out.push(b);
    turned = gone = 0;
  }
  out.push(points.at(-1)!);
  return out;
}

/** The way out from the stone at each point: `out` there, squared to the line, leaning into the line's own bends. */
function ups(points: Vec3[], out: (at: Vec3, i: number) => Vec3, bank = 20): Vec3[] {
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)]!;
    const b = points[Math.min(points.length - 1, i + 1)]!;
    const t = norm(sub(b, a));
    const o = norm(out(p, i));
    const flat = norm(sub(o, scale(t, dot(o, t))));
    const side = cross(t, flat);
    const bend = scale(add(sub(a, p), sub(b, p)), 1 / Math.max(1, (dist(a, p) + dist(b, p)) ** 2 / 4));
    return norm(add(flat, scale(side, clamp(dot(bend, side) * bank, -0.9, 0.9))));
  });
}

interface Ground {
  /** How far out from the shell of the back the plates over a rib stand here, in the middle and as far as a body swings. */
  over(x: number, angle: number): number;
  down(x: number, z: number, from: number): number;
}

function ground(solids: Solid[]): Ground {
  const frame = new Frame({ parts: [{ id: CITY, solids }] } as unknown as WorldPlan);
  frame.refresh(frame.poses(new Map(), new Map()), new Set());
  return {
    over(x, angle) {
      const [p, q] = [shellAt(x, angle, 90), shellAt(x, angle, 0)];
      const hits = [-14, -11, -8, -5, -2, 1, 4, 7, 10, 13].map((d) => frame.ray(add(p, v3(d)), add(q, v3(d)))?.t ?? dist(p, q));
      return 90 * (1 - Math.min(...hits) / dist(p, q));
    },
    down: (x, z, from) => frame.floor(v3(x, from, z), 0, from + 50)?.point.y ?? 0,
  };
}

/** The rope each shin is moored with, where a canal runs that way: off the shin, clear of the foot, into the water. The second has none, and throws a body out over the roofs. */
export function hawser(x: number): Vec3[] | undefined {
  const water: Record<number, number> = { [-490]: -447, [-94]: CANAL.x, [104]: CANAL.x, [302]: 267, [500]: 497 };
  const to = water[x];
  return to === undefined ? undefined : [0.18, 0.42, 0.68, 0.86, 1].map((t, k) => v3(x + (to - x) * smooth(t * 1.02), [97, 53, 19, 4.8, 1.5][k]!, 850 + 235 * t));
}

/** One of the machine's limbs as a run: from the red sea up its back, over the crest, down the rib, over hip and knee. */
function limb(i: number, land: Ground): RunLine {
  const x = RIBS[i]!;
  const PLATES = { from: 0.22, to: 0.88, n: 165 };
  const angles = Array.from({ length: PLATES.n + 1 }, (_, k) => (PLATES.from + ((PLATES.to - PLATES.from) * k) / PLATES.n) * Math.PI);
  // It rides over the highest plate within a few steps either way, so one that stands proud is a swell and not a kick.
  const over = angles.map((a) => land.over(x, a));
  const high = over.map((_, k) => Math.max(...over.slice(Math.max(0, k - 11), k + 12)));
  const eased = high.map((_, k) => {
    const near = high.slice(Math.max(0, k - 5), k + 6);
    return near.reduce((s, v) => s + v, 0) / near.length;
  });
  const back = angles.map((a, k) => shellAt(x, a, Math.max(eased[k]!, over[k]!) + CLEAR));

  const thigh = (z: number) => land.down(x, z, 330) + CLEAR * 1.1;
  // Wide round the hip and the knee: at the pace of a run a sharper bend would be a blow.
  const knee = (deg: number) => v3(x, 152 + 80 * Math.cos((deg * Math.PI) / 180), 735 + 80 * Math.sin((deg * Math.PI) / 180));
  const legs = [v3(x, 358, 461), v3(x, 326, 480), v3(x, 301.5, 511), v3(x, 284.5, 550), v3(x, thigh(600), 600), v3(x, thigh(600) - 20, 680), knee(17.5), knee(33), knee(49), v3(x, 141, 850)];
  const foot = hawser(x) ?? [v3(x, 108, 886), v3(x, 90, 930), v3(x, 88, 985)];
  // Its sea end stands off the plates, where a body leaves it or comes at it out of the swell.
  const seaward = back.slice(13).filter((_, k) => k % 8 === 0).map((p, k) => add(p, v3(0, Math.max(0, 7 - 2.4 * k))));
  const points = through([...seaward, ...legs, ...foot]);
  // Homes stand against the last rib's side.
  if (i === 5) for (const p of points) p.x -= 9 * smooth((p.z - 60) / 90) * smooth((330 - p.z) / 90);
  const clearAt = points.findIndex((p) => p.z > 870 && p.y < 140);
  return {
    id: `rib-${i}`,
    part: CITY,
    points,
    width: 20,
    up: ups(points, (p) => (p.z < 440 ? v3(0, (p.y - BACK.y) * 1.3 + 40, p.z - BACK.z) : p.z < 560 ? lerpV(v3(0, 0.45, 1), v3(0, 1, 0.3), smooth((p.z - 440) / 100)) : v3(0, 1, 0.35))),
    sway: points.map((_, k) => (k < 5 ? 4 + 1.6 * k : k > clearAt ? Math.max(3, 11 - (k - clearAt) * 1.2) : 11)),
    sight: v3(CANAL.x, 200, 2400),
  };
}

/** One of the wall's own ribs, from the water at its foot to the walk on its top, where a climb steps off. */
function buttress(id: string, x: number, foot: Vec3[]): RunLine {
  const w = wallLine(x);
  // The rib as the design swept it: height, and how far it stands out from the wall's line.
  const swept: [number, number][] = [[1060, 37.5], [860, 84], [480, 172], [235, 233]];
  const face = swept.map(([y, z]) => v3(x, y, w + z + 36));
  const top = [v3(x, 1209.5, w - 114), v3(x, 1213, w - 92), v3(x, 1230, w - 64), v3(x, 1252, w - 32), v3(x, 1259, w + 4), v3(x, 1246, w + 37), v3(x, 1212, w + 52), v3(x, 1170, w + 54)];
  const points = through([...top, ...face, ...foot], 10).reverse();
  return { id, part: CITY, points, width: 18, stop: true, up: ups(points, (p) => (p.y > 1215 ? v3(0, 1, clamp((p.z - w + 40) / 60, 0, 1.4)) : p.y > 1207 ? v3(0, 1, 0) : p.y > 60 ? v3(0, 0.24, 1) : v3(0, 1, 0.3))), sway: points.map((p) => (p.y < 60 || p.y > 1190 ? 3 : 8)), sight: v3(0, 300, 700) };
}

/** The booms of the lamp's arm, from the machine's back to the lamp, along their upper side. */
const JOINTS = {
  now: [v3(610, 594.5, 150), v3(770, 930, 330), v3(1080, 935, 600), v3(1140, 868, 632)],
  after: [v3(610, 594.5, 150), v3(520, 880, -40), v3(470, 1000, -330), v3(452, 960, -420)],
} as const;
function arm(id: string, part: string, joints: readonly Vec3[], start: Vec3[]): RunLine {
  const [a, b, c, d] = joints as [Vec3, Vec3, Vec3, Vec3];
  const over = (p: Vec3, q: Vec3, t: number, out: number) => {
    const along = norm(sub(q, p));
    const u = norm(sub(v3(0, 1, 0), scale(along, along.y)));
    return { at: add(lerpV(p, q, t), scale(u, out)), u };
  };
  // Round the two hinges between the booms it keeps each hinge's own curve.
  const hinge = (p: Vec3, q: Vec3, r: Vec3, out: number) => {
    const [from, to] = [over(p, q, 1, 0).u, over(q, r, 0, 0).u];
    return [0.1, 0.5, 0.9].map((t) => ((u) => ({ at: add(q, scale(u, out)), u }))(norm(lerpV(from, to, t))));
  };
  const laid = [over(a, b, 0.2, 38), over(a, b, 0.55, 38), ...hinge(a, b, c, 43), over(b, c, 0.5, 34), ...hinge(b, c, d, 33), over(c, d, 0.42, 30)];
  const points = through([...start, ...laid.map((l) => l.at)]);
  const out = (p: Vec3) => laid.reduce((best, l) => (dist(l.at, p) < dist(best.at, p) ? l : best)).u;
  return { id, part, points, width: 18, stop: true, up: ups(points, (p, i) => (i < 8 ? v3(0, 1, 0) : out(p)), 14), sway: points.map((_, i) => clamp(i * 0.8, 1, 8)), sight: v3(0, 200, 900) };
}

/** Along a step of the wall, seven up from the water, and out round each of the wall's ribs: a weave of one to a rib. */
function ledge(): RunLine {
  const weave: Vec3[] = [];
  for (let x = -2620; x <= -936; x += 8) weave.push(v3(x, 525 + 1 + CLEAR, wallLine(x) + 182.5 + 14 * Math.cos((2 * Math.PI * (x + 960)) / 240)));
  const points = thinned(weave);
  return { id: 'ledge', part: CITY, points, width: 14, faces: ups(points, () => v3(0, 1, 0), 40) };
}

/** Over the backs of a string of craft, along the way they go. */
function lane(id: string, at: readonly (readonly [number, number, number])[], land: Ground): RunLine {
  // Where the string goes in among the houses, the run goes over their roofs; and none begins inside a block.
  const own = at.filter((p) => p[2] < 3600);
  const needs = own.map((p) => Math.max(p[1] + 10, land.down(p[0], p[2], p[1] + 45) + 13));
  let points = own.map((p, i) => v3(p[0], Math.max(...needs.slice(Math.max(0, i - 2), i + 3)), p[2]));
  for (let k = 0; k < 10; k++) points = points.map((p, i) => (i === 0 || i === points.length - 1 ? p : scale(add(add(points[i - 1]!, points[i + 1]!), scale(p, 2)), 0.25)));
  return { id, part: CITY, points: through(points, 14), width: 16 };
}

/** The chain the boats haul on, on the water from the machine's feet through the Cut and under its bridges. */
export function chainAt(z: number): number {
  // Past the legs of the two low viaducts that stand in the canal.
  const by = (at: number, out: number) => out * Math.exp(-(((z - at) / 90) ** 2));
  return CANAL.x + by(2010, -8);
}
export function chain(): RunLine {
  const links: Vec3[] = [];
  for (let z: number = CANAL.from; z <= CANAL.to; z += 6) links.push(v3(chainAt(z), 1.6, z));
  return { id: 'chain', part: FLOODED, points: thinned(links), width: 12 };
}

/** The living's own line to the pumps: one lit cable afloat, from the canal at the machine's feet, in under it, to the first wheel. */
export function feed(): RunLine {
  const bends = [[26, 1392], [19, 1250], [18, 857], [21, 833], [51, 745], [63, 734], [75, 732], [318, 718], [455, 712], [467, 710], [480, 697], [511, 575], [523, 562], [837, 485], [1030, 440]] as const;
  return { id: 'feed', part: FLOODED, points: thinned(through(bends.map(([x, z]) => v3(x, 1.6, z)))), width: 12, stop: true };
}

/** The part that is the red sea's face: level, and as high as the swell under whoever is out there. */
export const RED = 'red-sea';
/** Reaches from far out to inside the machine's back and the wall, so nobody finds an edge. */
function redFace(): Solid[] {
  const slab = (from: number, to: number, z: number): Solid => ({ at: v3((from + to) / 2, -20, (z - 3400) / 2), size: v3(Math.abs(to - from), 40, z + 3400), is: 'sea' });
  const out = [slab(-880, 880, -170)];
  for (let x = 880; x < 3900; x += 604) for (const side of [-1, 1]) out.push(slab(side * x, side * (x + 604), wallLine(x + 604) - 110));
  return out;
}

/** The breaker, on the crest between the third rib and the fourth: where its foot stands, how long its blade is, how high it hinges. */
export const BREAKER = { at: v3(30, 618, 30), tall: 40, hinge: 9 } as const;
/** The first pump's wheel at the wall's foot, and how far about it the living go dark when it drinks. */
export const PUMP = { at: v3(1104, 15, 445), radius: 21, draws: 520 } as const;

export interface ArchivePlan extends WorldPlan {
  info: WorldInfo;
  fleet: Barge[];
  /** Where the Voyager's plates open: it comes in to here closed, along a straight slant. */
  wings: Vec3;
}

const WORDS: Line[] = [
  { id: 'wall', text: 'A wall seven kilometres long, and a machine lying in the hole in it.' },
  { id: 'cells', text: 'Every light on the wall is one life, kept.' },
  { id: 'pump', text: 'The pump turns. The living go dim. The dead stay lit.' },
  { id: 'lamp', text: 'It looked at me. Then back at the wall.' },
  { id: 'after', text: 'Nine hundred years it watched the wall. Now it watches the sea.' },
  { id: 'cross', text: 'Hold a call at the breaker. The lamp will carry you out.' },
  { id: 'chose', text: 'Recorded: they chose to remember. It cost them the present.' },
];

export function buildArchive(files: ArchiveFiles): ArchivePlan {
  const { info } = files;
  const solids = solidsOf(files);
  const land = ground(solids.city);
  const w = (x: number) => wallLine(x);
  const fleet = barges(info.boats);
  const parts: Part[] = [
    { id: CITY, pivot: { at: v3(0, 0, -AXIS), axis: v3(-1, 0, 0) }, angle: 0, solids: solids.city },
    { id: FLOODED, solids: [] },
    { id: 'feet', parent: CITY, solids: solids.feet },
    { id: 'arm', parent: CITY, solids: solids.arm },
    { id: 'arm-after', parent: CITY, solids: solids.armAfter },
    {
      id: 'breaker',
      parent: CITY,
      solids: [
        { at: add(BREAKER.at, v3(0, 2, 0)), size: v3(26, 7, 16), is: 'breaker' },
        ...[-1, 1].map((k) => ({ at: add(BREAKER.at, v3(k * 5.6, 25, 0)), size: v3(5.5, 44, 7.5), is: 'breaker' })),
      ],
    },
    { id: 'blade', parent: CITY, pivot: { at: add(BREAKER.at, v3(0, BREAKER.hinge, 0)), axis: v3(1, 0, 0) }, angle: 0, solids: [{ at: add(BREAKER.at, v3(0, BREAKER.hinge + BREAKER.tall / 2, 0)), size: v3(5, BREAKER.tall, 2.2), is: 'blade' }] },
    { id: RED, parent: CITY, solids: redFace() },
    ...fleet.map((b, i) => ({ id: `barge-${i}`, parent: CITY, solids: [{ at: v3(0, 2.4, 0), size: v3(b.length, 5, (8.2 * b.length) / 26), is: 'barge' }] })),
  ];
  const lines: RunLine[] = [
    ...RIBS.map((_, i) => limb(i, land)),
    arm('arm', 'arm', JOINTS.now, [v3(500, 591.1, -16.8), v3(501, 592.5, 14), v3(512, 594, 46), v3(545, 604, 88)]),
    arm('arm-after', 'arm-after', JOINTS.after, [v3(640, 534, 292), v3(613, 540, 285), v3(599, 674, 192)]),
    ledge(),
    buttress('buttress-w', -1200, [v3(-1194, 120, w(1200) + 300), v3(-1172, 40, w(1200) + 336), v3(-1157, 6, w(1200) + 386), v3(-1155, 1.6, w(1200) + 450)]),
    buttress('buttress-e', 1200, [v3(1200, 130, w(1200) + 292), v3(1196, 52, w(1200) + 312), v3(1170, 9, w(1200) + 340), v3(1120, 1.6, w(1200) + 348), v3(1060, 1.6, w(1200) + 346)]),
    // The fourth string turns back on itself before the breach: the run lets go there, toward the machine.
    ...info.lanes.slice(0, 6).map((l, i) => lane(`lane-${i}`, i === 3 ? l.at.slice(0, l.at.findIndex((p) => p[0] < 1030)) : l.at, land)),
    chain(),
    feed(),
  ];
  const links: Link[] = [{ a: CITY, b: 'arm', metres: 0 }, { a: CITY, b: 'arm-after', metres: 0 }, { a: CITY, b: 'breaker', metres: 0 }];
  const ears: Ear[] = [
    { id: 'pump', part: CITY, at: add(PUMP.at, v3(-9, -6, -14)), job: 'pump', wet: true, hold: 95, tone: 196 },
    { id: 'lamp', part: 'arm', at: v3(1140, 868, 632), job: 'lamp', hold: 1500, tone: 98 },
    { id: 'breaker', part: 'breaker', at: add(BREAKER.at, v3(0, 7.2, -10)), job: 'breaker', hold: 60, latchSeconds: 8, tone: 131 },
  ];
  const places: Place[] = [];
  const seats: Seat[] = [];
  return {
    id: 'archive',
    info,
    fleet,
    parts,
    links,
    lines,
    ears,
    places,
    seats,
    words: WORDS,
    start: { at: v3(-420, 706, -1950), yaw: Math.PI, mode: 'air' },
    wings: v3(-108, 641, -330),
    bound: { at: v3(0, 0, 1250), radius: 3300 },
    sun: norm(v3(-0.6, 0.62, -0.5)),
  };
}
