import { InstancedBufferAttribute, Mesh, ShaderMaterial, TubeGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { instanced } from './lights';
import { DYNAMIC, TOOLS } from './matter';
import { veil } from './veils';
import type { WorldInfo } from './world';

/** Bare iron with its own lamps, for what moves: a colour and a glow at each corner. */
export const BARE_FRAG = /* glsl */ `
${AIR}
${PATH}
${TOOLS}
${DYNAMIC}
varying vec3 vAlbedo;
varying vec3 vGlow;
varying vec3 vOwn;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  vec3 n = normalize(vN);
  vec3 v = -eyeTo();
  if (dot(n, v) < 0.0) n = -n;
  float patchy = rng(n3(vOwn * 0.9) * 0.6 + m3(vOwn * 3.1) * 0.4, 0.45, 0.58);
  float lap = smoothstep(0.03, 0.09, abs(fract(vOwn.x * 0.45) - 0.5));
  vec3 alb = mix(vAlbedo, vec3(0.13, 0.05, 0.022), patchy * 0.45) * mix(0.35, 1.0, lap);
  vec3 r = reflect(-v, n);
  float F = 0.05 + 0.65 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 col = alb * lightOn(vP, n) * 0.9 + F * panoAt(vec3(r.x, abs(r.y), r.z), 5.0) * step(0.0, r.y) * 0.6 + vGlow;
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;

// ---------------------------------------------------------------- the eight spouts
const JET_VERT = /* glsl */ `
uniform float uReflect;
uniform float uPumps;
attribute vec3 iFoot;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(position + iFoot, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = normal;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const JET_FRAG = /* glsl */ `
${AIR}
${PATH}
${TOOLS}
${DYNAMIC}
uniform float uPumps;
void main() {
  float t = vUv.x;
  float reach = rng(uPumps * 1.25 - t, 0.0, 0.12);
  float edge = rng(abs(dot(normalize(vN), eyeTo())), 0.05, 0.7);
  vec3 q = vec3(vP.x * 0.05, vP.y * 0.05 + t * 3.0, t * 14.0 - uTime * 1.1);
  float n = n3(q) * 0.6 + m3(q * vec3(3.0, 3.0, 1.6)) * 0.4;
  float a = rng(n, 0.30, 0.50) * edge * 0.98 * reach * (1.0 - 0.45 * t);
  if (a < 0.004) discard;
  vec3 col = vec3(0.75, 0.85, 1.0) * mix(0.48, 0.80, rng(n, 0.44, 0.66)) + 0.4 * uAmb;
  gl_FragColor = vec4(airPath(col, vP) * a, a);
}
`;

/** Once the pumps have power: eight columns of water over the machine's back and into the sea. */
export function spouts(shared: Shared, own: Shared, info: WorldInfo): Mesh {
  const line = Array.from({ length: 26 }, (_, i) => i / 25).map((t) => new Vector3(30 * t, 10 + 4 * 190 * t * (1 - t) - 125 * t * t, -(40 + 620 * t)));
  const curve = new CatmullRomCurve3(line);
  const tube = new TubeGeometry(curve, 40, 1, 12);
  const p = tube.getAttribute('position'), uv = tube.getAttribute('uv');
  const c = new Vector3(), v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = uv.getX(i);
    curve.getPointAt(t, c);
    v.fromBufferAttribute(p, i).sub(c).multiplyScalar(7 + 26 * t).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  const g = instanced(tube, info.spouts.length);
  g.setAttribute('iFoot', new InstancedBufferAttribute(new Float32Array(info.spouts.flatMap((h, i) => [-420 + 120 * i, h, 0])), 3));
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, ...own }, vertexShader: JET_VERT, fragmentShader: JET_FRAG, ...veil }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  return mesh;
}
