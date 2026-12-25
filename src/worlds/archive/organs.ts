import { BoxGeometry, type BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, ShaderMaterial, SphereGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Shared } from '../../render/matter';
import { BARE_FRAG } from './spouts';
import { BREAKER } from './plan';

const VERT = /* glsl */ `
uniform float uReflect;
uniform float uHeld;
attribute vec3 aAlbedo;
attribute vec4 aGlow;      // its light, and how much of that waits for a hand on it
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec3 vAlbedo;
varying vec3 vGlow;
varying vec3 vOwn;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vN = mat3(modelMatrix) * normal;
  vAlbedo = aAlbedo;
  vGlow = aGlow.rgb * mix(1.0, 0.25 + 3.0 * uHeld, aGlow.w);
  vOwn = position;
  vUv = vec2(0.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const IRON = [0.05, 0.034, 0.026], RUST = [0.12, 0.05, 0.026], EDGE = [0.16, 0.14, 0.12];
const NONE = [0, 0, 0, 0], AMBER = [6, 2.2, 0.4, 1], RED = [18, 0.6, 0.5, 0];

function painted(g: BufferGeometry, albedo: number[], glow = NONE): BufferGeometry {
  const plain = g.index ? g.toNonIndexed() : g;
  const n = plain.getAttribute('position').count;
  plain.setAttribute('aAlbedo', new Float32BufferAttribute(Array.from({ length: n }, () => albedo).flat(), 3));
  plain.setAttribute('aGlow', new Float32BufferAttribute(Array.from({ length: n }, () => glow).flat(), 4));
  plain.deleteAttribute('uv');
  return plain;
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number, albedo = IRON, glow = NONE) => painted(new BoxGeometry(w, h, d).translate(x, y, z), albedo, glow);

const bare = (shared: Shared, own: Shared, uHeld: { value: number }) => new ShaderMaterial({ uniforms: { ...shared, ...own, uHeld }, vertexShader: VERT, fragmentShader: BARE_FRAG, side: DoubleSide });

/** The breaker on the crest: a blade forty metres long between two jaws, and the eye that hears whoever asks it to let go. */
export function breaker(shared: Shared, own: Shared): { object: Group; blade: Mesh; uHeld: { value: number } } {
  const { tall, hinge } = BREAKER;
  const uHeld = { value: 0 };
  const matter = bare(shared, own, uHeld);
  const frame = [box(26, 5, 16, 0, 1, 0, RUST), box(20, 3, 11, 0, 4.5, 0)];
  for (const side of [-1, 1]) {
    // Each jaw is lapped sheets, narrower as it goes up, and leans in on the blade.
    for (let k = 0; k < 5; k++) frame.push(box(4.6 - k * 0.45, 10, 7.5 - k * 0.8, side * (6.1 - k * 0.35), 8 + k * 8.4, -0.12 * k, k % 2 ? IRON : RUST));
    frame.push(box(0.5, 34, 0.5, side * 8.9, 21, 2.6, EDGE), box(0.7, 0.7, 0.7, side * 4.8, 48, 0, IRON, RED));
    frame.push(painted(new CylinderGeometry(3.4, 3.4, 3, 20).rotateZ(Math.PI / 2).translate(side * 4.6, hinge, 0), EDGE));
  }
  // The eye, low on the side a body comes from: ridged like the inside of one of their rings.
  for (let k = 0; k < 4; k++) frame.push(painted(new TorusGeometry(3.4 - k * 0.7, 0.24, 8, 36).translate(0, 7.2, -8.2 - k * 0.12), IRON, AMBER));
  frame.push(painted(new SphereGeometry(0.75, 16, 10).translate(0, 7.2, -8.6), IRON, AMBER));
  const still = new Mesh(mergeGeometries(frame), matter);

  const steel = [box(4.6, tall, 1.3, 0, tall / 2, 0, EDGE), box(5.4, 7, 2.2, 0, 2.5, 0, RUST), box(3.4, 6, 4.5, 0, -4, 0, IRON)];
  for (let k = 0; k < 4; k++) steel.push(box(4.9, 1, 1.7, 0, 10 + k * 8, 0, IRON));
  // What runs through it: a line of light down either edge, gone when it opens.
  for (const side of [-1, 1]) steel.push(box(0.3, tall - 6, 0.5, side * 2.45, tall / 2 + 3, 0, IRON, [5, 1.9, 0.35, 0]));
  const blade = new Mesh(mergeGeometries(steel), matter);
  blade.position.y = hinge;
  const object = new Group();
  object.add(still, blade);
  object.position.set(BREAKER.at.x, BREAKER.at.y, BREAKER.at.z);
  return { object, blade, uHeld };
}
