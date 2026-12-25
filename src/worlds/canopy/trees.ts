import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CatmullRomCurve3, DoubleSide, Float32BufferAttribute, BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, type PerspectiveCamera, ShaderMaterial, Vector3 } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { type GreatTree, type Land, lowWood, type XYZ } from './land';
import { finAngle, LESSER_FINS, LESSER_SUNK, lesserRadius, lesserTall, lesserTurn, trunkAxis, trunkRadius, trunkTop, wobble } from './solids';
import { GARDEN, type GardenUniforms } from './light';

/**
 * The trees: nine great trunks the width of hills, standing on fins of root that run out across the mere, their bark in
 * ridges like strata; their boughs; and two hundred lesser trunks, one shape drawn many times. Their places come from
 * the land; their shape is made here, and the rules ask the same numbers (see `trunkRadius`).
 */

const TAU = Math.PI * 2;

/**
 * Bearings round a trunk, `around` steps to the turn, drawn together so that one step runs up the crest of every fin: a
 * crest between two steps would be cut off short of where the rules feel it. A fin is told by where it has its foot,
 * which says the step it keeps, and by where its crest is at this height. Where two have run together they share a crest.
 */
function bearings(around: number, fins: readonly (readonly [foot: number, crest: number])[]): number[] {
  const pins: [step: number, bearing: number][] = [];
  for (const [foot, crest] of [...fins].sort((a, b) => a[0] - b[0])) {
    const [before, was] = pins[pins.length - 1] ?? [-1, -TAU];
    if (crest > was) pins.push([Math.max(Math.round((foot / TAU) * around), before + 1), crest]);
  }
  const [first, last] = [pins[0]!, pins[pins.length - 1]!];
  const all = [[last[0] - around, last[1] - TAU] as const, ...pins, [first[0] + around, first[1] + TAU] as const];
  let k = 0;
  return Array.from({ length: around + 1 }, (_, i) => {
    while (all[k + 1]![0] < i) k++;
    const [i0, a0] = all[k]!, [i1, a1] = all[k + 1]!;
    return a0 + ((a1 - a0) * (i - i0)) / (i1 - i0);
  });
}

/** One great trunk, from under the water to a little past its fork: `around` faces round, a ring every `step` metres. */
function trunkGeometry(t: GreatTree, around: number, step: number): BufferGeometry {
  const rings = Math.ceil(trunkTop(t) / step) + 1;
  const position = new Float32Array(rings * (around + 1) * 3);
  const bark = new Float32Array(rings * (around + 1) * 2);
  for (let j = 0; j < rings; j++) {
    const y = -10 + j * step;
    const [ax, az] = trunkAxis(t, y);
    const round = bearings(around, t.buttresses.map((b, k) => [b, finAngle(b, k, Math.max(y, 0))]));
    for (let i = 0; i <= around; i++) {
      const a = round[i]!, r = trunkRadius(t, y, a);
      const k = j * (around + 1) + i;
      position.set([ax + Math.cos(a) * r, y, az + Math.sin(a) * r], k * 3);
      bark.set([(a + t.twist * TAU * (Math.max(y, 0) / t.fork)) * t.radius, y], k * 2);
    }
  }
  return sheet(position, bark, rings, around);
}

