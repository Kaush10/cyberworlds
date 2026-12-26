import { DoubleSide, ShaderMaterial } from 'three';
import { PLACE, REALM, type Realm, SURFACE } from './air';
import { WEATHER } from './ground';

/** Bare rock that no map was made for, weathered from its sides; dark and weeded to where the sea reaches. `homes`: people have cut rooms in it. */
export const stone = (realm: Realm, tide: number, homes = false) =>
  new ShaderMaterial({
    defines: homes ? { HOMES: 1 } : {},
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
  vec3 glow = vec3(0.0);
#ifdef HOMES
  // Small lit doorways in the steps of the ridge, a few together, and what they throw on the sill.
  float up = p.y - uTide;
  if (up > 5.0 && n0.y < 0.72) {
    vec2 q = vec2(p.x * 0.83 + p.z * 0.56 + 2.0 * a.r, up) / vec2(3.4, 3.1), id = floor(q), f = fract(q) - vec2(0.5, 0.42), px = fwidth(q);
    float seen = 1.0 - smoothstep(0.35, 1.1, max(px.x, px.y)), home = step(0.62, hash12(id + 5.0)) * smoothstep(0.46, 0.62, b.r + 0.2 * hash12(floor(id / 3.0)));
    vec2 e = 1.0 - smoothstep(vec2(0.13, 0.25) - px, vec2(0.13, 0.25) + px, abs(f));
    float door = mix(0.13, e.x * e.y, seen) * home;
    glow = mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.66, 0.34), hash12(id)) * (door * 1.9 + 0.10 * home * exp(-dot(f, f) * 5.0)) * (0.85 + 0.15 * sin(uTime * 2.3 + id.x * 5.0));
    glow *= 1.0 - 0.9 * step(1e-4, uSunCol.r);
  }
#endif
  gl_FragColor = vec4(airPath(col * light + glow), 1.0);
}
`,
  });
