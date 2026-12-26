import {
  ClampToEdgeWrapping,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MirroredRepeatWrapping,
  NoColorSpace,
  OrthographicCamera,
  type PerspectiveCamera,
  PlaneGeometry,
  RawShaderMaterial,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  RGFormat,
  Scene,
  type Texture,
  TextureLoader,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGL3DRenderTarget,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { HAZE } from './air';

/** Height of the design's own zero, the tops of the cloud, over the engine's, the black marsh. */
export const LEVEL = 2600;
/** The square of cloud that is stored, metres a side, and the engine z of its middle. Past its edges it is mirrored. */
const SPAN = 49152;
const MIDDLE_Z = 4000;
/** Texels along the cube of noise. */
const CUBE = 128;
/** Heights the stored picture runs between, metres over LEVEL. */
const LOW = -700;
/** Height of the city's heart, metres over LEVEL. */
export const POUR = 2680;
const HIGH = 1600;

const base = import.meta.env.BASE_URL;
const FULL = /* glsl */ `
in vec3 position;
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const HEAD = /* glsl */ `
precision highp float;
precision highp sampler3D;
in vec2 vUv;
`;

/** Stored in bytes, the heights come in steps of nine metres: a soft blur runs them together again, and the noise gives back what is finer. */
const SMOOTH = /* glsl */ `
${HEAD}
uniform sampler2D uFrom;
out vec4 color;
void main() {
  vec2 e = 1.0 / vec2(textureSize(uFrom, 0));
  float s = 0.0, w = 0.0;
  for (int y = -5; y <= 5; y++) for (int x = -5; x <= 5; x++) {
    float k = exp(-0.16 * float(x * x + y * y));
    s += texture(uFrom, vUv + vec2(x, y) * e).r * k; w += k;
  }
  color = vec4(mix(${LOW.toFixed(1)}, ${HIGH.toFixed(1)}, s / w));
}
`;

/** Noise in a cube that repeats: r torn crests of four sizes, folded through each other, g soft noise. */
const BILLOW = /* glsl */ `
${HEAD}
uniform float uZ;
out vec4 color;
vec3 h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float slope(vec3 x, float n) {
  x *= n; vec3 i = floor(x), f = x - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float s = 0.0;
  for (int k = 0; k < 8; k++) {
    vec3 g = vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1), w = mix(1.0 - u, u, g);
    s += w.x * w.y * w.z * dot(normalize(h3(mod(i + g, n) + n * 7.0) - 0.5), f - g);
  }
  return s;
}
float soft(vec3 x, float n) {
  x *= n; vec3 i = floor(x), f = x - i; f = f * f * (3.0 - 2.0 * f); float s = 0.0;
  for (int k = 0; k < 8; k++) { vec3 g = vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1); vec3 w = mix(1.0 - f, f, g); s += w.x * w.y * w.z * h3(mod(i + g, n) + n * 3.0).x; }
  return s;
}
void main() {
  vec3 p = vec3(vUv, uZ);
  // Each size is carried along by the one before it, as a wisp is by the heap it is torn from.
  vec3 q = p + 0.055 * vec3(slope(p + 0.13, 3.0), slope(p + 0.47, 3.0), slope(p + 0.81, 3.0));
  float s = 0.0, a = 0.5, n = 4.0;
  for (int o = 0; o < 4; o++) {
    float v = slope(q, n);
    s += a * mix(v * 0.9, 0.42 - abs(v) * 1.5, 0.55);
    q += 0.35 / n * vec3(v, slope(q + 0.31, n), v * 0.5);
    a *= 0.64; n *= 2.0;
  }
  float mist = soft(p, 4.0) * 0.5 + soft(p, 8.0) * 0.27 + soft(p, 16.0) * 0.15 + soft(p, 32.0) * 0.08;
  color = vec4(clamp(0.42 + s * 0.98, 0.0, 1.0), mist, 0.0, 1.0);
}
`;

/** What the floor is made of, for whoever needs to know: how high it stands, how thick it is, what light lies on it. */
export const CLOUD = /* glsl */ `
uniform sampler2D uTops;
uniform sampler2D uCloudDay;
uniform sampler2D uCloudDusk;
uniform sampler3D uBillow;
uniform vec4 uHole;        // the hole the ending opens: x and z of its middle, its radius, how far it has come, 0 to 1
uniform vec4 uSplash;      // where a town goes in: x, z, seconds since it touched, how much of it
uniform float uDusk;
const float EDGE = 55.0;
const float THICK = 0.022;
vec2 cloudUv(vec2 xz) { return vec2(xz.x, xz.y - ${MIDDLE_Z.toFixed(1)}) / ${SPAN.toFixed(1)} + 0.5; }
/** What the falling town does to the top: pushed down and out, heaped up in a ring that runs away from the place, closed over it. */
float splashAt(vec2 xz) {
  float d = distance(xz, uSplash.xy), t = max(uSplash.z, 0.0);
  float pit = exp(-d * d / (2.0 * 330.0 * 330.0)) * smoothstep(0.0, 7.0, t) * (1.0 - smoothstep(10.0, 27.0, t));
  float r = d - 260.0 - 46.0 * t;
  return uSplash.w * (-900.0 * pit + 420.0 * exp(-r * r / (2.0 * 210.0 * 210.0)) * smoothstep(0.0, 6.0, t) * exp(-t / 26.0) + 520.0 * exp(-d * d / (2.0 * 260.0 * 260.0)) * smoothstep(17.0, 31.0, t) * exp(-max(t - 31.0, 0.0) / 30.0));
}
/** Metres the cloud's top stands over the marsh. */
float topAt(vec2 xz, float lod) {
  float h = textureLod(uTops, cloudUv(xz), lod).r + ${LEVEL.toFixed(1)};
  return uSplash.w > 0.0 ? h + splashAt(xz) : h;
}
/** Metres outside the edge of the hole, under 0 within it. */
float outside(vec2 xz) {
  if (uHole.w <= 0.0) return 1e6;
  float edge = distance(xz, uHole.xy) - uHole.z * uHole.w;
  if (edge > 9500.0) return edge;
  float big = textureLod(uBillow, vec3(xz / 7800.0, 0.3), 0.0).g - 0.5, small = textureLod(uBillow, vec3(xz.yx / 2700.0, 0.6), 0.0).g - 0.5;
  return edge + (big * 6800.0 + small * 2600.0) * min(uHole.w * 2.0, 1.0);
}
/** The banks sink toward the hole, and what is left of them thins out over the edge. */
float sinkAt(float o) { float k = 1.0 - smoothstep(-1500.0, 2600.0, o); return 620.0 * k * k; }
float leftAt(float o) { return smoothstep(-1300.0, 1300.0, o); }
`;

const MARCH = /* glsl */ `
${HEAD}
${AIR}
${HAZE}
${CLOUD}
uniform vec3 cameraPosition;
uniform mat4 uInvVP;
uniform float uPx;
uniform float uDrift;
uniform vec3 uSight;
layout(location = 0) out vec4 color;   // light, and how much of what lies behind is hidden
layout(location = 1) out vec4 reach;   // from what distance, to what distance the floor hides it, and how far off the thin air before it is, all km times the cover; then that air's own cover
// The heart of the city lets its vapour go here, and it widens as it falls to the floor.
const float POUR = ${(LEVEL + POUR).toFixed(1)};
uniform vec3 uPour;        // where the heart stands now, x and z, and how far down the last of its vapour has come
const float CEILING = ${(LEVEL + HIGH + 330).toFixed(1)};

