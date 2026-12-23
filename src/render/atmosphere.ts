import type { Shared } from './contract';

/** Every shader that must agree with the sky includes this chunk and spreads `airUniforms(shared)`. */
export const airUniforms = (s: Shared) => ({
  uSunDir: s.uSunDir,
  uSunColor: s.uSunColor,
  uZenith: s.uZenith,
  uMid: s.uMid,
  uHorizon: s.uHorizon,
  uFog: s.uFog,
  uFogHeight: s.uFogHeight,
});

export const AIR_GLSL = /* glsl */ `
#ifndef CW_AIR
#define CW_AIR
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform float uFog;
uniform float uFogHeight;

/** Clear-sky radiance without the sun's disc or clouds. */
vec3 skyRadiance(vec3 dir) {
  float h = max(dir.y, 0.0);
  vec3 sky = mix(uHorizon, uMid, 1.0 - exp(-h * 5.5));
  sky = mix(sky, uZenith, 1.0 - exp(-h * 1.9));
  float toward = max(dot(dir, uSunDir), 0.0);
  float away = 0.5 - 0.5 * dot(normalize(dir.xz + 1e-5), normalize(uSunDir.xz));
  // The horizon opposite the sun is cooler and a little darker.
  sky *= mix(vec3(1.0), vec3(0.72, 0.82, 0.98), away * exp(-h * 3.0));
  vec3 glow = uSunColor * (0.022 * pow(toward, 5.0) + 0.05 * pow(toward, 28.0) + 0.16 * pow(toward, 220.0));
  return sky + glow * exp(-h * 0.6);
}

/** Aerial perspective through fog that thins exponentially with height. */
vec3 throughAir(vec3 color, vec3 from, vec3 to) {
  vec3 ray = to - from;
  float dist = length(ray);
  vec3 dir = ray / max(dist, 1e-4);
  float drop = ray.y / uFogHeight;
  float column = exp(-max(from.y, 0.0) / uFogHeight) * (abs(drop) > 1e-3 ? (1.0 - exp(-drop)) / drop : 1.0);
  float tau = uFog * dist * clamp(column, 0.0, 4.0);
  // Blue scatters out first, so distance warms what it dims and cools what it adds.
  vec3 clear = exp(-tau * vec3(0.86, 1.0, 1.22));
  vec3 haze = skyRadiance(normalize(vec3(dir.x, max(dir.y, 0.0) * 0.6 + 0.02, dir.z)));
  return color * clear + haze * (1.0 - clear);
}
#endif
`;

/** View-space distance from a sampled depth value of the main camera. */
export const DEPTH_GLSL = /* glsl */ `
#ifndef CW_DEPTH
#define CW_DEPTH
uniform sampler2D uSceneDepth;
uniform vec2 uClip;
float linearDepth(float d) {
  return uClip.x * uClip.y / (uClip.y - d * (uClip.y - uClip.x));
}
float sceneDepth(vec2 uv) {
  return linearDepth(texture(uSceneDepth, uv).r);
}
#endif
`;
