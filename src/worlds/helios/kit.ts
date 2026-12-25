import { BufferAttribute, type BufferGeometry, type Camera, Frustum, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Matrix4, Mesh, type MeshStandardMaterial, type Points, type ShaderMaterial, Sphere, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Shared } from '../../render/matter';
import { matter } from './matter';
import { HELIOS } from './shape';

/** The files of public/helios/kit, each merged to one mesh whose matter rides on its points. See its README.md. */
export class Kit {
  private constructor(private readonly parts: ReadonlyMap<string, BufferGeometry>) {}

  static async load(names: readonly string[]): Promise<Kit> {
    const loader = new GLTFLoader();
    return new Kit(new Map(await Promise.all(names.map(async (n) => [n, merged((await loader.loadAsync(`${HELIOS}kit/${n}.glb`)).scene, STONE.has(n))] as const))));
  }

  part(name: string): BufferGeometry {
    const g = this.parts.get(name);
    if (!g) throw new Error(`World VI's kit was not asked to load "${name}".`);
    return g;
  }

  /**
   * A part as seen from so far that nothing thinner than `least` metres shows: its big pieces alone. Its slits of light
   * go too, and its blocks take the drawn windows, which hold still at any distance.
   */
  outline(name: string, least: number): BufferGeometry {
    const g = this.part(name).toNonIndexed();
    const at = g.getAttribute('position');
    const info = g.getAttribute('aInfo');
    const root = new Map<string, string>();
    const find = (k: string): string => {
      let r = k;
      while (root.get(r) !== r) r = root.get(r)!;
      root.set(k, r);
      return r;
    };
    const key = (i: number) => `${info.getX(i)}|${at.getX(i).toFixed(1)}|${at.getY(i).toFixed(1)}|${at.getZ(i).toFixed(1)}`;
    const keys = Array.from({ length: at.count }, (_, i) => key(i));
    for (const k of keys) root.set(k, k);
    for (let i = 0; i < at.count; i += 3) for (const j of [1, 2]) root.set(find(keys[i + j]!), find(keys[i]!));
    const box = new Map<string, number[]>();
    keys.forEach((k, i) => {
      const r = find(k);
      const b = box.get(r) ?? [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      [at.getX(i), at.getY(i), at.getZ(i)].forEach((x, a) => {
        b[a] = Math.min(b[a]!, x);
        b[a + 3] = Math.max(b[a + 3]!, x);
      });
      box.set(r, b);
    });
    const kept: number[] = [];
    const [block, city, lit] = [matter('block'), matter('city'), matter('lit')];
    for (let i = 0; i < at.count; i += 3) {
      const b = box.get(find(keys[i]!))!;
      const middle = [b[3]! - b[0]!, b[4]! - b[1]!, b[5]! - b[2]!].sort((x, y) => x - y)[1]!;
      if (info.getX(i) < lit && middle >= least) kept.push(i, i + 1, i + 2);
    }
    const out = g.clone();
    for (const [n, a] of Object.entries(g.attributes)) {
      const from = a as BufferAttribute;
      const data = new (from.array.constructor as Float32ArrayConstructor)(kept.length * a.itemSize);
      kept.forEach((i, k) => {
        for (let c = 0; c < a.itemSize; c++) data[k * a.itemSize + c] = from.array[i * a.itemSize + c]!;
      });
      if (n === 'aInfo') for (let k = 0; k < data.length; k += 2) if (data[k] === block) data[k] = city;
      out.setAttribute(n, new BufferAttribute(data, a.itemSize, from.normalized));
    }
    return out;
  }
}

/** Pieces cut from the deck's own stone, whatever their file calls it. */
const STONE: ReadonlySet<string> = new Set(['kerb']);

/** One mesh of all a file holds. Its materials are known by name; `_RND` is each piece's own number, 0 to 1. */
function merged(scene: { updateMatrixWorld(force: boolean): void; traverse(f: (o: unknown) => void): void }, stone: boolean): BufferGeometry {
  scene.updateMatrixWorld(true);
  const pieces: BufferGeometry[] = [];
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const g = (o.geometry as BufferGeometry).clone().applyMatrix4(o.matrixWorld);
    const name = (o.material as MeshStandardMaterial).name;
    const mat = matter(stone && name === 'iron' ? 'tread' : name);
    const rnd = g.getAttribute('_rnd');
    const info = new Uint8Array(g.getAttribute('position').count * 2).map((_, i) => (i % 2 ? (rnd ? rnd.getX(i >> 1) * 255.99 : 128) : mat));
    g.setAttribute('aInfo', new BufferAttribute(info, 2));
    if (rnd) g.deleteAttribute('_rnd');
    pieces.push(g);
  });
  const g = mergeGeometries(pieces);
  g.computeBoundingSphere();
  return g;
}

