import { Frame } from '../../sim/world/frame';
import { add, clamp, cross, dist, dot, lerpV, norm, scale, smooth, sub, v3, type Vec3 } from '../../sim/world/space';
import type { Ear, Link, Part, Place, RunLine, Seat, Solid, WorldPlan } from '../../sim/world/types';
import { BACK, shellAt, solidsOf, wallLine } from './solids';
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
/** The red sea outside, and the lowest the gale over its swell lets a body come. */
export const SEA = 480;
/** The six ribs, along the wall. */
export const RIBS = [-490, -292, -94, 104, 302, 500];
/** The middle of the canal that runs from the machine's feet to the Cut, and how far the Cut goes. */
export const CANAL = { x: 0, from: 1090, to: 3640, half: 11 } as const;

/** Over a surface a body runs this far out: its hull clears the stone. */
const CLEAR = 2.2;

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
  return out;
}

/** The way out from the stone at each point: `out` there, squared to the line, leaning into the line's own bends. */
function ups(points: Vec3[], out: (at: Vec3, i: number) => Vec3, bank = 20): Vec3[] {
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 2)]!;
    const b = points[Math.min(points.length - 1, i + 2)]!;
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
      const hits = [-12, -6, 0, 6, 12].map((d) => frame.ray(add(p, v3(d)), add(q, v3(d)))?.t ?? dist(p, q));
      return 90 * (1 - Math.min(...hits) / dist(p, q));
    },
    down: (x, z, from) => frame.floor(v3(x, from, z), 0, from + 50)?.point.y ?? 0,
  };
}

/** One of the machine's limbs as a run: from the red sea up its back, over the crest, down the rib, over hip and knee. */
function limb(i: number, land: Ground): RunLine {
  const x = RIBS[i]!;
  const PLATES = { from: 0.27, to: 0.88, n: 60 };
  const angles = Array.from({ length: PLATES.n + 1 }, (_, k) => (PLATES.from + ((PLATES.to - PLATES.from) * k) / PLATES.n) * Math.PI);
  // It rides over the highest plate within a few steps either way, so one that stands proud is a swell and not a kick.
  const over = angles.map((a) => land.over(x, a));
  const high = over.map((_, k) => Math.max(...over.slice(Math.max(0, k - 4), k + 5)));
  const eased = high.map((_, k) => {
    const near = high.slice(Math.max(0, k - 2), k + 3);
    return near.reduce((s, v) => s + v, 0) / near.length;
  });
  const back = angles.map((a, k) => shellAt(x, a, Math.max(eased[k]!, over[k]!) + CLEAR));

  const thigh = (z: number) => land.down(x, z, 330) + CLEAR * 1.45;
  // Wide round the hip and the knee: at the pace of a run a sharper bend would be a blow.
  const knee = (deg: number) => v3(x, 152 + 80 * Math.cos((deg * Math.PI) / 180), 735 + 80 * Math.sin((deg * Math.PI) / 180));
  const legs = [v3(x, 357, 459), v3(x, 325, 478), v3(x, 300, 509), v3(x, 284.5, 550), v3(x, thigh(600), 600), v3(x, thigh(600) - 20, 680), knee(17.5), knee(33), knee(49), v3(x, 141, 850)];
  // Off the shin it falls clear of the foot into the water of a canal, if one runs that way; else it is thrown over the roofs.
  const water: Record<number, number> = { [-490]: -447, [-94]: CANAL.x - 5, [104]: CANAL.x + 5, [302]: 267, [500]: 497 };
  const to = water[x];
  const foot =
    to === undefined
      ? [v3(x, 108, 886), v3(x, 90, 930), v3(x, 88, 985)]
      : [0.18, 0.42, 0.68, 0.86, 1].map((t, k) => v3(x + (to - x) * smooth(t * 1.02), [97, 53, 19, 4.8, 1.5][k]!, 850 + 235 * t));
  const points = through([...back.filter((_, k) => k % 4 === 0), ...legs, ...foot]);
  const clearAt = points.findIndex((p) => p.z > 870 && p.y < 140);
  return {
    id: `rib-${i}`,
    part: CITY,
    points,
    width: 42,
    up: ups(points, (p) => (p.z < 440 ? v3(0, (p.y - BACK.y) * 1.3 + 40, p.z - BACK.z) : p.z < 560 ? lerpV(v3(0, 0.45, 1), v3(0, 1, 0.3), smooth((p.z - 440) / 100)) : v3(0, 1, 0.35))),
    sway: points.map((_, k) => (k > clearAt ? Math.max(3, 11 - (k - clearAt) * 1.2) : 11)),
    sight: v3(CANAL.x, 200, 2400),
  };
}