// The wind lies along this, and combs what it tears.
const vec3 WIND = vec3(0.928, 0.0, 0.371);
/** How far p lies under the top of the cloud, metres. cave: how deep in a fold, 0 to 1 and under 0 on a crest. */
float under(vec3 p, float t, float lod, float o, out float cave) {
  float h = max(topAt(p.xz, lod), ${(LEVEL - 430).toFixed(1)});
  // Between the heaps lies a sheet the wind has laid flat.
  float torn = mix(0.13, 1.0, smoothstep(${(LEVEL - 420).toFixed(1)}, ${(LEVEL + 120).toFixed(1)}, h));
  h -= sinkAt(o);
  cave = 0.0;
  float depth = h - p.y, a = torn * (1.0 - smoothstep(14000.0, 34000.0, t));
  if (depth < -330.0 || a <= 0.0) return depth;
  // Crests lean the way the wind goes, and are twice as long along it as across.
  vec3 q = p + vec3(uDrift, uDrift * 0.35, uDrift * 0.4) + WIND * p.y * 0.55;
  q -= WIND * dot(q, WIND) * 0.58;
  float px = max(t * uPx, 0.3);
  float n = textureLod(uBillow, q / 1250.0, max(log2(px * ${(CUBE / 1250).toFixed(5)}), 0.0)).r - 0.47;
  float d = n * 460.0 * a;
  cave = -n * 1.7 * a;
  float b = torn * (1.0 - smoothstep(4000.0, 13000.0, t));
  if (b > 0.0) {
    float m = textureLod(uBillow, (q.zxy + n * 90.0) / 270.0 + 0.3, max(log2(px * ${(CUBE / 270).toFixed(5)}), 0.0)).r - 0.47;
    d += m * 60.0 * b; cave -= m * 0.55 * b;
    float c = torn * (1.0 - smoothstep(900.0, 3600.0, t));
    if (c > 0.0) {
      vec2 fine = textureLod(uBillow, (q.yzx + m * 40.0) / 96.0, max(log2(px * ${(CUBE / 96).toFixed(5)}), 0.0)).rg;
      float w = fine.r - 0.47;
      d += w * 14.0 * c;
      // Keep the fine folds visible even where a sunlit crest reaches full brightness.
      cave = max(cave - w * 0.3 * c, -0.24) + (fine.g - 0.5) * 0.6 * c;
    }
  }
  return depth + d;
}
/** Thickness of the cloud, per metre. */
float thick(vec3 p, float t, float depth, float o, float cave) {
  // Toward the hole the floor is a sheet, open below and soft above, torn before it ends.
  float bank = 1.0 - smoothstep(-1300.0, 3200.0, o), deep = 240.0 + 2600.0 * (1.0 - bank);
  float left = leftAt(o - cave * 900.0) * (1.0 - smoothstep(deep * 0.55, deep, depth));
  return clamp(depth / (max(EDGE, t * 0.0065) * (1.0 + 3.0 * bank)), 0.0, 1.0) * THICK * (1.0 - 0.72 * bank) * left * smoothstep(${(LEVEL - 1900).toFixed(1)}, ${(LEVEL - 1100).toFixed(1)}, p.y);
}

