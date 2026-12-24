import { BufferGeometry, Float32BufferAttribute, Group, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, DynamicDrawUsage, Mesh, ShaderMaterial, Vector3 } from 'three';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { DYNAMIC, TOOLS } from './matter';
import type { Bar, Hanging, WorldInfo } from './world';

/**
 * The people of World IV: hollow lozenges that hang. Nobody here has a floor. They go hand over hand along bars, pass
 * cans up a slanted one, and hang still before the lights of their dead. Where each is, and where its four hands are, is
 * worked out here from the clock; the card only draws arms from the body to the hands.
 */

type V3 = readonly [number, number, number];
/** A hand from the middle of the body: along the shoulders, up, and forward, metres. */
type Hand = [number, number, number];

interface Pose {
  at: [number, number, number];
  /** Along the shoulders, level. */
  right: [number, number];
  lean: number;
  size: number;
  /** How bright the ridges inside the ring are. */
  glow: number;
  hands: [Hand, Hand, Hand, Hand];
  /** The hand a can hangs from, or -1, and how far the can swings. */
  can: number;
  sway: number;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const dice = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------------------------------------------------------------- one bar
/** A bar as a line one can walk by metres. */
class Rail {
  readonly length: number;
  private readonly cum: number[] = [0];
  constructor(private readonly pts: readonly V3[]) {
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1]! + Math.hypot(...pts[i]!.map((v, k) => v - pts[i - 1]![k]!)));
    this.length = this.cum.at(-1)!;
  }
  at(s: number): [number, number, number] {
    let i = 0;
    while (i < this.cum.length - 2 && this.cum[i + 1]! < s) i++;
    const a = this.pts[i]!, b = this.pts[i + 1]!;
    const t = (s - this.cum[i]!) / (this.cum[i + 1]! - this.cum[i]!);
    return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  }
  /** Which way it runs at s, level. */
  along(s: number): [number, number] {
    const a = this.at(s - 0.5), b = this.at(s + 0.5);
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    return [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
  }
  /** The place on it nearest to p, and how far off that is. */
  nearest(p: V3): { s: number; off: number } {
    let best = { s: 0, off: Infinity };
    for (let s = 0; s <= this.length; s += 0.25) {
      const q = this.at(s);
      const off = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      if (off < best.off) best = { s, off };
    }
    return best;
  }
}

/** World places of the hands, seen from the body once it has turned. */
function reach(o: V3, right: readonly [number, number], grip: V3): Hand {
  const d = [grip[0] - o[0], grip[1] - o[1], grip[2] - o[2]] as const;
  return [d[0] * right[0] + d[2] * right[1], d[1], d[0] * right[1] - d[2] * right[0]];
}
const turned = ([x, z]: readonly [number, number], a: number): [number, number] => [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)];
/** The bar lies in the palm, a little above the wrist. */
const PALM = 0.06;

// ---------------------------------------------------------------- going home, hand over hand
/** Metres a reach carries, and seconds it takes. */
const STRIDE = 1.45;
const BEAT = 1.12;

/** Somebody on a bar: one hand holds while the body swings under it and the other flies past to the next grip. */
class Swinger {
  /** Reaches done, whole and part. */
  private steps: number;
  /** 1 while it hangs still, both hands on the bar, turned to whatever passes. */
  private still = 0;
  constructor(
    private readonly rail: Rail,
    start: number,
    private readonly size: number,
    private readonly load: number,
    private readonly way: 1 | -1,
    private readonly seed: number,
  ) {
    this.steps = (way > 0 ? start : rail.length - start) / (STRIDE * size) + 1;
  }

