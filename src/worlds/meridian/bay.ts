import harbour from '../../../public/harbour/harbour.json';
import { add, cross, dist, dot, eulerOf, norm, scale, sub, v3, type Vec3 } from '../../sim/world/space';
import type { RunLine, Solid } from '../../sim/world/types';
import { LEAN_NOW, MULLIONS, onRing, ringOf } from './ring';

/**
 * The bay of ribs: what holds up the ring that fell against the harbour, and the first thing in the world shaped to be
 * run. Each rib is a great C open to the sea; its face is a run from the quay, up, over your head, and out along the
 * roof beam under the glass. Numbers from the harbour drawing (`harbour/mass/mass.py`); north there is -z here.
 *
 * The bay was built for the ring at rest, so it is laid against the ring at its present lean, never at another.
 */

const TAN = Math.tan(LEAN_NOW);
const COT = 1 / TAN;
/** The foot line: an arc open to the sea in the north. */
export const BAY = { cx: 930, r: 1000, mid: 150, x0: 440, x1: 1390, spacing: 62 } as const;
export const QUAY = 2.2;
/** The ledges behind the quay: front edge (metres out from the foot line, negative is back), bottom, top. */
export const TIERS: readonly [number, number, number][] = [
  [-1.5, QUAY, 8],
  [-7.5, 8, 14],
  [-14, 14, 20.5],
];
const CY = BAY.mid + BAY.r;
const U0 = Math.asin((BAY.x0 - BAY.cx) / BAY.r) * BAY.r;
const U1 = Math.asin((BAY.x1 - BAY.cx) / BAY.r) * BAY.r;
/** Where the quay widens into a landing, by the rib the route climbs. */
export const LANDING_X = 1290;
const UC = Math.asin((LANDING_X - BAY.cx) / BAY.r) * BAY.r;

/** A point of the bay: `u` metres along the foot line from its middle (east is +), `v` metres out to sea, `up` high. */
export function bayPoint(u: number, v: number, up: number): Vec3 {
  const a = u / BAY.r;
  const r = BAY.r - v;
  return v3(BAY.cx + r * Math.sin(a), up, -(CY - r * Math.cos(a)));
}
/** Along the foot line, and out to sea from it, at `u`. */
const alongAt = (u: number): Vec3 => v3(Math.cos(u / BAY.r), 0, -Math.sin(u / BAY.r));
const outAt = (u: number): Vec3 => v3(-Math.sin(u / BAY.r), 0, -Math.cos(u / BAY.r));
export const footNorth = (u: number): number => CY - BAY.r * Math.cos(u / BAY.r);
export const uOfX = (x: number): number => Math.asin((x - BAY.cx) / BAY.r) * BAY.r;
/** A rib's height: its head just under the glass, which it holds up. */
export const ribHeight = (u: number): number => (footNorth(u) * COT - 10) / (1 - 0.26 * COT);

/** The rib's face, as a fraction of its height out to sea, at a fraction t of the way up: back, upright, then over. */
const FV: [number, number][] = [[0, 0], [0.05, -0.045], [0.12, -0.1], [0.22, -0.145], [0.35, -0.17], [0.48, -0.16], [0.6, -0.115], [0.72, -0.045], [0.84, 0.065], [0.93, 0.165], [1, 0.26]];
function front(t: number): number {
  const c = Math.min(Math.max(t, 0), 1);
  for (let i = 1; i < FV.length; i++)
    if (c <= FV[i]![0]) {
      const [t0, v0] = FV[i - 1]!;
      const [t1, v1] = FV[i]!;
      return v0 + ((v1 - v0) * (c - t0)) / (t1 - t0);
    }
  return FV[FV.length - 1]![1];
}
const smoothFront = (t: number): number => [-0.04, -0.02, 0, 0.02, 0.04].reduce((s, d) => s + front(t + d), 0) / 5;

/** The face at a fraction t up a rib of height h: how far out to sea, and how high. The foot flares forward. */
export function ribFace(h: number, t: number): { v: number; up: number } {
  return { v: h * smoothFront(t) + (t < 0.08 ? 7 * (1 - t / 0.08) ** 2 : 0), up: 1 + (h - 1) * t };
}
const ribHalf = (t: number): number => 11.5 - 3 * t + 9 * Math.exp(-t / 0.07) + 3.5 * Math.max(0, (t - 0.8) / 0.2) ** 2;

