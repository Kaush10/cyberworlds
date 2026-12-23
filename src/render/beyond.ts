import {
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
  UnsignedByteType,
  Vector2,
  Vector4,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import type { Profile } from './contract';
import { NOISE_GLSL } from './fx';

/**
 * Realm II, the Verdant Dyson Canopy, as seen through the open Meridian Gate: a luminous morning in a valley of
 * trees the size of mountains, whose boughs hold the rings of an ancient machine round a small captive star.
 *
 * The picture is painted once, on the GPU, into cards that stand at their own depths behind the membrane, so
 * they slide against each other as the viewer moves. A point on a card at depth D is read at
 * view + hit / D, where view is the direction through the membrane as tangents (x across, y up) and hit is
 * where the ray met the membrane, in metres: the far cards barely move, the near ones slide.
 * Each silhouette card keeps its edge as a distance field in alpha, so it stays crisp from 800 m away to the
 * instant the ring fills the screen. What moves (falls, mist, flock, petals, light) is drawn live over the cards.
 */
interface Card {
  /** Metres behind the membrane. */
  depth: number;
  lo: readonly [number, number];
  hi: readonly [number, number];
  /** Texels across at the high profile; the height keeps texels square. */
  texels: number;
}

const CARDS: readonly Card[] = [
  // Sky, the star and the machine's great arcs: as good as infinitely far.
  { depth: 1e6, lo: [-1.2, -0.5], hi: [1.2, 1.3], texels: 1024 },
  // The colossal trees and the rings they hold.
  { depth: 3500, lo: [-1.2, -0.5], hi: [1.2, 1.3], texels: 1536 },
  // A grove with hanging gardens, a lantern and the sea of treetops below.
  { depth: 900, lo: [-1.4, -0.6], hi: [1.4, 1.5], texels: 1536 },
  // One nearer trunk and the foreground crowns.
  { depth: 220, lo: [-1.6, -0.9], hi: [1.6, 1.5], texels: 1280 },
  // The leaves that frame the view, just behind the membrane.
  { depth: 24, lo: [-4.5, -4.5], hi: [4.5, 4.5], texels: 1536 },
];
/** Texels over which a card's edge distance runs from inside to outside. */
const SPREAD = 10;

const f = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
const v2 = (x: number, y: number) => `vec2(${f(x)}, ${f(y)})`;

/** What the bake and the live picture agree on. */
const COMMON_GLSL = /* glsl */ `
  const vec2 STAR = vec2(0.0, 0.12);
  const float HZ = -0.02;
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
`;

/** The painting itself: one function per card, each a signed distance field and the colour it carries. */
const PAINT_GLSL = /* glsl */ `
  ${NOISE_GLSL}
  ${COMMON_GLSL}
  uniform float uTexel;

  float fbm5(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      s += a * vnoise(p);
      p = p * 2.03 + vec2(17.1, 9.3);
      a *= 0.5;
    }
    return s / 0.97;
  }

  /** The top of a row of rounded crowns along x, in cells: scalloped like a painted treeline. */
  float crowns(float x, float seed) {
    float cell = floor(x);
    float top = -1.0;
    for (int k = -1; k <= 1; k++) {
      float c = cell + float(k);
      vec2 h = hash22(vec2(c, seed));
      float r = 0.55 + 0.5 * h.x;
      float dx = x - (c + 0.5 + 0.4 * (h.y - 0.5));
      top = max(top, 0.6 * h.y + sqrt(max(r * r - dx * dx, 0.0)) - r);
    }
    return top;
  }

  /** The river winding up the valley floor to the lake under the star: its centre and half width at height y. */
  vec2 river(float y) {
    return vec2(0.025 * sin(y * 22.0 + 1.0) + 0.012 * sin(y * 61.0), 0.01 + max(HZ - y, 0.0) * 0.45);
  }

  /** Morning: pale gold low down going through honey-green to soft jade overhead, glowing round the star. */
  vec3 sky(vec2 p) {
    float up = p.y - HZ;
    vec3 c = mix(vec3(1.08, 0.84, 0.48), vec3(0.84, 0.82, 0.5), smoothstep(0.0, 0.22, up));
    c = mix(c, vec3(0.5, 0.72, 0.6), smoothstep(0.12, 0.62, up));
    c = mix(c, vec3(0.24, 0.5, 0.5), smoothstep(0.5, 1.3, up));
    float r = length((p - STAR) * vec2(0.8, 1.15));
    c += vec3(1.3, 0.95, 0.45) * (exp(-r * 3.4) * 0.28 + exp(-r * 14.0) * 0.6);
    return c;
  }
  /** The air between here and a point of the valley: the sky just above the horizon behind it. */
  vec3 haze(vec2 p) { return sky(vec2(p.x, max(p.y, HZ + 0.015))); }

  float sdCapsule(vec2 p, vec2 a, vec2 b, float ra, float rb) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - mix(ra, rb, h);
  }
  /** A tapering bough along a quadratic curve from a through c to b. */
  float bough(vec2 p, vec2 a, vec2 c, vec2 b, float ra, float rb) {
    float d = 1e9;
    vec2 prev = a;
    for (int i = 1; i <= 8; i++) {
      float t = float(i) / 8.0;
      vec2 q = mix(mix(a, c, t), mix(c, b, t), t);
      d = min(d, sdCapsule(p, prev, q, mix(ra, rb, t - 0.125), mix(ra, rb, t)));
      prev = q;
    }
    return d;
  }
  /** A trunk standing at x = cx(y), half as wide as w(y): rises out of sight. */
  float trunk(vec2 p, float cx, float w) { return abs(p.x - cx) - w; }
  /**
   * A tier of foliage the way the old gardeners pruned it and painters draw it: a long cloud of overlapping
   * puffs, tallest in the middle, cut flat underneath.
   */
  float pad(vec2 p, vec2 c, vec2 size, float seed) {
    float d = length((p - c) / vec2(size.x, size.y * 0.55)) * size.y * 0.55 - size.y * 0.55;
    for (int i = 0; i < 9; i++) {
      float fi = float(i) / 8.0;
      vec2 h = hash22(vec2(float(i), seed));
      float middle = 1.0 - pow(abs(fi - 0.5) * 2.0, 2.0);
      float r = size.y * (0.42 + 0.3 * h.x) * (0.5 + 0.5 * middle);
      vec2 at = vec2(c.x + (fi - 0.5) * 1.7 * size.x + (h.y - 0.5) * size.y, c.y + size.y * (0.05 + 0.42 * middle * (0.6 + 0.4 * h.y)));
      d = min(d, length(p - at) - r);
    }
    d = max(d, (c.y - size.y * 0.3) - p.y);
    return d + size.y * 0.1 * (fbm5(p / size.y * 2.2 + seed) - 0.5);
  }
  /** A band along an ellipse with semi-axes ab, turned by ang. */
  float ring(vec2 p, vec2 c, vec2 ab, float ang, float halfWidth) {
    vec2 q = rot(ang) * (p - c);
    float e = length(q / ab);
    vec2 g = q / (ab * ab) / max(e, 1e-4);
    return abs((e - 1.0) / max(length(g), 1e-4)) - halfWidth;
  }
  /** The angle round an ellipse, 0..1, so parts of a ring can be broken away or panelled. */
  float around(vec2 p, vec2 c, vec2 ab, float ang) {
    vec2 q = rot(ang) * (p - c) / ab;
    return atan(q.y, q.x) / 6.2831853 + 0.5;
  }
  /** Ragged strands of greenery hanging below the edge top(x), between x0 and x1. */
  float strands(vec2 p, float top, float x0, float x1, float len, float seed) {
    float span = smoothstep(x0, x0 + 0.02, p.x) * smoothstep(x1, x1 - 0.02, p.x);
    float reach = len * span * (0.3 + 0.7 * pow(vnoise(vec2(p.x * 170.0 / len * 0.03, seed)), 1.5) + 0.25 * vnoise(vec2(p.x * 600.0, seed + 3.0)));
    float d = max(p.y - top, (top - reach) - p.y);
    return max(d, abs(p.x - 0.5 * (x0 + x1)) - 0.5 * (x1 - x0));
  }
  /** Greenery hanging from the lower arc of a ring, between x0 and x1 of the ring's own frame. */
  float curtain(vec2 p, vec2 c, vec2 ab, float ang, float x0, float x1, float len, float seed) {
    vec2 q = rot(ang) * (p - c);
    float arc = -ab.y * sqrt(max(1.0 - q.x * q.x / (ab.x * ab.x), 0.0));
    return strands(q, arc + 0.001, x0, x1, len, seed) - 0.0008;
  }
  /** Light from the star caught on an edge: d is the distance inside, n the outward normal there. */
  float rimLight(vec2 p, float d, vec2 n, float width) {
    float facing = max(dot(n, normalize(STAR - p)), 0.0);
    return facing * exp(min(d, 0.0) / width);
  }
  /**
   * The crest of row k of a sea of treetops filling the valley: rows come nearer and grow as k rises, and the
   * first three part in the middle where the lake lies.
   */
  float treeRow(float x, float k, float top) {
    float drop = 0.021 * pow(k, 1.45) + 0.014 * k * (fbm5(vec2(x * 2.2 + k * 5.0, 3.0)) - 0.5);
    float grow = 1.0 + 0.55 * k;
    float lake = 0.04 * exp(-pow((x - 0.02) / (0.09 + 0.03 * k), 2.0)) * max(1.0 - k / 3.0, 0.0);
    return top - drop + 0.009 * grow * fbm5(vec2(x * 5.0 / grow + k * 3.1, k)) + 0.009 * grow * crowns(x * 34.0 / grow + k * 4.0, k + 20.0)
      + 0.0055 * grow * crowns(x * 80.0 / grow + k * 7.0, k)
      + 0.0025 * grow * crowns(x * 230.0 / grow, k + 9.0) - lake;
  }
  /** Which row of treetops covers p (the nearest whose crest is above it) and how far below that crest p is. */
  vec2 treeRows(vec2 p, float top, float rows) {
    vec2 found = vec2(-1.0, 1e9);
    for (int i = 0; i < 8; i++) {
      float k = float(i);
      if (k >= rows) break;
      float crest = treeRow(p.x, k, top);
      if (p.y < crest) found = vec2(k, crest - p.y);
    }
    return found;
  }
  /** Painted treetops: lit along each crest, shading into the row, mist lying between rows; far rows paler. */
  vec3 paintRows(vec2 p, vec2 row, float rows, vec3 farTone, vec3 nearTone, vec3 lit, vec3 mist) {
    float t = row.x / max(rows - 1.0, 1.0);
    vec3 tone = mix(farTone, nearTone, t);
    float scale = 1.0 + 0.55 * row.x;
    float crest = exp(-row.y / (0.0035 * scale));
    float clump = fbm5(p * vec2(220.0, 260.0) / scale);
    vec3 c = tone * (0.75 + 0.5 * clump) + lit * crest * (0.6 + 0.4 * clump);
    return mix(c, mist, smoothstep(0.012 * scale, 0.045 * scale, row.y) * mix(0.55, 0.2, t));
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Card 0: the sky, the star, the great arcs that wrap the sky, distant giants, the valley and its lake.

  vec3 greatArc(vec2 p, vec3 c, vec2 centre, float radius, float width, float ribs) {
    vec2 o = p - centre;
    float d = length(o) - radius;
    float band = smoothstep(width + uTexel, width - uTexel, abs(d));
    float up = p.y - HZ;
    // Seen through kilometres of morning air: the higher, the clearer.
    float clear = smoothstep(-0.02, 0.6, up) * 0.55;
    float lit = smoothstep(-width * 0.2, width, d);
    float rib = smoothstep(0.08, 0.0, abs(fract(atan(o.y, o.x) * ribs) - 0.5) - 0.42);
    vec3 metal = mix(vec3(0.74, 0.8, 0.74), vec3(1.42, 1.32, 1.02), lit) * c * (1.0 - 0.18 * rib);
    c = mix(c, mix(c, metal, clear + 0.18), band);
    // A thin companion track just inside.
    float track = smoothstep(width * 0.22 + uTexel, width * 0.22 - uTexel, abs(d + width * 2.6));
    return mix(c, c * mix(0.86, 1.18, lit), track * (clear + 0.15));
  }

  vec3 paintFar(vec2 p) {
    vec3 c = sky(p);
    float up = p.y - HZ;
    float wisp = fbm5(vec2(p.x * 2.4 + 3.0, p.y * 17.0));
    c = mix(c, c * 1.1 + vec3(0.05, 0.05, 0.03), smoothstep(0.58, 0.82, wisp) * smoothstep(0.12, 0.4, up) * 0.55);
    c = greatArc(p, c, vec2(0.3, -2.6), 3.45, 0.016, 60.0);
    c = greatArc(p, c, vec2(0.26, -1.34), 1.69, 0.011, 40.0);

    // Giants so far off they are only a darker breath of the air.
    float giant = 1e9;
    giant = min(giant, trunk(p, -0.72 - 0.05 * up, 0.02 + 0.04 * exp(-max(up, 0.0) * 10.0)));
    giant = min(giant, pad(p, vec2(-0.74, 0.58), vec2(0.2, 0.045), 11.0));
    giant = min(giant, pad(p, vec2(-0.66, 0.36), vec2(0.12, 0.03), 13.0));
    giant = min(giant, trunk(p, 0.8 + 0.04 * up, 0.017 + 0.04 * exp(-max(up, 0.0) * 10.0)));
    giant = min(giant, pad(p, vec2(0.84, 0.5), vec2(0.2, 0.045), 12.0));
    giant = min(giant, pad(p, vec2(0.7, 0.3), vec2(0.1, 0.026), 14.0));
    float far = smoothstep(uTexel, -uTexel, giant);
    c = mix(c, c * vec3(0.78, 0.87, 0.82), far * (0.6 - 0.35 * smoothstep(0.3, 0.0, up)));

    // The far side of the valley: a long forested ridge, its crest lit.
    float ridge = HZ + 0.006 + 0.014 * fbm5(vec2(p.x * 6.0, 2.0)) + 0.006 * crowns(p.x * 70.0, 5.0);
    float onRidge = smoothstep(ridge + uTexel, ridge - uTexel, p.y);
    vec3 ridgeTone = mix(haze(p) * vec3(0.8, 0.9, 0.8), haze(p) * 1.08, exp(min(p.y - ridge, 0.0) / 0.004));
    c = mix(c, ridgeTone, onRidge);

    // The valley floor beneath the mist, and a lake in its fold holding the star.
    float deep = clamp((HZ - p.y) / 0.3, 0.0, 1.0);
    vec3 valley = mix(haze(p) * vec3(0.9, 0.98, 0.86), vec3(0.4, 0.58, 0.44), deep * 0.6);
    valley *= 0.92 + 0.12 * fbm5(p * vec2(40.0, 90.0));
    float meander = river(p.y).x;
    float width = river(p.y).y;
    float lake = smoothstep(width + uTexel, width - uTexel, abs(p.x - meander)) * smoothstep(HZ - 0.002, HZ - 0.012, p.y);
    vec3 mirrored = sky(vec2(p.x, 2.0 * HZ - p.y)) * 0.85;
    float glitter = exp(-abs(p.x - meander * 0.3) * 70.0) * (0.6 + 0.8 * vnoise(vec2(p.x * 300.0, p.y * 900.0)));
    vec3 water = mirrored + vec3(1.6, 1.4, 1.0) * glitter * 0.9;
    valley = mix(valley, water, lake);
    c = mix(c, valley, onRidge * smoothstep(ridge - 0.01, ridge - 0.03, p.y));

    float r = length(p - STAR);
    c += vec3(14.0, 12.6, 9.4) * smoothstep(0.0095 + uTexel, 0.0095 - uTexel, r) + vec3(2.2, 1.9, 1.3) * exp(-r * 40.0);
    return c;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Card 1: the colossal trees, their tiers, and the rings of the machine they hold round the star.

  const vec2 R1 = vec2(0.112, 0.03);
  const vec2 R2 = vec2(0.074, 0.064);
  const vec2 R3 = vec2(0.142, 0.04);
  const float A1 = 0.07;
  const float A2 = -0.55;
  const float A3 = -0.025;

  /** A colossal trunk: a slow lean and sway, flaring into buttress roots where it vanishes into the valley mist. */
  float colossus(vec2 p, float base, float lean, float w0, float seed) {
    float up = max(p.y - HZ, 0.0);
    float cx = base + lean * up + 0.01 * sin(up * 5.0 + seed);
    float w = w0 * (1.0 - 0.35 * smoothstep(0.0, 1.3, up)) + w0 * 1.1 * exp(-up * 9.0);
    w += w0 * 0.05 * (vnoise(vec2(p.y * 30.0, seed)) - 0.5);
    float d = trunk(p, cx, w);
    // Hollows between the buttresses at the foot.
    float side = (p.x - cx) / max(w, 1e-4);
    float hollow = length(vec2((abs(side) - 0.45) / 0.26, up / 0.04)) - 1.0;
    d = max(d, -hollow * w * 0.26);
    return max(d, HZ - 0.1 - p.y);
  }
  float giantWood(vec2 p) {
    float d = min(colossus(p, -0.205, -0.07, 0.05, 1.0), colossus(p, 0.218, 0.08, 0.046, 2.0));
    // Two boughs grip the outer ring at its ends, with fingers wrapped round it.
    d = min(d, bough(p, vec2(-0.165, 0.2), vec2(-0.16, 0.14), vec2(-0.139, 0.126), 0.01, 0.0038));
    d = min(d, sdCapsule(p, vec2(-0.141, 0.128), vec2(-0.131, 0.108), 0.0026, 0.0013));
    d = min(d, sdCapsule(p, vec2(-0.143, 0.127), vec2(-0.154, 0.109), 0.0022, 0.0011));
    d = min(d, bough(p, vec2(0.18, 0.195), vec2(0.172, 0.142), vec2(0.144, 0.127), 0.0095, 0.0036));
    d = min(d, sdCapsule(p, vec2(0.146, 0.129), vec2(0.136, 0.109), 0.0025, 0.0012));
    d = min(d, sdCapsule(p, vec2(0.147, 0.127), vec2(0.159, 0.11), 0.0021, 0.001));
    // Limbs carrying the tiers: two reach across overhead, so the star shines up through a clearing.
    d = min(d, bough(p, vec2(-0.23, 0.27), vec2(-0.32, 0.32), vec2(-0.46, 0.305), 0.018, 0.006));
    d = min(d, bough(p, vec2(-0.2, 0.32), vec2(-0.13, 0.385), vec2(-0.02, 0.352), 0.017, 0.005));
    d = min(d, bough(p, vec2(0.25, 0.24), vec2(0.34, 0.29), vec2(0.5, 0.27), 0.017, 0.006));
    d = min(d, bough(p, vec2(0.235, 0.4), vec2(0.16, 0.47), vec2(0.04, 0.432), 0.016, 0.005));
    return d;
  }
  float giantLeaves(vec2 p) {
    float d = pad(p, vec2(-0.46, 0.32), vec2(0.15, 0.048), 1.0);
    d = min(d, pad(p, vec2(-0.56, 0.35), vec2(0.09, 0.036), 11.0));
    d = min(d, pad(p, vec2(-0.03, 0.37), vec2(0.12, 0.04), 2.0));
    d = min(d, pad(p, vec2(-0.12, 0.39), vec2(0.07, 0.03), 12.0));
    d = min(d, pad(p, vec2(0.05, 0.45), vec2(0.13, 0.042), 6.0));
    d = min(d, pad(p, vec2(0.15, 0.475), vec2(0.07, 0.03), 16.0));
    d = min(d, pad(p, vec2(-0.3, 0.68), vec2(0.3, 0.085), 3.0));
    d = min(d, pad(p, vec2(-0.05, 0.6), vec2(0.18, 0.06), 8.0));
    d = min(d, pad(p, vec2(-0.6, 0.84), vec2(0.34, 0.09), 4.0));
    d = min(d, pad(p, vec2(0.5, 0.29), vec2(0.14, 0.044), 5.0));
    d = min(d, pad(p, vec2(0.6, 0.32), vec2(0.08, 0.032), 15.0));
    d = min(d, pad(p, vec2(0.32, 0.74), vec2(0.36, 0.09), 7.0));
    d = min(d, pad(p, vec2(0.2, 0.62), vec2(0.16, 0.055), 9.0));
    return d;
  }
  float giantRings(vec2 p) {
    float d = ring(p, STAR, R1, A1, 0.0062);
    d = min(d, ring(p, STAR, R1 * 0.9, A1, 0.0014));
    float r2 = ring(p, STAR, R2, A2, 0.0045);
    r2 = max(r2, -(abs(around(p, STAR, R2, A2) - 0.86) - 0.05) * 0.07);
    float r3 = ring(p, STAR, R3, A3, 0.0038);
    r3 = max(r3, -(abs(around(p, STAR, R3, A3) - 0.66) - 0.04) * 0.1);
    return min(d, min(r2, r3));
  }
  float giantGardens(vec2 p) {
    float d = curtain(p, STAR, R1, A1, -0.09, -0.02, 0.014, 1.0);
    d = min(d, curtain(p, STAR, R1, A1, 0.03, 0.08, 0.011, 2.0));
    d = min(d, curtain(p, STAR, R3, A3, -0.135, -0.105, 0.009, 3.0));
    d = min(d, strands(p, 0.358, -0.13, 0.08, 0.03, 4.0));
    d = min(d, strands(p, 0.437, -0.06, 0.2, 0.028, 5.0));
    d = min(d, strands(p, 0.305, -0.6, -0.34, 0.03, 6.0));
    d = min(d, strands(p, 0.275, 0.38, 0.64, 0.028, 7.0));
    d = min(d, strands(p, 0.583, -0.2, 0.1, 0.03, 10.0));
    return d;
  }
  vec4 partsGiants(vec2 p) { return vec4(giantWood(p), giantLeaves(p), giantRings(p), giantGardens(p)); }
  vec3 paintGiants(vec2 p, float d, vec2 n, vec4 s) {
    float wood = s.x;
    float leaves = s.y;
    float rings = s.z;
    float gardens = s.w;
    float up = p.y - HZ;
    // Bark in long flutes, mossed where the rain runs.
    vec3 bark = vec3(0.026, 0.032, 0.024) * (0.7 + 0.5 * vnoise(vec2(p.x * 420.0, p.y * 10.0)));
    bark = mix(bark, vec3(0.022, 0.05, 0.024), smoothstep(0.5, 0.8, vnoise(p * vec2(70.0, 22.0))) * 0.7);
    vec3 c = bark;
    // Foliage lit from the open sky above: sage on top, jade in its own shade beneath.
    float top = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
    float clump = fbm5(p * 110.0);
    vec3 foliage = mix(vec3(0.02, 0.055, 0.032), vec3(0.17, 0.3, 0.1), top * 0.65 + 0.35 * clump * clump);
    c = mix(c, foliage, step(leaves, wood + 0.0004));
    vec3 garden = mix(vec3(0.06, 0.15, 0.07), vec3(0.18, 0.3, 0.12), fbm5(p * 260.0));
    float bloom = smoothstep(0.76, 0.84, vnoise(p * 1100.0));
    garden = mix(garden, vec3(1.0, 0.62, 0.3), bloom * 0.85);
    c = mix(c, garden, step(gardens, min(wood, leaves) + 0.0004));
    // The rings: pale gold of the old machine, panelled, warm on top and bronze in shadow.
    float panel = smoothstep(0.03, 0.0, abs(fract(around(p, STAR, R1, A1) * 48.0) - 0.5) - 0.44);
    vec3 metal = mix(vec3(0.09, 0.075, 0.05), vec3(0.55, 0.44, 0.26), 0.3 + 0.7 * clamp(n.y + 0.4, 0.0, 1.0)) * (1.0 - 0.25 * panel);
    c = mix(c, metal, step(rings, min(min(wood, leaves), gardens) + 0.0004));
    // Kilometres of bright air, thickest low down where the mist pools.
    c = mix(c, haze(p), 0.03 + 0.4 * smoothstep(0.12, -0.03, up));
    c += vec3(1.7, 1.25, 0.66) * rimLight(p, d, n, 0.003) * 1.1;
    return c;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Card 2: the grove: nearer trees, hanging gardens and their falls, the lantern, the sea of treetops.

  const float GROVE_TOP = -0.026;
  const float GROVE_ROWS = 7.0;

  float groveTree(vec2 p, float x, float top, float w) {
    float up = max(p.y - GROVE_TOP + 0.03, 0.0);
    return max(max(trunk(p, x + 0.006 * sin(p.y * 40.0 + x * 9.0), w + w * 1.5 * exp(-up * 30.0)), p.y - top), GROVE_TOP - 0.04 - p.y);
  }
  float groveWood(vec2 p) {
    float d = groveTree(p, -0.38, 0.13, 0.011);
    d = min(d, groveTree(p, -0.2, 0.085, 0.01));
    d = min(d, groveTree(p, -0.55, 0.16, 0.012));
    d = min(d, groveTree(p, 0.22, 0.09, 0.01));
    d = min(d, groveTree(p, 0.4, 0.135, 0.011));
    d = min(d, groveTree(p, 0.58, 0.17, 0.012));
    d = min(d, bough(p, vec2(-0.2, 0.066), vec2(-0.16, 0.08), vec2(-0.115, 0.07), 0.0045, 0.0018));
    d = min(d, bough(p, vec2(0.22, 0.07), vec2(0.18, 0.084), vec2(0.13, 0.073), 0.0045, 0.0018));
    // Vines holding the gardens, and the lantern's pod.
    d = min(d, sdCapsule(p, vec2(-0.132, 0.074), vec2(-0.132, 0.051), 0.0006, 0.0006));
    d = min(d, sdCapsule(p, vec2(-0.116, 0.07), vec2(-0.115, 0.051), 0.0006, 0.0006));
    d = min(d, sdCapsule(p, vec2(-0.147, 0.077), vec2(-0.147, 0.047), 0.0005, 0.0005));
    d = min(d, length((p - vec2(-0.147, 0.043)) / vec2(1.0, 1.4)) - 0.0028);
    d = min(d, sdCapsule(p, vec2(0.145, 0.076), vec2(0.143, 0.054), 0.0006, 0.0006));
    d = min(d, sdCapsule(p, vec2(0.124, 0.073), vec2(0.123, 0.054), 0.0006, 0.0006));
    return d;
  }
  float groveLeaves(vec2 p) {
    float d = pad(p, vec2(-0.38, 0.13), vec2(0.1, 0.03), 21.0);
    d = min(d, pad(p, vec2(-0.435, 0.094), vec2(0.06, 0.018), 31.0));
    d = min(d, pad(p, vec2(-0.5, 0.116), vec2(0.065, 0.019), 32.0));
    d = min(d, pad(p, vec2(0.455, 0.1), vec2(0.06, 0.018), 33.0));
    d = min(d, pad(p, vec2(0.53, 0.126), vec2(0.065, 0.019), 34.0));
    d = min(d, pad(p, vec2(-0.21, 0.088), vec2(0.08, 0.024), 22.0));
    d = min(d, pad(p, vec2(-0.112, 0.073), vec2(0.035, 0.011), 27.0));
    d = min(d, pad(p, vec2(-0.55, 0.16), vec2(0.11, 0.032), 23.0));
    d = min(d, pad(p, vec2(0.22, 0.092), vec2(0.085, 0.024), 24.0));
    d = min(d, pad(p, vec2(0.126, 0.076), vec2(0.034, 0.011), 28.0));
    d = min(d, pad(p, vec2(0.4, 0.135), vec2(0.1, 0.03), 25.0));
    d = min(d, pad(p, vec2(0.58, 0.17), vec2(0.11, 0.032), 26.0));
    return min(d, p.y - treeRow(p.x, 0.0, GROVE_TOP));
  }
  /** A terraced garden: a ceramic tray hanging on vines, overflowing with green and blossom. */
  float tray(vec2 p, vec2 c, float w) {
    vec2 q = abs(p - c) - vec2(w, 0.0022);
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.0008;
  }
  float groveGardens(vec2 p) {
    float d = min(tray(p, vec2(-0.124, 0.049), 0.014), tray(p, vec2(0.134, 0.052), 0.015));
    d = min(d, strands(p, 0.05, -0.139, -0.109, 0.016, 1.0));
    d = min(d, strands(p, 0.053, 0.118, 0.15, 0.014, 2.0));
    d = min(d, strands(p, 0.121, -0.46, -0.3, 0.018, 3.0));
    d = min(d, strands(p, 0.083, -0.27, -0.15, 0.014, 8.0));
    d = min(d, strands(p, 0.087, 0.16, 0.29, 0.015, 4.0));
    d = min(d, strands(p, 0.126, 0.33, 0.47, 0.016, 9.0));
    return d;
  }
  vec4 partsGrove(vec2 p) { return vec4(groveWood(p), groveLeaves(p), groveGardens(p), 1e9); }
  vec3 paintGrove(vec2 p, float d, vec2 n, vec4 s) {
    float wood = s.x;
    float leaves = s.y;
    float gardens = s.z;
    vec3 c = vec3(0.03, 0.035, 0.025) * (0.8 + 0.3 * vnoise(vec2(p.x * 600.0, p.y * 20.0)));
    float top = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
    float clump = fbm5(p * 200.0);
    vec3 foliage = mix(vec3(0.025, 0.07, 0.04), vec3(0.15, 0.27, 0.1), top * 0.55 + 0.45 * clump * clump);
    vec2 row = treeRows(p, GROVE_TOP, GROVE_ROWS);
    vec3 mist = haze(p) * vec3(0.84, 0.96, 0.86);
    if (row.x >= 0.0) {
      foliage = paintRows(p, row, GROVE_ROWS, mix(mist, vec3(0.08, 0.2, 0.1), 0.7), vec3(0.02, 0.06, 0.032), vec3(0.6, 0.55, 0.25), mist);
      // The river, glimpsed between the rows, holding the bright sky.
      vec2 rv = river(p.y);
      float scale = 1.0 + 0.55 * row.x;
      float water = smoothstep(rv.y * 0.4 + uTexel, rv.y * 0.4 - uTexel, abs(p.x - rv.x)) * smoothstep(0.006 * scale, 0.014 * scale, row.y);
      vec3 shine = sky(vec2(p.x, 2.0 * HZ - p.y)) * 0.8 + vec3(1.2, 1.0, 0.7) * exp(-abs(p.x - rv.x) / (rv.y * 0.12)) * 0.6;
      foliage = mix(foliage, shine, water);
    }
    c = mix(c, foliage, step(leaves, wood + 0.0003));
    vec3 garden = mix(vec3(0.05, 0.13, 0.06), vec3(0.15, 0.27, 0.1), fbm5(p * 600.0));
    float bloom = smoothstep(0.72, 0.8, vnoise(p * 1800.0));
    garden = mix(garden, mix(vec3(1.0, 0.58, 0.26), vec3(1.0, 0.7, 0.6), vnoise(p * 3000.0)), bloom);
    float ceramic = step(min(tray(p, vec2(-0.124, 0.049), 0.014), tray(p, vec2(0.134, 0.052), 0.015)), 0.0004);
    garden = mix(garden, vec3(0.45, 0.38, 0.28), ceramic);
    c = mix(c, garden, step(gardens, min(wood, leaves) + 0.0003));
    float air = 0.05 + 0.2 * smoothstep(0.06, -0.03, p.y) * step(row.x, 0.5);
    c = mix(c, haze(p), air);
    c += vec3(1.45, 1.05, 0.55) * rimLight(p, d, n, 0.0025) * 0.8;
    return c;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Card 3: a nearer giant's trunk to the right with a mossy bough, and the dark crowns in front.

  const float NEAR_TOP = -0.24;
  const float NEAR_ROWS = 4.0;

  /** The foreground bank climbs toward both sides and dips in the middle, where the river runs away from us. */
  float nearRise(float x) { return 0.22 * smoothstep(-0.3, -1.1, x) + 0.1 * smoothstep(0.35, 1.2, x) - 0.07 * exp(-x * x / 0.05); }
  float nearWood(vec2 p) {
    float d = trunk(p, 0.52 + 0.035 * sin(p.y * 2.5), 0.05 + 0.08 * exp(-(p.y + 0.5) * 4.0) + 0.005 * (vnoise(vec2(p.y * 20.0, 3.0)) - 0.5));
    float rise = nearRise(p.x);
    d = max(d, treeRow(p.x * 0.5, 0.0, NEAR_TOP + rise) - 0.004 - p.y);
    d = min(d, bough(p, vec2(0.49, 0.36), vec2(0.33, 0.47), vec2(0.17, 0.405), 0.022, 0.006));
    return d;
  }
  float nearLeaves(vec2 p) {
    float d = pad(p, vec2(0.19, 0.412), vec2(0.07, 0.022), 31.0);
    d = min(d, pad(p, vec2(0.31, 0.47), vec2(0.08, 0.022), 32.0));
    d = min(d, strands(p, 0.405, 0.16, 0.38, 0.06, 6.0));
    float rise = nearRise(p.x);
    return min(d, p.y - treeRow(p.x * 0.5, 0.0, NEAR_TOP + rise));
  }
  vec4 partsNear(vec2 p) { return vec4(nearWood(p), nearLeaves(p), 1e9, 1e9); }
  vec3 paintNear(vec2 p, float d, vec2 n, vec4 s) {
    float wood = s.x;
    float leaves = s.y;
    vec3 c = vec3(0.022, 0.026, 0.018) * (0.72 + 0.45 * vnoise(vec2(p.x * 300.0, p.y * 9.0)));
    c = mix(c, vec3(0.022, 0.05, 0.022), smoothstep(0.5, 0.75, vnoise(p * vec2(40.0, 18.0))));
    float top = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
    float clump = fbm5(p * 90.0);
    vec3 foliage = mix(vec3(0.012, 0.035, 0.02), vec3(0.07, 0.13, 0.045), top * 0.4 + 0.6 * clump * clump);
    float rise = nearRise(p.x);
    vec2 row = treeRows(vec2(p.x * 0.5, p.y), NEAR_TOP + rise, NEAR_ROWS);
    if (row.x >= 0.0) foliage = paintRows(p * vec2(0.5, 1.0), row, NEAR_ROWS, vec3(0.05, 0.1, 0.06), vec3(0.012, 0.035, 0.02), vec3(0.4, 0.36, 0.15), vec3(0.07, 0.11, 0.07));
    c = mix(c, foliage, step(leaves, wood + 0.0005));
    c = mix(c, haze(p), 0.035);
    c += vec3(1.4, 0.98, 0.5) * rimLight(p, d, n, 0.004) * 0.75;
    return c;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Card 4: leaves hanging close in front, dark against the light and glowing jade where it shines through.

  /** A pointed leaf along +y in its own frame: length 2b, width 2(r - h). */
  float leaf(vec2 p, float r, float h) {
    p.x = abs(p.x);
    float b = sqrt(r * r - h * h);
    return ((p.y - b) * h > p.x * b) ? length(p - vec2(0.0, b)) : length(p - vec2(-h, 0.0)) - r;
  }
  /** The nearest leaf of one scattering of sprays: x its distance, y a hash for its tone, zw p in its frame. */
  vec4 scatterLeaves(vec2 p, float cellSize, float seed, float inner) {
    vec4 best = vec4(1e9, 0.0, 0.0, 0.0);
    vec2 cell = floor(p / cellSize);
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 id = cell + vec2(float(i), float(j));
        vec2 h = hash22(id + seed);
        vec2 at = (id + 0.25 + 0.5 * h) * cellSize;
        float rho = length(at * vec2(0.86, 1.08));
        float theta = atan(at.y, at.x);
        float clumps = smoothstep(0.2, 0.6, vnoise(at * 1.1 + seed));
        float reach = inner - 0.55 * smoothstep(0.55, 0.9, vnoise(vec2(theta * 2.6, seed)));
        float dense = smoothstep(reach, reach + 0.45, rho) * (0.8 + 0.35 * cos(theta - 2.3) + 0.35 * smoothstep(-0.3, -0.9, sin(theta))) * (0.35 + 0.8 * clumps);
        // Leaves may hang into the view from above, but one standing clear of the undergrowth would float.
        if (h.x > dense || rho < 2.95 * smoothstep(0.0, -0.5, sin(theta))) continue;
        // A spray of five leaves fanning from one twig, reaching in toward the opening and drooping.
        vec2 inward = normalize(-at);
        float main = atan(inward.x, inward.y);
        main = mix(main, 3.14159 * sign(main + 1e-3), 0.35 * smoothstep(0.0, 2.0, at.y));
        float len = cellSize * (0.6 + 0.5 * hash12(id + seed + 7.0));
        float fan = 0.3 + 0.4 * hash12(id + seed + 11.0);
        main += (hash12(id + seed + 5.0) - 0.5) * 1.2;
        for (int k = 0; k < 5; k++) {
          float fk = float(k) - 2.0;
          float a = main + fk * fan + (hash12(id + seed + fk * 3.1) - 0.5) * 0.6;
          float l = len * (1.0 - 0.13 * abs(fk)) * (0.75 + 0.5 * hash12(id + seed + fk * 5.3));
          vec2 q = rot(a) * (p - at);
          q.y -= l * 0.42;
          float d = leaf(q, l * 0.62, l * 0.47);
          if (d < best.x) best = vec4(d, hash12(id + seed + fk * 1.7), q);
        }
      }
    }
    return best;
  }
  vec4 frameLeaf(vec2 p) {
    vec4 a = scatterLeaves(p, 0.42, 41.0, 2.4);
    vec4 b = scatterLeaves(p + 0.17, 0.56, 77.0, 2.6);
    vec4 c = scatterLeaves(p + vec2(0.31, 0.09), 0.7, 19.0, 2.85);
    a = a.x < b.x ? a : b;
    return a.x < c.x ? a : c;
  }
  float frameBough(vec2 p) {
    float d = bough(p, vec2(-4.2, 2.9), vec2(-2.6, 2.1), vec2(-1.3, 2.75), 0.11, 0.03);
    d = min(d, bough(p, vec2(4.4, -2.2), vec2(3.2, -2.4), vec2(2.1, -3.1), 0.09, 0.03));
    return d;
  }
  vec4 partsFrame(vec2 p) {
    float rho = length(p * vec2(0.86, 1.08));
    float theta = atan(p.y, p.x);
    float heavy = 0.55 * smoothstep(-0.35, -0.95, sin(theta)) + 0.3 * smoothstep(0.6, 0.95, cos(theta - 2.3));
    return vec4(frameLeaf(p).x, frameBough(p), 3.45 + 0.35 * fbm5(vec2(theta * 3.0, 1.0)) + heavy * (0.6 + 0.4 * fbm5(vec2(theta * 9.0, 4.0))) - rho, 1e9);
  }
  vec3 paintFrame(vec2 p, float d, vec2 n, vec4 s) {
    vec4 l = frameLeaf(p);
    vec3 c = vec3(0.006, 0.018, 0.011) * (0.6 + 0.8 * l.y);
    // Here and there a leaf the light shines straight through.
    c = mix(c, vec3(0.05, 0.11, 0.025), smoothstep(0.82, 0.95, l.y) * step(l.x, 0.0) * smoothstep(-0.02, -0.08, l.x) * 0.8);
    // A midrib and veins, and the thin margin where the light comes through.
    float vein = smoothstep(0.012, 0.0, abs(l.z)) + 0.5 * smoothstep(0.008, 0.0, abs(fract(l.w * 7.0 + abs(l.z) * 6.0) - 0.5) - 0.44);
    float glow = exp(min(l.x, 0.0) / 0.012) * step(l.x, 0.01) * max(dot(n, normalize(-p)), 0.0);
    c += vec3(0.09, 0.15, 0.03) * glow * (0.5 + 0.5 * l.y) + vec3(0.01, 0.02, 0.006) * vein * step(l.x, 0.0);
    c += vec3(1.2, 0.95, 0.4) * rimLight(p * 0.12, d, n, 0.02) * 0.35;
    return c;
  }

  #if CARD == 1
    #define PARTS partsGiants
    #define PAINT paintGiants
  #elif CARD == 2
    #define PARTS partsGrove
    #define PAINT paintGrove
  #elif CARD == 3
    #define PARTS partsNear
    #define PAINT paintNear
  #elif CARD == 4
    #define PARTS partsFrame
    #define PAINT paintFrame
  #endif
`;

const BAKE_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uLo;
  uniform vec2 uHi;
  ${PAINT_GLSL}
  void main() {
    vec2 p = mix(uLo, uHi, vUv);
    #if CARD == 0
      gl_FragColor = vec4(paintFar(p), 1.0);
    #else
      // A true distance from any field, by its gradient across neighbouring texels: edges stay sharp magnified.
      float e = uTexel;
      vec4 parts = PARTS(p);
      float d0 = min(min(parts.x, parts.y), min(parts.z, parts.w));
      vec2 g = vec2(dFdx(d0), dFdy(d0)) / e;
      float d = d0 / max(length(g), 0.25);
      vec2 n = g / max(length(g), 1e-5);
      vec3 c = PAINT(p, d, n, parts);
      gl_FragColor = vec4(sqrt(clamp(c / 3.0, 0.0, 1.0)), clamp(0.5 - d / (${f(SPREAD)} * e), 0.0, 1.0));
    #endif
  }
`;

/**
 * Paints every card for this profile. Returns the textures, still bound to their targets so they can be freed.
 */
function bake(renderer: WebGLRenderer, profile: Profile): WebGLRenderTarget[] {
  const scale = profile.name === 'high' ? 1 : profile.name === 'medium' ? 0.75 : 0.5;
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new Mesh(new PlaneGeometry(2, 2));
  const scene = new Scene().add(quad);
  const previous = renderer.getRenderTarget();
  const targets = CARDS.map((card, i) => {
    const width = Math.round(card.texels * scale);
    const span = card.hi[0] - card.lo[0];
    const height = Math.round((width * (card.hi[1] - card.lo[1])) / span);
    const target = new WebGLRenderTarget(width, height, {
      type: i === 0 ? HalfFloatType : UnsignedByteType,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
      generateMipmaps: true,
      depthBuffer: false,
    });
    target.texture.anisotropy = profile.name === 'high' ? 4 : 2;
    const material = new ShaderMaterial({
      defines: { CARD: i },
      uniforms: { uLo: { value: new Vector2(...card.lo) }, uHi: { value: new Vector2(...card.hi) }, uTexel: { value: span / width } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: BAKE_FRAGMENT,
    });
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    material.dispose();
    return target;
  });
  renderer.setRenderTarget(previous);
  quad.geometry.dispose();
  return targets;
}

/**
 * The live picture: the cards composed back to front with what moves between them.
 * `beyond(v, vx, vy, hit, hx, hy, time)` takes the view as tangents and the hit in metres, each with its
 * screen derivatives (taken where control flow is uniform), and returns linear HDR radiance.
 */
const LIVE_GLSL = /* glsl */ `
  ${NOISE_GLSL}
  ${COMMON_GLSL}
  uniform sampler2D uCard0;
  uniform sampler2D uCard1;
  uniform sampler2D uCard2;
  uniform sampler2D uCard3;
  uniform sampler2D uCard4;
  uniform vec4 uCardTexels;

  // Below the high profile the window keeps its shapes and light and drops the finest movement.
  #if RICH
  #define MIST fbm3
  #else
  #define MIST vnoise
  #endif
  struct Look { vec2 p; vec2 gx; vec2 gy; };
  Look onCard(vec2 v, vec2 vx, vec2 vy, vec2 hit, vec2 hx, vec2 hy, float depth) {
    return Look(v + hit / depth, vx + hx / depth, vy + hy / depth);
  }
  vec4 readCard(sampler2D t, Look l, vec2 lo, vec2 hi) {
    vec2 span = hi - lo;
    return textureGrad(t, (l.p - lo) / span, l.gx / span, l.gy / span);
  }
  /** Colour and coverage of a silhouette card: the edge is one screen pixel wide however close it is. */
  vec4 silhouette(vec4 t, Look l, float texelsPerUnit) {
    float dist = (0.5 - t.a) * ${f(SPREAD)};
    float foot = length(abs(l.gx) + abs(l.gy)) * texelsPerUnit;
    return vec4(t.rgb * t.rgb * 3.0, clamp(0.5 - dist / clamp(foot, 0.05, ${f(SPREAD)}), 0.0, 1.0));
  }

  /** A thread of water falling from x0 at the top through the air, thinning into mist before it lands. */
  vec3 fall(vec3 c, vec2 p, float foot, float x0, float top, float bottom, float width, float time) {
    float h = (top - p.y) / (top - bottom);
    if (h < 0.0 || h > 1.25) return c;
    float w = max(width * (1.0 + 2.5 * h * h), foot);
    float dx = p.x - x0 - 0.002 * h * h;
    if (abs(dx) > w * 3.0) return c;
    float body = smoothstep(w, w * 0.25, abs(dx)) * (1.0 - smoothstep(0.35, 1.0, h));
    float streak = 0.55 + 0.45 * vnoise(vec2(dx / w * 2.5, p.y * 900.0 / (top - bottom) * 0.04 + time * 1.6));
    float spray = exp(-pow(dx / (w * 2.2), 2.0)) * smoothstep(0.45, 1.0, h) * (1.0 - smoothstep(1.0, 1.25, h));
    vec3 water = vec3(1.55, 1.5, 1.28);
    c = mix(c, water * streak, body * 0.85 * min(width / foot, 1.0) + body * 0.15);
    return mix(c, water * 0.95, spray * 0.4);
  }

  /** A loose skein of birds crossing the valley every couple of minutes, wings beating. */
  vec3 flock(vec3 c, vec2 p, float time) {
    float lap = time / 110.0;
    vec2 lead = vec2(-1.1 + 2.4 * fract(lap), 0.33 + 0.03 * sin(time * 0.07));
    vec2 o = p - lead;
    if (abs(o.x) > 0.09 || abs(o.y) > 0.05) return c;
    float bird = 0.0;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float side = mod(fi, 2.0) * 2.0 - 1.0;
      float rank = floor((fi + 1.0) / 2.0);
      vec2 at = vec2(-rank * 0.012, side * rank * 0.006) + 0.002 * vec2(sin(time * 0.3 + fi * 2.1), cos(time * 0.4 + fi));
      vec2 q = o - at;
      float beat = sin(time * 6.0 + fi * 1.7);
      q.y -= abs(q.x) * (0.55 * beat) - 0.0006;
      bird = max(bird, smoothstep(0.0011, 0.0004, abs(q.y)) * smoothstep(0.0038, 0.002, abs(q.x)));
    }
    return mix(c, c * vec3(0.42, 0.48, 0.44), bird * 0.85);
  }

  /** Petals drifting down in the clearing just beyond the leaves, turning as they fall. */
  vec3 petals(vec3 c, vec2 p, float foot, float time) {
    const float CELL = 0.07;
    vec2 q = p + vec2(0.012 * sin(time * 0.31), time * 0.016);
    vec2 id = floor(q / CELL);
    vec2 h = hash22(id + 91.0);
    if (h.x > 0.16) return c;
    vec2 at = (id + 0.3 + 0.4 * hash22(id + 5.0)) * CELL;
    at.x += 0.008 * sin(time * (0.8 + h.y) + h.x * 30.0);
    vec2 o = rot(time * (0.6 + h.y) + h.x * 40.0) * (q - at);
    float size = CELL * (0.06 + 0.05 * h.y);
    float turn = 0.35 + 0.65 * abs(sin(time * (1.1 + h.y) + h.x * 9.0));
    float d = length(o / vec2(size, size * 0.55 * turn)) - 1.0;
    float a = clamp(0.5 - d * size / max(foot, 1e-4), 0.0, 1.0) * min(size / foot, 1.0);
    return mix(c, mix(vec3(1.75, 1.32, 1.0), vec3(1.6, 1.45, 1.15), h.y), a * 0.9);
  }

  vec3 beyond(vec2 v, vec2 vx, vec2 vy, vec2 hit, vec2 hx, vec2 hy, float time) {
    Look far = Look(v, vx, vy);
    vec3 c = readCard(uCard0, far, ${v2(CARDS[0]!.lo[0], CARDS[0]!.lo[1])}, ${v2(CARDS[0]!.hi[0], CARDS[0]!.hi[1])}).rgb;

    // Light falling from the star between the giants, slowly changing.
    vec2 fromStar = v - STAR;
    float rs = length(fromStar);
    float angle = atan(fromStar.y, fromStar.x);
    float rays = smoothstep(0.55, 0.92, vnoise(vec2(angle * 13.0, time * 0.04))) * 0.7;
    #if RICH
    rays += smoothstep(0.65, 0.95, vnoise(vec2(angle * 37.0 + 5.0, time * 0.03))) * 0.45;
    #endif
    rays *= exp(-rs * 1.7) * smoothstep(0.02, 0.12, rs) * (0.25 + 0.75 * smoothstep(0.2, -0.7, fromStar.y / max(rs, 1e-4)));
    vec3 shaft = vec3(1.0, 0.86, 0.56) * rays;
    c += shaft * 0.3;

    Look giants = onCard(v, vx, vy, hit, hx, hy, ${f(CARDS[1]!.depth)});
    vec4 g = silhouette(readCard(uCard1, giants, ${v2(CARDS[1]!.lo[0], CARDS[1]!.lo[1])}, ${v2(CARDS[1]!.hi[0], CARDS[1]!.hi[1])}), giants, uCardTexels.x);
    c = mix(c, g.rgb, g.a);
    c += shaft * 0.1;
    float gFoot = length(abs(giants.gx) + abs(giants.gy));
    c = fall(c, giants.p, gFoot, -0.105, 0.352, 0.03, 0.0016, time);
    c = fall(c, giants.p, gFoot, 0.125, 0.43, 0.05, 0.0015, time + 3.0);
    c = fall(c, giants.p, gFoot, -0.05, 0.09, -0.03, 0.0009, time + 7.0);
    #if RICH
    c = flock(c, v + hit / 1800.0, time);
    #endif

    // Mist drifting along the valley between the giants and the grove.
    vec2 m = v + hit / 1500.0;
    float band = smoothstep(HZ - 0.08, HZ + 0.0, m.y) * smoothstep(HZ + 0.15, HZ + 0.015, m.y);
    float drift = MIST(vec2(m.x * 5.0 + time * 0.006, m.y * 26.0));
    c = mix(c, vec3(1.3, 1.24, 0.95), band * (0.15 + 0.5 * drift) * 0.45);
    c += shaft * 0.06;

    Look grove = onCard(v, vx, vy, hit, hx, hy, ${f(CARDS[2]!.depth)});
    vec4 gr = silhouette(readCard(uCard2, grove, ${v2(CARDS[2]!.lo[0], CARDS[2]!.lo[1])}, ${v2(CARDS[2]!.hi[0], CARDS[2]!.hi[1])}), grove, uCardTexels.y);
    c = mix(c, gr.rgb, gr.a);
    float grFoot = length(abs(grove.gx) + abs(grove.gy));
    c = fall(c, grove.p, grFoot, -0.124, 0.045, -0.05, 0.0011, time + 1.0);
    c = fall(c, grove.p, grFoot, 0.134, 0.048, -0.045, 0.001, time + 5.0);
    // The lantern in its pod: one warm point, to say how big everything else is.
    float lamp = length(grove.p - vec2(-0.147, 0.042));
    float flicker = 0.9 + 0.1 * sin(time * 2.3) * sin(time * 3.7 + 1.0);
    c += vec3(3.2, 1.9, 0.75) * flicker * (smoothstep(max(grFoot, 0.0016), 0.0, lamp) * 1.4 + exp(-lamp / 0.006) * 0.25);

    // Morning mist lying on the treetops.
    vec2 low = v + hit / 600.0;
    float lying = smoothstep(HZ - 0.16, HZ - 0.06, low.y) * smoothstep(HZ + 0.02, HZ - 0.04, low.y);
    float wisps = MIST(vec2(low.x * 7.0 - time * 0.009, low.y * 30.0 + 4.0));
    c = mix(c, vec3(1.2, 1.18, 0.92), lying * (0.15 + 0.55 * wisps) * 0.55);

    Look near = onCard(v, vx, vy, hit, hx, hy, ${f(CARDS[3]!.depth)});
    vec4 n = silhouette(readCard(uCard3, near, ${v2(CARDS[3]!.lo[0], CARDS[3]!.lo[1])}, ${v2(CARDS[3]!.hi[0], CARDS[3]!.hi[1])}), near, uCardTexels.z);
    c = mix(c, n.rgb, n.a);

    #if RICH
    Look drift2 = onCard(v, vx, vy, hit, hx, hy, 60.0);
    c = petals(c, drift2.p, length(abs(drift2.gx) + abs(drift2.gy)), time);
    #endif

    Look frame = onCard(v, vx, vy, hit, hx, hy, ${f(CARDS[4]!.depth)});
    vec4 fr = silhouette(readCard(uCard4, frame, ${v2(CARDS[4]!.lo[0], CARDS[4]!.lo[1])}, ${v2(CARDS[4]!.hi[0], CARDS[4]!.hi[1])}), frame, uCardTexels.w);
    c = mix(c, fr.rgb, fr.a);

    // The star's glare veils everything near it, the near leaves least.
    float breathe = 1.0 + 0.04 * sin(time * 0.4);
    c += vec3(1.0, 0.84, 0.52) * (exp(-rs * 24.0) * 1.1 + exp(-rs * 6.0) * 0.08 * (1.0 - n.a)) * breathe * (1.0 - 0.8 * fr.a);
    return c;
  }
`;

export interface Beyond {
  readonly glsl: string;
  readonly uniforms: Record<string, { value: unknown }>;
  dispose(): void;
}

/** Paints the next realm for the gate and returns what a shader needs to show it. */
export function createBeyond(renderer: WebGLRenderer, profile: Profile): Beyond {
  const targets = bake(renderer, profile);
  const texelsPerUnit = (i: number) => targets[i]!.width / (CARDS[i]!.hi[0] - CARDS[i]!.lo[0]);
  const uniforms: Record<string, { value: unknown }> = {
    uCardTexels: { value: new Vector4(texelsPerUnit(1), texelsPerUnit(2), texelsPerUnit(3), texelsPerUnit(4)) },
  };
  targets.forEach((t, i) => (uniforms[`uCard${i}`] = { value: t.texture as Texture }));
  return {
    glsl: LIVE_GLSL,
    uniforms,
    dispose: () => targets.forEach((t) => t.dispose()),
  };
}