  step(dt: number, time: number, passing: Vector3, stop: boolean): Pose {
    const { rail, size } = this;
    const stride = STRIDE * size;
    const total = Math.max(3, Math.floor(rail.length / stride) - 1);
    const spot = (s: number) => rail.at(this.way > 0 ? s : rail.length - s);
    const here = spot(Math.min(this.steps * stride, rail.length));
    const near = stop || Math.hypot(here[0] - passing.x, here[1] - passing.y, here[2] - passing.z) < 26;
    const beat = BEAT * Math.sqrt(size) * mix(0.94, 1.06, dice(this.seed));
    // A stop waits for the end of the reach, so nobody hangs half way between two grips.
    const before = Math.floor(this.steps);
    if (!near) this.still = Math.max(0, this.still - dt * 1.4);
    if (this.still <= 0) {
      this.steps += dt / beat;
      if (near && Math.floor(this.steps) > before) {
        this.steps = Math.floor(this.steps);
        this.still = 1e-3;
      }
    } else if (near) this.still = Math.min(1, this.still + dt * 1.1);
    if (this.steps >= total) this.steps = 1 + (this.steps % 1);

    const n = Math.floor(this.steps);
    const f = this.steps - n;
    const hold = spot(n * stride);
    // Under the holding hand it swings like a weight on a rope, but never quite stops between two reaches.
    const across = mix(f - 0.5, -0.5 * Math.cos(Math.PI * f), 0.62) * stride;
    const s = n * stride + across;
    const bar = spot(s);
    const q = across / stride;
    const drop = (1.6 - 0.62 * q * q) * size;
    const at: [number, number, number] = [bar[0], bar[1] - drop, bar[2]];
    const ahead = rail.along(this.way > 0 ? s : rail.length - s);
    const go: [number, number] = [ahead[0] * this.way, ahead[1] * this.way];
    const odd = n % 2 === 1;
    // The body turns about the hand that holds: the shoulder that reaches goes first.
    const twist = (odd ? 1 : -1) * 0.62 * Math.cos(Math.PI * f) * (1 - this.still);
    let face = 0;
    if (this.still > 0) {
      // Its flat side is what sees: turn it square to what passes.
      const to = Math.atan2(passing.x - at[0], passing.z - at[2]);
      const flat = Math.atan2(go[1], -go[0]);
      face = Math.atan2(Math.sin(to - flat), Math.cos(to - flat));
      if (Math.abs(face) > Math.PI / 2) face -= Math.sign(face) * Math.PI;
      face *= smooth(0, 1, this.still) * 0.85;
    }
    const right = turned(go, twist + face);
    const fly = smooth(0.06, 0.88, f);
    const lift = Math.sin(Math.PI * fly);
    const from = spot((n - 1) * stride), to = spot((n + 1) * stride);
    const side = odd ? 1 : -1;
    const free: V3 = [mix(from[0], to[0], fly) + go[1] * lift * 0.34 * side * size, mix(from[1], to[1], fly) - lift * 0.62 * size, mix(from[2], to[2], fly) - go[0] * lift * 0.34 * side * size];
    const palm = (p: V3): Hand => {
      const h = reach(at, right, [p[0], p[1] - PALM * size, p[2]]);
      return [h[0] / size, h[1] / size, h[2] / size];
    };
    const a = palm(hold), b = palm(free);
    // The low arms and the can lag behind the swing.
    const lag = Math.sin(Math.PI * (2 * f - 0.55)) * (1 - this.still) * 0.3 + Math.sin(time * 1.1 + this.seed) * 0.04;
    const low = (k: 2 | 3): Hand => {
      const m = k === 2 ? -1 : 1;
      return this.load === k ? [m * 0.72 - lag * 0.7, -0.72, 0.1] : [m * 0.86 - lag, -0.42 - 0.3 * lag * m + 0.22 * dice(this.seed + k), 0.14 * m];
    };
    const ends = smooth(1, 1.6, this.steps) * (1 - smooth(total - 0.6, total, this.steps));
    return {
      at,
      right,
      lean: Math.atan(across / drop) * 1.15 * (1 - this.still),
      size: size * ends,
      glow: 1 + this.still * 1.1,
      hands: odd ? [b, a, low(2), low(3)] : [a, b, low(2), low(3)],
      can: this.load,
      sway: -lag,
    };
  }
}

// ---------------------------------------------------------------- the chain
/** Seconds for one half of the exchange: a full can goes up the row one body for each. */
const PASS = 1.35;