/** One rib every 62 m along the arc: fifteen. The drawing's sixteenth, at x 1,363, stood where the rim lies. */
export const RIBS: number[] = [];
for (let u = U0 + 30; u < U1 - 20; u += BAY.spacing) if (BAY.cx + BAY.r * Math.sin(u / BAY.r) < 1340) RIBS.push(u);
/** The rib the landing stands before: the one the way up goes by. */
export const ROUTE_RIB = RIBS.reduce((best, u, i) => (Math.abs(u - UC - 18) < Math.abs(RIBS[best]! - UC - 18) ? i : best), 0);
const BEAM_LENGTHS = [150, 95, 210, 120, 175, 80, 230, 140];
/** Down and out from the glass's underside: the way a body hangs from a roof beam. */
const UNDER = onRing(0, 0, -1);
const UPSLOPE = onRing(0, 1, 0);
/** A line rides this far off the stone it is laid on. */
const OFF = 4.5;
/** And how far under a beam it hangs. */
const HANGS = 3.7;
/** Where the route's beam breaks off: at the tear's lower edge, s 606. */
export const ROUTE_BEAM_END_S = 606;

/** A box from an orthonormal basis: `size` along X, Y, Z, centred at `at`. */
function oriented(at: Vec3, X: Vec3, Y: Vec3, Z: Vec3, size: Vec3, is: string): Solid {
  return { at, size, rot: eulerOf(X, Y, Z), is };
}
/** A box standing on the bay: `su` along the arc, `sv` out to sea, `sup` high from `up`. */
function bayBox(u: number, v: number, up: number, su: number, sv: number, sup: number, is: string): Solid {
  const X = alongAt(u);
  const Y = v3(0, 1, 0);
  return oriented(bayPoint(u, v, up + sup / 2), X, Y, cross(X, Y), v3(su, sup, sv), is);
}

export interface Beam {
  rib: number;
  from: Vec3;
  dir: Vec3;
  length: number;
}

/** The roof beam from rib i: out from its head under the glass, up the ring's slope, broken off at its own length. */
export function beamOf(i: number): Beam {
  const u = RIBS[i]!;
  const h = ribHeight(u);
  const from = bayPoint(u, h * 0.26 - 6, h + 3);
  const dir = norm(add(UPSLOPE, v3(-Math.sin(u / BAY.r) * 0.35, 0, 0)));
  let length = BEAM_LENGTHS[i % BEAM_LENGTHS.length]!;
  if (i === ROUTE_RIB) length = (ROUTE_BEAM_END_S - ringOf(from).y) / ringOf(dir).y;
  return { rib: i, from, dir, length };
}
/** How deep the beam hangs under its top at a fraction k of its length: it tapers to its broken end. */
const beamDepth = (k: number): number => 5 * (1 - 0.55 * k);

