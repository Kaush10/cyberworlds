import { BoxGeometry, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import type { Land } from './land';
import { ADDED, type GardenUniforms } from './light';

/**
 * The blades: the star's light, come down through a gap in the woven floor and lit in the dusty air all the way to the
 * mere. Each is a slab whose four sides are planes through the star, so it moves as the star swings; the light in it is
 * summed along the eye's line through it, so a blade looked down its length shines as one looked across does not.
 */

/** Metres along a gap one blade spans: a little more than the recipe's spacing, so that neighbours overlap and fade together. */
const SPAN = 13;

const BEAM_VERT = /* glsl */ `
uniform vec4 uStar;
uniform vec4 uCup;
attribute vec4 aBeam;
attribute vec2 aAcross;
varying vec3 vP;
varying vec3 vMirror;
flat varying vec3 vN0;
flat varying vec3 vN1;
flat varying vec3 vN2;
flat varying vec3 vN3;
flat varying float vWidth;
uniform float uReflect;
/** A corner on the woven floor's plane. */
vec3 corner(float u, float v) {
  vec2 across = aAcross, along = vec2(-aAcross.y, aAcross.x);
  return vec3(aBeam.x + across.x * u * aBeam.z + along.x * v * ${SPAN}.0, uCup.x, aBeam.y + across.y * u * aBeam.z + along.y * v * ${SPAN}.0);
}
void main() {
  // The box's corners: x across the gap, z along it, y from the floor's plane (top) down to below the mere (bottom).
  vec3 c = corner(sign(position.x) * 0.5, sign(position.z) * 0.5);
  float y = position.y > 0.0 ? uCup.x + 4.0 : -2.0;
  vec3 p = uStar.xyz + (c - uStar.xyz) * (uStar.y - y) / (uStar.y - uCup.x);
  vec3 a = corner(-0.5, -0.5) - uStar.xyz, b = corner(0.5, -0.5) - uStar.xyz, d = corner(0.5, 0.5) - uStar.xyz, e = corner(-0.5, 0.5) - uStar.xyz;
  // Inward faces of its four sides, each through the star.
  vec3 m = corner(0.0, 0.0) - uStar.xyz;
  vN0 = normalize(cross(b, a)) * sign(dot(cross(b, a), m));
  vN1 = normalize(cross(d, b)) * sign(dot(cross(d, b), m));
  vN2 = normalize(cross(e, d)) * sign(dot(cross(e, d), m));
  vN3 = normalize(cross(a, e)) * sign(dot(cross(a, e), m));
  vWidth = aBeam.z;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vMirror = w.xyz;
  vP = p;
  if (uReflect > 0.5) vP.y = -vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const BEAM_FRAG = /* glsl */ `
${AIR}
uniform vec4 uStar;
uniform vec3 uStarCol;
uniform vec4 uCup;
uniform float uBeams;
uniform float uReflect;
varying vec3 vP;
varying vec3 vMirror;
flat varying vec3 vN0;
flat varying vec3 vN1;
flat varying vec3 vN2;
flat varying vec3 vN3;
flat varying float vWidth;
void cut(vec3 n, vec3 o, vec3 d, inout float t0, inout float t1) {
  float a = dot(n, o - uStar.xyz), b = dot(n, d);
  if (abs(b) < 1e-6) { if (a < 0.0) t1 = -1.0; return; }
  float t = -a / b;
  if (b > 0.0) t0 = max(t0, t); else t1 = min(t1, t);
}
void main() {
  // The eye's line, upright even in the mirror, through the slab; and its share of the slab's light.
  vec3 o = cameraPosition;
  vec3 P = vP;
  if (uReflect > 0.5) o.y = -o.y;
  vec3 d = normalize(P - o);
  // From outside, the faces toward the eye; from inside, those away from it.
  vec3 so = o - uStar.xyz;
  bool inside = min(min(dot(vN0, so), dot(vN1, so)), min(dot(vN2, so), dot(vN3, so))) > 0.0 && o.y < uCup.x && o.y > 0.0;
  if (gl_FrontFacing == inside) discard;
  float t0 = 0.0, t1 = 1e7;
  cut(vN0, o, d, t0, t1);
  cut(vN1, o, d, t0, t1);
  cut(vN2, o, d, t0, t1);
  cut(vN3, o, d, t0, t1);
  // Between the woven floor and the mere.
  if (abs(d.y) > 1e-5) {
    float ta = (uCup.x - o.y) / d.y, tb = (0.0 - o.y) / d.y;
    t0 = max(t0, min(ta, tb));
    t1 = min(t1, max(ta, tb));
  }
  if (t1 <= t0) discard;
  vec3 mid = o + d * (t0 + t1) * 0.5;
  vec3 to = uStar.xyz - mid;
  float d2 = dot(to, to);
  // Soft at its sides: how far in from the nearest, against the width it has grown to there.
  float grown = vWidth * (uStar.y - mid.y) / (uStar.y - uCup.x);
  vec3 sm = mid - uStar.xyz;
  float within = min(min(dot(vN0, sm), dot(vN1, sm)), min(dot(vN2, sm), dot(vN3, sm)));
  float soft = smoothstep(0.0, 0.35 * grown + uStar.w * 0.5, within);
  float mu = dot(d, normalize(to));
  float phase = 0.55 * hg(mu, 0.72) + 0.45 * hg(mu, 0.1);
  vec3 T, I;
  hazeSeg(o, d, t0, T, I);
  // Motes and drifts of dust in it, slow.
  float dust = 0.65 + 0.7 * noise2(mid.xz * 0.013 + vec2(mid.y * 0.004, uTime * 0.01));
  dust *= 0.85 + 0.45 * noise2(mid.xy * 0.053 + vec2(uTime * 0.023, -uTime * 0.05));
  vec3 light = uStarCol / d2 * phase * 0.0796 * (t1 - t0) * uBeams * soft * dust;
  gl_FragColor = vec4(light * T, 0.0);
}
`;

export function beams(shared: Shared, garden: GardenUniforms, land: Land): { mesh: Mesh; uBeams: { value: number } } {
  const box = new BoxGeometry(1, 1, 1);
  const g = new InstancedBufferGeometry();
  g.index = box.index;
  g.setAttribute('position', box.getAttribute('position'));
  const list = land.info.beams;
  g.setAttribute('aBeam', new InstancedBufferAttribute(Float32Array.from(list.flatMap((b) => [b[0], b[1], b[2] + 1.5, 0])), 4));
  g.setAttribute('aAcross', new InstancedBufferAttribute(Float32Array.from(list.flatMap((b) => [b[3], b[4]])), 2));
  g.instanceCount = list.length;
  const uBeams = { value: 1 / 1050 };
  const material = new ShaderMaterial({
    uniforms: { ...shared, ...garden, uBeams },
    vertexShader: BEAM_VERT,
    fragmentShader: BEAM_FRAG,
    side: DoubleSide,
    ...ADDED,
  });
  const mesh = new Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return { mesh, uBeams };
}
