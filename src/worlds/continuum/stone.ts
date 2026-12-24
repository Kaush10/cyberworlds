import { DoubleSide, ShaderMaterial } from 'three';
import { PLACE, REALM, type Realm, SURFACE } from './air';
import { WEATHER } from './ground';

/** Bare rock that no map was made for, weathered from its sides; dark and weeded to where the sea reaches. */
export const stone = (realm: Realm, tide: number) =>
  new ShaderMaterial({
    uniforms: { ...realm, uTide: { value: tide } },
    side: DoubleSide,
    vertexShader: `${PLACE}\nvarying vec3 vN;\nvoid main() { vN = normal; place(position); }`,
    fragmentShader: /* glsl */ `
${REALM}
${SURFACE}
${WEATHER}
uniform float uTide;
varying vec3 vN;
void main() {
  drown();
  vec3 p = vP;
  vec3 n0 = normalize(vN);
  if (dot(n0, toEye()) < 0.0) n0 = -n0;
  vec3 w = sides(n0);
  vec4 a = grainAt(p, w, 1.0 / 31.0), b = grainAt(p.zyx, w.zyx, 1.0 / 190.0), c = grainAt(p, w, 1.0 / 5.0);
  vec3 col = mix(vec3(0.040, 0.039, 0.040), vec3(0.200, 0.180, 0.158), part(a.r * 0.5 + b.r * 0.35 + c.r * 0.25, 0.42, 0.72));
  col *= mix(0.45, 1.0, part(a.g, 0.05, 0.25));
  float wet = part(p.y - uTide + a.r * 6.0, 8.0, 3.0);
  col = mix(col, vec3(0.020, 0.023, 0.014), wet);
  vec3 n = tilted(n0, leanAt(p, w, 1.0 / 31.0) * 1.0 + leanAt(p.zyx, w.zyx, 1.0 / 190.0).zyx * 0.8 + leanAt(p, w, 1.0 / 5.0) * 0.5);
  float sky = 0.55 + 0.45 * n0.y;
  vec3 light = skyLit(n) * sky + uStarLit * max(dot(n, uStarWay), 0.0) + hearthLit(p, n);
  if (uSunCol.r > 0.0) light += uSunCol * max(dot(n, uSunDir), 0.0) / PI;
  gl_FragColor = vec4(airPath(col * light), 1.0);
}
`,
  });
