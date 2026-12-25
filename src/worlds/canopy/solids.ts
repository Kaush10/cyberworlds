import { clamp, norm, smooth, v3, type Vec3 } from '../../sim/world/space';
import type { Shape } from '../../sim/world/types';
import { type Bough, type GreatTree, groundAt, type Land, type LesserTree, type Ring } from './land';

/**
 * What a body meets in World II: the crater's ground, the roof of crowns and its woven floor, the great trunks and their
 * boughs, the lesser trunks, the rings and the hub. Each says how far off a point is, from the same numbers the picture
 * is drawn with: a fin of root, a ridge of bark or a rift in the roof stands where it is seen.
 */

const TAU = Math.PI * 2;

/** A small, repeatable noise for the shapes made here. It meets itself after a whole turn of `a`, so what is wound round a trunk closes. */
export function wobble(seed: number, a: number, b: number): number {
  return Math.sin(a * 2 + seed * 0.37) * 0.5 + Math.sin(a * 3 - b * 0.9 + seed * 1.3) * 0.3 + Math.sin(b * 2.3 + a + seed * 2.1) * 0.2;
}

/** Where a great trunk's axis stands at height y. */
export function trunkAxis(t: GreatTree, y: number): [number, number] {
  const k = Math.max(y, 0) / t.fork;
  return [t.at[0] + t.lean[0] * k * k, t.at[1] + t.lean[1] * k * k];
}

/** Metres from a great trunk's axis to its bark at height y, round toward `angle`: fins at its foot, ridges all the way up. */
export function trunkRadius(t: GreatTree, y: number, angle: number): number {
  const h = Math.max(y, 0);
  let r = t.radius * (1 + 0.55 * Math.exp(-h / 45)) * (1 - 0.18 * Math.min(h / t.fork, 1.2));
  const buttresses = t.buttresses;
  for (let k = 0; k < buttresses.length; k++) {
    const reach = finReach(t, k, h);
    const fa = finAngle(buttresses[k]!, k, h);
    const d = Math.atan2(Math.sin(angle - fa), Math.cos(angle - fa));
    // A fin keeps its thickness however far it runs: its angle narrows with its reach.
    const w = 13 / (t.radius + reach * 0.6);
    r += reach * Math.exp(-(d * d) / (w * w));
  }
  const turn = angle + t.twist * TAU * (h / t.fork);
  r += 4.5 * (Math.pow(Math.abs(Math.sin(turn * 11 + wobble(t.seed, turn * 3, h / 50))), 0.6) - 0.6);
  // Past the fork it closes in on itself, inside its boughs.
  return r * (1 - 0.5 * Math.min(Math.max(y - t.fork, 0) / 90, 1)) ** 2;
}
/** How far the k-th fin of root runs out at height h, and round which way it runs there. */
export const finReach = (t: GreatTree, k: number, h: number): number => t.radius * (1.1 + 0.6 * ((t.seed >> k) & 1)) * Math.exp(-h / (70 + 25 * (k % 3)));
export const finAngle = (b: number, k: number, h: number): number => b + 0.07 * Math.sin(h / 37 + k);
/** Height to which a great trunk is drawn and stands: a little past its fork. */
export const trunkTop = (t: GreatTree): number => t.fork + 90;