/** All the bay's stone and iron: ribs, heads, beams, quay, ledges, and the hollows between the ribs. */
export function baySolids(): Solid[] {
  const out: Solid[] = [];
  RIBS.forEach((u, i) => {
    const h = ribHeight(u);
    const X = alongAt(u);
    const N = 24;
    for (let j = 0; j < N; j++) {
      const t0 = j / N;
      const t1 = (j + 1) / N;
      const a = ribFace(h, t0);
      const b = ribFace(h, t1);
      const A = bayPoint(u, a.v, a.up);
      const B = bayPoint(u, b.v, b.up);
      const Z = norm(sub(B, A));
      const Y = norm(cross(Z, X));
      const tm = (t0 + t1) / 2;
      const m = ribFace(h, tm);
      // As deep as the drawing, but never within 3 m of the glass it holds up.
      const glassV = (m.up + 9) * TAN - footNorth(u);
      let depth = Math.max(7, m.v - Math.min(Math.max(m.v - (46 - 26 * tm), glassV), m.v - 7));
      const mid = scale(add(A, B), 0.5);
      const half = ribHalf(tm);
      const length = dist(A, B) + 0.6;
      while (depth > 4) {
        const back = sub(mid, scale(Y, depth));
        const corners = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => add(back, add(scale(X, sx * half), scale(Z, (sz * length) / 2)))));
        if (corners.every((c) => c.y < -c.z * COT - 3)) break;
        depth -= 1;
      }
      out.push(oriented(sub(mid, scale(Y, depth / 2)), X, Y, Z, v3(half * 2, depth, length), 'rib'));
    }
    // The head: two iron jaws up either side of the roof beam, which lies on the pin between them. The way up swings wide
    // round them.
    const top = bayPoint(u, h * 0.26 - 2, h);
    const jaw = (k: number, up: number, under: number, deep: number, long: number): Solid =>
      oriented(add(add(top, scale(X, k * 3.7)), add(scale(UPSLOPE, up), scale(UNDER, under))), X, cross(UPSLOPE, X), UPSLOPE, v3(4.6, deep, long), 'head');
    for (const k of [-1, 1]) out.push(jaw(k, -4, 4.5, 11.5, 22), jaw(k, 12, 0.5, 7, 10));
    out.push(oriented(add(top, add(scale(UPSLOPE, -1.6), scale(UNDER, 6.9))), X, cross(UPSLOPE, X), UPSLOPE, v3(16.8, 3.9, 3.9), 'head'));
    // Its roof beam, in three tapering lengths.
    const beam = beamOf(i);
    const side = norm(cross(beam.dir, UNDER));
    for (let k = 0; k < 3; k++) {
      const l0 = (beam.length * k) / 3;
      const l1 = (beam.length * (k + 1)) / 3;
      const depth = beamDepth((k + 0.5) / 3);
      const at = add(add(beam.from, scale(beam.dir, (l0 + l1) / 2)), scale(UNDER, (depth - 1) / 2));
      out.push(oriented(at, side, scale(UNDER, -1), beam.dir, v3(2, depth + 1, l1 - l0 + (k < 2 ? 0.4 : 0)), 'beam'));
    }
  });

  // The quay, its landing and piers, and the three ledges behind it, in short lengths along the arc.
  const quayOut = (u: number): number => {
    let v = 15;
    for (const [c, w, d] of [[UC + 18, 46, 46], [UC - 92, 15, 26], [UC - 190, 13, 22], [UC - 330, 16, 28], [UC - 500, 14, 22]] as const) v = Math.max(v, 15 + d * Math.min(Math.max((w - Math.abs(u - c)) / 9, 0), 1));
    return v;
  };
  for (let u = U0; u < U1; u += 12) {
    const um = u + 6;
    const front = quayOut(um);
    out.push(bayBox(um, (front - 1.5) / 2, QUAY - 11, 12.4, front + 1.5, 11, 'quay'));
    // Its sea edge slopes into the water, so a body skimming in rides up onto it.
    const X = alongAt(um);
    const lo = bayPoint(um, front + 7, -0.8);
    const hi = bayPoint(um, front, QUAY);
    const Z = norm(sub(hi, lo));
    const Y = norm(cross(Z, X));
    out.push(oriented(sub(scale(add(lo, hi), 0.5), scale(Y, 1)), X, Y, Z, v3(12.4, 2, dist(lo, hi)), 'slip'));
    for (const [v, , top] of TIERS) out.push(bayBox(um, (v - 46) / 2, top - 12, 12.4, v + 46, 12, 'ledge'));
  }

  // What stands on it that a body can run into, as the harbour was built: the doors' spurs, seats, stores, nets, slats.
  for (const [is, all] of Object.entries(harbour.stands as Record<string, number[][]>))
    for (const [x, y, z, turn, half, deep, high] of all as [number, number, number, number, number, number, number][])
      out.push({ at: v3(x, y + high / 2, z), size: v3(2 * half, high, deep), rot: v3(0, turn, 0), is });

  // The hollows: their back walls follow the glass up and over, 7 m under it.
  for (let g = 0; g < RIBS.length - 1; g++) {
    for (let c = 1; c <= 3; c++) {
      const u = RIBS[g]! + (RIBS[g + 1]! - RIBS[g]!) * (c / 4);
      const h = ribHeight(u);
      const X = alongAt(u);
      const back = (z: number): number => {
        const tt = Math.min(1, (z - 1) / (h - 1));
        const vf = h * smoothFront(tt);
        return Math.min(Math.max(vf - (40 - 14 * tt), (z + 7) * TAN - footNorth(u)), vf - 9);
      };
      const K = 8;
      for (let k = 0; k < K; k++) {
        const z0 = 18 + ((h + 2 - 18) * k) / K;
        const z1 = 18 + ((h + 2 - 18) * (k + 1)) / K;
        const A = bayPoint(u, back(z0), z0);
        const B = bayPoint(u, back(z1), z1);
        const Z = norm(sub(B, A));
        const Y = norm(cross(Z, X));
        out.push(oriented(sub(scale(add(A, B), 0.5), scale(Y, 2)), X, Y, Z, v3((RIBS[g + 1]! - RIBS[g]!) / 3 + 1, 4, dist(A, B) + 0.5), 'hollow'));
      }
    }
  }
  return out;
}

