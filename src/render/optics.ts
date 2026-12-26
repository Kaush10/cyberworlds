/** For light hung in the pipeline's `aloft`: whether what already stands in the picture hides this point of it. */
export const ALOFT = /* glsl */ `
#ifndef AIR_GLSL
uniform float uReversed;
#endif
uniform highp sampler2D uStands;
bool hidden() {
  float z = texelFetch(uStands, ivec2(gl_FragCoord.xy), 0).r;
  return uReversed > 0.5 ? gl_FragCoord.z < z : gl_FragCoord.z > z;
}
`;

/**
 * The one model of light and air that the sky, the structures, the glass, the water and the volume all share.
 * Haze is a closed-form integral through one exponential layer, so a far wall and the horizon sky behind it reach
 * the same colour: the sky IS the haze at infinite distance.
 */
export const AIR = /* glsl */ `
#ifndef AIR_GLSL
#define AIR_GLSL
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform float uSunSize;
uniform float uSunDisc;
uniform float uSunDraw;
uniform vec3 uHazeDir;     // where the light the haze scatters comes from, and how much: the sun's own, unless a world hides its sun
uniform vec3 uHazeSun;
uniform vec3 uGlint;       // what that light lays on the water as a broad path of glitter; none unless a world hides its sun
uniform float uSunPath;
uniform float uShafts;     // how much of that light the structure's shadow takes out of the air; below 0 the air is dark and the sun lights this much of it where it reaches
uniform vec3 uAmb;
uniform vec3 uGround;
uniform vec3 uB0; uniform float uH0; uniform vec3 uA0; uniform float uG0;
uniform vec3 uGlow0;       // light the haze gives of itself, from a lit city under it
uniform vec3 uB1;          // extinction of an even veil at every height, rain or dust
uniform vec3 uGlow1;       // and its colour
uniform vec4 uCast;        // the way in which the haze is lit from, and how closely it keeps to it
uniform vec3 uToward;      // what the haze is multiplied by that way, and the other way
uniform vec3 uAway;
uniform float uSkyRim;     // sine of the elevation at which the stored sky starts to sink into the two; 0 where it never does
uniform float uTime;
uniform float uReversed;   // 1 where the depth buffer runs from 1 at the eye to 0 far off, which keeps apart what is far
uniform sampler2D uNoise2;
uniform sampler2D uShadow;
uniform mat4 uShadowMat;
uniform float uShadowTexel;
uniform float uShadowBias;
uniform sampler2D uPano;
uniform sampler2D uNextSky;
uniform vec3 uSkyMix;       // how far into the next hour, the gain of its sky, and how far round its sun stands from this one's
uniform vec4 uPanoInfo;    // sun column, sun azimuth, row of the horizon (share from the top), gain
uniform vec4 uPanoTint;    // colour it is multiplied by, and how far it is greyed first
uniform float uPanoW;
uniform vec4 uRoof;        // sine and cosine of the lens's lean, height of its centre in its own plane, its radius

uniform vec3 uLampAt;      // the light the Voyager carries: where it is, the way it faces, its colour times its strength
uniform vec3 uLampWay;
uniform vec3 uLampCol;
uniform vec4 uBody;        // the Voyager's own bulk, which hides some sky from what lies under it: middle, radius

const float PI = 3.14159265;

/** The carried light arriving at p from direction l: most the way it faces, a little to every side. */
vec3 lampAt(vec3 p, out vec3 l) {
  l = uLampAt - p;
  float d2 = dot(l, l);
  l /= sqrt(max(d2, 1e-4));
  return uLampCol * pow(max(0.5 + 0.5 * dot(-l, uLampWay), 0.0), 1.6) / (d2 + 0.05);
}
vec3 lampOn(vec3 p, vec3 n) { vec3 l; vec3 e = lampAt(p, l); return e * max(dot(n, l), 0.0); }
/** The share of the open light its bulk leaves to a face at p. */
float underBody(vec3 p, vec3 n) {
  vec3 c = uBody.xyz - p;
  float d2 = max(dot(c, c), 1e-3);
  return 1.0 - 0.85 * max(dot(n, c) / sqrt(d2) * 0.7 + 0.3, 0.0) * min(uBody.w * uBody.w / d2, 1.0);
}

float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }

/** In whole detail, however far off. It names its level so that it may be read within a branch or a loop, where the card knows no slope. */
float noise2(vec2 p) { return textureLod(uNoise2, p * 0.125, 0.0).r; }
/** The same, for a pixel that covers that much of p. Only reads that name their own detail let the card skip a branch. */
float noiseAt(vec2 p, float width) { return textureLod(uNoise2, p * 0.125, log2(max(width * 0.125 * float(textureSize(uNoise2, 0).x), 1.0))).r; }
float fbm2(vec2 p) { return noise2(p) * 0.5 + noise2(p * 2.03 + 0.17) * 0.27 + noise2(p * 4.11 + 0.41) * 0.15 + noise2(p * 8.3 + 0.7) * 0.08; }

float hg(float mu, float g) { float g2 = g * g; return (1.0 - g2) / pow(max(1.0 + g2 - 2.0 * g * mu, 1e-4), 1.5); }

// Blend the two skies at the sampled level instead of rebuilding the whole panorama and its mipmaps each frame.
vec3 panoLight(sampler2D sky, vec2 uv, float lod) {
  vec3 s = textureLod(sky, uv, lod).rgb;
  float white = max(s.r, max(s.g, s.b));
  if (white > 0.66 && lod < 4.5) s = mix(s, textureLod(sky, uv, 4.5).rgb, smoothstep(0.66, 0.82, white));
  vec3 y = pow(s, vec3(2.2));
  return y / max(1.0 - y, 2e-3);
}

/** Radiance of the stored sky along d. The panorama is turned so its sun stands at the world's sun azimuth. */
vec3 panoAt(vec3 d, float lod) {
  float u = fract(uPanoInfo.x + (atan(d.z, d.x) - uPanoInfo.y) * 0.15915494);
  float el = asin(clamp(d.y, -1.0, 1.0));
  float v = clamp((1.5707963 - el) / 1.5707963 * uPanoInfo.z, 0.0, 0.999);
  vec2 uv = vec2(u, 1.0 - v);
  float k = uSkyMix.y > 0.0 ? uSkyMix.x : 0.0;
  vec3 c = vec3(0.0);
  if (k < 1.0) c = panoLight(uPano, uv, lod) * uPanoInfo.w;
  if (k > 0.0) c = mix(c, panoLight(uNextSky, vec2(fract(u + uSkyMix.z), uv.y), lod) * uSkyMix.y, k);
  return mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), uPanoTint.w) * uPanoTint.rgb;
}

/** Integral of exp(-y/H) along a line from height y0 rising dy per metre, for t metres. */
float odLayer(float y0, float dy, float t, float H) {
  y0 = max(y0, 0.0);
  float a = dy / H;
  float e0 = exp(-y0 / H);
  float at = a * t;
  if (abs(at) < 1e-3) return e0 * t * (1.0 - 0.5 * at);
  return e0 * (1.0 - exp(-at)) / a;
}

/** Air is never one colour all round: warm toward what lights it, and cool on the other side. */
vec3 castOn(vec3 dir) { return mix(uAway, uToward, pow(max(0.5 + 0.5 * dot(dir, uCast.xyz), 0.0), uCast.w)); }

/**
 * Transmittance and in-scattered light along a straight segment of the low sea haze, scattered once: the light from
 * all round, sky above and sea below, and the sun's, thrown forward. The stored sky already holds the high air.
 */
void hazeSeg(vec3 a, vec3 dir, float t, out vec3 T, out vec3 I) {
  vec3 low = uB0 * odLayer(a.y, dir.y, t, uH0);
  vec3 veil = uB1 * t;
  T = exp(-low - veil);
  vec3 lit = uA0 * (0.5 * (uAmb + uGround) + uHazeSun * hg(dot(dir, uHazeDir), uG0) * 0.0796) + uGlow0;
  I = (low * lit + veil * uGlow1) / max(low + veil, vec3(1e-9)) * (1.0 - T) * castOn(dir);
}

/** The stored sky seen from a along dir, through the haze; or, under a veil, sinking into its colour at the horizon. */
vec3 skyThrough(vec3 col, vec3 a, vec3 dir) {
  if (uSkyRim > 0.0) {
    float f = clamp((uSkyRim - dir.y) / (uSkyRim + 0.01), 0.0, 1.0);
    return mix(col, mix(uGlow1, uGlow0, 0.35) * castOn(dir), f * f);
  }
  vec3 T, I;
  hazeSeg(a, dir, 6e4, T, I);
  return col * T + I;
}

vec3 hazeTo(vec3 col, vec3 from, vec3 to) {
  vec3 d = to - from;
  float t = length(d);
  if (t < 1e-3) return col;
  vec3 T, I;
  hazeSeg(from, d / t, t, T, I);
  return col * T + I;
}

/** A stored depth: whether nothing was drawn there, and as the z that the inverse projection takes. */
bool isOpen(float z) { return uReversed > 0.5 ? z <= 0.0 : z >= 1.0; }
float clipZ(float z) { return uReversed > 0.5 ? z : z * 2.0 - 1.0; }

/** 1 where the shadow map of the structure knows the place. */
float inShadowMap(vec3 p) {
  vec4 s = uShadowMat * vec4(p, 1.0);
  vec3 c = s.xyz / s.w;
  vec2 e = abs(c.xy - 0.5);
  return step(max(e.x, e.y), 0.5) * step(0.0, c.z) * step(c.z, 1.0);
}

/** Sun visibility from the shadow map of the structure. 1 outside it. */
float shadowVis(vec3 p) {
  vec4 s = uShadowMat * vec4(p, 1.0);
  vec3 c = s.xyz / s.w;
  if (c.x <= 0.0 || c.x >= 1.0 || c.y <= 0.0 || c.y >= 1.0 || isOpen(c.z)) return 1.0;
  vec2 f = c.xy / uShadowTexel - 0.5;
  vec2 i = floor(f);
  vec2 w = f - i;
  vec2 b = (i + 0.5) * uShadowTexel;
  float way = 1.0 - 2.0 * uReversed;
  float z = c.z * way - uShadowBias;
  float s00 = step(z, way * textureLod(uShadow, b, 0.0).r);
  float s10 = step(z, way * textureLod(uShadow, b + vec2(uShadowTexel, 0.0), 0.0).r);
  float s01 = step(z, way * textureLod(uShadow, b + vec2(0.0, uShadowTexel), 0.0).r);
  float s11 = step(z, way * textureLod(uShadow, b + vec2(uShadowTexel), 0.0).r);
  return mix(mix(s00, s10, w.x), mix(s01, s11, w.x), w.y);
}

/** How much of the sky seen from p about d the lens hides: none in the open, most of it deep under the glass. */
float roofCover(vec3 p, vec3 d) {
  vec3 N = vec3(0.0, uRoof.x, uRoof.y);
  float t = -dot(p, N) / dot(d, N);
  if (!(t > 0.0)) return 0.0;
  float e = uRoof.w - distance(p + d * t, vec3(0.0, uRoof.z * uRoof.y, -uRoof.z * uRoof.x));
  return 0.5 + atan(e, t) * 0.31831;
}

/** Light from the sky seen from p about d: under the lens what the dark green glass lets through, and the low sun
 * given back by the stone it reaches. */
vec3 skyAt(vec3 p, vec3 d) {
  return mix(uAmb, uAmb * vec3(0.06, 0.1, 0.07) + uSunCol * 0.05, roofCover(p, d));
}

/** Radiance arriving along dir. px is the angular size of a pixel. The sun's disc and aureole lie over the stored sky. */
vec3 skyRadiance(vec3 dir, float px, bool sunDisc) {
  float lod = clamp(log2(px * uPanoW * 0.15915494), 0.0, 8.0);
  vec3 col = panoAt(vec3(dir.x, max(dir.y, 0.0), dir.z), lod);
  // The bright end is eased, so the evening round the sun keeps its colour.
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float over = max(l - 0.45, 0.0);
  col *= (min(l, 0.45) + over / (1.0 + over * 0.9)) / max(l, 1e-4);
  float mu = dot(dir, uSunDir);
  float ang = acos(clamp(mu, -1.0, 1.0));
  float r = uSunSize;
  float above = smoothstep(-0.01, 0.01, dir.y);
  col += uSunCol * (exp(-ang / 0.035) * 0.35 + exp(-ang / 0.2) * 0.06) * uSunDraw * above;
  if (sunDisc && uSunDraw > 0.5) {
    float limb = 1.0 - 0.6 * (1.0 - sqrt(max(1.0 - (ang / r) * (ang / r), 0.0)));
    col += uSunCol * uSunDisc * (1.0 - smoothstep(r - px, r + px, ang)) * limb * above;
  }
  return col;
}
#endif
`;

