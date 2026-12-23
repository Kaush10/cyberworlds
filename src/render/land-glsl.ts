/**
 * GLSL shared by the land, the grass and the flora, so a tuft stands exactly where the ground is painted green.
 * WIND matches the terrain's wind in glass-meridian.ts: dunes, ripples and combed grass all lie the same way.
 */
export const LAND_GLSL = /* glsl */ `
#ifndef CW_LAND
#define CW_LAND
const vec2 WIND = vec2(0.8, 0.6);
uniform float uTime;
uniform float uAwaken;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm3(vec2 p) {
  float a = vnoise(p) * 0.5;
  p = mat2(1.62, 1.18, -1.18, 1.62) * p + 17.3;
  a += vnoise(p) * 0.25;
  p = mat2(1.62, 1.18, -1.18, 1.62) * p + 17.3;
  return (a + vnoise(p) * 0.125) / 0.875;
}

/**
 * Grass cover, 0..1, from the slope-and-paint term the caller already has and the world position.
 * The edge of the meadow wanders with noise so it never follows a contour line.
 */
float meadow(vec3 world, float base) {
  float edge = 1.2 + 1.0 * vnoise(world.xz / 23.0) + 0.45 * vnoise(world.xz / 5.3);
  float patchy = smoothstep(0.14, 0.4, fbm3(world.xz / 31.0 + 4.0));
  return base * smoothstep(edge, edge + 0.9, world.y) * patchy;
}

/** Tussocks: grass gathers in clumps about a metre across with bare ground between. 0..1, high at a clump's heart. */
float tussock(vec2 xz) {
  return smoothstep(0.32, 0.72, vnoise(xz * 0.95) * 0.65 + vnoise(xz * 2.6 + 7.0) * 0.35);
}

/** Cover broken into tussocks toward its edge: deep in a meadow everything grows, out toward the sand only the clumps. */
float tufted(float cover, vec2 xz) {
  return clamp(cover * 1.6 - (1.0 - tussock(xz)) * 1.15 * (1.0 - cover * cover), 0.0, 1.0);
}

/** Slope and paint part of the grass cover: flat enough, not rock or dressed stone, thin on dunes. */
float meadowBase(float up, vec3 paint) {
  return smoothstep(0.8, 0.9, up) * (1.0 - smoothstep(0.15, 0.6, max(max(paint.x, paint.y), paint.z * 0.5)));
}

/** Grass, gold patches and russet bracken, greening and warming as the realm wakes. */
vec3 meadowColor(vec3 world, float wake) {
  vec2 xz = world.xz;
  float tone = vnoise(xz / 9.0);
  vec3 grass = mix(vec3(0.2, 0.24, 0.17), mix(vec3(0.19, 0.29, 0.09), vec3(0.27, 0.3, 0.1), tone), wake) * (0.82 + 0.36 * tone);
  grass = mix(grass, mix(vec3(0.38, 0.36, 0.22), vec3(0.5, 0.41, 0.16), wake), smoothstep(0.55, 0.85, vnoise(xz / 60.0)) * 0.6);
  float bracken = smoothstep(0.62, 0.76, vnoise(xz / 17.0 - 3.0) * 0.7 + vnoise(xz / 6.0) * 0.3) * smoothstep(3.0, 6.0, world.y);
  return mix(grass, mix(vec3(0.24, 0.18, 0.13), vec3(0.4, 0.22, 0.11), wake), bracken);
}

/** Travelling gusts: rolling bands of stronger wind sweeping downwind. 0..1. */
float gust(vec2 xz) {
  float along = dot(xz, WIND);
  float band = sin(along * 0.09 - uTime * 1.7 + vnoise(xz / 40.0) * 4.0);
  return smoothstep(-0.2, 1.0, band) * (0.6 + 0.4 * vnoise(xz / 19.0 + uTime * 0.15));
}
#endif
`;
