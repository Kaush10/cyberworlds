import { type BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, OctahedronGeometry, PlaneGeometry, ShaderMaterial } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { HAZE } from './air';
import { PLACE, SEEN, STORED, TOOLS, WALL_LIGHT } from './matter';
import { SHEER } from './wires';
import type { Kind, World } from './world';

const PLANT = /* glsl */ `
attribute vec4 iPlant;     // place in the town, and size
attribute vec3 iWhere;     // turn about the axis, storeys down, its dice
uniform float uWiden;      // the fewer are drawn, the wider each
`;

const VINE_VERT = /* glsl */ `
uniform float uReflect;
uniform float uTime;
uniform float uPxPerRad;
${STORED}
${WALL_LIGHT}
${PLANT}
varying vec3 vP;
varying vec3 vMirror;
varying vec2 vUv;
varying vec3 vLight;
varying vec3 vSize;        // metres across, metres long, its dice
varying float vPx;
void main() {
  vec3 at = (modelMatrix * vec4(iPlant.xyz, 1.0)).xyz, to = at - cameraPosition;
  float dist = length(to), px = dist / uPxPerRad;
  vec3 r = normalize(cross(to, vec3(0.0, 1.0, 0.0)));
  vPx = px;
  vUv = position.xy * 2.0;
  vLight = wallLight(iWhere.xy);
  float wide = max(4.6 * uWiden, 0.8 * px), down = 0.5 - position.y;
  vSize = vec3(wide, iPlant.w, iWhere.z);
  // The wind takes the ends first.
  float sway = (sin(uTime * 0.62 + at.x * 0.006 + at.z * 0.004) + 0.35 * sin(uTime * 1.5 + at.y * 0.05 + iWhere.z * 6.0)) * down * down * iPlant.w * 0.055;
  vec3 p = at + r * position.x * 2.0 * wide - vec3(0.0, down * iPlant.w, 0.0) + vec3(0.8, 0.0, -0.5) * sway;
  vMirror = p; vP = p;
  if (uReflect > 0.5) vP.y = -vP.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const VINE_FRAG = /* glsl */ `