/** through: how much of the sun comes to p through the cloud beside it, 0 to 1. */
vec3 lightOn(vec3 p, vec3 dir, float lod, float depth, float cave, float through, float out_) {
  vec2 uv = cloudUv(p.xz);
  vec3 day = textureLod(uCloudDay, uv, lod).rgb;
  vec3 e = day * day * day * 0.4;
  // The stored light is that of a smooth skin: a heap this rough keeps less in its folds.
  float mid = dot(e, vec3(0.3333));
  float x = clamp(mid / 0.095, 0.05, 4.0);
  e = mix(e, vec3(mid), 0.5) * 0.60 * (x < 1.0 ? pow(x, 1.6) : pow(x, 0.7)) * mix(vec3(1.34, 1.18, 1.56), vec3(1.14, 0.95, 0.90), smoothstep(0.30, 1.0, x));
  // Between the heaps the eye comes down on a lower, smoother sheet of mist.
  float low = (1.0 - smoothstep(${(LEVEL - 480).toFixed(1)}, ${(LEVEL - 330).toFixed(1)}, topAt(p.xz, lod))) * (1.0 - uDusk);
  if (low > 0.0) e = mix(e, mix(vec3(0.017, 0.016, 0.023), vec3(0.060, 0.047, 0.047), smoothstep(0.36, 0.62, textureLod(uBillow, vec3(p.xz / 3600.0, 0.7), 0.0).g)) * 1.3, low);
  if (uDusk > 0.0) {
    vec3 b = textureLod(uCloudDusk, uv, lod).rgb; b = b * b * b * 0.355;
    float m = dot(b, vec3(0.3333)) / 0.088;
    e = mix(e, b * (m < 1.0 ? pow(m, 1.15) : 1.0) * mix(vec3(1.50, 1.58, 1.42), vec3(1.48, 1.22, 1.14), smoothstep(0.25, 1.0, m)), uDusk);
  }
  if (uSplash.w > 0.0 && distance(p.xz, uSplash.xy) < 6000.0) {
    // The stored light knows nothing of the splash: its sides turned to the sun catch it, the others and the pit lose it.
    vec2 s = normalize(uSunDir.xz) * 90.0;
    float rise = (splashAt(p.xz + s) - splashAt(p.xz - s)) / 180.0, sunk = max(-splashAt(p.xz), 0.0);
    e *= clamp(1.0 - 1.1 * rise, 0.3, 2.6) * exp(-sunk / 520.0);
    // The town goes down with its lights on, and for a while the cloud over it is lit from within.
    float d = distance(p.xz, uSplash.xy), t = uSplash.z;
    e += vec3(0.115, 0.058, 0.021) * exp(-d * d / (2.0 * 300.0 * 300.0)) * smoothstep(-5.0, 3.0, t) * exp(-max(t - 3.0, 0.0) / 7.0) * smoothstep(-0.1, 0.25, cave + 0.15);
  }
  // Folds too small for the stored light, and what lies deep: the light thins out and turns blue. Thin edges let the sun through.
  float shade = exp(-max(cave, -0.24) * 1.7 - max(depth, 0.0) * 0.0040);
  e *= mix(vec3(shade * shade, shade, sqrt(shade)), vec3(shade), mix(0.45, 0.85, uDusk));
  // The lamps of the marsh shine up through the hole, on the torn sides of it and what hangs over its edge.
  if (uHole.w > 0.0) e += vec3(0.140, 0.070, 0.034) * uHole.w * uDusk * exp(-max(out_ + 700.0, 0.0) / 620.0) * (0.12 + 0.95 * (1.0 - smoothstep(${(LEVEL - 900).toFixed(1)}, ${(LEVEL + 150).toFixed(1)}, p.y))) * (1.0 + 1.6 * clamp(cave, -0.3, 0.5));
  // A little of the whole sky comes into every fold, and toward the sun the thin crests are lined with its fire.
  e += uAmb * vec3(0.085, 0.066, 0.092) * (1.0 - uDusk);
  float toward = max(dot(dir, uSunDir), 0.0);
  return e * mix(0.60, 1.12, through) + uSunCol * vec3(0.056, 0.043, 0.039) * through * through * (1.0 + 2.4 * toward * toward * toward) * (1.0 - uDusk * 0.8);
}

