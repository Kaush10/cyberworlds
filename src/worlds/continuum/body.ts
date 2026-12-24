import { BufferAttribute, InstancedBufferGeometry } from 'three';

/** What each point of a body belongs to; the vertex shader puts it where the pose says. */
const TUBE = 0;
const FINGER = 1;
const COMB = 2;
const CUP = 3;
const COAL = 4;
const CORD = 5;

/** How finely a body is drawn: rings and sides of the arch, of a finger, leaves of the comb and steps down each. */
export interface Fineness {
  arch: [number, number];
  finger: [number, number];
  comb: [number, number];
}

export const FINENESS: readonly Fineness[] = [
  { arch: [104, 22], finger: [14, 7], comb: [74, 6] },
  { arch: [40, 11], finger: [7, 5], comb: [38, 3] },
  { arch: [18, 6], finger: [3, 3], comb: [14, 2] },
  { arch: [10, 4], finger: [2, 3], comb: [6, 1] },
];

/**
 * One of the people: a living arch on two feet, three metres high. One foot is heavy; the other splits into fingers.
 * A bright comb of gill hangs in the opening, and there they carry a coal in a cup of stone.
 */
export function body(f: Fineness): InstancedBufferGeometry {
  const v: number[] = [];
  const index: number[] = [];
  const grid = (rows: number, cols: number, close: boolean, at: (i: number, j: number) => [number, number, number, number]) => {
    const base = v.length / 4;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) v.push(...at(i, j));
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < (close ? cols : cols - 1); j++) {
      const a = base + i * cols + j;
      const b = base + i * cols + ((j + 1) % cols);
      index.push(a, b, b + cols, a, b + cols, a + cols);
    }
  };
  const tau = Math.PI * 2;
  // One more column than sides, so what is drawn round it runs true across the join.
  const [n, sides] = f.arch;
  grid(n, sides + 1, false, (i, j) => [i / (n - 1), (tau * j) / sides, 0, TUBE]);
  const [fn, fs] = f.finger;
  for (let k = 0; k < 3; k++) grid(fn, fs, true, (i, j) => [i / (fn - 1), (tau * j) / fs, k, FINGER]);
  const [leaves, steps] = f.comb;
  for (let k = 0; k < leaves; k++) grid(steps + 1, 3, false, (i, j) => [0.17 + (0.63 * k) / (leaves - 1), i / steps, j - 1, COMB]);
  const lathe = (profile: [number, number][], cols: number, kind: number) => grid(profile.length, cols, true, (i, j) => [profile[i]![0] * Math.cos((tau * j) / cols), profile[i]![0] * Math.sin((tau * j) / cols), profile[i]![1], kind]);
  // At the far tier (also used in the mirror), the cup fits inside the coal's glow.
  if (sides === 4) {
    lathe([[0.01, -0.14], [0.21, -0.03], [0.01, 0.09]], 4, COAL);
  } else {
    const cols = sides > 8 ? 12 : 6;
    lathe([[0.01, -0.16], [0.19, -0.16], [0.24, -0.088], [0.245, -0.035], [0.235, -0.016], [0.19, -0.028], [0.12, -0.1]], cols, CUP);
    lathe([[0.01, -0.12], [0.12, -0.1], [0.17, -0.02], [0.12, 0.065], [0.01, 0.09]], cols, COAL);
    grid(2, 3, true, (i, j) => [i, (tau * j) / 3, 0, CORD]);
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(v.filter((_, i) => i % 4 !== 3)), 3));
  g.setAttribute('aKind', new BufferAttribute(new Uint8Array(v.filter((_, i) => i % 4 === 3)), 1));
  g.setIndex(index);
  return g;
}

/** Stands a body in its pose. `iPose` is its height, the span between its feet, how far its crown leans forward and to
 * the side; `iMore` how far a foot is lifted (the fingered one above 0, the heavy one below), its size, its chance, and
 * whether it carries a coal. */