/** One of a row on a slanted bar. Neighbours swing together, a can changes hands, and they swing apart. */
function link(rail: Rail, i: number, count: number, time: number): Pose {
  const gap = rail.length / count;
  const t = time / PASS + (i % 2);
  const half = Math.floor(t);
  const f = t - half;
  const up = half % 2 === 0;
  const eased = -Math.cos(Math.PI * smooth(0.0, 1, f));
  const x = (up ? eased : -eased) * (gap / 2 - 1.0);
  const s = (i + 0.5) * gap;
  const right = rail.along(s);
  const bar = rail.at(s);
  const slope = (rail.at(s + 0.5)[1] - rail.at(s - 0.5)[1]) / 1;
  const at: [number, number, number] = [bar[0] + right[0] * x, bar[1] + slope * x * 0.7 - 1.42, bar[2] + right[1] * x];
  const grip = (d: number): Hand => {
    const g = rail.at(s + d);
    return reach(at, right, [g[0], g[1] - PALM, g[2]]);
  };
  // With a can it carries it across in front, from the low hand to the high one; without, it swings back empty.
  const carry = up ? smooth(0.12, 0.9, f) : 0;
  const lowHand: Hand = [mix(-1.12, -0.2, up ? smooth(0, 0.5, f) * (1 - smooth(0.6, 1, f)) : 0), -0.42 - 0.3 * (up ? f : 1 - f), 0.15 + 0.3 * Math.sin(Math.PI * carry)];
  const highHand: Hand = [mix(0.15, 1.12, up ? smooth(0.45, 1, f) : 1 - smooth(0.2, 1, f)), mix(-0.45, 0.22, up ? smooth(0.45, 1, f) : 1 - smooth(0.2, 1, f)), 0.15 + 0.25 * Math.sin(Math.PI * carry)];
  return { at, right, lean: 0.3 + x * 0.24, size: 1.05, glow: 1.05, hands: [grip(-0.42), grip(0.42), lowHand, highHand], can: up ? (carry < 0.5 ? 2 : 3) : -1, sway: up ? Math.cos(Math.PI * f) * 0.25 : 0 };
}

/** One who stays where the design hung it, breathing, a slow sway under its hands. */
function hung(b: Hanging, i: number, time: number, passing: Vector3): Pose {
  const beat = time * (0.5 + 0.2 * dice(i)) + i * 2.1;
  const x = Math.sin(beat) * 0.05, y = Math.sin(beat * 2.1) * 0.012;
  const [rx, , rz] = b.right;
  const l = Math.hypot(rx, rz) || 1;
  const right = turned([rx / l, rz / l], -b.turn);
  const roots = [-0.13, 0.13, -0.36, 0.36];
  const hand = (k: 0 | 1 | 2 | 3): Hand => {
    const h = b.hands[k];
    const [a, u, c] = h ?? [roots[k]! * 2.6, -0.75, 0.1];
    // What holds the bar stays there while the body moves; the rest goes with the body.
    return k < 2 ? [a - x / b.s, u - y / b.s, -c] : [a + Math.sin(beat - 0.9) * 0.05, u, -c];
  };
  const near = 1 - smooth(18, 40, Math.hypot(b.o[0] - passing.x, b.o[1] - passing.y, b.o[2] - passing.z));
  return { at: [b.o[0] + right[0] * x, b.o[1] + y, b.o[2] + right[1] * x], right, lean: b.lean + x * 0.5, size: b.s, glow: 1 + 0.12 * Math.sin(beat * 1.7) + near, hands: [hand(0), hand(1), hand(2), hand(3)], can: b.load ?? -1, sway: Math.sin(beat - 1.2) * 0.06 };
}

// ---------------------------------------------------------------- the drawing
/** Numbers an instance: place and size; shoulders, lean, glow; four hands (the last number: a can, and its swing); light on it and where from. */
const STRIDE_F = 32;

