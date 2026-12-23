export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const vec = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v: number): number => clamp(v, 0, 1);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function smoothstep(lo: number, hi: number, v: number): number {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Frame-rate independent exponential approach. `rate` is 1/seconds. */
export const damp = (value: number, target: number, rate: number, dt: number): number =>
  target + (value - target) * Math.exp(-rate * dt);

export function wrapAngle(a: number): number {
  const turns = Math.floor((a + Math.PI) / (2 * Math.PI));
  return a - turns * 2 * Math.PI;
}

/** Interpolates the short way round. */
export const lerpAngle = (a: number, b: number, t: number): number => a + wrapAngle(b - a) * t;

/** A critically damped follower: never overshoots a still target, and has no velocity steps. */
export interface Spring {
  value: number;
  velocity: number;
}

export const spring = (value: number): Spring => ({ value, velocity: 0 });

/** Exact integration of a critically damped spring with angular frequency `omega`. */
export function stepSpring(s: Spring, target: number, omega: number, dt: number): void {
  const offset = s.value - target;
  const temp = (s.velocity + omega * offset) * dt;
  const decay = Math.exp(-omega * dt);
  s.value = target + (offset + temp) * decay;
  s.velocity = (s.velocity - omega * temp) * decay;
}

export function stepAngleSpring(s: Spring, target: number, omega: number, dt: number): void {
  stepSpring(s, s.value + wrapAngle(target - s.value), omega, dt);
}

/** Deterministic hash to 0..1. */
export function hash2(x: number, y: number): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export function noise2(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = (x - xi) * (x - xi) * (3 - 2 * (x - xi));
  const v = (y - yi) * (y - yi) * (3 - 2 * (y - yi));
  return lerp(
    lerp(hash2(xi, yi), hash2(xi + 1, yi), u),
    lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u),
    v,
  );
}

export function fbm2(x: number, y: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x, y);
    const nx = x * 1.62 + y * 1.18 + 17.3;
    y = y * 1.62 - x * 1.18 + 9.1;
    x = nx;
    amp *= 0.5;
  }
  return sum;
}

export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
