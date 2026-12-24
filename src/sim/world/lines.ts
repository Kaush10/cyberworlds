import { add, apply, clamp, dist, nearestOnSegment, norm, qRot, scale, sub, unapply, v3, type Pose, type Vec3 } from './space';
import type { RunLine } from './types';

/** Run lines in the world: where along them a point lies, and what direction they run there, on their moving part. */

interface LinePath {
  pts: Vec3[];
  lengths: number[];
  total: number;
  centre: Vec3;
  radius: number;
  /** Where the centre stands in the world, for the pose it was last asked at. */
  at?: { pose: Pose; centre: Vec3 };
}

const paths = new WeakMap<RunLine, LinePath>();
function path(line: RunLine): LinePath {
  let p = paths.get(line);
  if (p) return p;
  const lengths = [0];
  for (let i = 1; i < line.points.length; i++) lengths.push(lengths[i - 1]! + dist(line.points[i - 1]!, line.points[i]!));
  const lo = v3(Infinity, Infinity, Infinity);
  const hi = v3(-Infinity, -Infinity, -Infinity);
  for (const q of line.points) {
    lo.x = Math.min(lo.x, q.x), lo.y = Math.min(lo.y, q.y), lo.z = Math.min(lo.z, q.z);
    hi.x = Math.max(hi.x, q.x), hi.y = Math.max(hi.y, q.y), hi.z = Math.max(hi.z, q.z);
  }
  const centre = scale(add(lo, hi), 0.5);
  p = { pts: line.points, lengths, total: lengths[lengths.length - 1]!, centre, radius: dist(lo, hi) / 2 };
  paths.set(line, p);
  return p;
}

/** Point and direction a distance `s` along a line, in the world. */
export function along(line: RunLine, pose: Pose, s: number): { at: Vec3; dir: Vec3 } {
  const p = path(line);
  const c = clamp(s, 0, p.total);
  let i = 1;
  while (i < p.pts.length - 1 && p.lengths[i]! < c) i++;
  const a = p.pts[i - 1]!;
  const b = p.pts[i]!;
  const seg = p.lengths[i]! - p.lengths[i - 1]!;
  const t = seg > 0 ? (c - p.lengths[i - 1]!) / seg : 0;
  const local = v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
  const wa = apply(pose, a);
  const wb = apply(pose, b);
  return { at: apply(pose, local), dir: norm(sub(wb, wa)) };
}

/** Quick test: can the line come within `reach` of a world point at all? */
export function lineNear(line: RunLine, pose: Pose, at: Vec3, reach: number): boolean {
  const p = path(line);
  if (p.at?.pose !== pose) p.at = { pose, centre: apply(pose, p.centre) };
  const c = p.at.centre;
  const r = p.radius + reach;
  return (c.x - at.x) ** 2 + (c.y - at.y) ** 2 + (c.z - at.z) ** 2 <= r * r;
}

/** Nearest place on a line to a world point: distance along it, gap, and direction there. */
export function nearestOnLine(line: RunLine, pose: Pose, at: Vec3): { s: number; gap: number; dir: Vec3; point: Vec3 } {
  const p = path(line);
  const local = unapply(pose, at);
  let best = { s: 0, gap: Infinity, dir: v3(), point: v3() };
  for (let i = 1; i < p.pts.length; i++) {
    const a = p.pts[i - 1]!;
    const b = p.pts[i]!;
    const t = nearestOnSegment(local, a, b);
    const q = v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
    const gap = dist(q, local);
    // At a corner both segments are equally near; the later one wins, so a run past a bend turns into it.
    if (gap <= best.gap + 1e-9) best = { s: p.lengths[i - 1]! + t * (p.lengths[i]! - p.lengths[i - 1]!), gap, dir: norm(sub(b, a)), point: q };
  }
  const wdir = sub(apply(pose, add(best.point, best.dir)), apply(pose, best.point));
  return { ...best, dir: norm(wdir), point: apply(pose, best.point) };
}

export const lineLength = (line: RunLine): number => path(line).total;

/** How a ride is held at `s`: the way out from the stone (in the world, given a pose), the metres it may swing, its hub. */
export function rideAt(line: RunLine, pose: Pose | undefined, s: number): { up: Vec3; sway: number; hub: number } {
  const p = path(line);
  const c = clamp(s, 0, p.total);
  let i = 1;
  while (i < p.pts.length - 1 && p.lengths[i]! < c) i++;
  const seg = p.lengths[i]! - p.lengths[i - 1]!;
  const t = seg > 0 ? (c - p.lengths[i - 1]!) / seg : 0;
  const mix = (list: number[] | undefined) => (list ? list[i - 1]! + (list[i]! - list[i - 1]!) * t : 0);
  const ups = line.up ?? line.faces;
  const a = ups?.[i - 1] ?? v3(0, 1, 0);
  const b = ups?.[i] ?? a;
  const up = norm(v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t));
  return { up: pose ? qRot(pose.q, up) : up, sway: mix(line.sway), hub: mix(line.hub) };
}