/** The full view and its two reflections, in the sea and on wet decks. */
type Looker = 'eye' | 'water' | 'floor';
export function looker(shared: Shared): Looker {
  return shared.uReflect!.value > 0 ? (shared.uPlane!.value ? 'floor' : 'water') : 'eye';
}

/** Leaves a thing out of every picture where it would not be missed, whatever else is done before it is drawn. */
export function unseenBy<T extends Mesh | Points>(o: T, shared: Shared, ...by: readonly Exclude<Looker, 'eye'>[]): T {
  const [before, after] = [o.onBeforeRender, o.onAfterRender];
  const range = o.geometry.drawRange;
  o.onBeforeRender = (...a) => {
    before.apply(o, a);
    if ((by as readonly Looker[]).includes(looker(shared))) range.count = -1;   // three passes over a count below nothing
  };
  o.onAfterRender = (...a) => {
    after.apply(o, a);
    range.count = Infinity;
  };
  return o;
}

/** What each copy carries, by attribute, in floats. */
export type Fields = Readonly<Record<string, number>>;
/** A copy of a part: its place, scale along its own axes, turn, and a number of its own. */
export const PLACED: Fields = { iAt: 3, iSize: 3, iQuat: 4, iOwn: 1 };

/** The order to draw a thing in, by how many metres off it is: after the sky, which the pipeline paints at -1000, and before all that has none; the nearest first. */
export const nearness = (metres: number) => Math.min(-1, Math.max(0, metres) / 10 - 999);

/** One geometry drawn many times, its copies written afresh whenever they change: `clear`, `add` each, `send`. */
export class Copies {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly buffer: InstancedInterleavedBuffer;
  private readonly stride: number;
  private count = 0;

  constructor(part: BufferGeometry, material: ShaderMaterial, room: number, fields: Fields = PLACED, shade?: ShaderMaterial) {
    this.stride = Object.values(fields).reduce((a, b) => a + b, 0);
    this.buffer = new InstancedInterleavedBuffer(new Float32Array(Math.max(1, room) * this.stride), this.stride);
    const g = new InstancedBufferGeometry();
    g.index = part.index;
    for (const [n, a] of Object.entries(part.attributes)) g.setAttribute(n, a);
    let from = 0;
    for (const [n, size] of Object.entries(fields)) {
      g.setAttribute(n, new InterleavedBufferAttribute(this.buffer, size, from));
      from += size;
    }
    g.instanceCount = 0;
    this.mesh = new Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    if (shade) this.mesh.customDepthMaterial = shade;
  }

  clear() {
    this.count = 0;
  }

  add(...row: number[]) {
    if ((this.count + 1) * this.stride > this.buffer.array.length) return;
    this.buffer.array.set(row, this.count++ * this.stride);
  }

  add4(a0: number, a1: number, a2: number, a3: number) {
    const o = this.count * this.stride;
    if (o + 4 > this.buffer.array.length) return;
    const arr = this.buffer.array;
    arr[o] = a0; arr[o + 1] = a1; arr[o + 2] = a2; arr[o + 3] = a3;
    this.count++;
  }