vec4 over(vec4 front, vec4 back) { return front + (1.0 - front.a) * back; }

/** Vapour falling from the heart: light and cover, and how far off it is. */
vec4 pour(vec3 o, vec3 dir, float end, out float tp) {
  tp = 0.0;
  o.xz -= uPour.xy;
  float top = POUR - uPour.z;
  float a = dot(dir.xz, dir.xz), b = dot(o.xz, dir.xz), c = dot(o.xz, o.xz) - 760.0 * 760.0, q = b * b - a * c;
  if (q <= 0.0 || a < 1e-6) return vec4(0.0);
  q = sqrt(q);
  float t0 = max((-b - q) / a, 0.0), t1 = min((-b + q) / a, end);
  if (abs(dir.y) > 1e-4) {
    float ya = (top - o.y) / dir.y, yb = (${(LEVEL - 200).toFixed(1)} - o.y) / dir.y;
    t0 = max(t0, min(ya, yb)); t1 = min(t1, max(ya, yb));
  }
  if (t1 <= t0) return vec4(0.0);
  float ds = (t1 - t0) / 18.0, open = 1.0; vec3 sum = vec3(0.0);
  for (int i = 0; i < 18; i++) {
    float t = t0 + (float(i) + 0.5) * ds; vec3 p = o + dir * t;
    float f = clamp((POUR - p.y) / 2480.0, 0.0, 1.0);
    float r = length(p.xz) / (30.0 + 620.0 * f * sqrt(f));
    if (r > 1.6 || p.y > POUR) continue;
    // The noise falls with it, slower where it has spread.
    vec3 n = p + vec3(0.0, uTime * 38.0, 0.0);
    float m = textureLod(uBillow, n / vec3(840.0, 1700.0, 840.0), max(log2(t * uPx * ${CUBE.toFixed(1)} / 840.0), 0.0)).g * 0.65 + textureLod(uBillow, n.zyx / vec3(310.0, 700.0, 310.0), max(log2(t * uPx * ${CUBE.toFixed(1)} / 310.0), 0.0)).r * 0.35;
    float k = clamp((0.85 - r - (0.5 - m) * 1.9) / 0.7, 0.0, 1.0) * mix(0.009, 0.0022, f) * smoothstep(0.0, 0.01, f);
    // Its last goes ragged.
    if (uPour.z > 0.0) k *= smoothstep(0.0, 420.0, top - p.y - (0.5 - m) * 500.0);
    float took = open * (1.0 - exp(-k * ds));
    vec3 e = mix(uGround, uAmb, 0.45 + 0.4 * m) * 0.62 + uSunCol * 0.028 * (1.0 - smoothstep(0.1, 1.2, r + (0.5 - m))) * (1.0 - uDusk);
    sum += took * hazeCloud(e, dir, t); tp += took * t; open *= 1.0 - took / max(open, 1e-4);
    if (open < 0.02) break;
  }
  float al = 1.0 - open; tp /= max(al, 1e-4);
  return al < 0.004 ? vec4(0.0) : vec4(sum, al);
}

