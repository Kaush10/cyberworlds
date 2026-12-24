import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, type PerspectiveCamera, ShaderMaterial, Vector3 } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import type { GreatTree, Land, XYZ } from './land';
import { GARDEN, type GardenUniforms } from './light';

/**
 * The trees: nine great trunks the width of hills, standing on fins of root that run out across the mere, their bark in
 * ridges like strata; their boughs; and two hundred lesser trunks, one shape drawn many times. Their places come from
 * the land; their shape is made here, and the rules ask the same numbers (see `trunkRadius`).
 */

const TAU = Math.PI * 2;

/** A small, repeatable noise for the shapes made here. */
function wobble(seed: number, a: number, b: number): number {
  return Math.sin(a * 1.7 + seed * 0.37) * 0.5 + Math.sin(a * 3.1 - b * 0.9 + seed * 1.3) * 0.3 + Math.sin(b * 2.3 + a * 0.6 + seed * 2.1) * 0.2;
}

/** Where a great trunk's axis stands at height y. */
export function trunkAxis(t: GreatTree, y: number): [number, number] {
  const k = Math.max(y, 0) / t.fork;
  return [t.at[0] + t.lean[0] * k * k, t.at[1] + t.lean[1] * k * k];
}

/** Metres from a great trunk's axis to its bark at height y, round toward `angle`: fins at its foot, ridges all the way up. */
export function trunkRadius(t: GreatTree, y: number, angle: number): number {
  const h = Math.max(y, 0);
  let r = t.radius * (1 + 0.55 * Math.exp(-h / 45)) * (1 - 0.18 * Math.min(h / t.fork, 1.2));
  t.buttresses.forEach((b, k) => {
    const reach = t.radius * (1.1 + 0.6 * ((t.seed >> k) & 1)) * Math.exp(-h / (70 + 25 * (k % 3)));
    const at = b + 0.07 * Math.sin(h / 37 + k);
    const d = Math.atan2(Math.sin(angle - at), Math.cos(angle - at));
    // A fin keeps its thickness however far it runs: its angle narrows with its reach.
    const w = 13 / (t.radius + reach * 0.6);
    r += reach * Math.exp(-(d * d) / (w * w));
  });
  const turn = angle + t.twist * TAU * (h / t.fork);
  r += 4.5 * (Math.pow(Math.abs(Math.sin(turn * 11 + wobble(t.seed, turn * 3, h / 50))), 0.6) - 0.6);
  return r;
}

/** One great trunk, from under the water to a little past its fork: `around` faces round, a ring every `step` metres. */
function trunkGeometry(t: GreatTree, around: number, step: number): BufferGeometry {
  const rings = Math.ceil((t.fork + 90) / step) + 1;
  const position = new Float32Array(rings * (around + 1) * 3);
  const bark = new Float32Array(rings * (around + 1) * 2);
  for (let j = 0; j < rings; j++) {
    const y = -10 + j * step;
    const [ax, az] = trunkAxis(t, y);
    const above = Math.max(y - t.fork, 0);
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * TAU;
      // Past the fork it closes in on itself, inside its boughs.
      const r = trunkRadius(t, y, a) * (1 - 0.5 * Math.min(above / 90, 1));
      const k = j * (around + 1) + i;
      position.set([ax + Math.cos(a) * r, y, az + Math.sin(a) * r], k * 3);
      bark.set([(a + t.twist * TAU * (Math.max(y, 0) / t.fork)) * t.radius, y], k * 2);
    }
  }
  return sheet(position, bark, rings, around);
}

/** A tube along a bough's points, thick at its start and thin at its end. */
function boughGeometry(points: readonly XYZ[], radius: readonly [number, number], around: number, along: number, seed: number): BufferGeometry {
  const at = (s: number) => {
    const f = s * (points.length - 1);
    const i = Math.min(Math.floor(f), points.length - 2);
    const u = f - i;
    const a = points[i]!, b = points[i + 1]!;
    return new Vector3(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u);
  };
  const position = new Float32Array((along + 1) * (around + 1) * 3);
  const bark = new Float32Array((along + 1) * (around + 1) * 2);
  let length = 0;
  let side = new Vector3(1, 0, 0);
  for (let j = 0; j <= along; j++) {
    const s = j / along;
    const p = at(s);
    const way = at(Math.min(s + 0.01, 1)).sub(at(Math.max(s - 0.01, 0))).normalize();
    side = side.sub(way.clone().multiplyScalar(side.dot(way))).normalize();
    const up = new Vector3().crossVectors(way, side);
    const r = radius[0] + (radius[1] - radius[0]) * Math.pow(s, 0.8);
    if (j > 0) length += p.distanceTo(at((j - 1) / along));
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * TAU;
      const rr = r * (1 + 0.08 * wobble(seed, a * 2, s * 9));
      const k = j * (around + 1) + i;
      position.set([p.x + (side.x * Math.cos(a) + up.x * Math.sin(a)) * rr, p.y + (side.y * Math.cos(a) + up.y * Math.sin(a)) * rr, p.z + (side.z * Math.cos(a) + up.z * Math.sin(a)) * rr], k * 3);
      bark.set([a * r, length], k * 2);
    }
  }
  return sheet(position, bark, along + 1, around);
}

