import { add, dist, dot, len, norm, scale, sub, v3, type Vec3 } from '../../sim/world/space';
import type { Shape } from '../../sim/world/types';

/** The cloud's top stands this high over the marsh. The design counts from it. */
export const LEVEL = 2600;
/** The design's place (x east, y north, z up from the cloud) in the engine's axes. */
export const engine = (x: number, y: number, z: number): Vec3 => v3(x, z + LEVEL, -y);

/** A kind of town: length, half widths, how far it curls, how thick its ribs are, and how far bone and wall stand off its skin. */
export interface Hull {
  L: number;
  A: number;
  B: number;
  K: number;
  rib: number;
  round: number;
  down: number;
  off: Uint8Array;
}

/** How wide a town is, storey by storey, as a share of its widest: the design's own numbers, eased. */
const WIDTHS = [[0, 0.4], [0.05, 0.42], [0.13, 0.66], [0.26, 0.93], [0.4, 1], [0.55, 0.9], [0.7, 0.67], [0.84, 0.38], [0.94, 0.15], [1, 0.025]] as const;
const STEPS = 256;
const width = (t: number): number => {
  let i = 1;
  while (i < WIDTHS.length - 1 && WIDTHS[i]![0] < t) i++;
  const [a, x] = WIDTHS[i - 1]!, [b, y] = WIDTHS[i]!;
  return x + ((y - x) * (t - a)) / (b - a);
};
const EASED = Float64Array.from({ length: STEPS + 1 }, (_, i) => [-0.04, -0.02, 0, 0.02, 0.04].reduce((s, d) => s + width(Math.min(1, Math.max(0, i / STEPS + d))) / 5, 0));
export function prof(t: number): number {
  const x = Math.min(1, Math.max(0, t)) * STEPS, i = Math.min(STEPS - 1, Math.floor(x));
  return EASED[i]! + (EASED[i + 1]! - EASED[i]!) * (x - i);
}
/** How far its middle line stands out from under its mouth: out, then back in, like a claw. */
export const curl = (h: Hull, t: number): number => h.K * (1.55 * t - 1.75 * t * t);

/** One number for every few metres round and down, metres over -200. */
function offAt(h: Hull, turn: number, t: number): number {
  const c = (turn / (2 * Math.PI)) * h.round - 0.5 + h.round, r = Math.min(h.down - 1, Math.max(0, (t * h.L) / 8 - 0.5));
  const c0 = Math.floor(c), r0 = Math.min(h.down - 2, Math.floor(r)), u = c - c0, w = r - r0;
  const at = (i: number, j: number) => h.off[i * h.round + (j % h.round)]!;
  return (at(r0, c0) * (1 - u) + at(r0, c0 + 1) * u) * (1 - w) + (at(r0 + 1, c0) * (1 - u) + at(r0 + 1, c0 + 1) * u) * w - 200;
}

/** Where a town hangs: its mouth in the design's axes, and the way its back looks. */
export interface Hung {
  x: number;
  y: number;
  z: number;
  turn: number;
}

/** A hanging town: bone and walls as they are, with the hollows between the ribs open. */
export function town(h: Hull, at: Hung): Shape {
  const c = Math.cos(at.turn), s = Math.sin(at.turn);
  const depth = (u: number, v: number, w: number) => {
    const t = Math.min(1, Math.max(0, -w / h.L)), x = u - curl(h, t), th = Math.atan2(v / h.B, x / h.A);
    return Math.hypot(x, v) - prof(t) * Math.hypot(h.A * Math.cos(th), h.B * Math.sin(th)) - offAt(h, th, t);
  };
  const mid = 0.17 * h.K;
  return {
    is: 'town',
    at: engine(at.x + c * mid, at.y + s * mid, at.z - h.L / 2),
    radius: Math.hypot(h.L / 2, h.A + 0.2 * h.K) + 40,
    near(p, out) {
      const X = p.x - at.x, Y = -p.z - at.y, w = p.y - LEVEL - at.z, u = c * X + s * Y, v = c * Y - s * X, e = 1.5;
      const d = depth(u, v, w);
      let nu = (depth(u + e, v, w) - d) / e, nv = (depth(u, v + e, w) - d) / e, nw = (depth(u, v, w + e) - d) / e;
      const g = Math.hypot(nu, nv, nw) || 1;
      let far = d / Math.max(g, 1);
      (nu /= g), (nv /= g), (nw /= g);
      const past = w > 0 ? w : w < -h.L ? w + h.L : 0;
      if (past !== 0) {
        const side = Math.max(far, 0), all = Math.hypot(side, past);
        (nu = (nu * side) / all), (nv = (nv * side) / all), (nw = past / all);
        far = all;
      }
      (out.x = c * nu - s * nv), (out.y = nw), (out.z = -(s * nu + c * nv));
      return far;
    },
  };
}

