import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { hash2 } from '../../sim/math';
import type { Vec3 } from '../../sim/world/space';
import type { Land } from './land';
import { GARDEN, type GardenUniforms } from './light';

const TAU = Math.PI * 2;
/** Colonies about each seed, and the rest, out over the mere. */
const NEAR = 9, FAR = 54;
/** Metres a second at which they open outward from a seed as it wakes. */
const SPREADS = 60;

/** A round leaf a metre across the half, slit to its stalk, with its rim turned up. */
function leaf(): BufferGeometry {
  const at: number[] = [], index: number[] = [], around = 22;
  const rings = [[0, 0], [0.62, 0.004], [0.95, 0.012], [1, 0.07]] as const;
  for (const [r, y] of rings) for (let i = 0; i <= around; i++) {
    const a = 0.13 + (i / around) * (TAU - 0.26);
    at.push(r * Math.cos(a), y, r * Math.sin(a));
  }
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < around; i++) {
    const j = k * (around + 1) + i;
    if (k) index.push(j, j + 1, j + around + 1);
    index.push(j + 1, j + around + 2, j + around + 1);
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setIndex(index);
}

/** Three whorls of petals, as how far along each point is, how far to its side, which way the petal faces and its whorl; the card folds them. */
function flower(): BufferGeometry {
  const at: number[] = [], whorl: number[] = [], index: number[] = [];
  for (const [w, count] of [[0, 9], [1, 8], [2, 6]] as const) for (let i = 0; i < count; i++) {
    const j = at.length / 3;
    for (const [along, wide] of [[0, 0.05], [0.45, 0.17], [0.8, 0.13], [1, 0]] as const) for (const side of [-1, 1]) {
      at.push(along, side * wide, (i + w * 0.5) / count * TAU);
      whorl.push(w);
    }
    for (let k = 0; k < 3; k++) index.push(j + 2 * k, j + 2 * k + 1, j + 2 * k + 2, j + 2 * k + 1, j + 2 * k + 3, j + 2 * k + 2);
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setAttribute('aWhorl', new Float32BufferAttribute(whorl, 1)).setIndex(index);
}

interface Leaf {
  /** Where it floats, how wide it is, and its own chance. */
  at: [number, number, number, number];
  /** Which seed wakes it, how far that is, and which way it is turned. */
  by: [number, number, number];
}

/** Colonies of leaves on open water, thickest about the seeds; none on land or among a great tree's roots. */
export function strew(land: Land, seeds: readonly Vec3[]): Leaf[] {
  const own = (...n: [number, number]) => hash2(...n);
  const middles = [
    ...seeds.flatMap(({ x, z }, s) => Array.from({ length: NEAR }, (_, i) => ({ x, z, a: TAU * (i / NEAR + 0.1 * own(i, s)), away: 34 + 150 * own(i, s + 10) }))),
    ...Array.from({ length: FAR }, (_, i) => ({ x: 0, z: 0, a: TAU * own(i, 20), away: 1500 * Math.sqrt(own(i, 21)) })),
  ];
  return middles.flatMap(({ x, z, a, away }, c) => {
    const cx = x + away * Math.cos(a), cz = z + away * Math.sin(a), count = 7 + Math.floor(12 * own(c, 30));
    // Set as seeds are in a flower's head, each a turn on from the last, so they lie close and do not cover one another.
    return Array.from({ length: count }, (_, i): Leaf => {
      const size = 1.5 + 2.9 * own(c, 40 + i) ** 1.6, out = 5.4 * Math.sqrt(i + 0.3), turn = i * 2.39996 + c;
      const px = cx + out * Math.cos(turn), pz = cz + out * Math.sin(turn);
      const far = seeds.map((s) => Math.hypot(px - s.x, pz - s.z)), nearest = far.indexOf(Math.min(...far));
      return { at: [px, pz, size, own(c, 70 + i)], by: [nearest, far[nearest]!, TAU * own(c, 100 + i)] };
    });
  }).filter(({ at: [x, z] }) => land.ground.at(x, z) < -0.8 && !land.info.great.some((t) => Math.hypot(x - t.at[0], z - t.at[1]) < 2.1 * t.radius));
}

const LEAF = /* glsl */ `
  vN = vec3(0.0, 1.0, 0.0);
  p = position * vec3(aAt.z, aAt.z, aAt.z);
  vIn = position;`;
const FLOWER = /* glsl */ `
  // Shut, every petal stands up over the heart; open, each whorl lies further back than the one inside it.
  float open = max(0.86 * smoothstep(0.0, 1.0, uWoken[int(aBy.x)] * ${(SPREADS / 160).toFixed(4)} - aBy.y / 160.0), uNoon);
  float back = mix(0.10 + 0.05 * aWhorl, 1.36 - 0.42 * aWhorl, open);
  float s = position.x, bend = back + (0.5 - 0.35 * open) * (s - 0.5) * (open - 0.6);
  vec2 rise = vec2(0.06 + s * sin(bend), s * cos(bend));
  float fold = position.y * mix(1.25, 1.0, open), a = position.z;
  vec3 out_ = vec3(cos(a), 0.0, sin(a)), side = vec3(-sin(a), 0.0, cos(a));
  // A petal is a shallow boat: its sides stand up from its middle.
  p = out_ * rise.x + side * fold + vec3(0.0, rise.y, 0.0) + (vec3(0.0, sin(bend), 0.0) - out_ * cos(bend)) * abs(position.y) * 0.45;
  vN = normalize(vec3(0.0, sin(bend), 0.0) - out_ * cos(bend) + side * position.y * 2.0);
  p *= 0.62 + 0.34 * aAt.w;
  p.y += 0.06;
  vIn = vec3(s, open, aWhorl);`;

const vertex = (body: string, more = '') => /* glsl */ `
uniform float uTime, uReflect, uPlane, uNoon;
uniform float uWoken[3];
attribute vec4 aAt;
attribute vec3 aBy;
${more}
varying vec3 vP, vN, vIn;
varying float vOwn;
void main() {
  vec3 p;
  ${body}
  vOwn = aAt.w;
  float c = cos(aBy.z), s_ = sin(aBy.z);
  p.xz = mat2(c, s_, -s_, c) * p.xz;
  vN.xz = mat2(c, s_, -s_, c) * vN.xz;
  // The mere breathes under them.
  float t = uTime * 0.55 + aAt.w * 40.0;
  p.y += 0.07 + 0.03 * sin(t) + 0.012 * dot(p.xz, vec2(sin(t * 0.8), cos(t * 0.7)));
  vec4 w = modelMatrix * vec4(aAt.x + p.x, p.y, aAt.y + p.z, 1.0);
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const fragment = (body: string) => /* glsl */ `
${AIR}
${GARDEN}
uniform float uNoon;
varying vec3 vP, vN, vIn;
varying float vOwn;
void main() {
  vec3 n = normalize(vN), c, own = vec3(0.0);
  float through = 0.0;   // of the light on its other side, what comes through
  ${body}
  float seen = starSeen(vP);
  vec3 light = starOn(vP, n, seen) + through * starOn(vP, -n, seen) + uAmb * (0.75 + 0.45 * n.y) + skyIn(vP) + airOn(vP, n);
  gl_FragColor = vec4(hazeTo(c * light + own, cameraPosition, vP), 1.0);
}`;

/** Leaves on the mere, and flowers on some of them that open as each seed wakes, those nearest it first, and all of them wide at noon. */
export function lilies(shared: Shared, garden: GardenUniforms, land: Land, seeds: readonly Vec3[]): { group: Group; open: (woken: readonly number[], noon: number) => void } {
  const all = strew(land, seeds), uWoken = { value: [0, 0, 0] }, uNoon = { value: 0 };
  const uniforms = { ...shared, ...garden, uWoken, uNoon };
  const many = (from: BufferGeometry, some: readonly Leaf[], vertexShader: string, fragmentShader: string) => {
    const g = new InstancedBufferGeometry();
    for (const [name, a] of Object.entries(from.attributes)) g.setAttribute(name, a);
    g.setIndex(from.index);
    g.setAttribute('aAt', new InstancedBufferAttribute(new Float32Array(some.flatMap((l) => l.at)), 4));
    g.setAttribute('aBy', new InstancedBufferAttribute(new Float32Array(some.flatMap((l) => l.by)), 3));
    g.instanceCount = some.length;
    const mesh = new Mesh(g, new ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: DoubleSide }));
    mesh.frustumCulled = false;
    return mesh;
  };
  const group = new Group();
  group.add(
    many(leaf(), all, vertex(LEAF), fragment(/* glsl */ `
      float r = length(vIn.xz), a = atan(vIn.z, vIn.x);
      float px = fwidth(r * a), vein = 1.0 - smoothstep(0.012, 0.03 + px, abs(fract(a * 2.5465 + 0.5) - 0.5) * r * 0.39);
      c = mix(vec3(0.045, 0.13, 0.05), vec3(0.10, 0.19, 0.05), 0.6 * vOwn + 0.4 * r);
      c = mix(c, vec3(0.17, 0.27, 0.11), 0.6 * vein * (1.0 - smoothstep(0.02, 0.2, px)));
      c = mix(c, vec3(0.24, 0.07, 0.09), smoothstep(0.93, 1.0, r) * 0.75);`)),
    many(flower(), all.filter((l) => l.at[3] > 0.6), vertex(FLOWER, 'attribute float aWhorl;'), fragment(/* glsl */ `
      if (!gl_FrontFacing) n = -n;
      through = 0.55;
      vec3 blush = mix(vec3(0.86, 0.36, 0.46), vec3(0.88, 0.72, 0.42), smoothstep(0.75, 0.95, vOwn));
      c = mix(vec3(0.86, 0.83, 0.76), blush, smoothstep(0.25, 1.0, vIn.x) * 0.8);
      // Awake, its heart keeps a little of the light it was given.
      own = vec3(1.0, 0.62, 0.2) * vIn.y * (0.03 + 0.9 * pow(max(1.0 - vIn.x, 0.0), 3.0)) * (0.5 + 0.5 * uNoon);`)),
  );
  return { group, open: (woken, noon) => void ((uWoken.value = woken as number[]), (uNoon.value = noon)) };
}