export const BODY_VERT = /* glsl */ `
attribute float aKind;
attribute vec4 iAt;
attribute vec4 iPose;
attribute vec4 iMore;
uniform float uTime;
varying vec3 vN;
varying vec2 vSkin;
varying float vDeep;
varying float vKind;
varying float vHigh;
float eased(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
/** The line down the middle of the body, from the heavy foot over the crown to the light one. */
vec3 spine(float s) {
  float h = iPose.x, a = 3.14159265 * s, sn = sin(a);
  float z = h * pow(max(sn, 0.0), 0.72);
  float k = z / h;
  z += iMore.x > 0.0 ? iMore.x * eased(0.5, 1.0, s) : -iMore.x * eased(0.5, 0.0, s);
  return vec3(-cos(a) * iPose.y * 0.5 * (1.0 + 0.16 * sn) + iPose.w * pow(k, 1.4), iPose.z * pow(k, 1.5) + 0.06 * sin(2.0 * a), z);
}
float thick(float s) {
  float r = s < 0.05 ? mix(0.50, 0.36, s / 0.05) : s < 0.16 ? mix(0.36, 0.27, (s - 0.05) / 0.11) : s < 0.38 ? mix(0.27, 0.285, (s - 0.16) / 0.22)
    : s < 0.55 ? mix(0.285, 0.25, (s - 0.38) / 0.17) : s < 0.75 ? mix(0.25, 0.17, (s - 0.55) / 0.20) : s < 0.92 ? mix(0.17, 0.13, (s - 0.75) / 0.17) : mix(0.13, 0.12, (s - 0.92) / 0.08);
  return r * pow(iPose.x / 3.0, 0.3);
}
vec3 along(float s) { return normalize(spine(min(s + 0.006, 1.0)) - spine(max(s - 0.006, 0.0))); }
void stand() {
  vec3 p = vec3(0.0), n = vec3(0.0, 0.0, 1.0);
  float seed = iMore.z;
  vSkin = vec2(0.0);
  vDeep = 0.0;
  vKind = aKind;
  if (aKind < 0.5) {
    float s = position.x, f = position.y;
    vec3 T = along(s), U = normalize(cross(T, vec3(0.0, 1.0, 0.0))), W = cross(T, U);
    float r = thick(s);
    // The heavy foot spreads in lobes where it takes the weight.
    if (s < 0.14) r *= 1.0 + 0.55 * pow(1.0 - s / 0.14, 1.6) * cos(3.0 * f + 0.6 + seed * 6.0);
    r *= 1.0 + 0.055 * sin(s * 23.0 + f * 2.0 + seed * 40.0) * sin(f * 3.0 - s * 9.0 + seed * 9.0);
    n = U * cos(f) + W * sin(f) * 0.9;
    p = spine(s) + r * (U * cos(f) + W * sin(f) * 1.12);
    if (iMore.x >= 0.0 || s > 0.5) p.z = max(p.z, 0.0);
    vSkin = vec2(s * 3.0 + seed * 7.0, f / 6.2831853);
  } else if (aKind < 1.5) {
    float t = position.x, f = position.y;
    vec3 root = spine(0.88), foot = spine(1.0);
    float k = position.z;
    vec3 e = foot + (k < 0.5 ? vec3(0.42, 0.30, 0.03) : k < 1.5 ? vec3(0.55, -0.12, 0.03) : vec3(0.18, -0.45, 0.03));
    // They are never still: they feel for what is under them.
    e.xy += 0.07 * vec2(sin(uTime * 0.9 + seed * 30.0 + k * 2.1), cos(uTime * 0.7 + seed * 50.0 + k * 1.3));
    e.z += 0.05 * max(sin(uTime * 1.3 + seed * 70.0 + k * 2.0), 0.0);
    vec3 mid = (root + e) * 0.5 + vec3(0.12, 0.0, 0.22 + 0.1 * length(e - root));
    p = mix(mix(root, mid, t), mix(mid, e, t), t);
    vec3 T = normalize(mix(mid - root, e - mid, t)), U = normalize(cross(T, vec3(0.0, 1.0, 0.05))), W = cross(T, U);
    n = U * cos(f) + W * sin(f);
    p += n * mix(0.095, 0.035, t);
    vSkin = vec2(t + k * 0.3 + seed * 3.0, f / 6.2831853 * 0.25);
  } else if (aKind < 2.5) {
    float q = position.x, e = position.y;
    vec3 c = spine(q), T = along(q), cen = vec3(iPose.w * 0.45, iPose.z * 0.4, iPose.x * 0.5), I = normalize(cen - c), S = normalize(cross(T, I));
    float r = thick(q);
    float d = (0.36 + 0.09 * sin(q * 31.0 + seed * 20.0) + 0.05 * sin(q * 143.0)) * sqrt(max(sin((q - 0.17) / 0.63 * 3.14159265), 0.0)) * iPose.x / 3.0;
    // Each breath opens the comb from one end to the other.
    float breath = sin(uTime * 1.1 + seed * 40.0 - q * 5.0);
    d *= 1.0 + 0.07 * breath;
    float w = r * 0.82 * (1.0 - e * e * 0.62);
    p = c + I * (r * 0.72 + (d + r * 0.28) * e) + T * (0.035 + 0.012 * breath) * sin(e * 7.0 + q * 60.0 + uTime * 0.8) * e - S * position.z * w;
    n = normalize(T + S * 0.4 * position.z);
    vDeep = e;
    vSkin = vec2(q * 9.0, e);
  } else if (iMore.w > 0.5) {
    vec3 crown = spine(0.5), hang = vec3(crown.xy + 0.05 * vec2(sin(uTime * 1.2 + seed * 9.0), cos(uTime * 1.0 + seed * 7.0)), iPose.x * 0.47);
    if (aKind > 4.5) { p = mix(crown - vec3(0.0, 0.0, 0.2), hang, position.x) + 0.018 * vec3(cos(position.y), sin(position.y), 0.0); n = vec3(cos(position.y), sin(position.y), 0.0); }
    else { p = hang + position; n = normalize(vec3(position.xy, position.z + 0.02)); }
  }
  vHigh = p.z;
  float c = cos(iAt.w), s = sin(iAt.w);
  p *= iMore.y;
  vN = vec3(n.x * c - n.y * s, n.z, -(n.x * s + n.y * c));
  place(vec3(iAt.x + p.x * c - p.y * s, iAt.y + p.z, iAt.z - (p.x * s + p.y * c)));
}
`;