/** One body as strips that the vertex shader bends: which part, where along it, where round it. */
function shape(fine: boolean): BufferGeometry {
  const at: number[] = [];
  const kind: number[] = [];
  const index: number[] = [];
  /** A tube of `n` lengths and `m` sides. */
  const tube = (part: number, k: number, n: number, m: number) => {
    const base = at.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) at.push(i / n, j / m, 0), kind.push(part, k);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = base + i * (m + 1) + j;
        index.push(a, a + 1, a + m + 2, a, a + m + 2, a + m + 1);
      }
  };
  tube(0, 0, fine ? 48 : 16, fine ? 12 : 5);
  tube(1, 0, fine ? 48 : 16, fine ? 6 : 3);
  if (fine) tube(1, 1, 48, 6);
  for (let k = 0; k < 4; k++) {
    tube(2, k, fine ? 18 : 7, fine ? 9 : 4);
    if (fine) tube(3, k, 14, 6);
  }
  for (let k = 0; k < 2; k++) tube(4, k, fine ? 4 : 2, fine ? 7 : 3);
  tube(5, 0, 9, fine ? 18 : 7);
  if (fine) tube(6, 0, 1, 5);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('aKind', new Float32BufferAttribute(kind, 2));
  g.setIndex(index);
  return g;
}