/** One thin sheet of mist, a kilometre and more over the floor, in patches. */
vec4 veil(vec3 o, vec3 dir, float end, out float tv) {
  float y = ${(LEVEL + 2050).toFixed(1)}; tv = 0.0;
  if (abs(dir.y) < 0.004) return vec4(0.0);
  vec2 q = vec2(0.0);
  for (int i = 0; i < 3; i++) {
    tv = (y - o.y) / dir.y;
    if (tv <= 0.0 || tv > 60000.0) return vec4(0.0);
    q = o.xz + dir.xz * tv;
    y = ${(LEVEL + 1300).toFixed(1)} + 1700.0 * (textureLod(uBillow, vec3(q / 26000.0, 0.15), 1.0).g * 1.6 - 0.3);
  }
  if (tv > end || tv <= 0.0) return vec4(0.0);
  vec2 w = q + uDrift * vec2(2.0, 0.7);
  float l = max(log2(tv * uPx / max(abs(dir.y), 0.03) * ${CUBE.toFixed(1)} / 9000.0), 0.0);
  float n = textureLod(uBillow, vec3(w / 21000.0, 0.62), l).g * 0.62 + textureLod(uBillow, vec3(w.yx / 7000.0, 0.2), l).g * 0.38;
  float od = 0.15 * smoothstep(0.55, 0.74, n) * (1.0 - smoothstep(16000.0, 42000.0, tv)) / max(abs(dir.y), 0.16) * smoothstep(0.0, 700.0, tv);
  float a = 1.0 - exp(-od);
  return a < 0.004 ? vec4(0.0) : vec4(hazeCloud(mix(uGround, uAmb, 0.6) * 0.62 + uSunCol * 0.018, dir, tv) * a, a);
}

float heap(vec3 q) { return textureLod(uBillow, q, 0.5).r * 0.62 + textureLod(uBillow, q.zxy * 2.9 + 0.3, 0.0).r * 0.27 + textureLod(uBillow, q.yzx * 7.3 + 0.7, 0.0).r * 0.11; }
/** Thunderheads beyond the last city, sixty kilometres off: the only thing here as tall as the threads. */
vec4 heads(vec3 o, vec3 dir) {
  float el = dir.y / length(dir.xz) + 0.006;
  if (el < 0.0 || el > 0.30 || o.y < ${LEVEL.toFixed(1)}) return vec4(0.0);
  vec2 c = normalize(dir.xz), s = normalize(uSunDir.xz);
  float toward = dot(c, s);
  // They stand in a few great companies, and leave the sun its place.
  float near = smoothstep(0.35, 0.9, toward), away = 1.0 - clamp((textureLod(uBillow, vec3(c * 0.61 + 0.2, 0.37), 2.6).g - 0.46 - 0.10 * near) / 0.17, 0.0, 1.0);
  float tall = (0.028 + (0.185 - 0.08 * near) * (1.0 - away * away * away) * (0.62 + 0.62 * smoothstep(0.36, 0.64, textureLod(uBillow, vec3(c * 1.3, 0.71), 2.4).g))) * (1.0 - 0.5 * near);
  vec3 q = vec3(c * 1.55, el * 2.5);
  float n = heap(q), edge = tall * (0.42 + 1.25 * n) - el;
  // Their feet are lost in the haze of the way there.
  float a = smoothstep(0.0, 0.014, edge) * smoothstep(0.004, 0.090, el);
  if (a < 0.004) return vec4(0.0);
  // Each heap has a side to the sun: brighter where the cloud a little nearer to it is thinner.
  float lit = clamp(0.36 + (n - heap(q + vec3((s - c * toward) * 0.045, 0.032))) * 4.6 + 0.28 * el / tall, 0.0, 1.0);
  // The last light stays longest on their heads; before the sun only their edges burn.
  float rim = exp(-edge / 0.011) * max(toward, 0.0);
  vec3 fire = mix(vec3(0.165, 0.088, 0.068), vec3(0.130, 0.062, 0.078) * smoothstep(0.02, 0.16, el), uDusk);
  vec3 col = mix(vec3(0.036, 0.033, 0.054), vec3(0.026, 0.026, 0.046), uDusk) + fire * (lit * lit * (0.80 - 0.40 * toward) + 1.4 * rim);
  return vec4(mix(hazeColor(dir, 3e4), col, 0.80 - 0.45 * smoothstep(0.1, 0.9, toward) - 0.16 * uDusk), 1.0) * a;
}

