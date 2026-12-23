import { THRESHOLD_GLSL } from './bloom';
import { COC_GLSL } from './focus';
import { LENS_GLSL } from './lens';
import { LUMA_GLSL } from './quad';

/**
 * Everything that happens to one pixel between linear HDR and display: firefly clamp, shafts brought up by
 * depth, energy-conserving bloom, the lens response, exposure, the filmic curve and the grade.
 * Writes sRGB-encoded colour with its perceptual luma in alpha for the edge filter.
 */
export const COMPOSITE = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform sampler2D uShafts;
uniform sampler2D uBloom;
uniform sampler2D uDefocus;
uniform vec2 uClip;
uniform vec3 uSunColor;
uniform float uAwaken;
uniform float uExposure;
uniform float uBloomStrength;
${LUMA_GLSL}
${THRESHOLD_GLSL}
${LENS_GLSL}
${COC_GLSL}

float viewZ(float d) { return uClip.x * uClip.y / (uClip.y - d * (uClip.y - uClip.x)); }

/** A lone pixel far brighter than all four neighbours is a sparkle, not detail: cap its energy. */
vec3 calmFireflies(ivec2 p, ivec2 last) {
  vec3 c = texelFetch(uColor, p, 0).rgb;
  float n = max(
    max(luma(texelFetch(uColor, min(p + ivec2(1, 0), last), 0).rgb), luma(texelFetch(uColor, max(p - ivec2(1, 0), ivec2(0)), 0).rgb)),
    max(luma(texelFetch(uColor, min(p + ivec2(0, 1), last), 0).rgb), luma(texelFetch(uColor, max(p - ivec2(0, 1), ivec2(0)), 0).rgb)));
  float cap = n * 4.0 + 0.5 / uExposure;
  float l = luma(c);
  return l > cap ? c * (cap / l) : c;
}

/** Joint bilateral upsample: of the four nearest low-resolution texels, trust the ones at this pixel's depth. */
float shaftsAt(vec2 uv, float z) {
  vec2 size = vec2(textureSize(uShafts, 0));
  vec2 p = uv * size - 0.5;
  vec2 f = fract(p);
  ivec2 base = ivec2(floor(p));
  ivec2 last = ivec2(size) - 1;
  float sum = 0.0;
  float total = 0.0;
  for (int i = 0; i < 4; i++) {
    ivec2 o = ivec2(i & 1, i >> 1);
    vec2 s = texelFetch(uShafts, clamp(base + o, ivec2(0), last), 0).rg;
    float bilinear = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y);
    float w = (bilinear + 1e-3) / (1e-3 + abs(s.g - z) / z);
    sum += s.r * w;
    total += w;
  }
  return sum / total;
}

const mat3 ACES_IN = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
const mat3 ACES_OUT = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
vec3 rrt(vec3 c) { return (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081); }

/**
 * Fitted ACES per channel drifts hue as it compresses: the low sun goes lemon and the opening of the arch
 * clips to cream. Here the curve is applied to the brightest channel and the ratios kept, so peach stays
 * peach and turquoise stays turquoise; only near white does it hand over to per-channel ACES, whose
 * desaturation then gives highlights a natural path to white.
 */
vec3 filmic(vec3 c) {
  c /= 0.6;
  vec3 perChannel = clamp(ACES_OUT * rrt(ACES_IN * c), 0.0, 1.0);
  float peak = max(c.r, max(c.g, c.b));
  float mapped = clamp(rrt(vec3(peak)).x, 0.0, 1.0);
  return mix(c * (mapped / max(peak, 1e-6)), perChannel, smoothstep(0.5, 1.0, mapped));
}

/** Contrast about middle grey on scene luma alone, before the curve, so hue stays put and highlights roll off instead of clipping. */
vec3 contrast(vec3 c) {
  return c * pow(max(luma(c), 1e-6) / 0.18, mix(0.07, 0.14, uAwaken));
}

vec3 grade(vec3 c, vec2 uv) {
  float l = luma(c);
  // Split tone: cool blue shadows, never mint on the stone, and warm lights. A breath of lift so blacks stay airy.
  c *= mix(vec3(0.955, 0.975, 1.045), vec3(1.0), smoothstep(0.0, 0.45, l));
  c *= mix(vec3(1.0), vec3(1.04, 1.0, 0.94), smoothstep(0.35, 1.0, l));
  c += vec3(0.002, 0.003, 0.004) * (1.0 - l);
  c = mix(vec3(luma(c)), c, mix(0.88, 1.1, uAwaken));
  vec2 q = (uv - 0.5) * vec2(1.0, 0.82);
  c *= 1.0 - 0.25 * smoothstep(0.18, 0.75, dot(q, q) * 2.2);
  // A soft grad over the lowest third: the foreground settles darker than the distance, and the type laid
  // over the bottom of the picture keeps its ground.
  c *= 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.42, uv.y));
  return clamp(c, 0.0, 1.0);
}

vec3 encodeSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 last = textureSize(uColor, 0) - 1;
  vec3 c = calmFireflies(p, last);
  float z = viewZ(texelFetch(uDepth, p, 0).r);
  if (uFocus.y > 0.0) c = mix(c, texture(uDefocus, vUv).rgb, smoothstep(0.75, 2.5, circleOfConfusion(z)));
  #if SHAFTS
  float shaft = shaftsAt(vUv, z);
  // Lit air adds sunlight; shadowed air takes the fog's glow back out without shifting hue, and ever less of it as the
  // shadow deepens, so a tower against the sun carves rays in the sky and never hangs smoke beside itself.
  float taken = luma(uSunColor) * -shaft / max(luma(c), 1e-4);
  c = shaft > 0.0 ? c + uSunColor * shaft : c * (0.7 + 0.3 * exp(-taken / 0.3));
  #endif
  c += uBloomStrength * (texture(uBloom, vUv).rgb - overThreshold(c, uExposure));
  c += lensResponse(vUv, uSunColor);
  vec3 display = encodeSrgb(grade(filmic(contrast(c * uExposure)), vUv));
  gl_FragColor = vec4(display, dot(display, vec3(0.299, 0.587, 0.114)));
}`;
