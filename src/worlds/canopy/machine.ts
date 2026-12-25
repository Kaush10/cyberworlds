import { BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import type { Land, Ring } from './land';
import { ADDED, GARDEN, type GardenUniforms } from './light';

/**
 * The machine the forest grew round: four rings of dull iron about a small star, made to turn, held still by wood. Where
 * boughs grip a ring the wood has swallowed it in burls; the two upright rings cross under the star at the hub.
 */

const TAU = Math.PI * 2;

/** A ring as faces, with `aWood` 1 where wood has grown over the iron and swelled it. */
function ringGeometry(ring: Ring, grips: number[], seed: number): BufferGeometry {
  const around = 16, along = 320;
  const position = new Float32Array((along + 1) * (around + 1) * 3);
  const normal = new Float32Array((along + 1) * (around + 1) * 3);
  const wood = new Float32Array((along + 1) * (around + 1) * 2);
  for (let j = 0; j <= along; j++) {
    const a = (j / along) * TAU;
    let swell = 0;
    for (const g of grips) {
      const d = Math.atan2(Math.sin(a - g), Math.cos(a - g)) * ring.radius;
      swell = Math.max(swell, Math.exp(-((d / 38) ** 2)));
    }
    // Where nothing grips it, small growths all the same: nine hundred years.
    swell = Math.max(swell, 0.45 * Math.max(Math.sin(a * 7 + seed) * Math.sin(a * 3.3 - seed * 2), 0) ** 3);
    for (let i = 0; i <= around; i++) {
      const b = (i / around) * TAU;
      const lump = 1 + swell * (1.6 + 0.5 * Math.sin(b * 3 + a * 40 + seed) + 0.3 * Math.sin(b * 5 - a * 90));
      const r = ring.tube * lump;
      const n = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
      const k = j * (around + 1) + i;
      position.set([Math.cos(a) * ring.radius + n[0]! * r, n[1]! * r, Math.sin(a) * ring.radius + n[2]! * r], k * 3);
      normal.set(n, k * 3);
      wood.set([swell, a * ring.radius], k * 2);
    }
  }
  const index: number[] = [];
  for (let j = 0; j < along; j++)
    for (let i = 0; i < around; i++) {
      const a = j * (around + 1) + i, b = a + around + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setAttribute('normal', new BufferAttribute(normal, 3));
  g.setAttribute('aWood', new BufferAttribute(wood, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

const IRON_VERT = /* glsl */ `
attribute vec2 aWood;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec2 vWood;
uniform float uReflect;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  if (uReflect > 0.5) { vP.y = -vP.y; vN.y = -vN.y; }
  vWood = aWood;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const IRON_FRAG = /* glsl */ `
${AIR}
${GARDEN}
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec2 vWood;
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - (uReflect > 0.5 ? vMirror : vP));
  float px = max(length(fwidth(vWood.y)), 0.02);
  float rust = noiseAt(vec2(vWood.y * 0.07, p.y * 0.07), px * 0.07);
  float wood = smoothstep(0.25, 0.5, vWood.x + (noiseAt(vec2(vWood.y * 0.21, p.y * 0.21), px * 0.21) - 0.5) * 0.3);
  vec3 iron = mix(vec3(0.07, 0.068, 0.066), vec3(0.11, 0.07, 0.045), smoothstep(0.4, 0.75, rust));
  vec3 bark = mix(vec3(0.1, 0.08, 0.06), vec3(0.15, 0.12, 0.085), noiseAt(vec2(vWood.y * 0.5, p.y * 0.12), px * 0.5));
  vec3 albedo = mix(iron, bark, wood);
  float seen = starSeen(p + n * 1.5);
  vec3 to = normalize(uStar.xyz - p);
  vec3 star = starOn(p, n, seen);
  vec3 lit = star + skyIn(p) * (0.5 + 0.4 * n.y) + uGround * (0.5 - 0.4 * n.y);
  vec3 col = albedo * (lit * underBody(p, n) + lampOn(p, n));
  // Iron where it is bare keeps a dull shine.
  col += (1.0 - wood) * (1.0 - smoothstep(0.4, 0.75, rust)) * star * 0.12 * pow(max(dot(n, normalize(v + to)), 0.0), 18.0);
  gl_FragColor = vec4(hazeTo(col, cameraPosition, uReflect > 0.5 ? vMirror : vP), 1.0);
}
`;

/** The star: a ball too bright to look at, and the glow round it in the air. An eye that comes close shuts against it. */
const SHUTS = /* glsl */ `float shuts() { return pow(clamp(distance(cameraPosition, uStar.xyz) / 1300.0, 0.0, 1.0), 1.7); }`;
const STAR_VERT = /* glsl */ `
varying vec3 vP;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const STAR_FRAG = /* glsl */ `
uniform vec3 uStarCol;
uniform vec4 uStar;
varying vec3 vP;
${SHUTS}
void main() {
  gl_FragColor = vec4(uStarCol / (3.14159 * uStar.w * uStar.w) * 0.02 * shuts(), 1.0);
}
`;
const GLOW_VERT = /* glsl */ `
uniform vec4 uStar;
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  vec4 c = viewMatrix * modelMatrix * vec4(uStar.xyz, 1.0);
  c.xy += position.xy * uStar.w * 14.0;
  gl_Position = projectionMatrix * c;
}
`;
const GLOW_FRAG = /* glsl */ `
uniform vec3 uStarCol;
uniform vec4 uStar;
varying vec2 vUv;
${SHUTS}
void main() {
  float r = length(vUv) * 14.0;
  float glow = 0.25 / (r * r + 1.0) + 0.01 * exp(-r * 0.5);
  gl_FragColor = vec4(uStarCol / (3.14159 * uStar.w * uStar.w) * 0.01 * glow * shuts() * (1.0 - smoothstep(0.6, 1.0, length(vUv))), 0.0);
}
`;

export interface Machine {
  group: Group;
  /** Each ring's own object, to be turned. */
  rings: Map<Ring['id'], Mesh>;
  star: Group;
}

export function machine(shared: Shared, garden: GardenUniforms, land: Land): Machine {
  const { info } = land;
  const uniforms = { ...shared, ...garden };
  const iron = new ShaderMaterial({ uniforms, vertexShader: IRON_VERT, fragmentShader: IRON_FRAG });
  const group = new Group();
  const [sx, sy, sz] = info.star.at;
  const rings = new Map<Ring['id'], Mesh>();
  info.rings.forEach((ring, k) => {
    // The horizon ring is gripped where each great tree's inner bough reaches it; the others where they cross the cup.
    const grips = ring.id === 'horizon' ? info.great.map((t) => t.angle) : ring.id === 'inner' ? [0.7, 2.9, 4.6] : [Math.PI * 0.18, Math.PI * 0.82, Math.PI * 1.27, Math.PI * 1.73];
    const mesh = new Mesh(ringGeometry(ring, grips, k * 1.7), iron);
    // Its own frame lies flat; turn it so its axis is the ring's normal.
    mesh.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...ring.normal).normalize()));
    mesh.position.set(sx, sy, sz);
    group.add(mesh);
    rings.set(ring.id, mesh);
  });
  const hub = new Mesh(new IcosahedronGeometry(1, 3), iron);
  hub.scale.set(46, 30, 46);
  hub.position.set(sx, sy - 700, sz);
  group.add(hub);
  const star = new Group();
  const ball = new Mesh(new IcosahedronGeometry(info.star.radius, 4), new ShaderMaterial({ uniforms, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG }));
  ball.position.set(sx, sy, sz);
  const glow = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms, vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, ...ADDED }));
  glow.frustumCulled = false;
  glow.renderOrder = 3;
  star.add(ball);
  group.add(star, glow);
  return { group, rings, star };
}
