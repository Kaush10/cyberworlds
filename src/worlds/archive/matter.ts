import {
  Data3DTexture,
  DoubleSide,
  FrontSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGFormat,
  ShaderMaterial,
  type Texture,
  Vector4,
} from 'three';
import type { RGB } from '../../render/hours';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';

/** How a matter gives light, if it does. */
type Glow =
  | { kind: 'none' }
  /** Rooms: slots with round ends, in clusters, with gaps. `fill` is the share lit, `drowned` lets whole districts go dark. */
  | { kind: 'homes'; fill: number; k: number; cell: readonly [number, number]; seed: number; drowned?: boolean }
  /** The archive: racks of six by six even cells. */
  | { kind: 'archive'; k: number; empty?: boolean }
  | { kind: 'slot' }
  | { kind: 'cell' }
  | { kind: 'flat'; color: RGB }
  | { kind: 'sign'; color: RGB; k: number };

/** Old wet iron in plates: its dark, its rust, how much of it, and the plates. The numbers are the design's own. */
interface Matter {
  dark: RGB;
  rust: RGB;
  amount: number;
  plate: readonly [number, number];
  size: number;
  metal: number;
  glow: Glow;
}

const none: Glow = { kind: 'none' };
const rust = (amount: number, plate: readonly [number, number], size: number, dark: RGB = [0.03, 0.027, 0.025], rustColor: RGB = [0.2, 0.07, 0.026], metal = 0.35): Matter => ({ amount, plate, size, dark, rust: rustColor, metal, glow: none });
const lit = (glow: Glow, amount: number, plate: readonly [number, number], size = 1): Matter => ({ ...rust(amount, plate, size, [0.026, 0.023, 0.021], [0.15, 0.062, 0.03], 0.3), glow });
const CELL = [4.2, 8.4] as const;
const SMALL = [3.4, 7.6] as const;

const MATTER: Readonly<Record<string, Matter>> = {
  archive: { ...lit({ kind: 'archive', k: 1.35 }, 0.3, [60, 48]), dark: [0.03, 0.026, 0.023] },
  empty: { ...lit({ kind: 'archive', k: 0.6, empty: true }, 0.3, [60, 48]), dark: [0.03, 0.026, 0.023] },
  home: lit({ kind: 'homes', fill: 0.52, k: 5.6, cell: CELL, seed: 1 }, 0.5, [8.4, 42]),
  cliff: lit({ kind: 'homes', fill: 0.62, k: 4.6, cell: SMALL, seed: 21 }, 0.5, [5.1, 46]),
  low: lit({ kind: 'homes', fill: 0.46, k: 6, cell: CELL, seed: 5, drowned: true }, 0.25, [8.4, 34]),
  mega: lit({ kind: 'homes', fill: 0.26, k: 5, cell: CELL, seed: 9 }, 0.45, [8.4, 46], 2),
  block: lit({ kind: 'homes', fill: 0.16, k: 4, cell: SMALL, seed: 3 }, 0.25, [6.8, 38]),
  dead: lit({ kind: 'homes', fill: 0.035, k: 2.5, cell: [6, 4.6], seed: 12 }, 0.6, [6.8, 38]),
  wall: rust(0.22, [15, 75], 2.2, [0.034, 0.032, 0.031], [0.2, 0.07, 0.026], 0.15),
  wallb: rust(0.5, [6, 40], 1.4),
  butt: rust(0.3, [400, 6], 1.6, [0.036, 0.033, 0.031], [0.2, 0.07, 0.026], 0.15),
  armour: rust(0.74, [43, 30], 2.6, [0.035, 0.03, 0.027], [0.22, 0.085, 0.04]),
  rib: rust(0.5, [40, 18], 2, [0.03, 0.027, 0.025], [0.17, 0.07, 0.035]),
  rust: rust(0.5, [9, 40], 1.3, [0.022, 0.02, 0.019], [0.25, 0.082, 0.026]),
  dark: rust(0.3, [5, 30], 0.8, [0.02, 0.018, 0.017]),
  leaf: rust(0.4, [30, 30], 0.3, [0.05, 0.046, 0.042]),
  near: rust(0.55, [3.2, 2.2], 0.12, [0.028, 0.025, 0.023], [0.16, 0.055, 0.02], 0.5),
  blade: rust(0.55, [30, 30], 0.7, [0.09, 0.08, 0.072], [0.16, 0.06, 0.03], 0.5),
  wetdeck: rust(0.3, [4, 3], 0.25, [0.024, 0.022, 0.021]),
  deadcell: rust(0.1, [30, 30], 0.4, [0.022, 0.022, 0.022], [0.2, 0.07, 0.026], 0.5),
  saltstone: rust(0.12, [6, 27], 0.8, [0.2, 0.19, 0.175], [0.16, 0.09, 0.06], 0),
  chrome: rust(0, [400, 400], 3, [0.42, 0.4, 0.37], [0.42, 0.4, 0.37], 1),
  slot: { ...rust(0, [90, 90], 1), glow: { kind: 'slot' } },
  cell: { ...rust(0, [90, 90], 1), glow: { kind: 'cell' } },
  lamp: { ...rust(0, [90, 90], 1), glow: { kind: 'flat', color: [160, 128, 80] } },
  lamp3: { ...rust(0, [90, 90], 1), glow: { kind: 'flat', color: [2.6, 1.3, 0.36] } },
  tealc: { ...rust(0, [90, 90], 1), glow: { kind: 'flat', color: [0.21, 1.6, 1.43] } },
  magenta: { ...rust(0, [90, 90], 1), glow: { kind: 'sign', color: [0.9, 0.008, 0.11], k: 0.75 } },
  tealsign: { ...rust(0, [90, 90], 1), glow: { kind: 'sign', color: [0.012, 0.5, 0.38], k: 0.5 } },
  amber: { ...rust(0, [90, 90], 1), glow: { kind: 'sign', color: [1, 0.36, 0.05], k: 1.3 } },
};