/** An arm, a collar, the thread: round, along a line, thicker here and thinner there. */
export function limb(points: readonly { at: Vec3; r: number }[], is: string): Shape {
  const lo = v3(Infinity, Infinity, Infinity), hi = v3(-Infinity, -Infinity, -Infinity);
  for (const { at, r } of points) for (const k of ['x', 'y', 'z'] as const) (lo[k] = Math.min(lo[k], at[k] - r)), (hi[k] = Math.max(hi[k], at[k] + r));
  return {
    is,
    at: scale(add(lo, hi), 0.5),
    radius: dist(lo, hi) / 2,
    near(p, out) {
      let best = Infinity;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1]!, b = points[i]!;
        const dx = b.at.x - a.at.x, dy = b.at.y - a.at.y, dz = b.at.z - a.at.z, px = p.x - a.at.x, py = p.y - a.at.y, pz = p.z - a.at.z;
        const k = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1)));
        const x = px - dx * k, y = py - dy * k, z = pz - dz * k, l = Math.hypot(x, y, z), d = l - a.r - (b.r - a.r) * k;
        if (d >= best) continue;
        best = d;
        (out.x = x / (l || 1)), (out.y = l ? y / l : 1), (out.z = z / (l || 1));
      }
      return best;
    },
  };
}

/** A round floor in the air, cut off straight behind, `thick` metres deep under its top. */
export function disc(middle: Vec3, r: number, thick: number, back: { way: Vec3; at: number }): Shape {
  return {
    is: 'terrace',
    at: middle,
    radius: r + thick,
    near(p, out) {
      const d = sub(p, middle), flat = Math.hypot(d.x, d.z), behind = dot(d, back.way) - back.at;
      const round = flat - r, side = Math.max(round, behind), over = Math.abs(d.y + thick / 2) - thick / 2;
      const way = behind > round ? back.way : v3(d.x / (flat || 1), 0, d.z / (flat || 1)), up = Math.sign(d.y + thick / 2) || 1;
      const s = Math.max(side, 0), o = Math.max(over, 0), l = Math.hypot(s, o);
      if (l > 0) return Object.assign(out, v3((way.x * s) / l, (up * o) / l, (way.z * s) / l)), l;
      return Object.assign(out, over > side ? v3(0, up, 0) : way), Math.max(side, over);
    },
  };
}

/** How many metres further off the skin a laid line may rise, to sweep across an inside corner. */
const SWEEP = 12;
/** Lays a line on what is solid: every point `off` metres from the nearest skin, or a little more where it sweeps across an inside corner, with the way out of the stone at each. */
export function laid(line: readonly Vec3[], on: readonly Shape[], off: number, passes = 14): { points: Vec3[]; up: Vec3[] } {
  const total = line.reduce((s, p, i) => s + (i ? dist(p, line[i - 1]!) : 0), 0), n = Math.round(total / 12);
  let points: Vec3[] = [];
  for (let k = 0, i = 1, run = 0; k <= n; k++) {
    const s = (total * k) / n;
    while (i < line.length - 1 && run + dist(line[i - 1]!, line[i]!) < s) run += dist(line[i - 1]!, line[i++]!);
    const a = line[i - 1]!, b = line[i]!;
    points.push(add(a, scale(sub(b, a), (s - run) / (dist(a, b) || 1))));
  }
  // Only what the line comes near can hold it.
  const beside = on.filter((s) => points.some((p) => dist(p, s.at) < s.radius + 60 && s.near(p, v3()) < 60));
  const near = (p: Vec3) => {
    let best = Infinity, up = v3(0, 1, 0);
    const n = v3();
    for (const s of beside) {
      if (dist(p, s.at) > s.radius + 60) continue;
      const d = s.near(p, n);
      if (d < best) (best = d), (up = { ...n });
    }
    return { d: best, up };
  };
  // First down onto the stone, then eased, held between the skin and as far off it as it may sweep.
  for (let k = 0; k < passes * 2; k++) {
    points = points.map((p, i) => (i && i < points.length - 1 ? scale(add(add(points[i - 1]!, points[i + 1]!), scale(p, 2)), 0.25) : p));
    points = points.map((p) => {
      const { d, up } = near(p);
      if (d === Infinity) return p;
      return add(p, scale(up, d < off ? off - d : k < passes ? Math.max(off - d, -6) * 0.5 : Math.min(off + SWEEP - d, 0)));
    });
  }
  let up = points.map((p) => near(p).up);
  for (let k = 0; k < 6; k++) up = up.map((u, i) => norm(add(add(up[Math.max(i - 1, 0)]!, up[Math.min(i + 1, up.length - 1)]!), scale(u, 2))));
  // The way out is square to the way along.
  up = up.map((u, i) => {
    const along = norm(sub(points[Math.min(i + 1, points.length - 1)]!, points[Math.max(i - 1, 0)]!)), rest = sub(u, scale(along, dot(u, along)));
    return len(rest) > 0.05 ? norm(rest) : v3(0, 1, 0);
  });
  return { points, up };
}
