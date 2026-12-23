/** Points, turns and placements: the little geometry every world shares. Pure, allocation-light. */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

/** Where a rigid thing is: a turn, then a shift. */
export interface Pose {
  p: Vec3;
  q: Quat;
}

export const v3 = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
export const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: Vec3, s: number): Vec3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
export const len = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
export const dist = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const norm = (a: Vec3): Vec3 => {
  const l = len(a);
  return l > 1e-9 ? scale(a, 1 / l) : v3(0, 1, 0);
};
export const lerpV = (a: Vec3, b: Vec3, t: number): Vec3 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const smooth = (t: number): number => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};
/** Frame-rate independent approach; `rate` is 1/seconds. */
export const approach = (value: number, target: number, rate: number, dt: number): number => target + (value - target) * Math.exp(-rate * dt);
export const wrap = (a: number): number => a - Math.floor((a + Math.PI) / (2 * Math.PI)) * 2 * Math.PI;
export const DEG = Math.PI / 180;

export const QI: Quat = Object.freeze({ x: 0, y: 0, z: 0, w: 1 }) as Quat;

export function qAxis(axis: Vec3, angle: number): Quat {
  const n = norm(axis);
  const s = Math.sin(angle / 2);
  return { x: n.x * s, y: n.y * s, z: n.z * s, w: Math.cos(angle / 2) };
}

export function qMul(a: Quat, b: Quat): Quat {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

export const qConj = (q: Quat): Quat => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });

export function qRot(q: Quat, v: Vec3): Vec3 {
  // v + 2w(u x v) + 2u x (u x v)
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}

/** Euler angles in radians, applied X, then Z, then Y: tip and pitch first, heading last. */
export const qEuler = (e: Vec3): Quat => qMul(qAxis(v3(0, 1, 0), e.y), qMul(qAxis(v3(0, 0, 1), e.z), qAxis(v3(1, 0, 0), e.x)));

/** The X-Z-Y Euler turn (as `qEuler` reads it) that carries the unit axes onto an orthonormal basis X, Y, Z. */
export function eulerOf(X: Vec3, Y: Vec3, Z: Vec3): Vec3 {
  return v3(Math.atan2(-Z.y, Y.y), Math.atan2(-X.z, X.x), Math.asin(clamp(X.y, -1, 1)));
}

export const POSE0: Pose = Object.freeze({ p: v3(), q: QI }) as Pose;
export const apply = (pose: Pose, v: Vec3): Vec3 => add(qRot(pose.q, v), pose.p);
export const unapply = (pose: Pose, v: Vec3): Vec3 => qRot(qConj(pose.q), sub(v, pose.p));
export const turn = (pose: Pose, v: Vec3): Vec3 => qRot(pose.q, v);
export const unturn = (pose: Pose, v: Vec3): Vec3 => qRot(qConj(pose.q), v);
/** a after b: first place by b, then by a. */
export const compose = (a: Pose, b: Pose): Pose => ({ p: apply(a, b.p), q: qMul(a.q, b.q) });

/** A turn of `angle` about the line through `at` along `axis`. */
export function about(at: Vec3, axis: Vec3, angle: number): Pose {
  const q = qAxis(axis, angle);
  return { p: sub(at, qRot(q, at)), q };
}

/** Nearest point on segment ab to p, as a fraction along it. */
export function nearestOnSegment(p: Vec3, a: Vec3, b: Vec3): number {
  const ab = sub(b, a);
  const l2 = dot(ab, ab);
  return l2 > 0 ? clamp(dot(sub(p, a), ab) / l2, 0, 1) : 0;
}

/** Deterministic random numbers, so a world and its tests replay exactly. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
