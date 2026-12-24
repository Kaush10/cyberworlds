import { clamp, norm, smooth, sub, v3, type Vec3 } from '../../sim/world/space';
import type { Shape } from '../../sim/world/types';
import { type Bough, type GreatTree, groundAt, type Land, type Ring, onWoven } from './land';

/**
 * What a body meets in World II: the crater's ground, the roof of crowns and its woven floor, the great trunks and their
 * boughs, the lesser trunks, the rings and the hub. Each says how far off a point is, from the same numbers the picture
 * is drawn with: a fin of root, a ridge of bark or a rift in the roof stands where it is seen.
 */

const TAU = Math.PI * 2;

/** A small, repeatable noise for the shapes made here. */
export function wobble(seed: number, a: number, b: number): number {
  return Math.sin(a * 1.7 + seed * 0.37) * 0.5 + Math.sin(a * 3.1 - b * 0.9 + seed * 1.3) * 0.3 + Math.sin(b * 2.3 + a * 0.6 + seed * 2.1) * 0.2;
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
  t.buttresses.forEach((b, k) => {
    const reach = finReach(t, k, h);
    const d = Math.atan2(Math.sin(angle - finAngle(b, k, h)), Math.cos(angle - finAngle(b, k, h)));
    // A fin keeps its thickness however far it runs: its angle narrows with its reach.
    const w = 13 / (t.radius + reach * 0.6);
    r += reach * Math.exp(-(d * d) / (w * w));
  });
  const turn = angle + t.twist * TAU * (h / t.fork);
  r += 4.5 * (Math.pow(Math.abs(Math.sin(turn * 11 + wobble(t.seed, turn * 3, h / 50))), 0.6) - 0.6);
  // Past the fork it closes in on itself, inside its boughs.
  return r * (1 - 0.5 * Math.min(Math.max(y - t.fork, 0) / 90, 1));
}
/** How far the k-th fin of root runs out at height h, and round which way it runs there. */
export const finReach = (t: GreatTree, k: number, h: number): number => t.radius * (1.1 + 0.6 * ((t.seed >> k) & 1)) * Math.exp(-h / (70 + 25 * (k % 3)));
export const finAngle = (b: number, k: number, h: number): number => b + 0.07 * Math.sin(h / 37 + k);
/** Height to which a great trunk is drawn and stands: a little past its fork. */
export const trunkTop = (t: GreatTree): number => t.fork + 90;

/** Metres from a lesser trunk's axis to its bark, as a share of its radius, at a share y of its height: five fins at its foot. */
export function lesserRadius(y: number, a: number): number {
  let r = (1 + 0.7 * Math.exp(-y / 0.04)) * (1 - 0.25 * y);
  for (let k = 0; k < 5; k++) {
    const d = Math.atan2(Math.sin(a - k * 1.31), Math.cos(a - k * 1.31));
    r += 2.2 * Math.exp(-y / (0.03 + 0.012 * k)) * Math.exp(-(d * d) / 0.02);
  }
  return r;
}

/** Fins, ridges and rifts make no true distance: a body that trusts a share of it never passes into what it measures. */
const SURE = 0.55;

