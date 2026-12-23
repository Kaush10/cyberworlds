/**
 * The one model of light and air that the sky, the structures, the water, the volume and the reflection all share.
 * Haze is a closed-form integral through two exponential layers, so a far wall and the horizon sky behind it reach
 * the same colour: the sky IS the haze at infinite distance.
 */
export const AIR = /* glsl */ `
#ifndef AIR_GLSL
#define AIR_GLSL
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec4 uSunPos;      // xyz, w = 1 when the sun is a point inside the world
uniform float uSunSize;
uniform float uSunDisc;
uniform int uSunMode;      // 0 disc, 1 eclipse, 2 ember, 3 none
uniform vec3 uAmb;
uniform vec3 uGround;
uniform vec3 uSpace;
uniform float uStars;
uniform vec3 uStarless;
uniform vec3 uB0; uniform float uH0; uniform vec3 uA0; uniform float uG0;
uniform vec3 uB1; uniform float uH1; uniform vec3 uA1;
uniform vec4 uDeck;        // altitude, coverage, size, speed
uniform vec3 uDeckAlb;
uniform vec3 uDeckGlow;
uniform float uFlash;
uniform float uGrime;
uniform float uTime;
uniform sampler2D uNoise2;
uniform sampler2D uShadow;
uniform mat4 uShadowMat;
uniform float uShadowOn;
uniform float uShadowTexel;
uniform float uShadowBias;
uniform sampler2D uPano;
uniform vec4 uPanoInfo;    // sun column, sun azimuth, row of the horizon (share from the top), gain
uniform vec4 uPanoTint;    // colour it is multiplied by, and how far it is greyed first
uniform float uPanoOn;
uniform float uPanoW;
uniform float uSunDraw;

const float PI = 3.14159265;

float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }

float noise2(vec2 p) { return texture(uNoise2, p * 0.125).r; }
float fbm2(vec2 p) { return noise2(p) * 0.5 + noise2(p * 2.03 + 0.17) * 0.27 + noise2(p * 4.11 + 0.41) * 0.15 + noise2(p * 8.3 + 0.7) * 0.08; }

float hg(float mu, float g) { float g2 = g * g; return (1.0 - g2) / pow(max(1.0 + g2 - 2.0 * g * mu, 1e-4), 1.5); }
float rayleigh(float mu) { return 0.75 * (1.0 + mu * mu); }

/** Direction to the sun as seen from p. */
vec3 sunFrom(vec3 p) { return uSunPos.w > 0.5 ? normalize(uSunPos.xyz - p) : uSunDir; }

/** Radiance of the stored sky along d. The panorama is turned so its sun stands at the world's sun azimuth. */
vec3 panoAt(vec3 d, float lod) {
  float u = fract(uPanoInfo.x + (atan(d.z, d.x) - uPanoInfo.y) * 0.15915494);
  float el = asin(clamp(d.y, -1.0, 1.0));
  float v = clamp((1.5707963 - el) / 1.5707963 * uPanoInfo.z, 0.0, 0.999);
  vec3 y = pow(textureLod(uPano, vec2(u, 1.0 - v), lod).rgb, vec3(2.2));
  vec3 c = y / max(1.0 - y, 2e-3) * uPanoInfo.w;
  return mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), uPanoTint.w) * uPanoTint.rgb;
}

/** The colour the air turns things toward, looking along dir: the stored sky just above the horizon, blurred. */
vec3 panoHaze(vec3 dir) {
  return panoAt(normalize(vec3(dir.x, clamp(dir.y, 0.03, 0.35), dir.z)), 6.0);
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

/** Transmittance and in-scattered light along a straight segment of air. */
void hazeSeg(vec3 a, vec3 dir, float t, out vec3 T, out vec3 I) {
  vec3 od0 = uB0 * odLayer(a.y, dir.y, t, uH0);
  vec3 od1 = uB1 * odLayer(a.y, dir.y, t, uH1);
  vec3 od = od0 + od1;
  T = exp(-od);
  float mu = dot(dir, sunFrom(a));
  vec3 S0 = uA0 * (uAmb + uSunCol * hg(mu, uG0) * 0.0796 + uFlash * vec3(0.5, 0.55, 0.7));
  vec3 S1 = uA1 * (uAmb + uSunCol * rayleigh(mu) * 0.0796);
  I = (od0 * S0 + od1 * S1) / max(od, vec3(1e-7)) * (1.0 - T);
  if (uPanoOn > 0.5) I = (panoHaze(dir) + uFlash * vec3(0.5, 0.55, 0.7)) * (1.0 - T);
}

vec3 hazeTo(vec3 col, vec3 from, vec3 to) {
  vec3 d = to - from;
  float t = length(d);
  if (t < 1e-3) return col;
  vec3 T, I;
  hazeSeg(from, d / t, t, T, I);
  return col * T + I;
}

/** Sun visibility from the static shadow map of the structure. 1 outside it. */
float shadowVis(vec3 p) {
  if (uShadowOn < 0.5) return 1.0;
  vec4 s = uShadowMat * vec4(p, 1.0);
  vec3 c = s.xyz / s.w;
  if (c.x <= 0.0 || c.x >= 1.0 || c.y <= 0.0 || c.y >= 1.0 || c.z >= 1.0) return 1.0;
  vec2 f = c.xy / uShadowTexel - 0.5;
  vec2 i = floor(f);
  vec2 w = f - i;
  vec2 b = (i + 0.5) * uShadowTexel;
  float z = c.z - uShadowBias;
  float s00 = step(z, texture(uShadow, b).r);
  float s10 = step(z, texture(uShadow, b + vec2(uShadowTexel, 0.0)).r);
  float s01 = step(z, texture(uShadow, b + vec2(0.0, uShadowTexel)).r);
  float s11 = step(z, texture(uShadow, b + vec2(uShadowTexel)).r);
  return mix(mix(s00, s10, w.x), mix(s01, s11, w.x), w.y);
}

vec3 starField(vec3 d, float px) {
  vec3 col = vec3(0.0);
  for (int l = 0; l < 2; l++) {
    float n = l == 0 ? 180.0 : 420.0;
    vec3 p = d * n;
    vec3 c = floor(p);
    float h = hash13(c + float(l) * 17.0);
    if (h > 0.93) {
      vec3 sp = c + vec3(hash13(c + 1.7), hash13(c + 3.1), hash13(c + 5.3));
      float dist = length(p - sp) / n;
      float b = pow(hash13(c + 9.1), 6.0) * (l == 0 ? 3.0 : 1.2);
      float r = max(px * 0.7, 1e-5);
      float tw = 0.85 + 0.15 * sin(uTime * (1.0 + 3.0 * h) + h * 40.0);
      vec3 tint = mix(vec3(1.0, 0.85, 0.7), vec3(0.75, 0.85, 1.0), hash13(c + 2.2));
      col += tint * b * tw * exp(-dist * dist / (r * r)) * 0.5;
    }
  }
  return col;
}

float starMask(vec3 d) {
  if (dot(uStarless, uStarless) < 1e-4) return 1.0;
  vec3 n = normalize(uStarless);
  float edge = dot(d, n) + (fbm2(d.xz * 0.6 + d.y * 0.3) - 0.5) * 0.12;
  return smoothstep(0.03, -0.06, edge);
}

/** Radiance arriving along dir at eye height cam.y. px is the angular size of a pixel. */
vec3 skyRadiance(vec3 dir, vec3 cam, float px, bool sunDisc) {
  vec3 T, I;
  float up = max(dir.y, 0.0);
  hazeSeg(cam, normalize(vec3(dir.x, up, dir.z)), 1.6e5, T, I);
  vec3 bg = uSpace + starField(dir, px) * uStars * starMask(dir) * smoothstep(-0.02, 0.06, dir.y);
  vec3 sd = sunFrom(cam);
  float mu = dot(dir, sd);
  float ang = acos(clamp(mu, -1.0, 1.0));
  float r = uSunSize;
  if (uSunMode == 0 && sunDisc && uSunDraw > 0.5) {
    float limb = 1.0 - 0.6 * (1.0 - sqrt(max(1.0 - (ang / r) * (ang / r), 0.0)));
    bg += uSunCol * uSunDisc * smoothstep(r + px, r - px, ang) * limb;
  } else if (uSunMode == 1) {
    // The plated sphere hangs dead in front of the old sun: a black disc, a thin white ring, faint streamers.
    float around = atan(dot(dir, normalize(cross(sd, vec3(0.0, 1.0, 0.0)))), dot(dir, normalize(cross(cross(sd, vec3(0.0, 1.0, 0.0)), sd))));
    float x = max(ang - r, 0.0) / r;
    float streak = 0.55 + 0.45 * noise2(vec2(around * 1.7, 0.31)) * noise2(vec2(around * 5.3, 0.77));
    vec3 corona = vec3(1.0, 0.97, 0.92) * (60.0 * exp(-x / 0.025) + 6.0 * streak * exp(-x / 0.35) + 0.6 * exp(-x / 2.0));
    float disc = smoothstep(r - px, r + px, ang);
    bg = bg * disc + corona * disc;
  } else if (uSunMode == 2) {
    float x = ang / r;
    bg += uSunCol * uSunDisc * (smoothstep(1.0 + px / r, 1.0 - px / r, x) * (0.75 + 0.25 * sqrt(max(1.0 - x * x, 0.0))) + 0.12 * exp(-(x - 1.0) * 1.2) * step(1.0, x));
  }
  vec3 col = bg * T + I;
  if (uPanoOn > 0.5) {
    float lod = clamp(log2(px * uPanoW * 0.15915494), 0.0, 8.0);
    col = panoAt(vec3(dir.x, max(dir.y, 0.0), dir.z), lod) + (bg - uSpace) * smoothstep(0.0, 0.05, dir.y);
  }
  if (uDeck.y > 0.0 && dir.y > 0.0 && cam.y < uDeck.x) {
    float t = (uDeck.x - cam.y) / dir.y;
    vec2 q = (cam.xz + dir.xz * t) / uDeck.z + vec2(1.0, 0.3) * uTime * uDeck.w / uDeck.z;
    float n = fbm2(q) + (fbm2(q * 3.1 + 0.5) - 0.5) * 0.25;
    float cov = smoothstep(1.0 - uDeck.y, 1.0 - uDeck.y + 0.3, n);
    float thick = smoothstep(0.0, 0.6, n - (1.0 - uDeck.y));
    float lit = max(sd.y, 0.0) * 0.4 + 0.25 * hg(mu, 0.6) * (1.0 - thick);
    vec3 c = uDeckAlb * (uAmb * (1.1 - 0.5 * thick) + uSunCol * lit) + uDeckGlow * (0.6 + 0.8 * thick) + uFlash * vec3(0.7, 0.75, 0.9) * (0.4 + thick);
    vec3 Tc, Ic;
    hazeSeg(cam, dir, min(t, 1.6e5), Tc, Ic);
    col = mix(col, c * Tc + Ic, cov * smoothstep(0.0, 0.02, dir.y));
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
vec3 toSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
`;
