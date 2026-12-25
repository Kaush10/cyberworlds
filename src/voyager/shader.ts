import { AIR } from '../render/optics';
import { REACH } from './light';

/**
 * The Voyager's surface: pearl ceramic under a clear glaze, lit by the picture of the world round it (light.ts), by
 * the sun, and by its own slit. Its history is drawn on it: pieces gone from its rims, the glaze worn through on the edges that meet the air
 * first, pits, a scorch that burnt the glaze in rings of colour, one long crack held by three dark staples, and the
 * lower keel, a plate of black metal that was once part of something else.
 *
 * Every mark is a function of the surface's own coordinates, never of world position, so marks stay on the shell while
 * the plates change shape. VOYAGER_FAR drops what is too small to see; VOYAGER_AIR joins it to a world's air (optics.ts).
 */

/** A world without the shared air still has a sun; it has no haze, no mirror pass and nothing that shades it. */
const OPEN_AIR = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunCol;
const float uReflect = 0.0;
const float uPlane = 0.0;
float shadowVis(vec3 p) { return 1.0; }
vec3 hazeTo(vec3 col, vec3 from, vec3 to) { return col; }
`;

const MOVE = /* glsl */ `
#include <morphtarget_pars_vertex>
attribute float aPart;
uniform mat4 uPart[5];
`;

export const VERTEX = /* glsl */ `
#ifdef VOYAGER_AIR
uniform float uReflect;
uniform float uPlane;
#else
const float uReflect = 0.0;
const float uPlane = 0.0;
#endif
${MOVE}
attribute vec3 color;
attribute vec4 aShell;    // nearness to the lip, then how open to the light it lies on water, in flight and at rest
attribute vec2 aUv;
uniform vec3 uForm;
varying float vPart;
centroid varying float vLip;
varying float vOpen;
centroid varying vec3 vLocal;      // in the part's own space
centroid varying vec3 vBody;       // in the body's, where the slit shines
centroid varying vec3 vBodyN;
centroid varying vec3 vP;          // in the world, the right way up even in a mirror
centroid varying vec3 vN;
centroid varying vec3 vSeen;       // where it is drawn, which a mirror turns over
centroid varying vec2 vVoyUv;
void main() {
  // The two tangents mix as the places do, and the normal is square to both (tangents.ts).
  vec3 acrossIt = normal;
  vec3 alongIt = color;
  #ifdef USE_MORPHTARGETS
  for (int i = 0; i < MORPHTARGETS_COUNT; i++) {
    acrossIt += getMorph(gl_VertexID, i, 1).xyz * morphTargetInfluences[i];
    alongIt += getMorph(gl_VertexID, i, 2).xyz * morphTargetInfluences[i];
  }
  #endif
  vec3 transformed = position;
  #include <morphtarget_vertex>
  mat4 part = uPart[int(aPart + 0.5)];
  vLocal = transformed;
  vec4 body = part * vec4(transformed, 1.0);
  vBody = body.xyz;
  vBodyN = mat3(part) * normalize(cross(acrossIt, alongIt));
  vec4 w = modelMatrix * body;
  vSeen = vP = w.xyz;
  vN = normalize(mat3(modelMatrix) * vBodyN);
  if (uReflect > 0.5) { vP.y = 2.0 * uPlane - vP.y; vN.y = -vN.y; }
  vPart = aPart;
  vLip = aShell.x;
  vOpen = dot(aShell.yzw, uForm);
  vVoyUv = vec2(aUv.x, 1.0 - aUv.y);  // glTF stores v flipped from Blender
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** The shell's shadow map: how far toward the sun its nearest plate lies, 0 where there is none. */
export const SHADE_VERTEX = /* glsl */ `
${MOVE}
varying float vToward;
void main() {
  vec3 transformed = position;
  #include <morphtarget_vertex>
  gl_Position = projectionMatrix * modelViewMatrix * uPart[int(aPart + 0.5)] * vec4(transformed, 1.0);
  vToward = ${(2 * REACH).toFixed(1)} + (modelViewMatrix * uPart[int(aPart + 0.5)] * vec4(transformed, 1.0)).z;
}
`;
export const SHADE_FRAGMENT = 'varying float vToward; void main() { gl_FragColor = vec4(vToward, 0.0, 0.0, 1.0); }';

const TOOLS = /* glsl */ `
uniform samplerCube uWorld;    // the world round it
uniform sampler2D uShade;      // its own shadow
uniform mat4 uShadeMatrix;
uniform vec3 uShadeAt;
uniform float uHistory;
uniform vec3 uSlitDir;
uniform vec3 uSlitAxis;
uniform vec2 uSlitSize;
uniform float uSlitLight;
uniform vec3 uSlitColor;
uniform vec3 uSlitFrom;        // in the body's space: the slit, and the way it faces
uniform vec3 uSlitWay;
uniform float uSlitLamp;
uniform vec3 uCamCore;
varying float vPart;
centroid varying float vLip;
varying float vOpen;
centroid varying vec3 vLocal;
centroid varying vec3 vBody;
centroid varying vec3 vBodyN;
centroid varying vec3 vP;
centroid varying vec3 vN;
centroid varying vec3 vSeen;
centroid varying vec2 vVoyUv;

// each part's band of the uv atlas, and metres per unit of (u, band)
const vec2 VOY_BAND[5] = vec2[5](vec2(0.94, 1.0), vec2(0.0, 0.34), vec2(0.34, 0.64), vec2(0.64, 0.80), vec2(0.80, 0.94));
const vec2 VOY_SCALE[5] = vec2[5](vec2(3.77, 1.885), vec2(6.6, 4.6), vec2(6.0, 3.1), vec2(4.5, 1.9), vec2(4.6, 1.6));

float voyHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float voyNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(voyHash(i), voyHash(i + vec2(1, 0)), u.x), mix(voyHash(i + vec2(0, 1)), voyHash(i + vec2(1, 1)), u.x), u.y);
}
float voyFbm(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    s += a * voyNoise(p);
    p = p * 2.03 + 17.1;
    a *= 0.5;
  }
  return s;
}
// world i (1 to 6) leaves its mark over its sixth of the journey
float voyWorld(float i) { return smoothstep((i - 1.0) / 6.0, i / 6.0, uHistory); }

float voyCapsule(vec2 q, float halfWidth, float halfLength) {
  return length(vec2(q.x, max(abs(q.y) - (halfLength - halfWidth), 0.0))) - halfWidth;
}
/** A line of half width w at distance d, never thinner than the pixel but fainter as it should be. */
float voyLine(float d, float w, float px) {
  float r = max(w, px * 0.6);
  return (1.0 - smoothstep(r - px * 0.5, r + px * 0.5, d)) * min(w / r * 1.4, 1.0);
}

/** Where a crack that starts at x = 0 on a lip has wandered to, s metres in from it. */
float voyWander(float s, float seed) {
  return (voyFbm(vec2(s * 3.1, seed)) - 0.5) * 0.5 + (voyNoise(vec2(s * 21.0, seed + 3.0)) - 0.5) * 0.05;
}
/** A crack w metres wide where it starts at a lip, closing to nothing at reach, with one branch. */
float voyCrack(float x, float s, float slant, float reach, float w, float seed, float px) {
  float main = voyLine(abs(x - slant * s - voyWander(s, seed)) * 0.87, w * (1.0 - s / reach), px) * (1.0 - smoothstep(reach * 0.85, reach, s));
  float t = s - reach * 0.38;
  float fork = voyLine(abs(x - slant * s - voyWander(reach * 0.38, seed) + t * 1.3 - voyWander(t, seed + 9.0) + voyWander(0.0, seed + 9.0)) * 0.6, w * 0.45, px) * step(0.0, t) * (1.0 - smoothstep(reach * 0.2, reach * 0.34, t));
  return max(main, fork);
}
/** A mark someone in the fourth world stencilled on it: a broken ring and three strokes, r metres in radius. */
float voyGlyph(vec2 p, float r, float px) {
  float a = atan(p.y, p.x);
  float d = abs(length(p) - r) + (1.0 - step(0.09, abs(fract(a * 0.6366 + 0.3) - 0.5))) * r;
  d = min(d, length(vec2(p.x, max(abs(abs(p.y) - r * 0.68) - r * 0.44, 0.0))));
  d = min(d, length(vec2(max(abs(p.x) - r * 0.5, 0.0), p.y + r * 0.4)));
  return 1.0 - smoothstep(r * 0.09 - px, r * 0.09 + px, d);
}

/** Pits: in each cell of a grid one small chipped hole or none. x how deep in one, y its bright downwind rim. */
vec2 voyPits(vec2 p, float cell, float share, float px) {
  vec2 c = floor(p / cell);
  if (voyHash(c + 3.7) > share) return vec2(0.0);
  vec2 o = 0.3 + 0.4 * vec2(voyHash(c + 9.1), voyHash(c + 21.3));
  float r = cell * mix(0.05, 0.2, pow(voyHash(c + 31.7), 3.0));
  vec2 d = p - (c + o) * cell;
  float a = atan(d.y, d.x) + 6.28 * voyHash(c + 5.0);
  float l = length(d) * (1.0 + 0.22 * sin(a * 3.0) + 0.14 * sin(a * 5.0 + 1.0));
  float seen = min(r * r / (px * px) * 2.0, 1.0);
  return vec2(1.0 - smoothstep(r - px, r + px, l), (1.0 - smoothstep(r * 0.25, r * 0.5 + px, abs(l - r * 1.2))) * smoothstep(-0.2, 0.9, dot(d / max(l, 1e-5), vec2(0.8, 0.6)))) * seen;
}

/** Light from the world on a face turned to n, as the mean radiance it sees. */
vec3 voySkyOn(vec3 n) {
  vec3 a = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 b = cross(n, a);
  vec3 s = textureLod(uWorld, n, 4.6).rgb * 0.36;
  s += (textureLod(uWorld, n + a, 4.6).rgb + textureLod(uWorld, n - a, 4.6).rgb + textureLod(uWorld, n + b, 4.6).rgb + textureLod(uWorld, n - b, 4.6).rgb) * 0.16;
  return s;
}

/** The sun past its own plates, softened as far as the sun is wide. */
float voyOwnShade(vec3 p, vec3 n) {
  vec3 q = (uShadeMatrix * vec4(p + n * 0.05, 1.0)).xyz;
  vec2 uv = q.xy * 0.5 + 0.5;
  float toward = ${REACH.toFixed(1)} + dot(p + n * 0.05 - uShadeAt, uSunDir) + 0.06;
  float s = 0.0;
  for (int i = 0; i < 9; i++) {
    vec2 o = (vec2(float(i % 3), float(i / 3)) - 1.0) * 0.0032;
    s += step(texture(uShade, uv + o).r, toward);
  }
  return s / 9.0;
}
`;

const SURFACE = /* glsl */ `
  int vp = int(vPart + 0.5);
  vec2 band = VOY_BAND[vp];
  vec2 size = VOY_SCALE[vp];
  float vv = (vVoyUv.y - band.x) / (band.y - band.x);
  float uu = vVoyUv.x;
  float outer = vp == 0 ? 1.0 : step(vv, 0.5);
  float across = vp == 0 ? 0.5 : (vv < 0.5 ? vv * 2.0 : 2.0 - vv * 2.0);
  vec2 metric = vec2(uu * size.x, vv * size.y);
  float lip = vLip;
  float s = across * size.y * 0.5;      // metres across the plate from one lip, and to the other
  float s1 = (1.0 - across) * size.y * 0.5;
  // A piece is gone from the long blade's rim, and a smaller one from the crescent's: the sky shows through.
  if (vp == 1 || vp == 2) {
    vec2 q = vp == 2 ? vec2(metric.x - 4.75, s1) : vec2(metric.x - 5.35, s);
    float r = vp == 2 ? 0.21 : 0.12;
    float a = atan(q.y, q.x);
    if (length(q * vec2(0.62, 1.0)) < r * (1.0 + 0.2 * sin(a * 3.0 + 1.0) + 0.13 * sin(a * 7.0))) discard;
  }
  float isMetal = vp == 4 ? 1.0 : 0.0;
  float isPlate = vp == 0 ? 0.0 : 1.0;
  float px = max(length(fwidth(metric)) * 0.7, 1e-5);
  vec3 base = mix(vec3(0.86, 0.845, 0.81), vec3(0.075, 0.078, 0.088), isMetal);
  float rough = mix(0.34, 0.30, isMetal);
  float glaze = 1.0 - isMetal;
  float crack = 0.0;
  vec3 n0 = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);

  // Worn edges: where the air and the water meet a plate first, the glaze is gone and the biscuit under it shows.
  // The edge wanders, and it is widest toward the tip, which moves fastest.
  float edge = vp == 1 ? 1.0 - across : vp == 2 ? across : min(across, 1.0 - across) * 1.6;
  float edgeM = edge * size.y * 0.5;
  float wander = voyFbm(vec2(metric.x * 2.6, float(vp) * 7.0));
  float wearWide = (0.035 + 0.26 * smoothstep(0.3, 0.75, wander) * smoothstep(0.1, 0.8, uu)) * isPlate;
  float wear = 1.0 - smoothstep(wearWide * 0.6, wearWide + 0.02, edgeM + (voyNoise(metric * 30.0) - 0.5) * 0.05);
  float rubbed = (1.0 - smoothstep(wearWide, wearWide * 2.5 + 0.12, edgeM)) * isPlate;

  // The scorch, on the port petal's back: one long burn, dark at its heart, ringed where the heat turned the glaze.
  float burn = 0.0;
  if (vp == 1) {
    vec2 q = (metric - vec2(0.60, 0.20) * size) * vec2(0.62, 1.0);
    q.y += 0.12 * sin(metric.x * 1.7);
    float r = length(q) + (voyFbm(metric * vec2(2.2, 5.0)) - 0.5) * 0.42;
    burn = (1.0 - smoothstep(0.02, 0.75, r)) * outer;
  }

#ifndef VOYAGER_FAR
  float drift = voyFbm(metric * 1.3) - 0.5;
  base *= 1.0 + drift * 0.07 * glaze;
  rough += drift * 0.08;
  // Dust and old water have dulled it in runs toward the root.
  float runs = smoothstep(0.5, 0.8, voyFbm(vec2(metric.x * 0.9, metric.y * 7.0)));
  base *= mix(vec3(1.0), vec3(0.86, 0.84, 0.80), runs * 0.6 * glaze * isPlate);
  float dents = voyFbm(metric * 9.0) - 0.5;
  base *= 1.0 + isMetal * dents * 0.9;
  rough += isMetal * dents * 0.35;

  // Pits, thickest toward the edges that lead.
  float hail = isPlate * glaze * (0.06 + 0.94 * rubbed * rubbed) + (1.0 - isPlate) * 0.05;
  vec2 pits = voyPits(metric, 0.045, hail * 0.8, px) + voyPits(metric + 5.3, 0.16, hail * 0.4, px);

  if (vp == 1) {
    // The long crack: in from the trailing lip, across the scorch, and the three staples that hold it.
    float x = metric.x - 0.47 * size.x;
    crack = voyCrack(x, s, 0.55, 1.6, 0.007, 2.0, px);
    float staple = 0.0;
    for (int i = 0; i < 3; i++) {
      float si = 0.34 + 0.36 * float(i);
      vec2 q = vec2(x - 0.55 * si - voyWander(si, 2.0), vv < 0.5 ? s - si : si - s);
      q = vec2(q.x * 0.88 - q.y * 0.47 * (vv < 0.5 ? 1.0 : -1.0), q.y + q.x * 0.47 * (vv < 0.5 ? 1.0 : -1.0));
      float bar = max(abs(q.x) - 0.13, abs(q.y) - 0.017);
      float foot = length(vec2(abs(q.x) - 0.13, q.y)) - 0.034;
      staple = max(staple, 1.0 - smoothstep(-px, px, min(bar, foot)));
    }
    crack *= 1.0 - staple;
    base = mix(base, vec3(0.05, 0.05, 0.055), staple);
    rough = mix(rough, 0.38, staple);
    glaze *= 1.0 - staple;
  } else if (vp == 2) {
    crack = max(voyCrack(metric.x - 4.62, s1, -0.9, 1.25, 0.006, 11.0, px), voyCrack(metric.x - 1.9, s, 0.7, 0.8, 0.004, 5.0, px));
  } else if (vp == 0) {
    crack = voyCrack(metric.x - 0.55, metric.y - 0.95, 0.4, 0.75, 0.004, 7.0, px) * step(0.95, metric.y);
  } else if (vp == 4) {
    // Holes for bolts it no longer has, and a rib rolled in it by whoever made it for something else.
    float along = metric.x / 0.42;
    vec2 q = vec2((fract(along) - 0.5) * 0.42, (across - 0.5) * size.y * 0.5 - 0.10);
    float hole = 1.0 - smoothstep(0.026 - px, 0.026 + px, length(q));
    float ring = 1.0 - smoothstep(0.010, 0.012 + px, abs(length(q) - 0.036));
    base = mix(base, vec3(0.30, 0.20, 0.13), ring * 0.8);
    base = mix(base, vec3(0.004), hole);
    float bead = abs((across - 0.5) * size.y * 0.5 + 0.12);
    base *= 1.0 + 1.2 * voyLine(abs(bead - 0.02), 0.006, px) - 0.6 * voyLine(bead, 0.012, px);
  }
  crack = clamp(crack, 0.0, 1.0);
#else
  vec2 pits = vec2(0.0);
#endif

  // Burnt glaze: straw, then rose, then blue, then soot where it was hottest.
  vec3 heat = mix(vec3(1.0), vec3(1.0, 0.86, 0.60), smoothstep(0.02, 0.22, burn));
  heat = mix(heat, vec3(0.78, 0.52, 0.46), smoothstep(0.16, 0.36, burn));
  heat = mix(heat, vec3(0.36, 0.40, 0.52), smoothstep(0.32, 0.52, burn));
  heat = mix(heat, vec3(0.075, 0.062, 0.058), smoothstep(0.46, 0.78, burn));
  base *= mix(vec3(1.0), heat, glaze);
  rough = mix(rough, 0.6, smoothstep(0.45, 0.8, burn));

  vec3 biscuit = mix(vec3(0.33, 0.245, 0.175), vec3(0.60, 0.40, 0.24), isMetal) * (0.75 + 0.5 * voyNoise(metric * 14.0));
  base = mix(base, biscuit, wear * mix(0.8, 0.9, isMetal));
  rough = mix(rough, mix(0.72, 0.28, isMetal), wear);
  glaze *= 1.0 - 0.85 * wear;
  base = mix(base, vec3(0.24, 0.19, 0.145), pits.x * 0.8);
  rough = mix(rough, 0.8, pits.x);
  if (!gl_FrontFacing) { base = biscuit * 0.7; rough = 0.8; glaze = 0.0; }  // the broken edge, seen from inside
  base = mix(base, base * 0.13, crack);
  glaze *= 1.0 - max(crack, pits.x);

  // the marks of each world
  float h1 = voyWorld(1.0), h2 = voyWorld(2.0), h3 = voyWorld(3.0), h4 = voyWorld(4.0), h5 = voyWorld(5.0), h6 = voyWorld(6.0);
  float glassDust = 0.0;
#ifndef VOYAGER_FAR
  if (uHistory > 0.0) {
    float n1 = voyFbm(metric * 3.0);
    float n2 = voyFbm(metric * 11.0 + 7.0);
    glassDust = h1 * clamp(smoothstep(0.5, 1.0, lip) + crack * 2.0, 0.0, 1.0) * step(0.83, voyNoise(metric * 140.0)) * isPlate;
    float stain = h2 * smoothstep(0.05, 0.45, 0.5 - across) * smoothstep(0.35, 0.75, voyFbm(vec2(metric.x * 4.0, metric.y * 0.7))) * isPlate;
    float dust = h3 * (1.0 - outer) * smoothstep(0.42, 0.78, n1) * (1.0 - isMetal);
    float rust = h4 * clamp(crack * 2.5 + isMetal * smoothstep(0.3, 1.0, lip) * n2 * 1.5 + smoothstep(0.66, 0.82, n2) * 0.3 * (1.0 - outer), 0.0, 1.0);
    float salt = h5 * smoothstep(0.0, 0.32, 0.32 - across + 0.06 * n1) * smoothstep(0.32, 0.6, n2) * isPlate;
    float soot = h6 * clamp(rubbed * 1.2 + lip * 0.25, 0.0, 1.0) * smoothstep(0.3, 0.7, n1);
    float glyph = vp == 2 ? h4 * voyGlyph(metric - vec2(0.56, 0.20) * size, 0.2, px) : 0.0;
    base = mix(base, vec3(0.018, 0.036, 0.024), stain * 0.75);
    base = mix(base, vec3(0.86, 0.85, 0.82), dust * 0.6);
    base = mix(base, vec3(0.28, 0.10, 0.035), rust * 0.7);
    base = mix(base, vec3(0.40, 0.11, 0.06), glyph * 0.8);
    base = mix(base, vec3(0.93, 0.93, 0.90), salt * 0.8);
    base = mix(base, vec3(0.014, 0.013, 0.012), soot * 0.7);
    rough = mix(rough, 0.86, clamp(dust + rust + glyph + salt + soot, 0.0, 1.0));
    rough = mix(rough, 0.06, glassDust);
  }
#else
  base = mix(base, vec3(0.42, 0.38, 0.33), uHistory * 0.25 * isPlate);
#endif

  // the slit: dark glass flush with the sphere, a recess behind it, a filament at the back of the recess
  vec3 slitGlow = vec3(0.0);
  float glass = 0.0;
  if (vp == 0) {
    vec3 C = uSlitDir;
    vec3 E2 = uSlitAxis;
    vec3 E1 = cross(E2, C);
    float facing = step(0.0, dot(vLocal, C));
    vec2 q = vec2(dot(vLocal, E1), dot(vLocal, E2));
    float hw = uSlitSize.x;
    float hl = uSlitSize.y;
    float sd = voyCapsule(q, hw, hl);
    float aa = max(fwidth(sd), 1e-5);
    glass = (1.0 - smoothstep(-aa, aa, sd)) * facing;
    float cut = (1.0 - smoothstep(0.0, 0.004 + aa, abs(sd - 0.004))) * facing;
    base = mix(base, base * 0.25, cut * 0.8);
  #ifndef VOYAGER_FAR
    vec3 rd = normalize(vLocal - uCamCore);
    float depth = 0.026;
    float t = (0.6 - depth - dot(vLocal, C)) / min(dot(rd, C), -0.05);
    vec3 H = vLocal + rd * t;
    vec2 fq = vec2(dot(H, E1), dot(H, E2));
    // the walls of the recess hide its back where the ray would pass outside the opening
    float wall = smoothstep(-0.002, 0.004, voyCapsule(fq, hw, hl));
    float fsd = voyCapsule(fq, hw * 0.4, hl * 0.76);
    float filament = 1.0 - smoothstep(-0.001, 0.0015, fsd);
    float halo = exp(-max(fsd, 0.0) / 0.012);
    slitGlow = uSlitColor * uSlitLight * (filament * 16.0 * (1.0 - wall) + halo * mix(1.5, 0.6, wall)) * glass;
  #else
    slitGlow = uSlitColor * uSlitLight * (9.0 * (1.0 - smoothstep(-aa, aa, voyCapsule(q, hw * 0.45, hl * 0.75))) + 1.2) * glass;
  #endif
    // light spilt on the ceramic round the opening
    slitGlow += uSlitColor * uSlitLight * (0.4 * exp(-max(sd, 0.0) / 0.035) + 0.09 * exp(-max(sd, 0.0) / 0.2)) * facing * (1.0 - glass) * base;
    // and light that comes through the thin ball itself from the lamp inside, so that it is never a black ball
    slitGlow += uSlitColor * uSlitLight * 0.17 * (0.3 + 0.7 * exp(-max(sd, 0.0) / 0.5)) * (1.0 - glass) * (1.0 - crack) * base;
    base = mix(base, vec3(0.005, 0.006, 0.007), glass);
    rough = mix(rough, 0.04, glass);
  }
`;

const LIGHT = /* glsl */ `
  vec3 E = uReflect > 0.5 ? vec3(cameraPosition.x, 2.0 * uPlane - cameraPosition.y, cameraPosition.z) : cameraPosition;
  vec3 v = normalize(E - vP);
  vec3 n = n0;
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  float open = clamp(vOpen, 0.0, 1.0);

  // Where its own plates hide the world it sees them instead, and they are nearly as pale as it is.
  vec3 lit = voySkyOn(n) * open / (1.0 - base * (1.0 - open) * 0.82);
  lit = max(mix(vec3(dot(lit, vec3(0.2126, 0.7152, 0.0722))), lit, 1.18), 0.0);  // pearl keeps the colour of what it stands in
  float sunOn = max(dot(n, uSunDir), 0.0);
  float vis = sunOn > 0.0 || dot(n, uSunDir) > -0.5 ? shadowVis(vP + uSunDir * 3.0) * voyOwnShade(vP, n) : 0.0;
  vec3 sun = uSunCol * vis;
  lit += sun * sunOn / 3.14159;

  // The slit's own light on the insides of the petals and the keels: the way it faces most, a little to every side.
  vec3 l = uSlitFrom - vBody;
  float d2 = dot(l, l);
  l /= sqrt(d2);
  float beam = pow(max(0.5 + 0.5 * dot(-l, uSlitWay), 0.0), 1.6) * isPlate;
  vec3 own = uSlitColor * uSlitLamp * beam * max(dot(normalize(vBodyN), l), 0.0) / (d2 + 0.05);
  lit += own;

  // The ceramic is thin as a cup: light on its far face comes through it warm, most at the lips.
  float thin = glaze * isPlate * (0.30 + 0.70 * lip) * (1.0 - 0.8 * smoothstep(0.4, 0.8, burn)) * (1.0 - 0.9 * crack);
  vec3 through = voySkyOn(-n) * 0.34 + uSunCol * shadowVis(vP + uSunDir * 3.0) * max(-dot(n, uSunDir), 0.0) * 1.3;
  through += uSlitColor * uSlitLamp * beam * 0.10 / (d2 + 0.2);
  vec3 col = base * lit * (1.0 - isMetal * 0.75) + base * through * vec3(1.0, 0.91, 0.80) * thin;

  // The body's own satin, and over it a clear glaze that mirrors sharper. Both are dimmed where plates close them in.
  vec3 r = reflect(-v, n);
  float shut = clamp(pow(ndv + open, exp2(-12.0 * rough - 1.0)) - 1.0 + open, 0.0, 1.0);
  float grazing = pow(1.0 - ndv, 5.0);
  vec3 f0 = mix(vec3(0.045), base * 6.0, isMetal);
  vec3 F = f0 + (max(vec3(1.0 - rough), f0) - f0) * grazing;
  // a breath of pearl: the glaze is a few wavelengths thick, and its colour turns with the angle it is seen at
  vec3 pearl = 1.0 + 0.16 * glaze * cos(6.2832 * (ndv * 1.15 + vec3(0.02, 0.36, 0.68)));
  col += textureLod(uWorld, r, 1.5 + rough * 5.0).rgb * F * shut * pearl;
  float coat = (0.045 + 0.62 * grazing) * glaze;
  col += textureLod(uWorld, r, 0.9).rgb * coat * shut * pearl;
  col += grazing * open * (0.31 * lit + 0.24 * sun * (0.3 + 0.7 * lip) + 0.12 * uSlitColor * uSlitLamp);
  col += base * base * lit * 0.10 * (1.0 - open);
  vec3 h = normalize(v + uSunDir);
  float nh = max(dot(n, h), 0.0);
  float m = rough * rough, m2 = m * m, dn = nh * nh * (m2 - 1.0) + 1.0;
  float mc = 0.0025, dc = nh * nh * (mc - 1.0) + 1.0;
  col += sun * step(0.0, dot(n, uSunDir)) * (F * m2 / (dn * dn) * 0.08 + coat * mc / (dc * dc) * 0.05);
  col += vec3(0.9, 0.95, 1.0) * glassDust * 0.15 + slitGlow + pits.y * lit * 0.25;
`;

export const FRAGMENT = /* glsl */ `
#ifdef VOYAGER_AIR
${AIR}
uniform float uReflect;
uniform float uPlane;
#else
${OPEN_AIR}
#endif
${TOOLS}
void main() {
  if (uReflect > 0.5 && vP.y < uPlane) discard;
${SURFACE}
${LIGHT}
  gl_FragColor = vec4(hazeTo(col, cameraPosition, vSeen), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