void main() {
  vec4 f = uInvVP * vec4(vUv * 2.0 - 1.0, 1.0 - uReversed, 1.0);
  vec3 dir = normalize(f.xyz / f.w - cameraPosition);
  vec3 o = cameraPosition;
  color = vec4(0.0);
  reach = vec4(0.0);
  // Soften distant cloud detail along the route. Up close, preserve the banks' edges.
  float quiet = smoothstep(0.73, 0.988, dot(dir, uSight)) * smoothstep(2200.0, 3400.0, o.y);
  float tp = 0.0, tv;
  vec4 fall = uDusk < 1.0 ? pour(o, dir, 130000.0, tp) * (1.0 - uDusk) : vec4(0.0), mist = veil(o, dir, 130000.0, tv);
  float t = 0.0, end = 130000.0;
  if (o.y > CEILING) { if (dir.y > -1e-4) end = -1.0; else t = (CEILING - o.y) / dir.y; }
  if (dir.y > 0.0) end = min(end, (CEILING - o.y) / dir.y);
  if (dir.y < 0.0) end = min(end, (${(LEVEL - 1500).toFixed(1)} - o.y) / dir.y);
  vec3 sum = vec3(0.0);
  float open = 1.0, before = 0.0, t0 = 0.0, at = 0.0;
  float slope = 1.0 / (1.25 * length(dir.xz) + max(-dir.y, 0.0) + 0.02);
  // Grazing rays can spend the whole march skimming one bank. Cross the clear air
  // faster beyond the eye and refine the next crossing with the same surface solve.
  float horizon = 380.0 * (1.0 - smoothstep(0.12, 0.36, abs(dir.y)));
  float last = t, stride = 0.0, was = -1.0;
  bool within = false;
  for (int i = 0; i < STEPS; i++) {
    if (t >= end || open < 0.02) break;
    vec3 p = o + dir * t;
    float lod = quiet * smoothstep(950.0, 4800.0, t) * 1.95 + max(log2(t * uPx * inversesqrt(max(abs(dir.y), 0.05)) / 24.0), 0.0);
    float cave, out_ = outside(p.xz), depth = under(p, t, lod, out_, cave);
    if (depth > 0.0 && !within) {
      within = true; before = 0.0; stride = 0.3 * max(EDGE, t * 0.0065);
      if (i > 0 && was < 0.0) {
        // Where the ray comes in is solved for, and the strides are counted from there. Taken where they happen to fall,
        // they would meet the cloud a little deeper from row to row, and every steep face would carry level ripples.
        float a = last, b = t, da = was, db = depth;
        for (int k = 0; k < 3; k++) {
          float m = mix(a, b, clamp(da / (da - db), 0.12, 0.88)); vec3 q = o + dir * m;
          float dm = under(q, m, lod, outside(q.xz), cave);
          if (dm > 0.0) { b = m; db = dm; } else { a = m; da = dm; }
        }
        t = mix(a, b, da / (da - db)); last = t; was = 0.0; t += stride;
        continue;
      }
    }
    was = depth;
    float k = depth > 0.0 ? thick(p, t, depth, out_, cave) : 0.0, od = 0.5 * (k + before) * (t - last);
    before = k; last = t;
    if (od > 0.0) {
      float pass_ = exp(-od), took = open * (1.0 - pass_), c;
      float through = 0.0;
      if (took > 0.01) { vec3 q = p + uSunDir * 130.0; through = exp(-max(under(q, t, lod, 1e6, c), 0.0) / 60.0); }
      sum += took * hazeCloud(lightOn(p, dir, lod, depth, cave, through, out_), dir, t);
      if (open > 0.9 && open * pass_ <= 0.9) t0 = t;
      at += took * t;
      open *= pass_;
    }
    if (depth > 0.0) { t += stride; stride *= 1.25; continue; }
    within = false;
    float clear = -depth - 300.0;
    if (uHole.w > 0.0) clear = max(clear, (uHole.z * uHole.w - 4700.0 * min(uHole.w * 2.0, 1.0) - 900.0 - distance(p.xz, uHole.xy)) * 0.8);
    // The sides of the splash are steeper than any heap.
    bool steep = uSplash.w > 0.0 && distance(p.xz, uSplash.xy) < 1500.0;
    float stepSize = steep ? 11.0 : 15.0 + t * 0.003 + horizon * smoothstep(0.0, 2200.0, t) * smoothstep(60.0, 330.0, -depth);
    t += max(clear * slope * (steep ? 0.45 : 1.0), max(stepSize, -depth * 0.35 * slope));
  }
  // Past what was walked the floor runs on to the horizon.
  if (dir.y < 0.0 && open > 0.0 && t < (${(LEVEL - 1500).toFixed(1)} - o.y) / dir.y) {
    float far = max((${(LEVEL - 100).toFixed(1)} - o.y) / dir.y, t);
    vec3 p = o + dir * min(far, 9e4);
    float out_ = outside(p.xz), took = open * leftAt(out_);
    sum += took * hazeCloud(lightOn(p, dir, 4.0, 0.0, 0.0, 0.3, out_), dir, far);
    at += took * far;
    open -= took;
  }
  float a = 1.0 - open;
  at = a > 0.003 ? at / a : 6e4;
  if (t0 == 0.0 || t0 > at) t0 = at * 0.98;
  // The thin air lies before the floor or, seen from under it, behind.
  vec4 thin = tp < tv ? over(fall, mist) : over(mist, fall);
  if (tp > at) { thin = mist; }
  if (tv > at) { thin = tp > at ? vec4(0.0) : fall; }
  vec4 all = over(over(thin, vec4(sum, a)), heads(o, dir));
  if (all.a < 0.003) return;
  // A little reflected light from the marsh reaches the underside of the cloud.
  float beneath = 1.0 - smoothstep(100.0, 2100.0, o.y);
  all.rgb += vec3(0.009, 0.013, 0.024) * all.a * beneath;
  // And the evening comes in under its edge, all round the horizon and most of all where the sun is.
  float toward = pow(max(0.5 + 0.5 * dot(normalize(dir.xz + 1e-5), normalize(uSunDir.xz + 1e-5)), 0.0), 3.0), rim = exp(-max(dir.y, 0.0) * mix(11.0, 5.0, toward));
  all.rgb += mix(vec3(0.055, 0.045, 0.085), vec3(0.44, 0.2, 0.1), toward) * all.a * beneath * rim * mix(1.0, 0.3, uDusk);
  color = all;
  float ta = (fall.a * tp + mist.a * tv) / max(fall.a + mist.a, 1e-4);
  reach = vec4(vec3(t0, max(at * 2.0 - t0, t0 + 25.0), ta) * 1e-3 * all.a, thin.a);
}
`;

/** Lays the cloud into the frame: how much of it stands before a thing t metres off. */
export const COVER = /* glsl */ `
uniform sampler2D uCloudColor;
uniform sampler2D uCloudReach;
vec4 coverAt(vec2 uv, float t) {
  vec4 c = texture(uCloudColor, uv);
  if (t > 5e5 || c.a < 0.002) return c;
  vec4 r = texture(uCloudReach, uv) * vec4(1e3, 1e3, 1e3, 1.0) / c.a;
  return c * max(smoothstep(r.x, r.y, t), r.w * smoothstep(0.96, 1.04, t / max(r.z, 1.0)));
}
`;

class FullPass {
  private static readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  readonly scene = new Scene();
  readonly material: RawShaderMaterial;
  constructor(fragmentShader: string, uniforms: Shared, defines: Record<string, number> = {}) {
    this.material = new RawShaderMaterial({ glslVersion: GLSL3, uniforms, defines, vertexShader: FULL, fragmentShader, depthTest: false, depthWrite: false });
    const quad = new Mesh(new PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }
  draw(renderer: WebGLRenderer, target: WebGLRenderTarget | WebGL3DRenderTarget, layer = 0) {
    renderer.setRenderTarget(target, layer);
    renderer.render(this.scene, FullPass.camera);
  }
}

/** What the cloud needs of the moment. */
export interface CloudState {
  time: number;
  /** 0 the long sunset, 1 the dusk of the ending. */
  dusk: number;
  /** How far the hole has opened. */
  hole: number;
  /** A town going in: where, seconds since it touched, how much of it. */
  splash: readonly [x: number, z: number, seconds: number, amount: number];
  /** Where the heart stands, and how far the end of its stream has fallen, metres. */
  pour: readonly [x: number, z: number, down: number];
}

export interface CloudQuality {
  /** Of the frame's width and height. */
  share: number;
  steps: number;
}

const load = (file: string) =>
  new TextureLoader().loadAsync(base + file).then((t) => {
    t.flipY = false;
    t.colorSpace = NoColorSpace;
    t.wrapS = t.wrapT = MirroredRepeatWrapping;
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  });

/**
 * The floor of the world: a weather system seen from above. Its heaps are the design's own, stored as heights, and the
 * light on them was traced once. Each frame a ray walks down to them at a share of the frame's size, in steps that
 * shorten as it nears the cloud, with no dice thrown, so nothing in it can flicker or swim. It is walked as if nothing
 * else stood in the world; the distance at which it closes is kept beside its light, and the frame lays it before or
 * behind each thing by that thing's own distance. So bone goes into cloud softly at every pixel of the full frame.
 */
export class CloudFloor {
  private target: WebGLRenderTarget | null = null;
  private readonly march: FullPass;
  private readonly invVP = new Matrix4();
  readonly uniforms = {
    uSight: { value: new Vector3() },
    uTops: { value: null as Texture | null },
    uCloudDay: { value: null as Texture | null },
    uCloudDusk: { value: null as Texture | null },
    uBillow: { value: null as Texture | null },
    uHole: { value: new Vector4(0, 0, 5200, 0) },
    uSplash: { value: new Vector4() },
    uDusk: { value: 0 },
    uCloudColor: { value: null as Texture | null },
    uCloudReach: { value: null as Texture | null },
  };

  private constructor(
    shared: Shared,
    private readonly quality: CloudQuality,
  ) {
    this.march = new FullPass(
      MARCH,
      { ...shared, ...this.uniforms, cameraPosition: { value: new Vector3() }, uInvVP: { value: this.invVP }, uPx: { value: 0.001 }, uDrift: { value: 0 }, uPour: { value: new Vector3() } },
      { STEPS: quality.steps },
    );
  }

  static async load(renderer: WebGLRenderer, shared: Shared, quality: CloudQuality): Promise<CloudFloor> {
    const floor = new CloudFloor(shared, quality);
    const [tops, day, dusk] = await Promise.all([load('zenith/tops.webp'), load('zenith/cloud-sunset.webp'), load('zenith/cloud-dusk.webp')]);
    const u = floor.uniforms;
    const size = tops.image as { width: number; height: number };
    const smooth = new WebGLRenderTarget(size.width, size.height, { type: HalfFloatType, format: RedFormat, wrapS: MirroredRepeatWrapping, wrapT: MirroredRepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
    new FullPass(SMOOTH, { uFrom: { value: tops } }).draw(renderer, smooth);
    tops.dispose();
    const N = CUBE;
    const cube = new WebGL3DRenderTarget(N, N, N, { type: UnsignedByteType, format: RGFormat, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false });
    cube.texture.wrapR = RepeatWrapping;
    const z = { value: 0 };
    const billow = new FullPass(BILLOW, { uZ: z });
    for (let i = 0; i < N; i++) {
      z.value = (i + 0.5) / N;
      if (i === N - 1) cube.texture.generateMipmaps = true;
      billow.draw(renderer, cube, i);
    }
    renderer.setRenderTarget(null);
    u.uTops.value = smooth.texture;
    u.uBillow.value = cube.texture;
    u.uCloudDay.value = day;
    u.uCloudDusk.value = dusk;
    return floor;
  }

  setSize(width: number, height: number) {
    this.target?.dispose();
    const w = Math.ceil(width * this.quality.share), h = Math.ceil(height * this.quality.share);
    this.target = new WebGLRenderTarget(w, h, { count: 2, type: HalfFloatType, format: RGBAFormat, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false });
    this.uniforms.uCloudColor.value = this.target.textures[0] ?? null;
    this.uniforms.uCloudReach.value = this.target.textures[1] ?? null;
  }

  set(state: CloudState) {
    const u = this.uniforms;
    u.uDusk.value = state.dusk;
    u.uHole.value.w = state.hole;
    u.uSplash.value.set(...state.splash);
    (this.march.material.uniforms.uPour!.value as Vector3).set(...state.pour);
    this.march.material.uniforms.uDrift!.value = (state.time * 1.6) % 6300;
  }

  draw(renderer: WebGLRenderer, camera: PerspectiveCamera) {
    if (!this.target) return;
    const u = this.march.material.uniforms;
    this.invVP.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse).invert();
    (u.cameraPosition!.value as Vector3).copy(camera.position);
    u.uPx!.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / this.target.height;
    this.march.draw(renderer, this.target);
  }

  get size(): Vector2 {
    return new Vector2(this.target?.width, this.target?.height);
  }
}