  add11(a0: number, a1: number, a2: number, a3: number, a4: number, a5: number, a6: number, a7: number, a8: number, a9: number, a10: number) {
    const o = this.count * this.stride;
    if (o + 11 > this.buffer.array.length) return;
    const arr = this.buffer.array;
    arr[o] = a0; arr[o + 1] = a1; arr[o + 2] = a2; arr[o + 3] = a3;
    arr[o + 4] = a4; arr[o + 5] = a5; arr[o + 6] = a6; arr[o + 7] = a7;
    arr[o + 8] = a8; arr[o + 9] = a9; arr[o + 10] = a10;
    this.count++;
  }

  add16(a0: number, a1: number, a2: number, a3: number, a4: number, a5: number, a6: number, a7: number, a8: number, a9: number, a10: number, a11: number, a12: number, a13: number, a14: number, a15: number) {
    const o = this.count * this.stride;
    if (o + 16 > this.buffer.array.length) return;
    const arr = this.buffer.array;
    arr[o] = a0; arr[o + 1] = a1; arr[o + 2] = a2; arr[o + 3] = a3;
    arr[o + 4] = a4; arr[o + 5] = a5; arr[o + 6] = a6; arr[o + 7] = a7;
    arr[o + 8] = a8; arr[o + 9] = a9; arr[o + 10] = a10; arr[o + 11] = a11;
    arr[o + 12] = a12; arr[o + 13] = a13; arr[o + 14] = a14; arr[o + 15] = a15;
    this.count++;
  }

  copy(row: Float32Array) {
    if ((this.count + 1) * this.stride <= this.buffer.array.length) this.buffer.array.set(row, this.count++ * this.stride);
  }

  send() {
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.count * this.stride);
    this.buffer.needsUpdate = true;
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
  }
}

/** What the eye takes in, straight and by way of the water. */
export class Gaze {
  readonly eye = new Vector3();
  /** What a long lens makes of a distance: 1 for the wide one most of the world is seen through, less for a longer. */
  private lens = 1;
  private readonly straight = new Frustum();
  private readonly mirrored = new Frustum();
  private readonly ball = new Sphere();
  private readonly m = new Matrix4();
  private readonly under = new Frustum();
  private readonly flip = new Matrix4();

  /** `floor`: the height of a wet deck that mirrors too, if there is one near. */
  look(camera: Camera, floor: number | null) {
    camera.updateMatrixWorld();
    camera.getWorldPosition(this.eye);
    this.lens = Math.min(1, 1.9 / camera.projectionMatrix.elements[5]!);
    this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.straight.setFromProjectionMatrix(this.m, camera.coordinateSystem, camera.reversedDepth);
    this.mirrored.setFromProjectionMatrix(this.flip.makeScale(1, -1, 1).premultiply(this.m), camera.coordinateSystem, camera.reversedDepth);
    this.under.setFromProjectionMatrix(this.flip.makeScale(1, -1, 1).setPosition(0, 2 * (floor ?? 0), 0).premultiply(this.m), camera.coordinateSystem, camera.reversedDepth);
  }

  /** How far off a place looks, metres: what decides how finely a thing there is drawn. */
  far(x: number, y: number, z: number): number {
    const dx = x - this.eye.x, dy = y - this.eye.y, dz = z - this.eye.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) * this.lens;
  }

  direct(x: number, y: number, z: number, r: number): boolean {
    this.ball.center.set(x, y, z);
    this.ball.radius = r;
    return this.straight.intersectsSphere(this.ball);
  }

  sees(x: number, y: number, z: number, r: number): boolean {
    return this.direct(x, y, z, r) || this.mirrored.intersectsSphere(this.ball) || this.under.intersectsSphere(this.ball);
  }
}