/** The bearings of the five fins at a lesser trunk's foot. */
export const LESSER_FINS = [0, 1.31, 2.62, 3.93, 5.24] as const;
/** The one shape of every lesser trunk, a metre wide and a metre tall: from its axis to its bark at height y, round toward `a`. */
export function lesserRadius(y: number, a: number): number {
  let r = (1 + 0.7 * Math.exp(-y / 0.04)) * (1 - 0.25 * y) + 0.06 * (Math.abs(Math.sin(a * 9 + y * 30)) - 0.5);
  for (let k = 0; k < LESSER_FINS.length; k++) {
    const d = Math.atan2(Math.sin(a - LESSER_FINS[k]!), Math.cos(a - LESSER_FINS[k]!));
    r += 2.2 * Math.exp(-y / (0.03 + 0.012 * k)) * Math.exp(-(d * d) / 0.02);
  }
  return r;
}
/** How much of that metre stands under the water, how tall it is stretched, and how far it is turned, which takes its bark from bearing a to a - turn. */
export const LESSER_SUNK = 0.01;
export const lesserTall = (t: LesserTree): number => t.top + 10;
export const lesserTurn = (t: LesserTree): number => t.seed % 7;
/** Metres from a lesser trunk's axis to its bark at height y, round toward `angle`, both the world's. */
export const lesserBark = (t: LesserTree, y: number, angle: number): number => t.radius * lesserRadius(clamp(y / lesserTall(t) + LESSER_SUNK, 0, 1), angle + lesserTurn(t));

/** Fins, ridges and rifts make no true distance: a body that trusts a share of it never passes into what it measures. */
const SURE = 0.55;

const setNorm = (out: Vec3, x: number, y: number, z: number) => {
  const l = Math.sqrt(x * x + y * y + z * z);
  if (l > 1e-9) { out.x = x / l; out.y = y / l; out.z = z / l; }
  else { out.x = 0; out.y = 1; out.z = 0; }
};

/** The ground of the crater and of the land round it. Under the mere it lies a little deeper than it is drawn, so whatever skims the water keeps clear of it. */
export function groundShape(land: Land): Shape {
  const h = (x: number, z: number) => {
    const g = groundAt(land, x, z);
    return g - 6 * (1 - smooth(g / 3));
  };
  return {
    at: v3(),
    radius: 40000,
    is: 'ground',
    near(p, out) {
      const e = 3;
      setNorm(out, (h(p.x - e, p.z) - h(p.x + e, p.z)) / (2 * e), 1, (h(p.x, p.z - e) - h(p.x, p.z + e)) / (2 * e));
      return (p.y - h(p.x, p.z)) * out.y;
    },
  };
}

/**
 * The roof between two distances from the star's foot: the crowns from their tops to their undersides, open in the rifts
 * and, under the star, in the gaps of the woven floor.
 */
export function roofShape(land: Land, inner: number, outer: number, is: string): Shape {
  const { info } = land;
  const woven = info.floor.edge + 60;
  const [sx, sy, sz] = info.star.at;
  const nestBase = info.grids.nest.base;
  // Metres in from the nearest open edge, across: a rift, a gap, or the ring's own bounds.
  const side = (x: number, y: number, z: number) => {
    const r = Math.hypot(x, z);
    let s = Math.min(land.rift.at(x, z, 0), r - inner, outer - r);
    if (r < woven) {
      const k = (sy - nestBase) / Math.max(sy - y, 1);
      s = Math.min(s, land.woven.at(sx + (x - sx) * k, sz + (z - sz) * k, 0));
    }
    return s;
  };
  return {
    at: v3(0, 1150, 0),
    radius: Math.min(outer, 3000) + 400,
    is,
    near(p, out) {
      const top = land.top.at(p.x, p.z);
      // No roof here: a step a march may safely take.
      if (top < 60) { out.x = 0; out.y = 1; out.z = 0; return 25; }
      const under = land.under.at(p.x, p.z);
      const up = (p.y - top) * 0.7, down = (under - p.y) * 0.7;
      const across = side(p.x, p.y, p.z);
      const d = Math.max(up, down, -across);
      if (d === up) {
        const e = 4;
        setNorm(out, (land.top.at(p.x - e, p.z) - land.top.at(p.x + e, p.z)) / (2 * e), 1, (land.top.at(p.x, p.z - e) - land.top.at(p.x, p.z + e)) / (2 * e));
      } else if (d === down) { out.x = 0; out.y = -1; out.z = 0; }
      else {
        const e = 2;
        setNorm(out, side(p.x - e, p.y, p.z) - side(p.x + e, p.y, p.z), 0, side(p.x, p.y, p.z - e) - side(p.x, p.y, p.z + e));
      }
      return d * SURE;
    },
  };
}