const MODE = { none: 0, homes: 1, archive: 2, slot: 3, cell: 4, flat: 5, sign: 6 } as const satisfies Record<Glow['kind'], number>;

/** Five vectors a matter, in the order the shapes file names them. */
function table(names: readonly string[]): Vector4[] {
  return names.flatMap((name) => {
    const m = MATTER[name];
    if (!m) throw new Error(`World IV's shapes name a matter the engine does not have: ${name}`);
    const g = m.glow;
    const [d, e] =
      g.kind === 'homes'
        ? [new Vector4(g.fill, g.k, g.seed, g.drowned ? 1 : 0), new Vector4(...g.cell, 0, 0)]
        : g.kind === 'archive'
          ? [new Vector4(0.9, g.k, 2, g.empty ? 1 : 0), new Vector4(10, 8, 0, 0)]
          : g.kind === 'flat'
            ? [new Vector4(...g.color, 0), new Vector4()]
            : g.kind === 'sign'
              ? [new Vector4(...g.color, g.k), new Vector4()]
              : [new Vector4(), new Vector4()];
    return [new Vector4(...m.dark, m.amount), new Vector4(...m.rust, m.size), new Vector4(...m.plate, m.metal, MODE[g.kind]), d, e];
  });
}

/** Cloudy noise in a cube that repeats: eight cells a side, four octaves, mean a half, two independent channels. */
export function cloud3D(): Data3DTexture {
  const N = 64;
  const data = new Float32Array(N * N * N * 2);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 2; c++) {
    let gain = 1;
    for (const cells of [8, 16, 32]) {
      const v = Float32Array.from({ length: cells ** 3 }, rnd);
      const step = cells / N;
      const at = (x: number, y: number, z: number) => v[(x % cells) + cells * ((y % cells) + cells * (z % cells))]!;
      const ease = Float32Array.from({ length: N }, (_, i) => ((f) => f * f * (3 - 2 * f))((i * step) % 1));
      const base = Uint8Array.from({ length: N }, (_, i) => Math.floor(i * step));
      for (let z = 0, o = c; z < N; z++)
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++, o += 2) {
            const i = base[x]!, j = base[y]!, k = base[z]!;
            const u = ease[x]!, w = ease[y]!, t = ease[z]!;
            const a = (at(i, j, k) * (1 - u) + at(i + 1, j, k) * u) * (1 - w) + (at(i, j + 1, k) * (1 - u) + at(i + 1, j + 1, k) * u) * w;
            const b = (at(i, j, k + 1) * (1 - u) + at(i + 1, j, k + 1) * u) * (1 - w) + (at(i, j + 1, k + 1) * (1 - u) + at(i + 1, j + 1, k + 1) * u) * w;
            data[o]! += gain * (a * (1 - t) + b * t - 0.5);
          }
      gain *= 0.55;
    }
  }
  const rms = Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length);
  const t = new Data3DTexture(Uint8Array.from(data, (v) => Math.max(0, Math.min(255, 127.5 + (v / rms) * 0.085 * 255))), N, N, N);
  t.format = RGFormat;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Noise and small tools in the design's own axes (z up), so its numbers can be used as they stand. */
