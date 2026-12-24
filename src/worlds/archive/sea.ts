import { BufferGeometry, DataTexture, DataUtils, DoubleSide, Float32BufferAttribute, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, RepeatWrapping, RGBAFormat, ShaderMaterial, Vector2, type Vector3 } from 'three';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { TOOLS } from './matter';
import { SURGE } from './surge';

/** How high the sea stands over the drowned streets, metres. */
export const SEA = 480;

/** In place, forward or back: a square of n by n complex numbers, rows then columns. */
function fft2(re: Float64Array, im: Float64Array, n: number, sign: 1 | -1) {
  const bits = Math.log2(n);
  const cos = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n));
  const sin = Float64Array.from({ length: n / 2 }, (_, i) => sign * Math.sin((2 * Math.PI * i) / n));
  const back = Uint32Array.from({ length: n }, (_, i) => { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); return r; });
  const a = new Float64Array(n), b = new Float64Array(n);
  const line = (from: number, step: number) => {
    for (let i = 0; i < n; i++) { const j = from + back[i]! * step; a[i] = re[j]!; b[i] = im[j]!; }
    for (let half = 1, skip = n / 2; half < n; half *= 2, skip /= 2)
      for (let i = 0; i < n; i += half * 2)
        for (let k = 0, w = 0; k < half; k++, w += skip) {
          const p = i + k, q = p + half, c = cos[w]!, s = sin[w]!;
          const x = a[q]! * c - b[q]! * s, y = a[q]! * s + b[q]! * c;
          a[q] = a[p]! - x; b[q] = b[p]! - y; a[p]! += x; b[p]! += y;
        }
    for (let i = 0; i < n; i++) { re[from + i * step] = a[i]!; im[from + i * step] = b[i]!; }
  };
  for (let i = 0; i < n; i++) line(i * n, 1);
  for (let i = 0; i < n; i++) line(i, n);
}

interface Swell { n: number; length: number; wind: number; height: number; seed: number; shortest: number; breaks: number; turn: number; speed: number }
/** The design's two seas laid over each other: long storm swells, and the shorter waves the wind drives across them. */
const SWELLS: readonly [Swell, Swell] = [
  { n: 256, length: 1730, wind: 27, height: 27, seed: 5, shortest: 16, breaks: 0.5, turn: 0.31, speed: 21 },
  { n: 256, length: 610, wind: 12.5, height: 8.5, seed: 8, shortest: 4.8, breaks: 0.34, turn: -0.47, speed: 10 },
];
/** Where the wind blows, in the design's plane. */
const WIND = Math.atan2(-0.83, 0.55);

