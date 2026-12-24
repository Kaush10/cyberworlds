/**
 * The air of World III, as the design has it: everything fades with distance, blue away from the sun and warm toward it.
 * Past thirty kilometres it runs into the stored sky's own horizon, so floor and sky meet with no line. Needs AIR.
 */
export const HAZE = /* glsl */ `
uniform vec3 uCool;
uniform vec3 uWarm;
uniform float uHazeK;      // share lost per metre
vec3 hazeColor(vec3 dir, float t) {
  vec2 h = normalize(dir.xz + 1e-6), s = normalize(uSunDir.xz);
  float g = max(dot(h, s) * length(dir.xz), 0.0);
  g *= g;
  vec3 c = mix(uCool, uWarm, g * g);
  float far = smoothstep(26000.0, 90000.0, t);
  // Under the horizon it is the sky over it, upside down and ever softer, so the two meet with no edge.
  float under = max(-dir.y, 0.0);
  return far > 0.0 ? mix(c, panoAt(vec3(dir.x, abs(dir.y) * 0.7, dir.z), min(0.5 + under * 60.0, 5.0)), far) : c;
}
// The floor of cloud makes its own light: the air hardly shows before it until the horizon.
vec3 hazeCloud(vec3 col, vec3 dir, float t) { return mix(hazeColor(dir, t), col, exp(-t * uHazeK * 0.18) * (1.0 - smoothstep(42000.0, 125000.0, t))); }
vec3 hazeOver(vec3 col, vec3 dir, float t) { return mix(hazeColor(dir, t), col, exp(-t * uHazeK) * (1.0 - smoothstep(70000.0, 160000.0, t))); }
`;