/** A point on a way: where, the way out from the stone, how far the hands may swing there, and round what (1/metres). */
export interface Way {
  at: Vec3;
  up: Vec3;
  sway: number;
  hub: number;
}

/** Cuts corners off a way twice, keeping its ends: a line the body can follow at speed. */
export function rounded(way: Way[], passes = 2): Way[] {
  const mix = (a: Way, b: Way, k: number): Way => ({
    at: add(scale(a.at, 1 - k), scale(b.at, k)),
    up: norm(add(scale(a.up, 1 - k), scale(b.up, k))),
    sway: a.sway + (b.sway - a.sway) * k,
    hub: a.hub + (b.hub - a.hub) * k,
  });
  let w = way;
  for (let k = 0; k < passes; k++) {
    const next: Way[] = [w[0]!];
    for (let i = 0; i < w.length - 1; i++) next.push(mix(w[i]!, w[i + 1]!, 0.25), mix(w[i]!, w[i + 1]!, 0.75));
    next.push(w[w.length - 1]!);
    w = next;
  }
  return w;
}

/** How far the way swings out round a rib's head, and over how many metres it comes and goes. */
const ROUND_HEAD = { out: 17, over: 64 };

/** Off a beam the Voyager hangs from its middle, and may swing up to this far round it, radians. */
const ROUND = 1.05;

/** Under the glass a blade's edge hangs up to 3 m, as they tilt today; a hull's room below that. */
const BLADES = -5.2;

/** Where the lens hangs level in lakes, their north edges dip this far under the glass's plane. */
const LAKES_DIP = -10.4;
const lakesOver = (p: Vec3): number => {
  const s = Math.min(1, Math.max(0, (p.y - 432) / 24)) * Math.min(1, Math.max(0, (612 - p.y) / 16));
  return p.x > 296 && p.x < 904 ? s : 0;
};

/** How far round a beam there is room to swing both ways, short of the blades and of the mullions, 4 m proud of the glass. */
function swingRoom(at: Vec3, side: Vec3, hub: number): number {
  const clear = (angle: number): boolean =>
    [-1, 1].every((s) => {
      const p = ringOf(add(at, add(scale(side, s * hub * Math.sin(angle)), scale(UNDER, hub * (Math.cos(angle) - 1)))));
      return p.z < BLADES + (LAKES_DIP - 2.5 - BLADES) * lakesOver(p) && MULLIONS.every((m) => Math.abs(p.x - m) > (m === 0 ? 7 : 3) + 4 || p.z < -4 - 3);
    });
  let angle = 0;
  while (angle < ROUND && clear(angle + 0.05)) angle += 0.05;
  return angle;
}

/** A way up a rib joins its face this high, having gone over the door at its foot. */
const FACE_FROM = 30;
/** One bend from the quay at `a` over the door's roof to the rib's face at `b`, meeting it along `on`. */
function overDoor(u: number, a: { v: number; up: number }, b: { v: number; up: number }, on: { v: number; up: number }): Way[] {
  const l = Math.hypot(b.v - a.v, b.up - a.up);
  return [0, 1, 2, 3, 4, 5, 6].map((k) => {
    const s = k / 7;
    const [h1, h2, h3] = [s ** 3 - 2 * s * s + s, 3 * s * s - 2 * s ** 3, s ** 3 - s * s];
    return {
      at: bayPoint(u, a.v + (b.v - a.v) * h2 - 0.3 * l * h1 + 0.9 * l * on.v * h3, a.up + (b.up - a.up) * h2 + 0.9 * l * on.up * h3),
      up: norm(add(scale(outAt(u), s * on.up), v3(0, 1 - s - s * on.v, 0))),
      sway: 0,
      hub: 0,
    };
  });
}

