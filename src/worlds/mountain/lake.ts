import { LatheGeometry, Mesh, ShaderMaterial, type Texture, Vector2 } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { FROTH, WAKE } from '../../render/ripples';
import { GRAIN } from './grain';

/**
 * The lake: a hand of brine over white salt, so still that it gives the sky back whole. Looking down, the salt shows
 * through, set in plates whose edges have pushed up into ridges; looking out, it is all mirror.
 */
const FRAG = /* glsl */ `
${AIR}
${GRAIN}
${WAKE}
${FROTH}
uniform float uReflect;
uniform float uPxPerRad;
uniform sampler2D uMirror;
uniform sampler2D uShore;
uniform vec4 uGrid;
uniform mat4 uMirrorVP;
varying vec3 vP;
vec2 cell(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 9.0, d2 = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y));
    float d = length(o + hash22(i + o) * 0.8 + 0.1 - f);
    if (d < d1) { d2 = d1; d1 = d; } else d2 = min(d2, d);
  }
  return vec2(d1, d2 - d1);
}
/** How high the stump stands here, eased between the places it was measured at. */
float stoneAt(vec2 xz) {
  vec2 c = (vec2(xz.x, -xz.y) - uGrid.xy) / uGrid.z, f = fract(c);
  ivec2 i = ivec2(floor(c)), last = textureSize(uShore, 0) - 1;
  vec4 h;
  for (int k = 0; k < 4; k++) h[k] = max(texelFetch(uShore, clamp(i + ivec2(k & 1, k >> 1), ivec2(0), last), 0).r, -230.0);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}
void main() {
  if (uReflect > 0.5) discard;
  vec3 p = vP;
  vec3 v = normalize(cameraPosition - p);
  float far = distance(p, cameraPosition);
  float px = far / uPxPerRad / max(v.y, 0.03);
  // The plates, three metres or so, and their ridges, which stand just proud of the brine and break the mirror.
  vec2 c = cell(p.xz / 3.1 + texture(uGrain, p.xz / 37.0).gb * 0.6);
  float ridge = (1.0 - smoothstep(0.0, 0.05 + px * 0.25, c.y)) * (1.0 - smoothstep(0.3, 1.5, px));
  float t = texture(uGrain, p.xz / 23.0).r * 0.6 + texture(uGrain, p.xz / 211.0 + 0.3).r * 0.5;
  vec3 salt = mix(vec3(0.26, 0.25, 0.29), vec3(0.42, 0.41, 0.45), t) * (1.0 + 0.3 * ridge);
  vec3 lit = salt * panoAt(vec3(0.0, 1.0, 0.0), 7.5) * PI * 0.55 + salt * lampOn(p, vec3(0.0, 1.0, 0.0));
  // The mirror: what the eye under the lake sees along the same line.
  vec4 q = uMirrorVP * vec4(-v, 0.0);
  vec2 uv = q.xy / max(q.w, 1e-3) * 0.5 + 0.5;
  // The mirror spans the view. Only turn back to open sky outside its last texel.
  vec2 border = min(uv, 1.0 - uv);
  float in_ = step(0.0, q.w) * smoothstep(-0.035, 0.0, min(border.x, border.y));
  vec3 r = vec3(-v.x, v.y, -v.z);
  // Catspaws move across the brine, breaking the reflected lamps into short strokes.
  vec2 drift = texture(uGrain, p.xz * vec2(0.013, 0.073) + uTime * vec2(0.025, 0.08)).rg - 0.5;
  float wind = smoothstep(0.43, 0.75, texture(uGrain, p.xz / 560.0 - uTime * 0.006).r);
  vec2 ripple = drift * vec2(0.0024, 0.012) * (0.14 + 0.86 * wind) * (1.0 - smoothstep(8.0, 70.0, px));
  // Whoever skims it sends the picture running outward in rings, and leaves a little froth on the salt.
  vec2 wg, away = -v.xz / max(length(v.xz), 1e-4);
  wakeHeight(p.xz, wg);
  float steep = length(wg), white = steep > 0.03 ? 0.6 * froth(p.xz * 2.7, px * 2.7, smoothstep(0.03, 0.2, steep)) : 0.0;
  wg *= min(1.0, 0.08 / max(steep, 1e-4)) * (1.0 - smoothstep(0.8, 5.0, px));
  float lean = dot(wg, away);
  uv += vec2(0.4 * dot(wg, vec2(-away.y, away.x)), -1.3 * lean);
  vec3 seen = mix(skyThrough(panoAt(r, 1.0), p, r), textureLod(uMirror, clamp(uv + ripple, 0.001, 0.999), 0.0).rgb, in_);
  float F = 0.038 + 0.962 * pow(1.0 - clamp(v.y + ripple.y + lean, 0.0, 1.0), 4.7);
  float wet = (1.0 - 0.7 * ridge) * (0.75 + 0.25 * t);
  // The mirror has its own air in it already, all the way from the eye; the salt is hazed only from here.
  float k = F * mix(wet, 1.0, smoothstep(0.5, 0.9, F));
  float brine = smoothstep(-215.5, -200.0, stoneAt(p.xz) + 3.0 * (t - 0.5));
  k *= 1.0 - brine * 0.78;
  lit *= 1.0 + brine * (0.6 + t) + 2.2 * white;
  k *= 1.0 - white;
  gl_FragColor = vec4(seen * k + hazeTo(lit, cameraPosition, p) * (1.0 - k), 1.0);
}
`;

/**
 * Radii of the rings the lake is cut into about the eye, metres. In two triangles as wide as the horizon, the card loses
 * the depth of the water when it clips them at the eye, and the rock under the lake shows for a frame.
 */
const RINGS = [200000, 30000, 6000, 1200, 240, 50, 10, 0];

export function lake(shared: Shared, grain: Texture, rock: Shared): Mesh {
  const m = new Mesh(
    new LatheGeometry(RINGS.map((r) => new Vector2(r, 0)), 48),
    new ShaderMaterial({
      uniforms: { ...shared, uGrid: rock.uGrid!, uShore: rock.uShore!, uGrain: { value: grain } },
      vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: FRAG,
    }),
  );
  m.frustumCulled = false;
  return m;
}
