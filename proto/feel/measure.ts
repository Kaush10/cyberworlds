import type { View } from '../../src/sim/view';
import { wrapAngle, type Vec3 } from '../../src/sim/math';

/** One sampled instant of a run: what the hands did, what the craft did, what the eye saw. */
export interface Sample {
  t: number;
  steer: number;
  throttle: number;
  x: number;
  y: number;
  z: number;
  speed: number;
  heading: number;
  yawRate: number;
  roll: number;
  /** Bearing the camera looks along, radians, same convention as heading. */
  camYaw: number;
  /** Frame roll, radians. */
  camRoll: number;
  /** Share of the frame's height the craft covers. */
  size: number;
  /** Where the craft's middle sits across the frame, -1 left .. 1 right. */
  screenX: number;
  px: number;
  py: number;
  pz: number;
  lx: number;
  ly: number;
  lz: number;
  fov: number;
}

/** Bearing of a direction, 0 along -Z, positive to the left, as the craft's yaw. */
export const bearing = (dx: number, dz: number): number => Math.atan2(-dx, -dz);

/** Projects a point into normalised device coordinates of a view, -1..1 both ways. Null behind the eye. */
export function project(view: View, aspect: number, p: Vec3): { x: number; y: number } | null {
  const fx = view.look.x - view.position.x;
  const fy = view.look.y - view.position.y;
  const fz = view.look.z - view.position.z;
  const fl = Math.hypot(fx, fy, fz);
  const f = { x: fx / fl, y: fy / fl, z: fz / fl };
  // Right = f x up, up' = right x f, then rolled.
  let rx = -f.z;
  let rz = f.x;
  const rl = Math.hypot(rx, rz) || 1;
  rx /= rl;
  rz /= rl;
  const u = { x: -rz * f.y, y: rz * f.x - rx * f.z, z: rx * f.y };
  const cr = Math.cos(view.roll);
  const sr = Math.sin(view.roll);
  const R = { x: rx * cr + u.x * sr, y: u.y * sr, z: rz * cr + u.z * sr };
  const U = { x: u.x * cr - rx * sr, y: u.y * cr, z: u.z * cr - rz * sr };
  const d = { x: p.x - view.position.x, y: p.y - view.position.y, z: p.z - view.position.z };
  const depth = d.x * f.x + d.y * f.y + d.z * f.z;
  if (depth < 0.05) return null;
  const t = Math.tan((view.fov * Math.PI) / 360);
  return { x: (d.x * R.x + d.y * R.y + d.z * R.z) / depth / (t * aspect), y: (d.x * U.x + d.y * U.y + d.z * U.z) / depth / t };
}

/** A craft's silhouette as a box: length along its heading, width, and height above and below its reference point. */
export interface Silhouette {
  length: number;
  width: number;
  below: number;
  above: number;
}

/** Share of the frame's height and the horizontal middle the craft's box covers. */
export function onScreen(view: View, aspect: number, c: Vec3 & { yaw: number }, s: Silhouette): { size: number; x: number } {
  const fx = -Math.sin(c.yaw);
  const fz = -Math.cos(c.yaw);
  let lo = Infinity;
  let hi = -Infinity;
  let left = Infinity;
  let right = -Infinity;
  for (const a of [-0.5, 0.5])
    for (const b of [-0.5, 0.5])
      for (const h of [-s.below, s.above]) {
        const p = project(view, aspect, { x: c.x + fx * a * s.length - fz * b * s.width, y: c.y + h, z: c.z + fz * a * s.length + fx * b * s.width });
        if (!p) continue;
        lo = Math.min(lo, p.y);
        hi = Math.max(hi, p.y);
        left = Math.min(left, p.x);
        right = Math.max(right, p.x);
      }
  return { size: (hi - lo) / 2, x: (left + right) / 2 };
}

export const viewBearing = (v: View): number => bearing(v.look.x - v.position.x, v.look.z - v.position.z);

/** First time a series passes a threshold in magnitude, or Infinity. */
export function firstPast(samples: readonly Sample[], pick: (s: Sample) => number, threshold: number, from = 0): number {
  for (const s of samples) if (s.t >= from && Math.abs(pick(s)) >= threshold) return s.t - from;
  return Infinity;
}

/** Unwraps an angle series so differences never jump by a turn. */
export function unwrap(angles: readonly number[]): number[] {
  const out: number[] = [];
  let sum = angles[0] ?? 0;
  for (const a of angles) out.push((sum += wrapAngle(a - sum)));
  return out;
}

/**
 * The worst felt jolts of an eye that moves along a recorded path: position jerk in m/s³ and gaze angular
 * acceleration in rad/s², each taken over a thirtieth of a second as the eye resolves change.
 */
export function eyeJolts(samples: readonly Sample[]): { jerk: number; gazeAccel: number; jerkSeries: number[]; gazeSeries: number[] } {
  if (samples.length < 8) return { jerk: 0, gazeAccel: 0, jerkSeries: [], gazeSeries: [] };
  const dt = samples[1]!.t - samples[0]!.t;
  const k = Math.max(1, Math.round(1 / 30 / dt / 2));
  const d = (s: number[]) => s.map((_, i) => (s[Math.min(s.length - 1, i + k)]! - s[Math.max(0, i - k)]!) / ((Math.min(s.length - 1, i + k) - Math.max(0, i - k)) * dt));
  const axis = (pick: (s: Sample) => number) => d(d(d(samples.map(pick))));
  const jx = axis((s) => s.px);
  const jy = axis((s) => s.py);
  const jz = axis((s) => s.pz);
  const heading = unwrap(samples.map((s) => s.camYaw));
  const elevation = samples.map((s) => Math.atan2(s.ly - s.py, Math.hypot(s.lx - s.px, s.lz - s.pz)));
  const ah = d(d(heading));
  const ae = d(d(elevation));
  // Ends of a central difference see the edge, not the motion.
  const edge = 3 * k;
  const jerkSeries = jx.map((_, i) => (i < edge || i >= jx.length - edge ? 0 : Math.hypot(jx[i]!, jy[i]!, jz[i]!)));
  const gazeSeries = ah.map((_, i) => (i < edge || i >= ah.length - edge ? 0 : Math.hypot(ah[i]!, ae[i]!)));
  return { jerk: Math.max(...jerkSeries), gazeAccel: Math.max(...gazeSeries), jerkSeries, gazeSeries };
}

/** Keys as functions of time: 1 held, 0 released, -1 the other way. */
export interface Script {
  steer(t: number): number;
  throttle(t: number): number;
  seconds: number;
}