/** Down one of the wall's own ribs, from the walk on its top to the water at its foot. */
function buttress(id: string, x: number, foot: Vec3[]): RunLine {
  const w = wallLine(x);
  // The rib as the design swept it: height, and how far it stands out from the wall's line.
  const swept: [number, number][] = [[1060, 37.5], [860, 84], [480, 172], [235, 233]];
  const face = swept.map(([y, z]) => v3(x, y, w + z + 35));
  const top = [v3(x, 1209, w - 128), v3(x, 1211.5, w - 94), v3(x, 1229, w - 60), v3(x, 1251, w - 24), v3(x, 1255, w + 12), v3(x, 1238, w + 42), v3(x, 1202, w + 49), v3(x, 1165, w + 51)];
  const points = through([...top, ...face, ...foot], 10);
  return { id, part: CITY, points, width: 30, up: ups(points, (p) => (p.y > 1215 ? v3(0, 1, clamp((p.z - w + 40) / 60, 0, 1.4)) : p.y > 1207 ? v3(0, 1, 0) : p.y > 60 ? v3(0, 0.24, 1) : v3(0, 1, 0.3))), sway: points.map((p) => (p.y < 60 || p.y > 1190 ? 3 : 8)), sight: v3(0, 300, 700) };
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
  const laid = [over(a, b, 0.2, 38), over(a, b, 0.5, 34), over(a, b, 0.84, 41), over(b, c, 0.12, 39), over(b, c, 0.5, 26), over(b, c, 0.88, 25), over(c, d, 0.3, 24)];
  const points = through([...start, ...laid.map((l) => l.at)]);
  const out = (p: Vec3) => laid.reduce((best, l) => (dist(l.at, p) < dist(best.at, p) ? l : best)).u;
  return { id, part, points, width: 34, stop: true, up: ups(points, (p, i) => (i < 6 ? v3(0, 1, 0) : out(p)), 14), sway: points.map((_, i) => clamp(i * 0.8, 1, 8)), sight: v3(0, 200, 900) };
}

/** Along a step of the wall, seven up from the water, and out round each of the wall's ribs: a weave of one to a rib. */
function ledge(): RunLine {
  const points: Vec3[] = [];
  for (let x = -2620; x <= -936; x += 8) points.push(v3(x, 525 + 1 + CLEAR, wallLine(x) + 182.5 + 14 * Math.cos((2 * Math.PI * (x + 960)) / 240)));
  return { id: 'ledge', part: CITY, points, width: 20, faces: ups(points, () => v3(0, 1, 0), 40) };
}

/** Over the backs of a string of craft, along the way they go. */
function lane(id: string, at: readonly (readonly [number, number, number])[], land: Ground): RunLine {
  // Where the string goes in among the houses, the run goes over their roofs; and none begins inside a block.
  const own = at.filter((p) => p[2] < 3600);
  const needs = own.map((p) => Math.max(p[1] + 10, land.down(p[0], p[2], p[1] + 110) + 13));
  let points = own.map((p, i) => v3(p[0], Math.max(...needs.slice(Math.max(0, i - 2), i + 3)), p[2]));
  for (let k = 0; k < 10; k++) points = points.map((p, i) => (i === 0 || i === points.length - 1 ? p : scale(add(add(points[i - 1]!, points[i + 1]!), scale(p, 2)), 0.25)));
  return { id, part: CITY, points: through(points, 14), width: 22 };
}

/** The chain the boats haul on, on the water from the machine's feet through the Cut and under its bridges. */
export function chainAt(z: number): number {
  // Past the legs of the two low viaducts that stand in the canal.
  const by = (at: number, out: number) => out * Math.exp(-(((z - at) / 90) ** 2));
  return CANAL.x + by(2010, -8);
}
function chain(): RunLine {
  const points: Vec3[] = [];
  for (let z: number = CANAL.from; z <= CANAL.to; z += 12) points.push(v3(chainAt(z), 1.6, z));
  return { id: 'chain', part: CITY, points, width: 18 };
}

export interface ArchivePlan extends WorldPlan {
  info: WorldInfo;
}

export function buildArchive(info: WorldInfo, bin: ArrayBuffer): ArchivePlan {
  const solids = solidsOf(info, bin);
  const land = ground(solids.city);
  const w = (x: number) => wallLine(x);
  const parts: Part[] = [
    { id: CITY, pivot: { at: v3(0, 0, -AXIS), axis: v3(-1, 0, 0) }, angle: 0, solids: solids.city },
    { id: 'feet', parent: CITY, solids: solids.feet },
    { id: 'arm', parent: CITY, solids: solids.arm },
    { id: 'arm-after', parent: CITY, solids: solids.armAfter },
  ];
  const lines: RunLine[] = [
    ...RIBS.map((_, i) => limb(i, land)),
    arm('arm', 'arm', JOINTS.now, [v3(508, 600, 6), v3(538, 602, 52), v3(572, 622, 100)]),
    arm('arm-after', 'arm-after', JOINTS.after, [v3(640, 534, 292), v3(630, 578, 244), v3(619, 630, 200)]),
    ledge(),
    buttress('buttress-w', -1200, [v3(-1194, 120, w(1200) + 300), v3(-1172, 40, w(1200) + 336), v3(-1157, 6, w(1200) + 386), v3(-1155, 1.6, w(1200) + 450)]),
    buttress('buttress-e', 1200, [v3(1200, 130, w(1200) + 292), v3(1196, 52, w(1200) + 312), v3(1170, 9, w(1200) + 340), v3(1120, 1.6, w(1200) + 348), v3(1060, 1.6, w(1200) + 346)]),
    // The fourth string turns back on itself before the breach: the run lets go there, toward the machine.
    ...info.lanes.slice(0, 6).map((l, i) => lane(`lane-${i}`, i === 3 ? l.at.slice(0, l.at.findIndex((p) => p[0] < 1030)) : l.at, land)),
    chain(),
  ];
  const links: Link[] = [{ a: CITY, b: 'arm', metres: 0 }, { a: CITY, b: 'arm-after', metres: 0 }];
  const ears: Ear[] = [];
  const places: Place[] = [];
  const seats: Seat[] = [];
  return {
    id: 'archive',
    info,
    parts,
    links,
    lines,
    ears,
    places,
    seats,
    words: [],
    start: { at: v3(-700, 930, -2560), yaw: Math.PI, mode: 'seed', wings: v3(-190, 694, -500) },
    bound: { at: v3(0, 0, 1250), radius: 3300 },
    sun: norm(v3(-0.6, 0.62, -0.5)),
  };
}