/** The way up rib i: across the quay, over the roof of the door at its foot, up the face, over, and out along the beam. */
export function ribWay(i: number, tail: Way[] = []): Way[] {
  const u = RIBS[i]!;
  const h = ribHeight(u);
  const O = outAt(u);
  const flat = v3(0, 1, 0);
  const flatOut = { at: bayPoint(u, 46, QUAY + 1.6), up: flat, sway: 0, hub: 0 };
  const way: Way[] = [];
  for (let t = 0.02; t <= 1.0001; t += t < 0.85 ? 0.03 : 0.015) {
    const a = ribFace(h, t - 0.004);
    const b = ribFace(h, t + 0.004);
    const dv = b.v - a.v;
    const dz = b.up - a.up;
    const l = Math.hypot(dv, dz);
    const nv = dz / l;
    const nz = -dv / l;
    const f = ribFace(h, t);
    const up = nz * OFF + f.up;
    if (up < FACE_FROM) continue;
    if (way.length === 0) way.push(flatOut, ...overDoor(u, { v: 38, up: QUAY + 1.6 }, { v: f.v + nv * OFF, up }, { v: dv / l, up: dz / l }));
    // Out to a hull's length from the face's edge, coming in from the quay.
    const sway = (ribHalf(Math.min(t, 0.8)) - 2.2) * Math.min(1, Math.max(0, (t - 0.03) / 0.12));
    way.push({ at: bayPoint(u, f.v + nv * OFF, up), up: norm(add(scale(O, nv), v3(0, nz, 0))), sway, hub: 0 });
  }
  const beam = beamOf(i);
  const under = (l: number): Way => {
    const deep = beamDepth(l / beam.length);
    const on = add(beam.from, scale(beam.dir, l));
    const near = ringOf(add(on, scale(UNDER, deep + HANGS)));
    // Under the lakes it hangs lower, clear of their edges.
    const lower = Math.max(0, near.z - (LAKES_DIP - 4.2)) * lakesOver(near);
    const hub = deep / 2 + HANGS + lower;
    const at = add(on, scale(UNDER, deep + HANGS + lower));
    return { at, up: UNDER, sway: hub * swingRoom(at, norm(cross(beam.dir, UNDER)), hub), hub: 1 / hub };
  };
  const join = Math.max(20, dot(sub(way[way.length - 1]!.at, beam.from), beam.dir) + 14);
  for (let l = join; l < beam.length - 0.5; l += 9) way.push(under(l));
  // The iron head hangs into the curl, so the way is thrown out round it, and drops back in under the beam.
  const head = bayPoint(u, h * 0.26 + 3, h - 8);
  for (const w of way) {
    const near = Math.min(1, Math.max(0, 1 - (dist(w.at, head) - 14) / ROUND_HEAD.over));
    w.at = add(w.at, scale(w.up, ROUND_HEAD.out * near * near * (3 - 2 * near)));
  }
  way.push({ ...under(beam.length - 0.5), ...(tail.length > 0 ? { sway: 0 } : {}) }, ...tail);
  return rounded(way);
}

/** The note each rib rings at when a body goes over its head: the taller the lower, on one scale, so any of them agree. */
export const RIB_NOTES: readonly number[] = (() => {
  const scale5 = [0, 3, 5, 7, 10];
  const tallest = RIBS.map((u, i) => ({ i, h: ribHeight(u) })).sort((a, b) => b.h - a.h);
  const notes: number[] = [];
  tallest.forEach(({ i }, rank) => (notes[i] = 73.42 * 2 ** ((12 * Math.floor(rank / 5) + scale5[rank % 5]!) / 12)));
  return notes;
})();
/** The head of rib i, which rings. */
export const ribHead = (i: number): Vec3 => bayPoint(RIBS[i]!, ribHeight(RIBS[i]!) * 0.26, ribHeight(RIBS[i]!));

/** Where the way along rib i's beam runs out, at its broken end. */
export function beamEnd(i: number): Vec3 {
  const beam = beamOf(i);
  return add(add(beam.from, scale(beam.dir, beam.length - 0.5)), scale(UNDER, beamDepth(1) + HANGS));
}

/** Every rib can be climbed: one line each, up the face and out along its beam to the broken end. One may go on. */
export function ribLines(part: string, goesOn = -1, tail: Way[] = []): RunLine[] {
  return RIBS.map((_, i) => {
    const way = ribWay(i, i === goesOn ? tail : []);
    return { id: `rib-${i}`, part, points: way.map((w) => w.at), up: way.map((w) => w.up), sway: way.map((w) => w.sway), hub: way.map((w) => w.hub), sight: bayPoint(RIBS[i]! + (RIBS[i]! > 0 ? -430 : 430), 20, 0), width: 6 };
  });
}