/** Tone and grade: hue-keeping shoulder, split tone, a gentle S that keeps the blacks deep, and dither. */
export const GRADE = /* glsl */ `
vec3 neutral(vec3 color) {
  const float start = 0.76;
  const float desat = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= off;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < start) return color;
  const float d = 1.0 - start;
  float np = 1.0 - d * d / (peak + d - start);
  color *= np / peak;
  float g = 1.0 - 1.0 / (desat * (peak - np) + 1.0);
  return mix(color, vec3(np), g);
}
/** AgX, the film-like curve of the offline renders: colours run to white as they brighten. punch steepens it:
 * at 1.23 it is the offline renders' medium high contrast, to 0.016 rms. */
vec3 agx(vec3 c, float punch) {
  c = mat3(0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956) * c;
  c = mat3(0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859) * max(c, vec3(1e-10));
  c = clamp((log2(c) + 12.47393) / 16.5, 0.0, 1.0);
  c = clamp((c - 0.7) * punch + 0.7, 0.0, 1.0);
  vec3 x2 = c * c, x4 = x2 * x2;
  c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
  c = mat3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405) * c;
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.084);
  c = mat3(1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187) * pow(max(c, 0.0), vec3(2.2));
  return clamp(c, 0.0, 1.0);
}
vec3 toSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
`;