/** How far the lamp's arm bows out as it swings, for each metre it travels: past the wall's torn end and a little up. */
export const ROUND: RGB = [-0.34, 0.1, -0.02];

export const TOOLS = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uCloud;
float n3(vec3 p) { return texture(uCloud, p * 0.125).r; }
float m3(vec3 p) { return texture(uCloud, p * 0.125 + 0.37).g; }
float rng(float v, float a, float b) { return clamp((v - a) / (b - a), 0.0, 1.0); }
float rng(float v, float a, float b, float c, float d) { return mix(c, d, rng(v, a, b)); }
vec3 hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
`;

/** What things that move and have no baked light stand in: the cold sky from above, the lit city from below, and out at sea the grey of the water. */
export const DYNAMIC = /* glsl */ `
uniform vec3 uCity;
vec3 lightOn(vec3 p, vec3 n) { return mix(mix(uCity, vec3(0.24, 0.26, 0.31), smoothstep(-300.0, -900.0, p.z)) * exp(-max(p.y, 0.0) / 500.0), uAmb, n.y * 0.5 + 0.5); }
`;

const SURFACE_VERT = /* glsl */ `
uniform float uReflect;
uniform vec2 uAtlas;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec2 vLight;
flat varying int vMat;
flat varying vec4 vSpan;   // the wall's own edges in vUv
#ifdef BOXES
attribute vec3 aCorner;     // the face, and where on it
attribute vec3 iAt;         // middle of the base
attribute vec4 iSize;       // across, along, up, and the turn
attribute vec2 iTile;
attribute vec4 iKind;       // pattern offsets, matter, texels a face
#ifdef LIFT
uniform float uTime;
#endif
#else
attribute vec4 aPos;        // three of place, then the matter
attribute vec4 aNormal;
attribute vec2 aUv;
attribute vec2 aLight;
uniform vec3 uMin; uniform vec3 uStep; uniform vec2 uUvMin; uniform vec2 uUvStep;
#ifdef SWINGS
attribute vec3 aThen;       // where the ending leaves it
attribute vec4 aThenNormal;
uniform float uSwing;
#endif
#endif
void main() {
#ifdef BOXES
  vec3 s = iSize.xyz * 0.02;
  float yaw = iSize.w * (3.14159265 / 32767.0);
  int face = int(aCorner.x);
  vec2 q = aCorner.yz;
  vec2 cs[4] = vec2[4](vec2(-0.5, -0.5), vec2(0.5, -0.5), vec2(0.5, 0.5), vec2(-0.5, 0.5));
  vec2 ou = iKind.xy * vec2(35.0, 9.2);
  vec3 l; vec3 n;
  if (face < 4) {
    vec2 a = cs[face], b = cs[(face + 1) % 4];
    l = vec3(mix(a, b, q.x) * s.xy, q.y * s.z);
    vec2 t = b - a; n = vec3(t.y, -t.x, 0.0);
    vec2 w = ceil(s.xy / 35.0) * 35.0;
    float acc = ou.x + (face > 0 ? w.x : 0.0) + (face > 1 ? w.y : 0.0) + (face > 2 ? w.x : 0.0);
    float wide = face % 2 == 0 ? s.x : s.y;
    vUv = vec2(acc + q.x * wide, ou.y + q.y * s.z);
    vSpan = vec4(acc, ou.y, acc + wide, ou.y + s.z);
  } else {
    float up = face == 4 ? 1.0 : 0.0;
    l = vec3((q.x - 0.5) * s.x, (q.y - 0.5) * s.y, up * s.z);
    if (face == 5) l.x = -l.x;
    n = vec3(0.0, 0.0, up * 2.0 - 1.0);
    vUv = l.xy + ou;
    vSpan = vec4(-1e6, -1e6, 1e6, 1e6);
  }
  float co = cos(yaw), si = sin(yaw);
  l.xy = vec2(l.x * co - l.y * si, l.x * si + l.y * co);
  n.xy = vec2(n.x * co - n.y * si, n.x * si + n.y * co);
  vec3 at = iAt;
#ifdef LIFT
  // The cages of one tower ride together, up one tower and down the next, and go round out of sight.
  float way = fract(sin(dot(floor(iAt.xz), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  at.y = mod(iAt.y + sign(way) * (3.0 + 4.0 * abs(way)) * uTime + 24.0, 556.0) - 24.0;
#endif
  vec4 w = modelMatrix * vec4(at + vec3(l.x, l.z, -l.y), 1.0);
  vN = vec3(n.x, n.z, -n.y);
  vMat = int(iKind.z);
  vLight = (iTile + vec2(float(face) * iKind.w, 0.0) + 0.5 + q * (iKind.w - 1.0)) / uAtlas;
#else
  vec3 at = uMin + aPos.xyz * uStep;
  vN = aNormal.xyz;
#ifdef SWINGS
  // The arm goes round the torn end of the wall, not through it.
  float far = distance(at, aThen);
  at = mix(at, aThen, uSwing) + vec3(${ROUND.join(', ')}) * far * sin(3.14159265 * uSwing);
  vN = mix(vN, aThenNormal.xyz, uSwing);
#endif
  vec4 w = modelMatrix * vec4(at, 1.0);
  vMat = int(aPos.w);
  vUv = uUvMin + aUv * uUvStep;
  vSpan = vec4(-1e6, -1e6, 1e6, 1e6);
  vLight = aLight * 0.125 / uAtlas;
#endif
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/**
 * The lights. Each is a cell of a grid laid on the wall in metres, so it is nailed to the wall and holds still. Once a
 * cell is under two and a half pixels it joins its neighbours, twice as wide each time and across and along by turns; the
 * joined cell shows one spark, never under a pixel, that carries what all of them gave. Two sizes blend into each other,
 * so nothing pops as the eye comes near.
 */
const LIGHTS = /* glsl */ `
flat varying vec4 vSpan;
uniform float uLive;       // how much of the city has its power: 1 now, 2.3 when the wall has given its own
uniform float uFront;      // metres from the breach that the wall has gone dark
vec3 lampColor(float c) {
  vec3 a = mix(vec3(1.0, 0.20, 0.02), vec3(1.0, 0.32, 0.05), clamp(c * 2.0, 0.0, 1.0));
  a = mix(a, vec3(1.0, 0.46, 0.12), rng(c, 0.5, 0.85));
  a = mix(a, vec3(1.0, 0.66, 0.32), rng(c, 0.85, 0.955));
  return mix(a, vec3(0.25, 0.95, 0.75), rng(c, 0.96, 1.0));
}
/** One size of the grid: cells 2^lv joined, seen by a pixel px metres wide and high. */
vec3 rooms(vec2 u, vec2 px, vec2 lv, vec4 g, vec2 cell, vec3 where) {
  vec2 n = exp2(lv);
  vec2 C = cell * n;
  vec2 i = floor(u / C);
  vec2 f = (u / C - i) * C;
  vec3 h = hash3(vec3(i, g.z + lv.x * 3.0 + lv.y * 17.0));
  // The room that speaks for the joined cell.
  vec2 leaf = i * n + floor(h.xy * n);
  // No wall cuts through a room.
  if (any(lessThan((leaf + vec2(0.15, 0.02)) * cell, vSpan.xy)) || any(greaterThan((leaf + vec2(0.85, 0.88)) * cell, vSpan.zw))) return vec3(0.0);
  vec3 r = lv.x + lv.y > 0.5 ? hash3(vec3(leaf, g.z)) : h;
  vec3 big = hash3(vec3(floor(leaf.x / 7.0), leaf.y, g.z + 7.0));
  float dist = n3(vec3(leaf * cell * vec2(0.012, 0.02), g.z));
  float p = rng(dist, 0.35, 0.65, g.w > 0.5 ? 0.1 : 0.55, g.w > 0.5 ? 1.9 : 1.6) * rng(big.x, 0.25, 0.9, 0.15, 2.1) * g.x * 1.15 * mix(1.0, uLive, 0.75);
  p = min(p, 0.93);
  float count = n.x * n.y;
  float half_w = mix(0.13, 0.30, r.z) * cell.x;
  float half_h = mix(0.22, 0.40, r.y) * cell.y;
  if (count < 1.5) {
    if (r.x > p) return vec3(0.0);
    // A slot with round ends. Thinner than a pixel, it stays a pixel wide and dims.
    float w = max(half_w, 0.62 * px.x), t = max(half_h, 0.62 * px.y + w * 0.5);
    vec2 d = abs(f - vec2(0.5, 0.44) * cell);
    d.y = max(d.y - max(t - w, 0.0), 0.0);
    float soft = max(px.x, px.y);
    float cover = clamp((w - length(d)) / soft + 0.5, 0.0, 1.0) * (half_w * half_h) / (w * t);
    float near = 1.0 - smoothstep(0.15, 0.5, soft / cell.x);
    float in_ = rng(n3(vec3(u.x * 0.9, u.y * 0.35, g.z)), 0.34, 0.64, 0.35, 1.25);
    float bar = 1.0 - clamp((0.1 - abs(f.y - 0.64 * cell.y)) / soft + 0.5, 0.0, 1.0);
    float body = in_ * bar * rng(f.y / cell.y, 0.12, 0.74, 0.30, 1.7) * rng(length(d) / w, 0.98, 0.55, 0.35, 1.0);
    return lampColor(r.z) * cover * mix(0.78, body, near) * (0.45 + 1.3 * r.y + step(0.93, big.y)) * g.y;
  }
  float on = 1.0 - pow(1.0 - p, count);
  if (h.z > on) return vec3(0.0);
  vec2 rad = max(px * 0.75, vec2(half_w, half_h));
  vec2 at = clamp((leaf - i * n + 0.5) * cell, min(rad, C * 0.5), max(C - rad, C * 0.5));
  vec2 d = (f - at) / rad;
  float spark = max(1.0 - dot(d, d) * 0.55, 0.0);
  // What the joined rooms give, spread over the spark.
  float give = count * p / on * (3.1 * 0.21 * 0.31 * cell.x * cell.y) / (rad.x * rad.y * 2.85);
  return lampColor(r.z) * spark * give * (0.55 + 1.1 * r.y) * 1.2 * g.y;
}
vec3 homes(vec2 u, vec2 px, vec4 g, vec2 cell, vec3 where) {
  if (g.w > 0.5) g.x *= mix(rng(n3(where * 0.0032 * 1.0), 0.42, 0.52, 0.06, 1.0), 1.0, clamp(uLive - 1.0, 0.0, 1.0));
  vec2 l = max(log2(px * 2.5 / cell), 0.0);
  vec2 a = min(floor(l), 8.0);
  vec2 w = smoothstep(0.55, 0.95, l - a);
  vec3 c = vec3(0.0);
  if (w.x < 1.0 && w.y < 1.0) c += (1.0 - w.x) * (1.0 - w.y) * rooms(u, px, a, g, cell, where);
  if (w.x > 0.0 && w.y < 1.0) c += w.x * (1.0 - w.y) * rooms(u, px, a + vec2(1.0, 0.0), g, cell, where);
  if (w.x < 1.0 && w.y > 0.0) c += (1.0 - w.x) * w.y * rooms(u, px, a + vec2(0.0, 1.0), g, cell, where);
  if (w.x > 0.0 && w.y > 0.0) c += w.x * w.y * rooms(u, px, a + 1.0, g, cell, where);
  return c;
}
/** Racks of six by six even cells, ringed. Seen from afar each cell, then each rack, gives way to its own mean. */
vec3 archive(vec2 u, vec2 px, vec4 g, vec3 where) {
  vec2 c = u / vec2(10.0, 8.0);
  vec2 i = floor(c), f = c - i;
  vec2 r = c / 6.0;
  vec2 ri = floor(r), rf = abs(r - ri - 0.5);
  vec2 pr = px / vec2(60.0, 48.0);
  vec2 rk = clamp((vec2(0.46, 0.45) - rf) / pr + 0.5, 0.0, 1.0);
  float rack = mix(rk.x * rk.y, 0.83, smoothstep(0.25, 0.6, max(pr.x, pr.y)));
  vec3 h = hash3(vec3(i, 2.0));
  vec3 rh = hash3(vec3(ri, 5.0));
  float soft = max(px.x / 10.0, px.y / 8.0);
  vec2 q = abs(f - 0.5);
  float d = pow(pow(q.x, 2.8) + pow(q.y, 2.8), 1.0 / 2.8);
  float cover = clamp((0.41 - d) / max(soft, 1e-3) + 0.5, 0.0, 1.0);
  float rings = mix(0.8, rng(fract(d * 13.0), 0.0, 0.45, 0.28, 1.0), 1.0 - smoothstep(0.015, 0.05, soft));
  float body = rng(d, 0.02, 0.40, 2.3, 0.42) * rings;
  float mean = smoothstep(0.3, 0.75, soft);
  float on = mix(step(h.x, 0.93), 0.93, mean) * mix(step(rh.x, g.x), g.x, smoothstep(0.35, 0.8, max(pr.x, pr.y)));
  float lum = on * rack * mix(cover * body * (0.45 + 0.35 * h.y + 0.5 * rh.y), 0.5 * (0.62 + 0.5 * rh.y), mean);
  float m = mix(h.y, 0.5, mean) * 0.5 + rh.y * 0.5;
  vec3 col = m < 0.6 ? mix(vec3(1.0, 0.31, 0.035), vec3(1.0, 0.40, 0.07), m / 0.6) : mix(vec3(1.0, 0.40, 0.07), vec3(1.0, 0.54, 0.16), (m - 0.6) / 0.4);
  // Rooms gone for good round the wound; the steps above that were built for the next; and the dark that runs out from the breach.
  if (g.w > 0.5) lum *= smoothstep(0.61, 0.63, n3(where * 0.004));
  else lum *= mix(rng(n3(where * 0.0021), 0.3, 0.42, 0.35, 1.0), 1.0, 0.0);
  float edge = abs(where.x) - 800.0 + (rh.z - 0.5) * 260.0 + (h.z - 0.5) * 60.0 * (1.0 - mean);
  lum *= mix(1.0, smoothstep(-6.0, 30.0, edge - uFront), step(1.0, uFront));
  return col * lum * g.y;
}
vec3 writing(vec2 u, vec2 px, vec3 col, float k) {
  vec2 c = u / vec2(7.5, 5.0);
  vec2 i = floor(c), f = abs(c - i - 0.5);
  vec2 s = max(px / vec2(7.5, 5.0), 1e-3);
  vec3 h = hash3(vec3(i, 4.0));
  float run = hash3(vec3(i.x, floor(c.y / 5.0), 8.0)).x;
  vec2 e = clamp((vec2(0.13, mix(0.15, 0.55, h.x)) - f) / s + 0.5, 0.0, 1.0);
  float slot = e.x * e.y * step(h.y, 0.62) * step(0.35, run);
  return mix(col, col.r > col.g ? vec3(1.0, 0.82, 0.86) : vec3(0.75, 1.0, 0.95), slot) * (k + slot * k * 5.0);
}
`;

/** The way through the air, with the haze over what stands at the far end made thicker or thinner. */
const BANKS = /* glsl */ `
vec3 airBanks(vec3 col, vec3 p, float bank) {
  if (uReflect > 0.5) return airPath(col, p);
  vec3 d = p - cameraPosition;
  float t = length(d);
  vec3 low = uB0 * odLayer(cameraPosition.y, d.y / t, t, uH0);
  vec3 veil = uB1 * t;
  vec3 T = exp(-low * bank - veil);
  return col * T + (low * uGlow0 + veil * uGlow1) / max(low + veil, vec3(1e-9)) * (1.0 - T);
}
`;

const SURFACE_FRAG = /* glsl */ `
${AIR}
${PATH}
${BANKS}
${TOOLS}
${LIGHTS}
uniform sampler2D uLightA;
uniform sampler2D uLightB;
uniform float uAfter;
uniform vec4 uMatter[MATTERS * 5];
uniform float uBake;
uniform vec4 uShelter;
uniform float uLift;       // metres the picture stands above its own zero, because the flood under it has sunk
varying vec2 vLight;
flat varying int vMat;

vec3 baked(vec2 at) {
  vec3 a = texture(uLightA, at).rgb;
  vec3 e = a * a * a;
  if (uAfter > 0.0) { vec3 b = texture(uLightB, at).rgb; e = mix(e, b * b * b, uAfter); }
  return e * 16.0 * uBake;
}

void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < -0.05) discard;
  vec3 n = normalize(vN);
  vec3 v = -eyeTo();
#ifdef TWO_SIDED
  if (dot(n, v) < 0.0) n = -n;
#endif
  vec4 A = uMatter[vMat * 5], B = uMatter[vMat * 5 + 1], C = uMatter[vMat * 5 + 2], D = uMatter[vMat * 5 + 3], E = uMatter[vMat * 5 + 4];
  int mode = int(C.w);
  vec2 px = max(vec2(length(vec2(dFdx(vUv.x), dFdy(vUv.x))), length(vec2(dFdx(vUv.y), dFdy(vUv.y)))), 1e-4);
  vec3 q = vec3(p.x, -p.z, p.y - uLift);
  bool side = abs(n.y) < 0.5;
  vec3 glow = vec3(0.0);
  if (mode == 1 && side) glow = homes(vUv, px, D, E.xy, q);
  else if (mode == 2 && side) glow = archive(vUv, px, D, q);
  else if (mode == 3) {
    float m = rng(n3(vec3((q.x + q.y) * 1.6, 0.0, q.z * 0.5)), 0.32, 0.68, 0.35, 1.35);
    glow = mix(vec3(1.0, 0.20, 0.025), vec3(1.0, 0.44, 0.11), rng(vUv.y, 0.0, 0.8)) * m * rng(vUv.y, 0.0, 0.7, 0.45, 2.0);
  } else if (mode == 4 && side) {
    vec2 c = abs(vec2(mod(vUv.x, 35.0) / 8.9, vUv.y / 7.0) - 0.5);
    float d = pow(pow(c.x, 4.0) + pow(c.y, 4.0), 0.25);
    float ring = rng(fract(d * 22.0), 0.0, 0.35, 0.35, 1.0);
    ring = mix(ring, 0.88, smoothstep(0.02, 0.06, max(px.x / 8.9, px.y / 7.0)));
    glow = mix(vec3(1.0, 0.62, 0.24), vec3(1.0, 0.33, 0.05), rng(d, 0.0, 0.5)) * rng(d, 0.05, 0.5, 1.5, 0.28) * ring * rng(n3(vec3(vUv.x * 0.4, vUv.y * 5.0, 0.0)), 0.3, 0.7, 0.6, 1.2) * 0.62;
  } else if (mode == 5) glow = D.rgb;
  else if (mode == 6) glow = writing(vUv, px, D.rgb, D.w);

  // Old wet iron: plates with dark seams, rust in patches, runs down from the seams, a wet shine.
  float size = B.w, amount = A.w;
  vec3 st = vec3(q.xy * 0.09, q.z * 0.008) / size;
  float big = n3(q * 0.011 / size), run = m3(st), fine = n3(q * 0.35 / size + 3.1);
  float col0 = floor(vUv.x / C.x);
  float hang = hash3(vec3(col0, 5.0, 3.0)).x;
  vec2 cu = vec2(vUv.x / C.x, vUv.y / C.y + hang);
  vec2 plate = fract(cu);
  vec3 h = hash3(vec3(col0, floor(cu.y), 3.0));
  vec2 pc = px / C.xy;
  vec2 gap = vec2(0.22 * size) / C.xy + vec2(0.006, 0.003);
  vec2 e2 = min(plate, 1.0 - plate);
  vec2 line = (1.0 - smoothstep(vec2(0.0), gap + pc, e2)) * min(gap / (pc + 1e-5), 1.0);
  float seam = max(line.x, line.y);
  float rf = rng(big * 0.55 + run * 0.45 + (h.x - 0.5) * 0.16 + (fine - 0.5) * 0.24 + (m3(q * 1.9 / size) - 0.5) * 0.2, 0.62 - 0.3 * amount, 0.8 - 0.3 * amount);
  vec3 alb = mix(A.rgb, mix(B.rgb, B.rgb * vec3(0.45, 0.4, 0.4), fine), rf);
  if (size < 2.9) alb = mix(alb, vec3(0.05, 0.085, 0.075), rng(n3(st * 0.5 + 1.7), 0.6, 0.75) * 0.5);
  alb = mix(alb, A.rgb, h.y * 0.35);
  float rough = rng(n3(q * 0.05 / size), 0.35, 0.65, 0.22, 0.5) + rf * 0.22;
  float top = rng(n.y, 0.55, 0.85);
  float pool = rng(m3(q * 0.03 / size), 0.42, 0.6, 0.12, 0.4);
  alb = mix(alb, mode == 1 ? vec3(0.03, 0.026, 0.025) : vec3(0.046, 0.048, 0.050), top * 0.6);
  rough = mix(rough, pool, top) + seam * 0.4;
  alb = mix(alb, vec3(0.006, 0.005, 0.005), seam * (1.0 - 0.45 * top));
  float metal = C.z * (1.0 - rf);
  vec3 light = baked(vLight);
  // Standing water on the flats gives back more than wet iron does.
  vec3 F0 = mix(vec3(0.04 + 0.07 * top * rng(rough, 0.45, 0.15)), alb, metal);
  vec3 col = alb * light * (1.0 - metal);
  // Wrinkles and lapped plates tilt the shine, not the light.
  float tilt = 1.0 - smoothstep(0.2, 1.5, max(px.x, px.y) / size);
  vec3 w = normalize(n + (vec3(m3(q * 0.7 / size), n3(q * 0.7 / size + 0.5), n3(q * 0.7 / size)) - 0.5) * (0.5 - 0.42 * top) * tilt);
  vec3 r = reflect(-v, w);
  float nv = clamp(dot(w, v), 0.0, 1.0);
  vec3 F = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0);
  // What the shine shows: the sky where the bake says the place is open to it, else the lit city.
  float open = clamp(dot(light, vec3(0.1, 0.3, 0.9)) * 3.2, 0.0, 1.0) * mix(0.6, 1.0, top);
  // What lies flat lies under the sky here, however dark the place.
  open = mix(open * 0.6, max(open, 0.85), top) * (1.0 - 0.75 * uShelter.a);
  vec3 above = skyThrough(panoAt(vec3(r.x, abs(r.y), r.z), 3.0 + rough * 4.0), p, vec3(r.x, abs(r.y), r.z));
  vec3 env = mix(uGlow0 * 0.7 + light * 0.08, above, rng(r.y, -0.15, 0.25) * open);
  col += F * env;
  bool polished = size > 2.9 && metal > 0.9;
  col += light * F0 * (polished ? 0.05 : 0.3);
  // Lamps, signs and the insides of doors are light and nothing else.
  col = mode == 3 || mode > 4 ? glow : col + glow;
  // Slow banks in the low air, so the fog has shape.
  float bank = rng(n3(q * 0.0016 * vec3(1.0, 1.0, 1.6) + vec3(uTime * 0.0012, 0.0, 0.0)), 0.36, 0.64, 0.5, 1.55);
  gl_FragColor = vec4(airBanks(col, p, bank), 1.0);
}
`;

export interface Surfaces {
  boxes: ShaderMaterial;
  /** Boxes that ride in the lift towers. */
  lifts: ShaderMaterial;
  mesh(place: { min: RGB; step: RGB; uvMin: readonly [number, number]; uvStep: readonly [number, number] }, swings: boolean): ShaderMaterial;
}

/** One material for every still thing, told apart by the matter each vertex or box names. */
export function surfaces(shared: Shared, own: Shared, names: readonly string[], atlas: readonly [number, number], light: { before: Texture; after: Texture }): Surfaces {
  const uniforms = { ...shared, ...own, uMatter: { value: table(names) }, uAtlas: { value: atlas }, uLightA: { value: light.before }, uLightB: { value: light.after } };
  const make = (defines: Record<string, number>, extra: Shared, side: typeof FrontSide | typeof DoubleSide) =>
    new ShaderMaterial({ defines: { MATTERS: names.length, ...defines }, uniforms: { ...uniforms, ...extra }, vertexShader: SURFACE_VERT, fragmentShader: SURFACE_FRAG, side });
  return {
    boxes: make({ BOXES: 1 }, {}, FrontSide),
    lifts: make({ BOXES: 1, LIFT: 1 }, {}, FrontSide),
    mesh: (m, swings) => make({ TWO_SIDED: 1, ...(swings ? { SWINGS: 1 } : {}) }, { uMin: { value: m.min }, uStep: { value: m.step }, uUvMin: { value: m.uvMin }, uUvStep: { value: m.uvStep } }, DoubleSide),
  };
}