/** One square of storm sea that repeats: height, sideways pull along and across, and foam with its trail upwind. */
function square(s: Swell): DataTexture {
  const { n, length } = s;
  let seed = s.seed * 7919;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const normal = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
  const l = (s.wind * s.wind) / 9.81;
  const heading = WIND - s.turn;
  const cx = Math.cos(heading), cy = Math.sin(heading);
  const hr = new Float64Array(n * n), hi = new Float64Array(n * n);
  const k1 = (i: number) => ((i < n / 2 ? i : i - n) * 2 * Math.PI) / length;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const kx = k1(i), ky = k1(j), k = Math.hypot(kx, ky);
      const x = normal(), y = normal();
      if (!k) continue;
      const c = (kx * cx + ky * cy) / k;
      const a = Math.sqrt((Math.exp(-1 / (k * l) ** 2) / k ** 4) * c * c * (c < 0 ? 0.04 : 1) * Math.exp(-(((k * s.shortest) / (2 * Math.PI)) ** 2)));
      hr[i * n + j] = a * x; hi[i * n + j] = a * y;
    }
  /** The sum of the waves, each turned by a factor of its own: real, or a quarter turn. */
  const field = (f: (kx: number, ky: number, k: number) => number, quarter: boolean) => {
    const re = new Float64Array(n * n), im = new Float64Array(n * n);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const kx = k1(i), ky = k1(j), o = i * n + j;
        const m = f(kx, ky, Math.hypot(kx, ky) || 1);
        re[o] = quarter ? -hi[o]! * m : hr[o]! * m;
        im[o] = quarter ? hr[o]! * m : hi[o]! * m;
      }
    fft2(re, im, n, 1);
    return re;
  };
  const h = field(() => 1, false);
  const q = s.height / (4 * Math.sqrt(h.reduce((a, v) => a + v * v, 0) / h.length));
  const dx = field((kx, _, k) => kx / k, true), dy = field((_, ky, k) => ky / k, true);
  const xx = field((kx, _, k) => (-kx * kx) / k, false), yy = field((_, ky, k) => (-ky * ky) / k, false), xy = field((kx, ky, k) => (-kx * ky) / k, false);
  const g = 1.25 * q;
  const broken = new Float32Array(n * n);
  for (let o = 0; o < n * n; o++) {
    const fold = (1 + g * xx[o]!) * (1 + g * yy[o]!) - (g * xy[o]!) ** 2;
    broken[o] = Math.min(1, Math.max(0, (s.breaks - fold) / 0.16));
  }
  const data = new Uint16Array(n * n * 4);
  const wrap = (v: number) => ((v % n) + n) % n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      let foam = 0;
      for (let m = 0; m < 7; m++) {
        const d = (m * n) / 190;
        foam = Math.max(foam, broken[wrap(Math.round(i + cx * d)) * n + wrap(Math.round(j + cy * d))]! * (1 - m / 7) ** 1.5);
      }
      const o = i * n + j;
      // Along x in the picture's rows.
      const at = (j * n + i) * 4;
      [h[o]! * q, dx[o]! * g, dy[o]! * g, foam].forEach((v, c) => (data[at + c] = DataUtils.toHalfFloat(v)));
    }
  const t = new DataTexture(data, n, n, RGBAFormat, HalfFloatType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const COMMON = /* glsl */ `
uniform sampler2D uSwell0;
uniform sampler2D uSwell1;
uniform vec4 uRun0;      // turn (cos, sin), one over the length, metres run
uniform vec4 uRun1;
uniform vec2 uWay0;
uniform vec2 uWay1;
vec2 turnTo(vec2 p, vec4 r) { return vec2(p.x * r.x + p.y * r.y, -p.x * r.y + p.y * r.x); }
vec2 turnBack(vec2 p, vec4 r) { return vec2(p.x * r.x - p.y * r.y, p.x * r.y + p.y * r.x); }
vec2 uv0(vec2 q) { return (turnTo(q, uRun0) - uWay0 * uRun0.w) * uRun0.z; }
vec2 uv1(vec2 q) { return (turnTo(q, uRun1) - uWay1 * uRun1.w) * uRun1.z; }
/** Humps the wind drives before it, metres high. */
float heave(vec3 q) { return (n3(q * vec3(0.045, 0.045, 0.6)) - 0.5) * 34.0; }
vec3 drift(vec2 at) { return vec3(at - vec2(0.55, -0.83) * uTime * 7.0, uTime * 0.05); }
/** Metres out from the wall, or from the machine that stands in its breach. */
float offshore(vec2 q) {
  float t = smoothstep(720.0, 910.0, abs(q.x));
  float base = mix(-20.0, 120.0 - q.x * q.x / 26000.0, t);
  float d = q.y - base;
  return d < 2000.0 ? q.y - base * exp(-max(d, 0.0) / 700.0) : q.y;
}
float shoulder(vec2 q, float d) { return exp(-max(d, 0.0) / 170.0) * clamp((1250.0 - abs(q.x)) / 400.0, 0.0, 1.0); }
`;

const VERT = /* glsl */ `
uniform float uTime;
${TOOLS}
${SURGE}
uniform float uLevel;
${COMMON}
attribute vec2 aRing;     // how far out, and which way: a fan of rings about the eye
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec2 vAt;
varying float vZ;
varying float vOff;
varying float vNear;
void main() {
  float r = 3.0 * (exp(aRing.x * 10.3) - 1.0);
  vec2 q = vec2(cameraPosition.x, -cameraPosition.z) + r * vec2(cos(aRing.y), sin(aRing.y));
  float gap = r * 0.052 + 0.3;
  float d = offshore(q);
  vec4 a = textureLod(uSwell0, uv0(q), log2(max(gap * uRun0.z * 256.0, 1.0)));
  vec4 b = textureLod(uSwell1, uv1(q), log2(max(gap * uRun1.z * 256.0, 1.0)));
  vNear = shoulder(q, d);
  float pulse = 46.0 + 34.0 * sin(q.x * 0.011 + uTime * 0.23) + 22.0 * sin(q.x * 0.031 + 1.0 - uTime * 0.5);
  float roll = surge(q, uTime);
  // It piles up against the iron before it goes over.
  float hull = smoothstep(900.0, 700.0, abs(q.x)) * smoothstep(520.0, 290.0, q.y);
  float z = (a.x + b.x) * mix(0.55, 0.4, uCalm) + roll * (1.0 + 0.55 * hull) + hull * 7.0 + vNear * pulse * mix(1.0, 0.55, uCalm) + heave(drift(q)) * (1.0 - smoothstep(3.0, 14.0, gap));
  vec2 pull = (turnBack(a.yz, uRun0) + turnBack(b.yz, uRun1)) * clamp(d / 60.0, 0.0, 1.0);
  vec4 w = modelMatrix * vec4(q.x + pull.x, uLevel + z, -(q.y + pull.y), 1.0);
  vAt = q;
  vZ = (a.x + b.x) * 0.55 + roll;
  vOff = d;
  vMirror = w.xyz;
  vP = w.xyz;
  vN = vec3(0.0, 1.0, 0.0);
  vUv = vec2(0.0);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAG = /* glsl */ `
${AIR}
${PATH}
${TOOLS}
${SURGE}
${COMMON}
varying vec2 vAt;
varying float vZ;
varying float vOff;
varying float vNear;
float heightAt(vec2 q, vec2 dx, vec2 dy) { return (textureGrad(uSwell0, uv0(q), dx * uRun0.z, dy * uRun0.z).x + textureGrad(uSwell1, uv1(q), dx * uRun1.z, dy * uRun1.z).x) * 0.55 + surge(q, uTime); }
float lump(vec3 q, float seen) { return heave(q) + (m3(q * 0.19) - 0.5) * 9.0 + ((n3(q * 0.5) - 0.5) * 3.2 + (m3(q * 1.4) - 0.5) * 0.9) * seen; }
void main() {
  if (vOff < 0.0) discard;
  vec2 dx = dFdx(vAt), dy = dFdy(vAt);
  float px = max(length(dx), length(dy));
  float e = max(3.0, px);
  float h0 = heightAt(vAt, dx, dy);
  vec2 g = vec2(heightAt(vAt + vec2(e, 0.0), dx, dy) - h0, heightAt(vAt + vec2(0.0, e), dx, dy) - h0) / e;
  float crest = clamp((vZ + 11.0) / 34.0, 0.0, 1.0);
  float fold = textureGrad(uSwell0, uv0(vAt), dx * uRun0.z, dy * uRun0.z).w + textureGrad(uSwell1, uv1(vAt), dx * uRun1.z, dy * uRun1.z).w;
  float foam = min(fold * 1.5, 1.4) + vNear * 1.1 + 0.25 * exp(-vOff / 60.0);
  // Along and across the wind; the wrinkles run with the waves under them.
  vec3 q3 = drift(vAt);
  vec2 q = q3.xy;
  float al = dot(q, vec2(0.55, -0.83)), ac = dot(q, vec2(0.83, 0.55));
  // Lumps the size of a boat, humps the size of a man: heights in metres, lit by their slope.
  float seen = 1.0 - smoothstep(0.8, 6.0, px);
  float l0 = lump(q3, seen);
  vec2 bump = vec2(lump(q3 + vec3(0.7, 0.0, 0.0), seen), lump(q3 + vec3(0.0, 0.7, 0.0), seen)) - l0;
  // Foam heaps on the lumps where the waves fold, is pitted and torn there, and trails off downwind in threads.
  float heap = n3(vec3(al * 0.05, ac * 0.13, 2.0 + uTime * 0.05)) * 0.6 + n3(vec3(al * 0.16, ac * 0.42, 4.0)) * 0.4;
  float pits = n3(q3 * 0.8 + 3.0) * 0.45 + m3(q3 * 2.1) * 0.35 + n3(q3 * 5.3) * 0.2;
  pits = mix(0.5, 0.5 + (pits - 0.5) * 3.2, 1.0 - smoothstep(0.5, 3.0, px));
  float whole = clamp(foam * 0.75 + 0.85 * smoothstep(0.3, 0.85, crest) + l0 * 0.08 - 0.1, 0.0, 1.0);
  float f = smoothstep(0.0, 0.24, heap - (0.60 - 0.24 * whole) + (pits - 0.5) * 0.22);
  f *= mix(smoothstep(0.30, 0.56, pits), 1.0, 0.2 + 0.4 * f);
  float thread = n3(vec3(al * 0.012, ac * 0.16, 0.0)) * 0.6 + n3(vec3(al * 0.05, ac * 0.5, 4.0)) * 0.4;
  f = max(f, smoothstep(0.55, 0.68, thread) * smoothstep(0.42, 0.62, pits) * 0.3 * crest);
  // Long rows the gale has combed over the backs of the swells, broken where a wave has just turned them under.
  float row = n3(vec3(al * 0.0035, ac * 0.050, 11.0)) * 0.6 + n3(vec3(al * 0.011, ac * 0.17, 13.0)) * 0.4;
  float worn = mix(0.55, smoothstep(0.30, 0.66, pits * 0.6 + thread * 0.4), 1.0 - smoothstep(2.0, 9.0, px));
  f = max(f, smoothstep(0.53, 0.66, row) * worn * mix(0.52, 0.26, uCalm) * (0.45 + 0.55 * crest));
  f *= 0.72;
  float gust = rng(n3(vec3(al * 0.0045, ac * 0.010, 7.0)), 0.44, 0.60);
  g += bump / 0.7 * (0.7 + 0.6 * f);
  vec3 n = normalize(vec3(-g.x, 1.0, g.y));
  vec3 v = -eyeTo();
  float lit = rng(crest + l0 * 0.06, 0.25, 1.0);
  vec3 body = mix(vec3(0.012, 0.0018, 0.0024), vec3(0.11, 0.010, 0.010), lit);
  vec3 alb = mix(body, vec3(0.42, 0.27, 0.27) * mix(0.45, 1.1, clamp(pits * 1.6 - 0.3, 0.0, 1.0)), f);
  // The moon in its rift, the grey light under the cloud over open water, and the sky itself.
  vec3 light = vec3(0.45, 0.62, 1.0) * mix(9.0, 1.5, uCalm) * max(dot(n, vec3(-0.6, 0.62, -0.5)), 0.0) * 0.318 + vec3(0.80, 0.86, 1.0) * 3.4 * max(dot(n, vec3(-0.93, 0.20, -0.18)), 0.0) * 0.318 + uAmb;
  vec3 col = alb * light;
  col += mix(mix(vec3(0.03, 0.001, 0.002), vec3(0.34, 0.018, 0.018), lit * lit), vec3(0.60, 0.22, 0.21), f) * 0.07;
  float rough = mix(0.10, 0.6, f) + gust * 0.22;
  // Broken water never comes near a full mirror: some of every patch faces the eye.
  float F = 0.02 + 0.2 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 r = reflect(-v, n);
  r.y = abs(r.y);
  col += F * (1.0 - 0.8 * f) * (1.0 - 0.45 * gust) * skyThrough(panoAt(r, 3.0 + rough * 4.0), vP, r);
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;

export interface RedSea {
  mesh: Mesh;
  /** 0 in the storm, 1 once the ending has laid it. */
  uCalm: { value: number };
  update(time: number, eye: Vector3, after: number): void;
}

/** The sea on the far side of the wall, 480 m over the streets, red with iron, breaking on the machine's back. */
export function redSea(shared: Shared, own: Shared): RedSea {
  const [long, short] = SWELLS;
  const run = (s: Swell) => ({ value: { x: Math.cos(s.turn), y: Math.sin(s.turn), z: 1 / s.length, w: 0 } });
  // In a square's own axes the wind stands at its heading.
  const way = (s: Swell) => ({ value: new Vector2(Math.cos(WIND - s.turn), Math.sin(WIND - s.turn)) });
  const u = { uSwell0: { value: square(long) }, uSwell1: { value: square(short) }, uRun0: run(long), uRun1: run(short), uWay0: way(long), uWay1: way(short), uCalm: { value: 0 }, uLevel: { value: SEA } };
  const RINGS = 214, SPOKES = 288;
  const at: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SPOKES; j++) at.push(i / RINGS, (j / SPOKES) * Math.PI * 2);
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SPOKES; j++) { const a = i * (SPOKES + 1) + j; index.push(a, a + SPOKES + 1, a + SPOKES + 2, a, a + SPOKES + 2, a + 1); }
  const g = new BufferGeometry();
  g.setAttribute('aRing', new Float32BufferAttribute(at, 2));
  g.setAttribute('position', new Float32BufferAttribute(new Float32Array((at.length / 2) * 3), 3));
  g.setIndex(index);
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, ...own, ...u }, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide }));
  mesh.frustumCulled = false;
  return {
    mesh,
    uCalm: u.uCalm,
    update(time, eye, after) {
      // From down in the city the wall hides it, all but where it comes over the shoulders.
      mesh.visible = eye.y > 200;
      u.uRun0.value.w = time * long.speed;
      u.uRun1.value.w = time * short.speed;
      u.uCalm.value = after;
    },
  };
}