const set = (out: Vec3, n: Vec3) => Object.assign(out, n);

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
      const n = norm(v3((h(p.x - e, p.z) - h(p.x + e, p.z)) / (2 * e), 1, (h(p.x, p.z - e) - h(p.x, p.z + e)) / (2 * e)));
      set(out, n);
      return (p.y - h(p.x, p.z)) * n.y;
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
  // Metres in from the nearest open edge, across: a rift, a gap, or the ring's own bounds.
  const side = (x: number, y: number, z: number) => {
    const r = Math.hypot(x, z);
    let s = Math.min(land.rift.at(x, z, 0), r - inner, outer - r);
    if (r < woven) {
      const [qx, qz] = onWoven(info, x, y, z);
      s = Math.min(s, land.woven.at(qx, qz, 0));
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
      if (top < 60) return set(out, v3(0, 1, 0)), 25;
      const under = land.under.at(p.x, p.z);
      const up = (p.y - top) * 0.7, down = (under - p.y) * 0.7;
      const across = side(p.x, p.y, p.z);
      const d = Math.max(up, down, -across);
      if (d === up) {
        const e = 4;
        set(out, norm(v3((land.top.at(p.x - e, p.z) - land.top.at(p.x + e, p.z)) / (2 * e), 1, (land.top.at(p.x, p.z - e) - land.top.at(p.x, p.z + e)) / (2 * e))));
      } else if (d === down) set(out, v3(0, -1, 0));
      else {
        const e = 2;
        set(out, norm(v3(side(p.x - e, p.y, p.z) - side(p.x + e, p.y, p.z), 0, side(p.x, p.y, p.z - e) - side(p.x, p.y, p.z + e))));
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
      const [ax, az] = trunkAxis(t, y);
      const dx = p.x - ax, dz = p.z - az, d = Math.hypot(dx, dz) || 1e-6;
      const across = (d - trunkRadius(t, y, Math.atan2(dz, dx))) * SURE;
      const above = p.y - top, below = -10 - p.y;
      const most = Math.max(across, above, below);
      set(out, most === across ? v3(dx / d, 0, dz / d) : v3(0, most === above ? 1 : -1, 0));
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
      for (const l of limbs) {
        if (Math.hypot(p.x - l.at.x, p.y - l.at.y, p.z - l.at.z) - l.reach > best) continue;
        for (let k = 0; k < l.points.length - 1; k++) {
          const a = l.points[k]!, b = l.points[k + 1]!;
          const ab = sub(b, a), ap = sub(p, a);
          const u = clamp((ap.x * ab.x + ap.y * ab.y + ap.z * ab.z) / (ab.x * ab.x + ab.y * ab.y + ab.z * ab.z), 0, 1);
          const off = v3(ap.x - ab.x * u, ap.y - ab.y * u, ap.z - ab.z * u);
          const g = Math.hypot(off.x, off.y, off.z) || 1e-6;
          const d = g - (l.radii[k]! + (l.radii[k + 1]! - l.radii[k]!) * u);
          if (d < best) (best = d), set(out, v3(off.x / g, off.y / g, off.z / g));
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
      set(out, v3(0, 1, 0));
      for (let k = ck - 1; k <= ck + 1; k++)
        for (let i = ci - 1; i <= ci + 1; i++) {
          if (i < 0 || k < 0 || i >= n || k >= n) continue;
          for (const j of cells[k * n + i]!) {
            const t = trees[j]!, tall = t.top + 10;
            const dx = p.x - t.at[0], dz = p.z - t.at[1], g = Math.hypot(dx, dz) || 1e-6;
            const across = (g - t.radius * lesserRadius(clamp(p.y / tall, 0, 1), Math.atan2(dz, dx) - (t.seed % 7))) * SURE;
            const d = Math.max(across, p.y - tall, -10 - p.y);
            if (d < best) (best = d), set(out, d === across ? v3(dx / g, 0, dz / g) : v3(0, d === p.y - tall ? 1 : -1, 0));
          }
        }
      return best;
    },
  };
}

/** A ring round the star, as it lies held: its centre, the axis it lies round, its radius and its thickness. */
export function ringShape(ring: Ring, centre: Vec3): Shape {
  const n = norm(v3(...ring.normal));
  return {
    at: centre,
    radius: ring.radius + ring.tube,
    is: 'ring',
    near(p, out) {
      const q = sub(p, centre);
      const h = q.x * n.x + q.y * n.y + q.z * n.z;
      const w = v3(q.x - n.x * h, q.y - n.y * h, q.z - n.z * h);
      const wl = Math.hypot(w.x, w.y, w.z) || 1e-6;
      const off = v3(q.x - (w.x / wl) * ring.radius, q.y - (w.y / wl) * ring.radius, q.z - (w.z / wl) * ring.radius);
      const d = Math.hypot(off.x, off.y, off.z) || 1e-6;
      set(out, v3(off.x / d, off.y / d, off.z / d));
      return d - ring.tube;
    },
  };
}

/** Where the two upright rings cross under the star: a boss of iron hung under the woven floor. */
export const HUB = { below: 700, size: v3(46, 30, 46) };
export function hubShape(centre: Vec3): Shape {
  const { size } = HUB;
  return {
    at: centre,
    radius: size.x,
    is: 'hub',
    near(p, out) {
      const q = v3((p.x - centre.x) / size.x, (p.y - centre.y) / size.y, (p.z - centre.z) / size.z);
      const k = Math.hypot(q.x, q.y, q.z) || 1e-6;
      set(out, norm(v3(q.x / size.x, q.y / size.y, q.z / size.z)));
      return (k - 1) * size.y;
    },
  };
}