${AIR}
${HAZE}
${TOOLS}
${SEEN}
varying vec2 vUv;
varying vec3 vLight;
varying vec3 vSize;
varying float vPx;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  // Five strands side by side, each a zigzag of leaves that thin to a point.
  float x = vUv.x * vSize.x, y = clamp(0.5 - vUv.y * 0.5, 0.0, 1.0) * vSize.y;
  float cell = vSize.x * 0.29, i = floor(x / cell + 0.5);
  vec3 h = hash33(vec3(i, vSize.z * 91.0, 3.0));
  float f = y / vSize.y / mix(0.45, 1.0, h.x);
  if (f > 1.0) discard;
  float leaf = 0.62 * (1.2 - 0.75 * f), row = y / 0.95, j = floor(row);
  vec3 k = hash33(vec3(j, i, vSize.z * 57.0));
  vec2 q = vec2(x - i * cell - (h.y - 0.5) * cell * 0.5 - (k.x - 0.5) * 1.1, (row - j - 0.5) * 0.95 - (k.y - 0.5) * 0.4);
  float turn = (k.z - 0.5) * 1.8;
  q = vec2(q.x * cos(turn) - q.y * sin(turn), q.x * sin(turn) + q.y * cos(turn));
  float d = length(q * vec2(1.7, 1.0)) - leaf;
  float one = clamp(0.5 - d / max(vPx * 1.5, 0.05), 0.0, 1.0);
  // A cord holds them together. Smaller than a pixel it is all one thin green shade.
  float cord = clamp(0.5 - (abs(q.x) - 0.08) / max(vPx, 0.05), 0.0, 1.0) * min(0.16 / vPx, 1.0) * (1.0 - smoothstep(0.3, 1.5, vPx));
  float a = mix(max(one, cord), 0.62 * (1.0 - 0.75 * f) * (1.0 - vUv.x * vUv.x * 0.6), smoothstep(0.35, 1.1, vPx));
  vec3 c = mix(vec3(0.012, 0.034, 0.013), vec3(0.060, 0.098, 0.032), k.x * 0.8);
  float up = 0.35 + 0.5 * k.y;
  if (a < 0.02) discard;
  gl_FragColor = vec4(throughAir(c * (vLight * 1.6 + uAmb * 0.3) * mix(0.4, 1.5, up)) * a, a);
}
`;

const CROWN_VERT = /* glsl */ `
${PLACE}
${STORED}
${WALL_LIGHT}
${PLANT}
varying vec3 vN;
varying vec3 vLight;
varying vec3 vPod;         // place in the crown, as a share of its size, and its dice
void main() {
  float a = iWhere.z * 6.2832, c = cos(a), s = sin(a);
  mat3 spin = mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
  mat4 m = modelMatrix;
  vN = turned(mat3(m), spin * normal);
  vLight = wallLight(iWhere.xy);
  vPod = vec3(position.z, iWhere.z, 0.0);
  place(m * vec4(iPlant.xyz + spin * position * iPlant.w * uWiden, 1.0));
}
`;

const CROWN_FRAG = /* glsl */ `
${AIR}
${HAZE}
${TOOLS}
${SEEN}
uniform float uPxPerRad;
varying vec3 vN;
varying vec3 vLight;
varying vec3 vPod;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  float px = distance(vP, cameraPosition) / uPxPerRad;
  vec3 n = normalize(vN);
  // Leaves a hand to a metre across: they break up the light, and past a pixel only their mean is left.
  float l1 = max(log2(px * 0.55 * 16.0), 0.0), l2 = max(log2(px * 2.1 * 16.0), 0.0);
  float g = softAt(vP * 0.55, l1), f = softAt(vP * 2.1, l2);
  // Near enough to tell leaves apart, a crown ends in leaves and not in the edge of a pod.
  if (abs(dot(n, eyeWay())) < (0.2 + 1.7 * (f - 0.35)) * (1.0 - smoothstep(0.1, 0.35, px))) discard;
  float leaf = clamp(1.0 + (g - 0.5) * 3.2 + (f - 0.5) * 3.6, 0.12, 2.2);
  float up = (0.5 + 0.5 * n.y) * mix(0.35, 1.0, clamp(vPod.x * 0.9 + 0.1, 0.0, 1.0));
  vec3 c = mix(vec3(0.010, 0.029, 0.012), vec3(0.048, 0.082, 0.026), clamp(0.15 + 0.5 * vPod.y + (g - 0.5) * 1.6, 0.0, 1.0));
  float near = 1.0 - smoothstep(0.05, 0.4, px);
  vec3 col = c * (vLight * (1.0 + near) + uAmb * 0.35 * near) * leaf * mix(0.35, 1.45, up);
  // The low sun comes through the thin ones.
  col += vec3(0.16, 0.22, 0.035) * uSunCol * 0.030 * pow(max(dot(eyeWay(), uSunDir), 0.0), 3.0) * leaf;
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`;

/** Pods heaped as a crown, one unit wide, standing on its lip. */
function crown(pods: number, make: () => BufferGeometry, seed: number): BufferGeometry {
  let s = seed;
  const dice = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const at: number[] = [], normal: number[] = [];
  const pod = make().toNonIndexed().getAttribute('position');
  for (let i = 0; i < pods; i++) {
    const a = ((i + dice()) / pods) * Math.PI * 2, r = pods > 1 ? Math.sqrt(dice()) : 0;
    const size = pods > 1 ? (0.26 + 0.24 * dice()) * (8 / pods) ** 0.33 : 0.85;
    const [x, y, z] = [r * Math.cos(a), r * Math.sin(a), pods > 1 ? 0.95 - 0.62 * r * r : 0.5];
    for (let v = 0; v < pod.count; v++) {
      const [px, py, pz] = [pod.getX(v), pod.getY(v), pod.getZ(v)];
      at.push(x + px * size, y + py * size, z + pz * size * 0.72);
      const l = Math.hypot(px, py, pz / 0.72);
      normal.push(px / l, py / l, pz / 0.72 / l);
    }
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  return g;
}
const CROWNS = [crown(6, () => new IcosahedronGeometry(1, 0), 11), crown(4, () => new OctahedronGeometry(1, 0), 12), crown(1, () => new OctahedronGeometry(1, 0), 13)];

export type Plants = InstancedBufferGeometry;
export interface Gardens {
  /** The same trees at three distances. */
  crowns: Plants[];
  vines: Plants;
}

/** The gardens of one kind of town. Plants stand in a shuffled order, so that drawing the first half thins them evenly. */
export function gardens(world: World, kind: Kind): Gardens {
  const { L, A, B, K } = world.info.kinds[kind];
  const rows = (name: 'trees' | 'vines', step: number, sizeAt: number) => {
    const from = world.numbers(`${kind}/${name}`), n = from.length / step;
    const plant = new Float32Array(n * 4), where = new Float32Array(n * 3);
    let seed = 7;
    const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(dice() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    order.forEach((q, i) => {
      const o = q * step;
      const [x, y, z] = [from[o]!, from[o + 1]!, from[o + 2]!];
      const t = -z / L, middle = K * (1.55 * t - 1.75 * t * t);
      plant.set([x, y, z, from[o + sizeAt]!], i * 4);
      where.set([((Math.atan2(y / B, (x - middle) / A) / (Math.PI * 2)) % 1 + 1) % 1, -z / 6, dice()], i * 3);
    });
    return { iPlant: new InstancedBufferAttribute(plant, 4), iWhere: new InstancedBufferAttribute(where, 3) };
  };
  const trees = rows('trees', 4, 3), hung = rows('vines', 5, 4);
  const planted = (shape: BufferGeometry, own: typeof trees): Plants => {
    const g = new InstancedBufferGeometry();
    g.index = shape.index;
    for (const [name, a] of [...Object.entries(shape.attributes), ...Object.entries(own)]) g.setAttribute(name, a);
    return g;
  };
  return { crowns: CROWNS.map((c) => planted(c, trees)), vines: planted(new PlaneGeometry(1, 1), hung) };
}

export const crownMaterial = (shared: Shared, own: Shared) => new ShaderMaterial({ uniforms: { ...shared, ...own, uLo: { value: [0, 0, 0] }, uSize: { value: [1, 1, 1] } }, vertexShader: CROWN_VERT, fragmentShader: CROWN_FRAG });
export const vineMaterial = (shared: Shared, own: Shared) => new ShaderMaterial({ uniforms: { ...shared, ...own }, vertexShader: VINE_VERT, fragmentShader: VINE_FRAG, ...SHEER });