/** A tube along a bough's points, thick at its start and thin at its end. */
function boughGeometry(points: readonly XYZ[], radius: readonly [number, number], around: number, along: number, seed: number): BufferGeometry {
  // Grown, not joined: a curve through the points the rules know it by.
  const grown = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)), false, 'centripetal');
  const at = (s: number) => grown.getPoint(s);
  const position = new Float32Array((along + 1) * (around + 1) * 3);
  const bark = new Float32Array((along + 1) * (around + 1) * 2);
  let length = 0;
  let side = new Vector3(1, 0, 0);
  for (let j = 0; j <= along; j++) {
    const s = j / along;
    const p = at(s);
    const way = at(Math.min(s + 0.01, 1)).sub(at(Math.max(s - 0.01, 0))).normalize();
    side = side.sub(way.clone().multiplyScalar(side.dot(way))).normalize();
    const up = new Vector3().crossVectors(side, way);
    const r = radius[0] + (radius[1] - radius[0]) * Math.pow(s, 0.8);
    if (j > 0) length += p.distanceTo(at((j - 1) / along));
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * TAU;
      const rr = r * (1 + 0.11 * wobble(seed, a * 2, s * 9) + 0.07 * wobble(seed + 5, a, s * 31));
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
  const round = bearings(around, LESSER_FINS.map((a) => [a, a]));
  for (let j = 0; j < rings; j++) {
    const y = (j / (rings - 1)) ** 1.6;
    for (let i = 0; i <= around; i++) {
      const a = round[i]!, r = lesserRadius(y, a);
      const k = j * (around + 1) + i;
      position.set([Math.cos(a) * r, y - LESSER_SUNK, Math.sin(a) * r], k * 3);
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
#ifdef USE_INSTANCING
  vN = normalize(mat3(m) * (normal / vec3(dot(m[0].xyz,m[0].xyz), dot(m[1].xyz,m[1].xyz), dot(m[2].xyz,m[2].xyz))));
#else
  vN = normalize(mat3(m) * normal);
#endif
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
  return vec2(1.0 - smoothstep(w * 0.25, w, t), i);
}
/** How high the bark stands, 0 to 1, and which great ridge it is on. */
vec2 barkAt(vec2 q, float px) {
  vec2 big = ridges(q, 7.0, px);
  float fine = 0.28 * (1.0 - smoothstep(0.25, 1.0, px));
  return vec2(big.x * (1.0 - fine + fine * ridges(q + vec2(big.y * 3.1, 0.0), 1.6, px).x), big.y);
}
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN);
  float px = clamp(length(fwidth(vBark)), 0.02, 100.0);
  vec2 bark = barkAt(vBark, px);
  float crest = bark.x;
  float fibre = noiseAt(vBark * vec2(1.3, 0.07), px * 1.3);
  // The crests stand out from the furrows, which turns the face aside across them.
  vec3 side = normalize(cross(n, vec3(0.0, 1.0, 0.0)) + 1e-4);
  float e = max(0.25, px), slope = (barkAt(vBark + vec2(e, 0.0), px).x - crest) / e;
  n = normalize(n - side * clamp(slope * 0.9, -0.6, 0.6) * (1.0 - smoothstep(0.8, 3.0, px)));
  vec3 albedo = mix(vec3(0.16, 0.12, 0.09), vec3(0.2, 0.17, 0.14), fibre);
  albedo = mix(albedo, vec3(0.19, 0.19, 0.16), smoothstep(0.6, 0.8, noiseAt(vBark * vec2(0.05, 0.02), px * 0.05)) * 0.55);
  albedo = mix(vec3(0.075, 0.055, 0.04), albedo, 0.45 + 0.55 * crest);
  float moss = smoothstep(0.25, 0.75, n.y) * smoothstep(0.3, 0.6, noiseAt(vBark * 0.05, px * 0.05)) + 0.5 * smoothstep(0.62, 0.8, noiseAt(vBark * vec2(0.03, 0.008), px * 0.03)) * (1.0 - crest);
  albedo = mix(albedo, mix(vec3(0.05, 0.085, 0.03), vec3(0.13, 0.15, 0.05), fibre), clamp(moss, 0.0, 1.0));
  // Where the mere has stood, and where it stands.
  albedo *= mix(0.4, 1.0, smoothstep(0.5, 6.0, p.y));
  float seen = starSeen(p + n * 1.0);
  vec3 lit = starOn(p, n, seen) + airOn(p, n) + skyIn(p) * (0.55 + 0.3 * n.y) + uGround * (0.55 - 0.45 * n.y);
  lit = lit * underBody(p, n) + lampOn(p, n);
  vec3 col = albedo * lit * (0.62 + 0.38 * crest);
  // A broken line of pale lichen follows the old high water mark up the ribs.
  float tide = p.y - 4.0 - bark.y * 1.7 - fibre * 0.8;
  float bloom = (1.0 - smoothstep(0.15, 1.7, abs(tide))) * smoothstep(0.48, 0.8, fibre);
  float speckle = noiseAt(p.xz * 0.094 + p.y * vec2(0.035, 0.026), px * 0.094);
  col += vec3(0.008, 0.016, 0.004) * moss * (0.3 + 0.7 * fibre) * smoothstep(0.25, 0.73, speckle);
  col += vec3(0.17, 0.22, 0.065) * bloom * crest;
  // The light a waking seed sends out climbs the furrows, and the moss in them keeps some of it.
  vec2 woken = waking(p);
  col += vec3(0.03, 0.36, 0.27) * (1.0 - 0.85 * crest) * (0.55 * woken.x + (0.02 + 0.13 * clamp(moss, 0.0, 1.0)) * woken.y * exp(-p.y / 170.0)) * (0.4 + 0.6 * fibre);
  col += vec3(0.65, 0.33, 0.054) * returning(p) * (0.18 + crest) * (0.5 + moss);
  col += wellAir(p);
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`;

export interface Trees {
  great: { near: Mesh; far: Mesh; at: Vector3 }[];
  boughs: Mesh;
  leaves: Mesh;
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
  const limbs = land.info.great.flatMap((t) => t.boughs.map((b, k) => boughGeometry(b.points, b.radius, 14, 30, t.seed + k)));
  const leaves = understory(land, limbs, material.uniforms);
  const boughs = new Mesh(mergeGeometries(limbs), material);
  const count = land.info.lesser.length;
  const lesserNear = new InstancedMesh(lesserGeometry(32, 22), material, count);
  const lesserFar = new InstancedMesh(lesserGeometry(10, 7), material, count);
  for (const m of [lesserNear, lesserFar]) {
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    m.frustumCulled = false;
  }
  const shapes = land.info.lesser.map((t) => new Matrix4().makeRotationY(lesserTurn(t)).scale(new Vector3(t.radius, lesserTall(t), t.radius)).setPosition(t.at[0], 0, t.at[1]));
  const places = land.info.lesser.map((t) => new Vector3(t.at[0], 300, t.at[1]));
  return {
    great,
    boughs, leaves,
    lesserNear,
    lesserFar,
    update(camera) {
      const eye = camera.position;
      for (let i = 0; i < great.length; i++) {
        const g = great[i]!;
        const near = g.at.distanceTo(eye) < GREAT_NEAR;
        g.near.visible = near;
        g.far.visible = !near;
      }
      let n = 0, f = 0;
      const near2 = LESSER_NEAR * LESSER_NEAR;
      for (let i = 0; i < places.length; i++) {
        const p = places[i]!;
        const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z;
        if (dx * dx + dy * dy + dz * dz < near2) lesserNear.setMatrixAt(n++, shapes[i]!);
        else lesserFar.setMatrixAt(f++, shapes[i]!);
      }
      lesserNear.count = n;
      lesserFar.count = f;
      if (n > 0) {
        lesserNear.instanceMatrix.clearUpdateRanges();
        lesserNear.instanceMatrix.addUpdateRange(0, n * 16);
        lesserNear.instanceMatrix.needsUpdate = true;
      }
      if (f > 0) {
        lesserFar.instanceMatrix.clearUpdateRanges();
        lesserFar.instanceMatrix.addUpdateRange(0, f * 16);
        lesserFar.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

/** Added to the bearing of a leaf that hangs, which tells the shader. */
const HANGS = 10;

/** Interlocked crowns, prop roots and the nurse logs on the banks of the first descent. */
function understory(land: Land, limbs: BufferGeometry[], uniforms: Shared) {
  const blades: number[] = [], veins: number[] = [], faces: number[] = [];
  const strip = (points: readonly (readonly [Vector3, Vector3])[], a: number) => {
    points.forEach((pair, i) => {
      const j = blades.length / 3;
      pair.forEach((p, side) => {
        blades.push(p.x, p.y, p.z);
        veins.push(i / (points.length - 1), side * 2 - 1, a);
      });
      if (i) faces.push(j - 2, j - 1, j, j, j - 1, j + 1);
    });
  };
  // Fronds that rise, arch over and hang.
  const fan = ([x, y, z]: XYZ, radius: number, seed: number, leaves: number, joints: number) => {
    for (let leaf = 0; leaf < leaves; leaf++) {
      const a = seed + leaf * 2.4, l = radius * (0.85 + 0.4 * Math.sin(leaf * 7.4 + seed));
      const [c, s] = [Math.cos(a), Math.sin(a)];
      strip(Array.from({ length: joints + 1 }, (_, i) => {
        const t = i / joints, reach = l * (t - 0.12 * t * t), high = l * (1.25 * t - (1.35 + 0.3 * s) * t * t);
        const w = l * 0.21 * Math.sin(Math.PI * Math.min(0.06 + 0.94 * t ** 0.7, 1));
        const at = (side: number) => new Vector3(x + reach * c - side * w * s, y + high - Math.abs(w) * 0.35, z + reach * s + side * w * c);
        return [at(-1), at(1)] as const;
      }), a % TAU);
    }
  };
  // Curtains of moss let down from a limb.
  const curtain = (x: number, y: number, z: number, long: number, wide: number, seed: number) =>
    strip(Array.from({ length: 6 }, (_, i) => {
      const t = i / 5, [c, s] = [Math.cos(seed), Math.sin(seed)], w = (wide / 2) * (1 - 0.55 * t);
      return [new Vector3(x - w * c, y - t * long, z - w * s), new Vector3(x + w * c, y - t * long, z + w * s)] as const;
    }), HANGS + (seed % TAU));
  for (const { points: arch, radius, seed, root } of lowWood(land)) {
    limbs.push(boughGeometry(arch, radius, root ? 8 : 22, root ? 11 : 72, seed));
    const r = radius[0];
    if (root) {
      fan(arch[2]!, r * 1.8, seed, 8, 4);
      fan(arch[3]!, r * 1.3, -seed, 6, 4);
      continue;
    }
    const limb = new CatmullRomCurve3(arch.map(([x, y, z]) => new Vector3(x, y, z)), false, 'centripetal');
    for (let i = 1; i < 90; i++) {
      const p = limb.getPoint(i / 90), q = r * (1 - 0.46 * (i / 90) ** 0.8), own = 0.5 + 0.5 * Math.sin(i * 12.9 + seed);
      if (own > 0.3) curtain(p.x + Math.sin(i * 5.1) * q * 0.5, p.y - q * 0.35, p.z + Math.cos(i * 5.1) * q * 0.5, Math.min(p.y * 0.5, r * (0.75 + 2.6 * own ** 4)), r * (0.22 + 0.34 * own), i * 1.7);
    }
    for (let k = 1; k < arch.length; k++) {
      const [x, y, z] = arch[k - 1]!, [u, v, w] = arch[k]!;
      for (let i = 0; i < 3; i++) {
        const f = i / 3, a = x + i * 73;
        const reach = r * (1 - 0.46 * ((k - 1 + f) / (arch.length - 1)) ** 0.8);
        fan([x + (u - x) * f, y + (v - y) * f + reach * 0.76, z + (w - z) * f + Math.sin(a) * reach * 0.6], r * (0.79 + 0.37 * Math.cos(a)), a, 13, 7);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(blades, 3));
  g.setAttribute('aVein', new Float32BufferAttribute(veins, 3));
  g.setIndex(faces);
  const leaves = new Mesh(g, new ShaderMaterial({
    uniforms, side: DoubleSide, alphaToCoverage: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `
      attribute vec3 aVein;
      uniform float uTime;
      varying vec3 vP, vLeaf;
      void main() {
        vLeaf = aVein;
        vP = position;
        float gust = sin(position.x * 0.028 + uTime * 1.43 + aVein.z);
        vP.xz += aVein.x * aVein.x * vec2(1.4, 0.65) * gust * (aVein.z > 9.0 ? 1.8 : 1.0);
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: `${AIR}
      ${GARDEN}
      varying vec3 vP, vLeaf;
      void main() {
        bool hangs = vLeaf.z > 9.0;
        float t = vLeaf.x, s = abs(vLeaf.y), own = fract(vLeaf.z * 7.31), thread = 1.0;
        // How much of the pixel the leaf fills. Threads finer than a pixel become an even veil, so none of them crawls.
        float u = hangs ? vLeaf.y * 11.0 + own * 9.0 + 0.5 * sin(t * 9.0 + own * 20.0) : (t - s * 0.10) * 19.0;
        float px = max(fwidth(u), 1e-4), fine = smoothstep(0.35, 1.0, px), f = abs(fract(u) - 0.5) * 2.0, wide, fills;
        if (hangs) {
          // Threads of moss, each as long as it has grown.
          thread = mix(hash12(vec2(floor(u), own)), 0.5, fine);
          float grown = (0.3 + 0.7 * thread) * (1.0 - 0.55 * s * s);
          wide = mix(0.95, 0.2, min(t / grown, 1.0));
          fills = clamp(0.5 + (grown - t) / max(fwidth(t), 1e-4), 0.0, 1.0);
        } else {
          // Leaflets in pairs off a midrib, close at the foot and open at the tip.
          wide = s > 0.09 ? min(mix(1.1, 0.45, s), 1.0) : 1.0;
          fills = 1.0;
        }
        if (wide < 1.0) fills *= mix(clamp(0.5 + (wide - f) / (2.0 * px), 0.0, 1.0), wide, fine);
        // It is laid down by its samples and again by its alpha, so each does the root of the work.
        fills = sqrt(fills);
        if (fills < 0.1) discard;
        vec3 to = uStar.xyz - vP;
        // Thin enough for the light behind it to come through.
        float through = pow(max(dot(normalize(vP - cameraPosition), normalize(vec3(uStar.x, 700.0, uStar.z) - vP)), 0.0), 3.0) * exp(-length(vP.xz) / 1500.0);
        vec3 leaf = hangs ? mix(vec3(0.016, 0.034, 0.022), vec3(0.052, 0.062, 0.026), own) : mix(vec3(0.010, 0.036, 0.024), vec3(0.070, 0.115, 0.034), t * (0.5 + 0.5 * own));
        vec3 c = leaf * (0.24 + 0.4 * t) * (1.0 + 0.4 * own) * (1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.5, s))) + leaf * vec3(2.0, 1.5, 0.6) * through * (0.3 + 0.7 * t);
        c += leaf * starOn(vP, normalize(to), starSeen(vP)) * 0.7;
        // Where the light has come back the young ends of the leaves turn to gold.
        c = mix(c, c * 1.3 + vec3(0.30, 0.25, 0.045) * t * t * (0.5 + 0.8 * own), returning(vP));
        // The threads lie in each other's shade, deepest where they leave the bark.
        if (hangs) c *= (0.25 + 0.75 * thread) * mix(0.12, 0.8, smoothstep(0.02, 0.6, t)) * (0.6 + 0.4 * sin(vLeaf.y * 69.0 + own * 56.0));
        gl_FragColor = vec4(hazeTo(c, cameraPosition, vP) * fills, fills);
      }`,
  }));
  leaves.renderOrder = 1;
  return leaves;
}