/** A great trunk from under the water to a little past its fork. */
export function trunkShape(t: GreatTree): Shape {
  const top = trunkTop(t);
  const [mx, mz] = trunkAxis(t, top / 2);
  const reach = t.radius * 3.4 + Math.hypot(...t.lean);
  return {
    at: v3(mx, top / 2 - 5, mz),
    radius: Math.hypot(top / 2 + 6, reach),
    is: 'trunk',
    near(p, out) {
      const y = clamp(p.y, -10, top);
      const k = Math.max(y, 0) / t.fork;
      const ax = t.at[0] + t.lean[0] * k * k;
      const az = t.at[1] + t.lean[1] * k * k;
      const dx = p.x - ax, dz = p.z - az, d = Math.hypot(dx, dz) || 1e-6;
      const across = (d - trunkRadius(t, y, Math.atan2(dz, dx))) * SURE;
      const above = p.y - top, below = -10 - p.y;
      const most = Math.max(across, above, below);
      if (most === across) { out.x = dx / d; out.y = 0; out.z = dz / d; }
      else { out.x = 0; out.y = most === above ? 1 : -1; out.z = 0; }
      return most;
    },
  };
}

interface Limb {
  points: Vec3[];
  radii: number[];
  at: Vec3;
  reach: number;
}

