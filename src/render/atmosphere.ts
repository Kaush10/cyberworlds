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

float airPhase(float mu, float g) {
  float d = 1.0 + g * g - 2.0 * g * mu;
  return (1.0 - g * g) / (12.566371 * d * sqrt(d));
}

/** Clear-sky radiance without the sun's disc or clouds. */
vec3 skyRadiance(vec3 dir) {
  float h = max(dir.y, 0.0);
  vec3 sky = mix(uHorizon, uMid, 1.0 - exp(-h * 5.5));
  sky = mix(sky, uZenith, 1.0 - exp(-h * 1.9));
  float mu = dot(dir, uSunDir);
  // Molecular scattering is a little stronger toward and away from the sun than across from it.
  sky *= 0.9 + 0.14 * mu * mu;
  float away = 0.5 - 0.5 * dot(normalize(dir.xz + 1e-5), normalize(uSunDir.xz));
  // The horizon opposite the sun is cooler and a little darker.
  sky *= mix(vec3(1.0), vec3(0.72, 0.82, 0.98), away * exp(-h * 3.0));
  // A luminous seam where air meets sea: the longest path through haze, warmest under the sun.
  sky += (uHorizon * vec3(0.28, 0.17, 0.06) + uSunColor * 0.02 * (1.0 - away)) * exp(-h * 40.0);
  // Haze scatters forward: a tight halo round the disc and a broad aureole that warms toward peach as it
  // widens, so the edge of the glow keeps its colour instead of thinning to cream.
  vec3 peach = mix(vec3(1.0), vec3(1.0, 0.78, 0.58), smoothstep(0.0, 0.5, 1.0 - mu));
  vec3 glow = uSunColor * (0.04 * airPhase(mu, 0.55) * peach + 0.008 * airPhase(mu, 0.9));
  return sky + glow * (0.6 + 0.4 * exp(-h * 1.5));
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
