import { type BufferGeometry, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Group, Matrix4, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { HAZE } from './air';
import { Copies, type Kit, SMALL } from './kit';
import { PLACE, SEEN, STORED, TOOLS, WALL_LIGHT } from './matter';
import { SHEER } from './wires';
import type { Kind, World } from './world';

const PLANT = /* glsl */ `
attribute vec4 iPlant;     // place in the town, and size
attribute vec4 iWhere;     // turn about the axis, storeys down, its dice, and which way is out
uniform float uWiden;      // the fewer are drawn, the wider each
uniform vec2 uNear;        // metres from the eye within which the real shelves and the real harps stand instead
`;

/** Bunches of harps, each a picture of the real ones that shows how much of the sky they cover. */
const HARP_VERT = /* glsl */ `
uniform float uReflect;
uniform float uTime;
uniform vec2 uBunch;
${STORED}
${WALL_LIGHT}
${PLANT}
varying vec3 vP;
varying vec3 vMirror;
varying vec2 vUv;
varying vec3 vLight;
varying float vShow;
float bunchSize(float size) { return clamp(size / 40.0, 0.75, 1.5); }
void main() {
  vec3 at = (modelMatrix * vec4(iPlant.xyz, 1.0)).xyz, to = at - cameraPosition;
  float dist = length(to), s = bunchSize(iPlant.w) * uWiden;
  vec3 r = normalize(cross(to, vec3(0.0, 1.0, 0.0)));
  vShow = smoothstep(uNear.y * 0.82, uNear.y, dist);
  float cell = floor(iWhere.z * 4.0), down = 0.5 - position.y;
  vUv = vec2((cell + 0.5 + position.x * 0.98 * (fract(iWhere.z * 8.0) < 0.5 ? 1.0 : -1.0)) * 0.25, 1.0 - down);
  vLight = wallLight(iWhere.xy);
  // The wind takes the ends first.
  float sway = sin(uTime * 1.571 - dot(at.xz, vec2(0.848, -0.530)) * 0.1745 + iWhere.z * 0.9) * down * down * 1.1;
  vec3 p = at + r * position.x * uBunch.x * s - vec3(0.0, down * uBunch.y * s, 0.0) + vec3(0.848, 0.0, -0.530) * sway;
  vMirror = p; vP = p;
  if (uReflect > 0.5) vP.y = -vP.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const HARP_FRAG = /* glsl */ `
${AIR}
${HAZE}
${SEEN}
uniform sampler2D uHarps;
varying vec2 vUv;
varying vec3 vLight;
varying float vShow;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  vec3 k = texture(uHarps, vUv).rgb;
  float all = k.r + k.g + k.b, a = min(all * 2.0, 1.0) * vShow;
  if (a < 0.01) discard;
  vec3 e = vLight * 1.25 + uAmb * 0.3;
  float sun = pow(max(dot(eyeWay(), uSunDir), 0.0), 3.0);
  // Threads drink light from behind, and shine with what they have drunk.
  vec3 c = (k.r * vec3(0.042, 0.055, 0.016) * (e + uSunCol * 0.16 * sun) + k.g * vec3(0.012, 0.020, 0.011) * e + k.b * vec3(0.55, 0.48, 0.32) * e) / all;
  gl_FragColor = vec4(throughAir(c) * a, a);
}
`;

const FELT_VERT = /* glsl */ `
${PLACE}
${STORED}
${WALL_LIGHT}
${PLANT}
varying vec3 vN;
varying vec3 vLight;
varying vec2 vRoll;        // metres along the shelf, and how far over the lip
void main() {
  float c = cos(iWhere.w), s = sin(iWhere.w), size = iPlant.w * 0.062;
  // Along the wall, out from it, up: each lies a little differently, and hangs over more in some places than in others.
  vec3 q = position * vec3(uWiden * (fract(iWhere.z * 16.0) < 0.5 ? 1.0 : -1.0), 1.0, position.z < 0.0 ? 0.8 + 1.1 * fract(iWhere.z * 7.0) : 1.0) * size;
  mat3 lie = mat3(-s, c, 0.0, c, s, 0.0, 0.0, 0.0, 1.0);
  vec4 at = modelMatrix * vec4(iPlant.xyz, 1.0);
  if (distance(at.xyz, cameraPosition) < uNear.x) q = vec3(0.0);
  vN = turned(mat3(modelMatrix), lie * normal);
  vLight = wallLight(iWhere.xy);
  vRoll = vec2(q.x, position.z);
  place(at + modelMatrix * vec4(lie * q, 0.0));
}
`;
const FELT_FRAG = /* glsl */ `
${AIR}
${HAZE}
${TOOLS}
${SEEN}
uniform float uPxPerRad;
varying vec3 vN;
varying vec3 vLight;
varying vec2 vRoll;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  float px = distance(vP, cameraPosition) / uPxPerRad;
  vec3 n = normalize(vN);
  // Matted cords, combed over the lip by what runs down them.
  float g = softAt(vP * vec3(0.5, 0.16, 0.5), max(log2(px * 8.0), 0.0)), f = softAt(vP * vec3(2.6, 0.7, 2.6), max(log2(px * 42.0), 0.0));
  float matted = clamp(1.0 + (g - 0.5) * 2.4 + (f - 0.5) * 2.6, 0.2, 2.0);
  vec3 c = mix(vec3(0.007, 0.010, 0.005), vec3(0.026, 0.031, 0.011), clamp(0.5 + (g - 0.5) * 2.0, 0.0, 1.0)) * matted;
  vec3 col = c * (vLight * 1.25 + uAmb * 0.2) * mix(0.35, 1.3, 0.5 + 0.5 * n.y) * mix(0.6, 1.0, smoothstep(-4.0, 1.0, vRoll.y));
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`;

/** A shelf of felt forty metres long that lies on its lip and hangs over it: x along, y out, z up. The kit's own, drawn with few lines. */
function felt(steps: number, profile: readonly (readonly [out: number, up: number])[]): BufferGeometry {
  const at: number[] = [], index: number[] = [], wide = profile.length;
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * 2 - 1, end = Math.sqrt(Math.max(1 - x ** 4, 0)), hang = 0.72 + 0.28 * Math.sin(i * 2.4 + 0.7);
    for (const [out, up] of profile) at.push(x * 20, out * (0.35 + 0.65 * end), (up < 0 ? up * hang : up) * end);
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < wide - 1; j++) { const q = i * wide + j; index.push(q, q + wide, q + 1, q + 1, q + wide, q + wide + 1); }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const ROLL = [[-6, 0.7], [-1.5, 1.8], [1.6, 1.4], [2.7, -0.6], [1.9, -3.2], [0.3, -4.4]] as const;
const FELTS = [felt(5, [ROLL[0], ROLL[2], ROLL[3], ROLL[5]]), felt(3, [ROLL[0], ROLL[2], ROLL[5]])];

export type Plants = InstancedBufferGeometry;
export interface Gardens {
  /** The same shelves at two distances. */
  felts: Plants[];
  harps: Plants;
}

/** The gardens of one kind of town. Plants stand in a shuffled order, so that drawing the first half thins them evenly. */
export function gardens(world: World, kind: Kind): Gardens {
  const { L, A, B, K } = world.info.kinds[kind];
  const rows = (name: 'trees' | 'vines', step: number, sizeAt: number) => {
    const from = world.numbers(`${kind}/${name}`), n = from.length / step;
    const plant = new Float32Array(n * 4), where = new Float32Array(n * 4);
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
      const t = -z / L, middle = K * (1.55 * t - 1.75 * t * t), a = Math.atan2(y / B, (x - middle) / A);
      plant.set([x, y, z, from[o + sizeAt]!], i * 4);
      where.set([((a / (Math.PI * 2)) % 1 + 1) % 1, -z / 6, dice(), Math.atan2(Math.sin(a) / B, Math.cos(a) / A)], i * 4);
    });
    return { iPlant: new InstancedBufferAttribute(plant, 4), iWhere: new InstancedBufferAttribute(where, 4) };
  };
  const planted = (shape: BufferGeometry, own: ReturnType<typeof rows>): Plants => {
    const g = new InstancedBufferGeometry();
    g.index = shape.index;
    for (const [name, a] of [...Object.entries(shape.attributes), ...Object.entries(own)]) g.setAttribute(name, a);
    return g;
  };
  const trees = rows('trees', 4, 3), hung = rows('vines', 5, 4);
  return { felts: FELTS.map((c) => planted(c, trees)), harps: planted(new PlaneGeometry(1, 1), hung) };
}

export const feltMaterial = (shared: Shared, own: Shared) => new ShaderMaterial({ uniforms: { ...shared, ...own, uLo: { value: [0, 0, 0] }, uSize: { value: [1, 1, 1] } }, vertexShader: FELT_VERT, fragmentShader: FELT_FRAG, side: 2, userData: SMALL });
export const harpMaterial = (shared: Shared, own: Shared, kit: Kit) =>
  new ShaderMaterial({ uniforms: { ...shared, ...own, uHarps: { value: kit.harps }, uBunch: { value: [kit.bunches.wide, kit.bunches.tall] } }, vertexShader: HARP_VERT, fragmentShader: HARP_FRAG, userData: SMALL, ...SHEER });

interface Spot { far: number; town: Matrix4; plants: Plants; i: number }
/** How many of each stand near the eye at once, and from how far. */
const SHELVES = 60, FULL = 5, SHELF_FAR = 170, BUNCHES = 9, BUNCH_FAR = 62;

/** The gardens within reach of the eye, made of the kit's own felt, harps and falling water. */
export class NearGarden {
  readonly group = new Group();
  /** Out to where the real shelves and harps stand; beyond it their pictures do. */
  readonly reach = { value: [0, 0] as [number, number] };
  private readonly felt: Copies;
  private readonly feltFar: Copies;
  private readonly water: Copies;
  private readonly harps: Record<string, Copies>;

  constructor(private readonly kit: Kit) {
    this.felt = new Copies(kit, 'felt', FULL);
    this.feltFar = new Copies(kit, 'felt_far', SHELVES);
    this.water = new Copies(kit, 'water_fall', 12);
    this.harps = { harp_large: new Copies(kit, 'harp_large', BUNCHES * 4), harp_middle: new Copies(kit, 'harp_middle', BUNCHES * 8), harp_small: new Copies(kit, 'harp_small', BUNCHES * 14) };
    this.group.add(...[this.felt, this.feltFar, this.water, ...Object.values(this.harps)].map((c) => c.group));
    this.water.group.traverse((m) => (m.renderOrder = 12));
  }

  /** Takes the nearest few of all that hangs in the towns by the eye. */
  update(eye: Vector3, towns: readonly { at: Matrix4; garden: Gardens }[]) {
    const all = [this.felt, this.feltFar, this.water, ...Object.values(this.harps)];
    for (const c of all) c.begin();
    const [shelves, reach] = nearest(eye, towns.map((t) => [t.at, t.garden.felts[0]!]), SHELF_FAR, SHELVES);
    const m = new Matrix4(), one = new Matrix4(), at = new Vector3(), x = new Vector3(), y = new Vector3(), z = new Vector3(), up = new Vector3(0, 1, 0);
    const stand = (s: Spot, size: number) => {
      const p = s.plants.getAttribute('iPlant'), w = s.plants.getAttribute('iWhere'), out = w.getW(s.i);
      at.set(p.getX(s.i), p.getY(s.i), p.getZ(s.i)).applyMatrix4(s.town);
      // The kit's z looks back into the wall.
      z.set(-Math.cos(out), -Math.sin(out), 0).transformDirection(s.town);
      z.y = 0;
      z.normalize();
      x.crossVectors(up, z);
      return m.makeBasis(x, y.copy(up), z).scale(at2.setScalar(size)).setPosition(at);
    };
    shelves.forEach((s, k) => {
      const dice = s.plants.getAttribute('iWhere').getZ(s.i), size = s.plants.getAttribute('iPlant').getW(s.i) * 0.062;
      stand(s, size).multiply(one.makeTranslation(-20, 0, 0));
      (k < FULL ? this.felt : this.feltFar).add(m, dice);
      if (dice < 0.2) this.water.add(m.multiply(one.makeTranslation(12 + dice * 80, 0, 0)), dice);
    });
    const [bunches, close] = nearest(eye, towns.map((t) => [t.at, t.garden.harps]), BUNCH_FAR, BUNCHES);
    for (const s of bunches) {
      const dice = s.plants.getAttribute('iWhere').getZ(s.i);
      const base = stand(s, Math.min(1.5, Math.max(0.75, s.plants.getAttribute('iPlant').getW(s.i) / 40))).clone();
      if (dice * 8 % 1 >= 0.5) base.multiply(one.makeRotationY(Math.PI));
      for (const [part, px, py, pz, turn, size] of this.kit.bunches.made[Math.floor(dice * 4)]!) this.harps[part]!.add(m.makeRotationY(turn).scale(at2.setScalar(size)).setPosition(px, py, pz).premultiply(base), dice);
    }
    this.reach.value = [reach, close];
    for (const c of all) c.end();
  }
}
const at2 = new Vector3();

/** The nearest few plants of all, and how far out they reach without a gap. */
function nearest(eye: Vector3, towns: [Matrix4, Plants][], far: number, most: number): [Spot[], number] {
  const found: Spot[] = [], own = new Vector3(), back = new Matrix4();
  for (const [town, plants] of towns) {
    own.copy(eye).applyMatrix4(back.copy(town).invert());
    const p = plants.getAttribute('iPlant').array;
    for (let i = 0; i < p.length; i += 4) {
      const d = Math.hypot(p[i]! - own.x, p[i + 1]! - own.y, p[i + 2]! - own.z);
      if (d < far) found.push({ far: d, town, plants, i: i / 4 });
    }
  }
  found.sort((a, b) => a.far - b.far);
  return [found.slice(0, most), found[most]?.far ?? far];
}