/** A great tree's boughs, each a chain of tapering pieces from its fork to the crown it holds up. */
export function boughShape(boughs: readonly Bough[]): Shape {
  const limbs: Limb[] = boughs.map((b) => {
    const points = b.points.map(([x, y, z]) => v3(x, y, z));
    const n = points.length - 1;
    const radii = points.map((_, k) => b.radius[0] + (b.radius[1] - b.radius[0]) * Math.pow(k / n, 0.8));
    const lo = points.reduce((m, p) => v3(Math.min(m.x, p.x), Math.min(m.y, p.y), Math.min(m.z, p.z)));
    const hi = points.reduce((m, p) => v3(Math.max(m.x, p.x), Math.max(m.y, p.y), Math.max(m.z, p.z)));
    const at = v3((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2);
    return { points, radii, at, reach: Math.hypot(hi.x - at.x, hi.y - at.y, hi.z - at.z) + b.radius[0] * 1.1 };
  });
  const lo = limbs.reduce((m, l) => v3(Math.min(m.x, l.at.x - l.reach), Math.min(m.y, l.at.y - l.reach), Math.min(m.z, l.at.z - l.reach)), v3(Infinity, Infinity, Infinity));
  const hi = limbs.reduce((m, l) => v3(Math.max(m.x, l.at.x + l.reach), Math.max(m.y, l.at.y + l.reach), Math.max(m.z, l.at.z + l.reach)), v3(-Infinity, -Infinity, -Infinity));
  const at = v3((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2);
  return {
    at,
    radius: Math.hypot(hi.x - at.x, hi.y - at.y, hi.z - at.z),
    is: 'bough',
    near(p, out) {
      let best = Infinity;
      const px = p.x, py = p.y, pz = p.z;
      for (let li = 0; li < limbs.length; li++) {
        const l = limbs[li]!;
        const ldx = px - l.at.x, ldy = py - l.at.y, ldz = pz - l.at.z;
        const lim = best + l.reach;
        if (lim > 0 && ldx * ldx + ldy * ldy + ldz * ldz > lim * lim) continue;
        const pts = l.points, rads = l.radii;
        for (let k = 0; k < pts.length - 1; k++) {
          const a = pts[k]!, b = pts[k + 1]!;
          const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
          const apx = px - a.x, apy = py - a.y, apz = pz - a.z;
          const u = clamp((apx * abx + apy * aby + apz * abz) / (abx * abx + aby * aby + abz * abz), 0, 1);
          const ox = apx - abx * u, oy = apy - aby * u, oz = apz - abz * u;
          const g = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1e-6;
          const d = g - (rads[k]! + (rads[k + 1]! - rads[k]!) * u);
          if (d < best) { best = d; out.x = ox / g; out.y = oy / g; out.z = oz / g; }
        }
      }
      return best * 0.9;
    },
  };
}

/** Every lesser trunk, filed by where it stands so a question asks only the few near it. */
export function lesserShape(land: Land): Shape {
  const CELL = 250, half = land.info.wall.foot + 250, n = Math.ceil((2 * half) / CELL);
  const cells: number[][] = Array.from({ length: n * n }, () => []);
  const trees = land.info.lesser;
  trees.forEach((t, i) => cells[Math.floor((t.at[1] + half) / CELL) * n + Math.floor((t.at[0] + half) / CELL)]!.push(i));
  // Nothing outside the nine cells round a point is nearer than this.
  const FAR = CELL - 50;
  return {
    at: v3(0, 500, 0),
    radius: half * 1.5,
    is: 'lesser',
    near(p, out) {
      const ci = Math.floor((p.x + half) / CELL), ck = Math.floor((p.z + half) / CELL);
      let best = FAR;
      out.x = 0; out.y = 1; out.z = 0;
      for (let k = ck - 1; k <= ck + 1; k++) {
        if (k < 0 || k >= n) continue;
        const row = k * n;
        for (let i = ci - 1; i <= ci + 1; i++) {
          if (i < 0 || i >= n) continue;
          const cell = cells[row + i]!;
          for (let c = 0; c < cell.length; c++) {
            const t = trees[cell[c]!]!;
            const dx = p.x - t.at[0], dz = p.z - t.at[1], g = Math.hypot(dx, dz) || 1e-6;
            const across = (g - lesserBark(t, p.y, Math.atan2(dz, dx))) * SURE;
            const d = Math.max(across, p.y - t.top, -10 - p.y);
            if (d < best) {
              best = d;
              if (d === across) { out.x = dx / g; out.y = 0; out.z = dz / g; }
              else { out.x = 0; out.y = d === p.y - t.top ? 1 : -1; out.z = 0; }
            }
          }
        }
      }
      return best;
    },
  };
}

/** A ring round the star, as it lies held: its centre, the axis it lies round, its radius and its thickness. */
export function ringShape(ring: Ring, centre: Vec3): Shape {
  const n = norm(v3(...ring.normal));
  const nx = n.x, ny = n.y, nz = n.z;
  const cx = centre.x, cy = centre.y, cz = centre.z;
  const rad = ring.radius, tube = ring.tube;
  return {
    at: centre,
    radius: rad + tube,
    is: 'ring',
    near(p, out) {
      const qx = p.x - cx, qy = p.y - cy, qz = p.z - cz;
      const h = qx * nx + qy * ny + qz * nz;
      const wx = qx - nx * h, wy = qy - ny * h, wz = qz - nz * h;
      const wl = Math.sqrt(wx * wx + wy * wy + wz * wz) || 1e-6;
      const ox = qx - (wx / wl) * rad, oy = qy - (wy / wl) * rad, oz = qz - (wz / wl) * rad;
      const d = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1e-6;
      out.x = ox / d; out.y = oy / d; out.z = oz / d;
      return d - tube;
    },
  };
}

/** Where the two upright rings cross under the star: a boss of iron hung under the woven floor. */
export const HUB = { below: 700, size: v3(46, 30, 46) };
export function hubShape(centre: Vec3): Shape {
  const { size } = HUB;
  const sx = size.x, sy = size.y, sz = size.z;
  const cx = centre.x, cy = centre.y, cz = centre.z;
  return {
    at: centre,
    radius: sx,
    is: 'hub',
    near(p, out) {
      const qx = (p.x - cx) / sx, qy = (p.y - cy) / sy, qz = (p.z - cz) / sz;
      const k = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1e-6;
      setNorm(out, qx / sx, qy / sy, qz / sz);
      return (k - 1) * sy;
    },
  };
}