/** Rings of points into faces that look outward. */
function sheet(position: Float32Array, bark: Float32Array, rings: number, around: number): BufferGeometry {
  const index: number[] = [];
  for (let j = 0; j < rings - 1; j++)
    for (let i = 0; i < around; i++) {
      const a = j * (around + 1) + i, b = a + around + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setAttribute('aBark', new BufferAttribute(bark, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** A lesser trunk a metre wide and a metre tall, fins and all, to be stretched to each. */
function lesserGeometry(around: number, rings: number): BufferGeometry {
  const position = new Float32Array(rings * (around + 1) * 3);
  const bark = new Float32Array(rings * (around + 1) * 2);
  for (let j = 0; j < rings; j++) {
    const y = (j / (rings - 1)) ** 1.6;
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * TAU;
      let r = (1 + 0.7 * Math.exp(-y / 0.04)) * (1 - 0.25 * y);
      for (let k = 0; k < 5; k++) {
        const d = Math.atan2(Math.sin(a - k * 1.31), Math.cos(a - k * 1.31));
        r += 2.2 * Math.exp(-y / (0.03 + 0.012 * k)) * Math.exp(-(d * d) / 0.02);
      }
      r += 0.06 * (Math.abs(Math.sin(a * 9 + y * 30)) - 0.5);
      const k = j * (around + 1) + i;
      position.set([Math.cos(a) * r, y - 0.01, Math.sin(a) * r], k * 3);
      bark.set([a, y], k * 2);
    }
  }
  return sheet(position, bark, rings, around);
}

const BARK_VERT = /* glsl */ `
attribute vec2 aBark;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec2 vBark;
uniform float uReflect;
void main() {
  mat4 m = modelMatrix;
  vec2 bark = aBark;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
  // Round in metres, and height in metres, for a trunk stretched to its size.
  bark = vec2(aBark.x * length(instanceMatrix[0].xyz), aBark.y * length(instanceMatrix[1].xyz));
#endif
  vec4 w = m * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = normalize(mat3(m) * normal);
  if (uReflect > 0.5) { vP.y = -vP.y; vN.y = -vN.y; }
  vBark = bark;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** Bark in long braided ridges, furrowed deep between, like strata stood on end; moss where it faces up; dark at the foot. */
const BARK_FRAG = /* glsl */ `
${AIR}
${GARDEN}
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec2 vBark;
vec3 throughAir(vec3 col) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, vP);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  return hazeTo(col, cameraPosition + (vMirror - cameraPosition) * s, vP);
}
/** Across the ridges: 0 at the bottom of a furrow, 1 on a ridge's crest; and which ridge. */
vec2 ridges(vec2 q, float size, float px) {
  float warp = (noiseAt(vec2(q.x * 0.5, q.y * 0.04) / size, px * 0.5 / size) - 0.5) * 0.8 + (noiseAt(q * vec2(0.05, 0.006), px * 0.05) - 0.5) * 0.9;
  float u = q.x / size + warp;
  float i = floor(u);
  float w = 0.55 + 0.35 * hash12(vec2(i, floor(q.y / (size * 9.0) + hash12(vec2(i, 2.0)))));
  float t = abs(fract(u) - 0.5) * 2.0;
  return vec2(smoothstep(w, w * 0.25, t), i);
}
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN);
  float px = max(length(fwidth(vBark)), 0.02);
  vec2 big = ridges(vBark, 7.0, px);
  vec2 small = ridges(vBark + vec2(big.y * 3.1, 0.0), 1.6, px);
  float fine = 1.0 - smoothstep(0.4, 1.5, px);
  float crest = mix(big.x, big.x * (0.55 + 0.45 * small.x), fine);
  float fibre = noiseAt(vBark * vec2(1.3, 0.07), px * 1.3);
  // The crests stand out from the furrows, which turns the face aside across them.
  vec3 side = normalize(cross(n, vec3(0.0, 1.0, 0.0)) + 1e-4);
  float slope = (dFdx(crest) * dFdx(vBark.x) + dFdy(crest) * dFdy(vBark.x)) / max(dFdx(vBark.x) * dFdx(vBark.x) + dFdy(vBark.x) * dFdy(vBark.x), 1e-4);
  n = normalize(n - side * clamp(slope * 2.0, -1.5, 1.5) * (1.0 - smoothstep(1.0, 4.0, px)));
  vec3 albedo = mix(vec3(0.16, 0.12, 0.09), vec3(0.2, 0.17, 0.14), fibre);
  albedo = mix(albedo, vec3(0.19, 0.19, 0.16), smoothstep(0.6, 0.8, noiseAt(vBark * vec2(0.05, 0.02), px * 0.05)) * 0.55);
  albedo = mix(vec3(0.05, 0.03, 0.022), albedo, 0.25 + 0.75 * crest);
  float moss = smoothstep(0.25, 0.75, n.y) * smoothstep(0.3, 0.6, noiseAt(vBark * 0.05, px * 0.05)) + 0.5 * smoothstep(0.62, 0.8, noiseAt(vBark * vec2(0.03, 0.008), px * 0.03)) * (1.0 - crest);
  albedo = mix(albedo, vec3(0.06, 0.075, 0.035), clamp(moss, 0.0, 1.0));
  // Where the mere has stood, and where it stands.
  albedo *= mix(0.4, 1.0, smoothstep(0.5, 6.0, p.y));
  float seen = starSeen(p + n * 1.0);
  vec3 lit = starOn(p, n, seen) + skyIn(p) * (0.55 + 0.3 * n.y) + uGround * (0.55 - 0.45 * n.y);
  lit = lit * underBody(p, n) + lampOn(p, n);
  vec3 col = albedo * lit * (0.35 + 0.65 * crest);
  // A broken line of pale lichen follows the old high water mark up the ribs.
  float tide = p.y - 4.0 - big.y * 1.7 - fibre * 0.8;
  float bloom = (1.0 - smoothstep(0.15, 1.7, abs(tide))) * smoothstep(0.48, 0.8, fibre);
  col += vec3(0.17, 0.22, 0.065) * bloom * crest;
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`;

export interface Trees {
  great: { near: Mesh; far: Mesh; at: Vector3 }[];
  boughs: Mesh;
  lesserNear: InstancedMesh;
  lesserFar: InstancedMesh;
  /** Chooses what is drawn finely for an eye. */
  update(camera: PerspectiveCamera): void;
}

/** Beyond this, a great trunk is drawn coarse, metres; a lesser one beyond `LESSER_NEAR`. */
const GREAT_NEAR = 1300;
const LESSER_NEAR = 650;

export function trees(shared: Shared, garden: GardenUniforms, land: Land): Trees {
  const material = new ShaderMaterial({ uniforms: { ...shared, ...garden }, vertexShader: BARK_VERT, fragmentShader: BARK_FRAG });
  const great = land.info.great.map((t) => ({
    near: new Mesh(trunkGeometry(t, 96, 9), material),
    far: new Mesh(trunkGeometry(t, 32, 26), material),
    at: new Vector3(t.at[0], 400, t.at[1]),
  }));
  const boughs = new Mesh(mergeGeometries(land.info.great.flatMap((t) => t.boughs.map((b, k) => boughGeometry(b.points, b.radius, 16, 22, t.seed + k)))), material);
  const count = land.info.lesser.length;
  const lesserNear = new InstancedMesh(lesserGeometry(32, 22), material, count);
  const lesserFar = new InstancedMesh(lesserGeometry(10, 7), material, count);
  for (const m of [lesserNear, lesserFar]) {
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    m.frustumCulled = false;
  }
  const shapes = land.info.lesser.map((t) => new Matrix4().makeRotationY(t.seed % 7).scale(new Vector3(t.radius, t.top + 10, t.radius)).setPosition(t.at[0], 0, t.at[1]));
  const places = land.info.lesser.map((t) => new Vector3(t.at[0], 300, t.at[1]));
  return {
    great,
    boughs,
    lesserNear,
    lesserFar,
    update(camera) {
      for (const g of great) {
        const near = g.at.distanceTo(camera.position) < GREAT_NEAR;
        g.near.visible = near;
        g.far.visible = !near;
      }
      let n = 0, f = 0;
      places.forEach((p, i) => {
        if (p.distanceTo(camera.position) < LESSER_NEAR) lesserNear.setMatrixAt(n++, shapes[i]!);
        else lesserFar.setMatrixAt(f++, shapes[i]!);
      });
      lesserNear.count = n;
      lesserFar.count = f;
      lesserNear.instanceMatrix.needsUpdate = true;
      lesserFar.instanceMatrix.needsUpdate = true;
    },
  };
}