const BODY_VERT = /* glsl */ `
uniform float uReflect;
attribute vec2 aKind;
attribute vec4 iPlace;
attribute vec4 iTurn;       // along the shoulders (x, z), lean, glow
attribute vec4 iHand0; attribute vec4 iHand1; attribute vec4 iHand2; attribute vec4 iHand3;
attribute vec4 iLamp;       // light on it from the nearest lamps
attribute vec4 iFrom;       // and the way to them; the can's swing
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec3 vOwn;
varying vec3 vLamp;
varying vec3 vFrom;
flat varying int vPart;
varying float vGlow;
const float TAU = 6.2831853;
float sp(float v, float p) { return sign(v) * pow(abs(v), p); }
vec3 lean3(vec2 a, float c) { float s = sin(iTurn.z), k = cos(iTurn.z); return vec3(a.x * k - a.y * s, a.x * s + a.y * k, c); }
vec4 handOf(int k) { return k == 0 ? iHand0 : k == 1 ? iHand1 : k == 2 ? iHand2 : iHand3; }
/** The middle line of a part at t, and its thickness there. */
vec4 line(int part, int k, float t) {
  if (part < 2) {
    float a = t * TAU;
    float in_ = part == 0 ? 1.0 : k == 0 ? 0.86 : 0.78;
    vec2 o = in_ * vec2(0.36 * sp(cos(a), 1.35), 0.60 * sp(sin(a), 1.25));
    return vec4(lean3(o, 0.0), part == 0 ? 0.054 + 0.044 * cos(a) * cos(a) + 0.012 * step(0.0, sin(a)) : 0.026);
  }
  if (part == 4) {
    float a = k == 0 ? -0.05 : 0.06;
    vec2 o = t < 0.6 ? mix(vec2(a, -0.58), vec2(a * 2.2, -0.80), t / 0.6) : mix(vec2(a * 2.2, -0.80), vec2(a * 3.2, -0.93), (t - 0.6) / 0.4);
    return vec4(lean3(o, 0.06 * smoothstep(0.6, 1.0, t)), mix(0.05, 0.016, t));
  }
  vec3 h = handOf(k).xyz;
  if (part == 3) {
    float a = t * TAU;
    return vec4(h + vec3(0.0, 0.06 + 0.07 * sin(a), 0.07 * cos(a)), 0.021);
  }
  vec2 root = k == 0 ? vec2(-0.13, 0.50) : k == 1 ? vec2(0.13, 0.50) : k == 2 ? vec2(-0.36, 0.05) : vec2(0.36, 0.05);
  vec2 out_ = k == 0 ? vec2(-0.3, 0.8) : k == 1 ? vec2(0.3, 0.8) : k == 2 ? vec2(-0.9, -0.1) : vec2(0.9, -0.1);
  vec3 p0 = lean3(root * vec2(0.9, 0.92), 0.0), p1 = lean3(root + out_ * 0.42, 0.0);
  vec3 p2 = h + (p1 - h) * 0.35 + vec3(0.0, -0.10, 0.0);
  float u = 1.0 - t;
  return vec4(p0 * u * u * u + p1 * 3.0 * t * u * u + p2 * 3.0 * t * t * u + h * t * t * t, 0.082 * pow(max(u, 0.0), 1.5) + 0.029);
}
void main() {
  int part = int(aKind.x), k = int(aKind.y);
  float t = position.x, a = position.y * TAU;
  vec3 l, n;
  vUv = vec2(0.0);
  if (part < 5) {
    vec4 c = line(part, k, t);
    vec3 d = normalize(line(part, k, t + 0.01).xyz - line(part, k, t - 0.01).xyz);
    vec3 e = abs(d.z) < 0.92 ? normalize(cross(d, vec3(0.0, 0.0, 1.0))) : normalize(cross(d, vec3(0.0, 1.0, 0.0)));
    vec3 b = cross(d, e);
    n = e * cos(a) + b * sin(a);
    l = c.xyz + n * c.w;
    vUv = vec2(t * (part < 2 ? 3.0 : part == 2 ? 1.5 : 0.4), position.y);
  } else {
    // The can, hung from whichever hand has it, or nowhere.
    int hand = iHand0.w > 0.5 ? 0 : iHand1.w > 0.5 ? 1 : iHand2.w > 0.5 ? 2 : iHand3.w > 0.5 ? 3 : -1;
    vec3 h = hand < 0 ? vec3(0.0) : handOf(hand).xyz;
    float sw = iFrom.w;
    if (part == 6) {
      l = vec3(cos(a) * 0.012, -0.24 * t, sin(a) * 0.012);
      n = vec3(cos(a), 0.0, sin(a));
    } else {
      float r[10] = float[10](0.0, 0.165, 0.165, 0.15, 0.15, 0.15, 0.15, 0.165, 0.165, 0.0);
      float y[10] = float[10](0.0, 0.0, 0.05, 0.05, 0.14, 0.26, 0.35, 0.35, 0.40, 0.40);
      int i = int(t * 9.0 + 0.5);
      l = vec3(cos(a) * r[i], -0.22 - y[i], sin(a) * r[i]);
      n = i == 0 ? vec3(0.0, 1.0, 0.0) : i == 9 ? vec3(0.0, -1.0, 0.0) : vec3(cos(a), 0.0, sin(a));
    }
    l.xy = vec2(l.x * cos(sw) - l.y * sin(sw), l.x * sin(sw) + l.y * cos(sw));
    l = hand < 0 ? vec3(0.0) : l + h;
    vUv = vec2(t, position.y);
  }
  vec3 R = vec3(iTurn.x, 0.0, iTurn.y), N = vec3(iTurn.y, 0.0, -iTurn.x);
  vec4 w = modelMatrix * vec4(iPlace.xyz + (R * l.x + vec3(0.0, l.y, 0.0) + N * l.z) * iPlace.w, 1.0);
  vN = R * n.x + vec3(0.0, n.y, 0.0) + N * n.z;
  vOwn = l;
  vPart = part;
  vGlow = iTurn.w;
  vLamp = iLamp.rgb;
  vFrom = iFrom.xyz;
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const BODY_FRAG = /* glsl */ `
${AIR}
${PATH}
${TOOLS}
${DYNAMIC}
varying vec3 vOwn;
varying vec3 vLamp;
varying vec3 vFrom;
flat varying int vPart;
varying float vGlow;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  vec3 n = normalize(vN);
  vec3 v = -eyeTo();
  if (dot(n, v) < 0.0) n = -n;
  vec3 alb;
  float rough;
  vec3 glow = vec3(0.0);
  float wide = fwidth(vUv.x);
  if (vPart == 1) {
    // The ridged inside of the ring: what sees, and what speaks.
    float fin = pow(1.0 - abs(fract(vUv.x * 25.0) * 2.0 - 1.0), 1.4);
    fin = mix(fin, 0.42, smoothstep(0.008, 0.02, wide));
    alb = vec3(0.30, 0.12, 0.03);
    rough = 0.35;
    glow = vec3(1.0, 0.36, 0.055) * (0.10 + 1.9 * fin) * vGlow;
  } else if (vPart < 5) {
    // Wet hide in folds, blotched and scarred.
    float blot = n3(vOwn * 9.0), wob = n3(vOwn * 7.0 + 2.0);
    float ridge = 1.0 - abs(fract(vUv.x * 13.0 + (wob - 0.5) * 3.0) * 2.0 - 1.0);
    float seen = 1.0 - smoothstep(0.012, 0.04, wide);
    ridge = mix(0.5, ridge, seen);
    float scar = rng(m3(vOwn * 34.0), 0.57, 0.66) * seen;
    alb = mix(vec3(0.035, 0.043, 0.050), vec3(0.105, 0.118, 0.112), rng(blot, 0.40, 0.60));
    alb = mix(alb, vec3(0.006, 0.007, 0.008), (1.0 - ridge) * 0.65);
    alb = mix(alb, vec3(0.13, 0.11, 0.088), scar * 0.7);
    rough = rng(blot, 0.38, 0.62, 0.20, 0.42) + scar * 0.3;
    n = normalize(n + (vec3(n3(vOwn * 40.0), m3(vOwn * 40.0), n3(vOwn * 40.0 + 0.3)) - 0.5) * 0.9 * seen + dFdx(ridge) * normalize(dFdx(vP) + 1e-6) * -0.8 * seen);
    // Its own light catches the inner side of the ring and of the arms.
    glow = alb * vec3(1.0, 0.36, 0.055) * vGlow * 1.6 * smoothstep(0.75, 0.2, length(vOwn.xy));
  } else {
    float r = rng(n3(vOwn * 11.0), 0.42, 0.6);
    alb = mix(vec3(0.05, 0.047, 0.042), vec3(0.15, 0.055, 0.022), r);
    rough = 0.3 + 0.3 * r;
  }
  vec3 L = normalize(vFrom);
  float ln = max(dot(n, L) * 0.8 + 0.2, 0.0);
  vec3 light = lightOn(vP, n) * 0.9 + vLamp * ln;
  vec3 h = normalize(L + v);
  float a2 = pow(max(rough, 0.12), 4.0);
  float ndh = max(dot(n, h), 0.0);
  float d = a2 / (3.14159 * pow(ndh * ndh * (a2 - 1.0) + 1.0, 2.0));
  float nv = clamp(dot(n, v), 0.02, 1.0);
  float F = 0.04 + (1.0 - rough) * 0.9 * pow(1.0 - nv, 5.0);
  vec3 r = reflect(-v, n);
  vec3 env = mix(uGlow0 * 0.8, panoAt(vec3(r.x, abs(r.y), r.z), 4.0 + rough * 3.0), rng(r.y, -0.2, 0.3) * 0.6);
  vec3 col = alb * light + F * env + vLamp * min(d * 0.045, 3.0) * step(0.0, dot(n, L)) + glow;
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;

