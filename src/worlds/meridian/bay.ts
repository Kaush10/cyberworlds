import { add, cross, dist, dot, eulerOf, norm, scale, sub, v3, type Vec3 } from '../../sim/world/space';
import type { RunLine, Solid } from '../../sim/world/types';
import { LEAN_NOW, onRing, ringOf } from './ring';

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
    // The head: stacked iron blocks that take the roof, lifted clear of the way under them.
    const vt = h * 0.26;
    // (The drawing stacks three; here one, set back over the face's lip, so the way over stays 3 m clear of it.)
    out.push(bayBox(u, vt - 7, h - 2, 17, 8, 4, 'head'));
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

/** Cuts corners off a polyline twice, keeping its ends: a line the body can follow at speed. */
export function rounded(points: Vec3[], ups: Vec3[], passes = 2): { points: Vec3[]; up: Vec3[] } {
  let p = points;
  let u = ups;
  for (let k = 0; k < passes; k++) {
    const np: Vec3[] = [p[0]!];
    const nu: Vec3[] = [u[0]!];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i]!;
      const b = p[i + 1]!;
      np.push(add(scale(a, 0.75), scale(b, 0.25)), add(scale(a, 0.25), scale(b, 0.75)));
      nu.push(norm(add(scale(u[i]!, 0.75), scale(u[i + 1]!, 0.25))), norm(add(scale(u[i]!, 0.25), scale(u[i + 1]!, 0.75))));
    }
    np.push(p[p.length - 1]!);
    nu.push(u[u.length - 1]!);
    p = np;
    u = nu;
  }
  return { points: p, up: u };
}

/** The way up rib i as points and their outward sides: across the quay, up the face, over, and out along the beam. */
export function ribWay(i: number, tail: Vec3[] = [], tailUp: Vec3[] = []): { points: Vec3[]; up: Vec3[] } {
  const u = RIBS[i]!;
  const h = ribHeight(u);
  const O = outAt(u);
  const pts: Vec3[] = [bayPoint(u, 46, QUAY + 1.6), bayPoint(u, 24, QUAY + 1.6)];
  const ups: Vec3[] = [v3(0, 1, 0), v3(0, 1, 0)];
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
    if (up < QUAY + 4.5) continue;
    pts.push(bayPoint(u, f.v + nv * OFF, up));
    ups.push(norm(add(scale(O, nv), v3(0, nz, 0))));
  }
  const beam = beamOf(i);
  const under = (l: number): Vec3 => add(add(beam.from, scale(beam.dir, l)), scale(UNDER, beamDepth(l / beam.length) + OFF));
  const last = pts[pts.length - 1]!;
  const join = Math.max(20, dot(sub(last, beam.from), beam.dir) + 14);
  for (let l = join; l < beam.length - 0.5; l += 18) {
    pts.push(under(l));
    ups.push(UNDER);
  }
  pts.push(under(beam.length - 0.5), ...tail);
  ups.push(UNDER, ...tailUp);
  return rounded(pts, ups);
}

/** Where the way along rib i's beam runs out, at its broken end. */
export function beamEnd(i: number): Vec3 {
  const beam = beamOf(i);
  return add(add(beam.from, scale(beam.dir, beam.length - 0.5)), scale(UNDER, beamDepth(1) + OFF));
}

/** Every rib can be climbed: one line each, up the face and out along its beam to the broken end. One may go on. */
export function ribLines(part: string, goesOn = -1, tail: Vec3[] = [], tailUp: Vec3[] = []): RunLine[] {
  return RIBS.map((_, i) => {
    const way = i === goesOn ? ribWay(i, tail, tailUp) : ribWay(i);
    return { id: `rib-${i}`, part, points: way.points, up: way.up, width: 6 };
  });
}
