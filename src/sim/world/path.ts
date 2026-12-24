import { clamp, dist, dot, norm, scale, sub, v3, type Vec3 } from './space';

/** A way through space: points joined up, asked where along it a place lies and what direction it runs there. */
export interface Path {
  points: readonly Vec3[];
  lengths: number[];
  total: number;
  nearest(at: Vec3): { i: number; t: number; s: number; gap: number; point: Vec3; dir: Vec3 };
}

export function pathOf(points: readonly Vec3[]): Path {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1]! + dist(points[i - 1]!, points[i]!));
  return {
    points,
    lengths,
    total: lengths[lengths.length - 1]!,
    nearest(at) {
      let best = { i: 0, t: 0, gap: Infinity };
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i]!;
        const ab = sub(points[i + 1]!, a);
        const t = clamp(dot(sub(at, a), ab) / (dot(ab, ab) || 1), 0, 1);
        const gap = Math.hypot(a.x + ab.x * t - at.x, a.y + ab.y * t - at.y, a.z + ab.z * t - at.z);
        if (gap < best.gap) best = { i, t, gap };
      }
      const s = lengths[best.i]! + (lengths[best.i + 1]! - lengths[best.i]!) * best.t;
      return { ...best, s, point: along(this, s).at, dir: along(this, s).dir };
    },
  };
}

/** The place `s` metres along a way, and the way it runs there: eased from one stretch into the next, never a corner. */
export function along(p: Path, s: number): { at: Vec3; dir: Vec3 } {
  const c = clamp(s, 0, p.total);
  let i = 0;
  while (i < p.points.length - 2 && p.lengths[i + 1]! < c) i++;
  const a = p.points[i]!;
  const b = p.points[i + 1]!;
  const l = p.lengths[i + 1]! - p.lengths[i]!;
  const t = l > 0 ? (c - p.lengths[i]!) / l : 0;
  const here = scale(sub(b, a), 1 / (l || 1));
  const beside = t < 0.5 ? p.points[i - 1] && norm(sub(a, p.points[i - 1]!)) : p.points[i + 2] && norm(sub(p.points[i + 2]!, b));
  const k = Math.abs(t - 0.5);
  const dir = beside ? norm(v3(here.x * (1 - k) + beside.x * k, here.y * (1 - k) + beside.y * k, here.z * (1 - k) + beside.z * k)) : here;
  return { at: v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t), dir };
}

/** Points through a list of places, bent smoothly: every place is passed, and nothing turns at a corner. */
export function curved(places: readonly Vec3[], steps = 5): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < places.length - 1; i++) {
    const [a, b, c, d] = [places[i - 1] ?? places[i]!, places[i]!, places[i + 1]!, places[i + 2] ?? places[i + 1]!];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const at = (q: 'x' | 'y' | 'z') => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
      out.push(v3(at('x'), at('y'), at('z')));
    }
  }
  out.push(places[places.length - 1]!);
  return out;
}