/** Nearer than this each arm and fold is drawn in full, metres. */
const FINE = 26;
const SEEN = 620;
/** What everybody turns to when the wall goes dark. */
const BREACH = new Vector3(0, 480, 300);

export interface People {
  object: Group;
  update(dt: number, time: number, eye: Vector3, voyager: Vector3, after: number): void;
}

type One = { near: boolean; when: 'before' | 'after' | 'both'; pose: (dt: number, time: number, passing: Vector3, stop: boolean) => Pose };

export function people(shared: Shared, own: Shared, info: WorldInfo): People {
  const rails = info.bars.map((b: Bar) => ({ ...b, rail: new Rail(b.at) }));
  const ones: One[] = [];
  const taken = new Set<Hanging>();
  const loadOf = (b: Hanging | undefined, seed: number) => b?.load ?? (dice(seed) < 0.45 ? (dice(seed + 3) < 0.5 ? 2 : 3) : -1);
  rails.forEach(({ rail, kind, group }, r) => {
    const mine = info.bodies.filter((b) => b.group === `near:${group}` && rail.nearest([b.o[0], b.o[1] + 1.5 * b.s, b.o[2]]).off < (kind === 'chain' ? 1.4 : 0.6));
    if (kind === 'still') return;
    for (const b of mine) taken.add(b);
    if (kind === 'chain') {
      const count = 6;
      for (let i = 0; i < count; i++) ones.push({ near: false, when: 'before', pose: (_, time) => link(rail, i, count, time) });
      return;
    }
    // Those the design hung there, then more of them down the rest of the bar, never closer than a body and its arms.
    const starts = mine.map((b) => ({ s: rail.nearest([b.o[0], b.o[1] + 1.5 * b.s, b.o[2]]).s, b: b as Hanging | undefined }));
    for (let s = 2.5, i = 0; s < rail.length - 2; s += 5.5 + 6 * dice(i++ + r * 31)) if (starts.every((q) => Math.abs(q.s - s) > 4)) starts.push({ s, b: undefined });
    starts.forEach(({ s, b }, i) => {
      // One size on a bar, or the small ones would be run into from behind.
      const who = new Swinger(rail, s, 1, loadOf(b, i * 7 + r), 1, r * 100 + 1);
      ones.push({ near: false, when: 'both', pose: (dt, time, passing, stop) => who.step(dt, time, passing, stop) });
    });
  });
  info.bodies.forEach((b, i) => {
    if (taken.has(b) || b.group === 'after') return;
    ones.push({ near: false, when: 'both', pose: (_, time, passing) => hung(b, i, time, passing) });
  });

  const make = (fine: boolean) => {
    const s = shape(fine);
    const g = new InstancedBufferGeometry();
    for (const [name, a] of Object.entries(s.attributes)) g.setAttribute(name, a);
    g.setIndex(s.index);
    const data = new InstancedInterleavedBuffer(new Float32Array(ones.length * STRIDE_F), STRIDE_F);
    data.setUsage(DynamicDrawUsage);
    ['iPlace', 'iTurn', 'iHand0', 'iHand1', 'iHand2', 'iHand3', 'iLamp', 'iFrom'].forEach((name, i) => g.setAttribute(name, new InterleavedBufferAttribute(data, 4, i * 4)));
    const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, ...own }, vertexShader: BODY_VERT, fragmentShader: BODY_FRAG }));
    mesh.frustumCulled = false;
    return { mesh, g, data, count: 0 };
  };
  const drawn = [make(true), make(false)] as const;
  const object = new Group();
  object.add(...drawn.map((d) => d.mesh));

  /** Watts in, what a grey thing gives back out, on the scale of the baked light. */
  const lampAt = (p: readonly [number, number, number], out: Float32Array, o: number) => {
    let r = 0, g = 0, b = 0, x = 0, y = 0.001, z = 0;
    for (const [lx, ly, lz, watts, size, cr, cg, cb] of info.near as [number, number, number, number, number, number, number, number][]) {
      const dx = lx - p[0], dy = ly - p[1], dz = lz - p[2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 2500) continue;
      const e = (watts / (4 * Math.PI * Math.max(d2, size * size + 1.2)) / Math.PI) * 0.68;
      r += e * cr; g += e * cg; b += e * cb;
      const l = Math.sqrt(d2) + 1e-3;
      x += (dx / l) * e; y += (dy / l) * e; z += (dz / l) * e;
    }
    out.set([r, g, b, 0, x, y, z], o);
  };

  return {
    object,
    update(dt, time, eye, voyager, after) {
      for (const d of drawn) d.count = 0;
      for (const one of ones) {
        if (one.when === 'before' && after > 0.5) continue;
        const p = one.pose(dt, time, after > 0.02 ? BREACH : voyager, after > 0.02);
        const far = Math.hypot(p.at[0] - eye.x, p.at[1] - eye.y, p.at[2] - eye.z);
        if (far > SEEN || p.size < 0.02) continue;
        const d = drawn[far < FINE ? 0 : 1];
        const a = d.data.array as Float32Array;
        const o = d.count++ * STRIDE_F;
        a.set([...p.at, p.size, ...p.right, p.lean, p.glow], o);
        p.hands.forEach((h, k) => a.set([h[0], h[1], h[2], p.can === k ? 1 : 0], o + 8 + k * 4));
        lampAt(p.at, a, o + 24);
        a[o + 31] = p.sway;
      }
      for (const d of drawn) {
        d.g.instanceCount = d.count;
        d.mesh.visible = d.count > 0;
        d.data.needsUpdate = true;
      }
    },
  };
}
