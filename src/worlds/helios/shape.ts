import { BoxGeometry, BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Sphere, Vector3 } from 'three';
import { matter } from './matter';

/** Outer edge of the topmost tread, metres from the middle. */
const RIM = 3300;

/** Byte offset into world.bin, and how many numbers. */
type Slice = readonly [number, number];
type XYZ = readonly [number, number, number];
type Ball = readonly [number, number, number, number];

/** Which part of the world a thing belongs to: each moves, shows and hides as one. */
export type SetName =
  | 'bowl' | 'hammers' | 'ram' | 'ballW' | 'ballE' | 'gap' | 'clawW' | 'clawE' | 'armW' | 'armE' | 'arms'
  | 'landing' | 'pier' | 'skin' | 'tally' | 'rim' | 'rest' | 'beat' | 'lip';

export interface FileOfPeople {
  set: SetName;
  name: string;
  p0: XYZ;
  /** Its far end, or the angle it runs along an arc round the bowl. */
  p1: XYZ | number;
  spacing: number;
  /** Radius of the arc, or 0 for a straight file. */
  arc: number;
  /** Every how many of them a billet rides; 0 for none. */
  load: number;
  skip: readonly [number, number] | null;
}

/** What assets/blender/helios/export.py writes: engine axes, metres. */
export interface WorldInfo {
  mats: readonly string[];
  bytes: number;
  sets: readonly { set: SetName; n: number; at: Slice; size: Slice; quat: Slice; info: Slice; falls: readonly number[]; ball: Ball }[];
  meshes: readonly { set: SetName; n: number; at: Slice; normal: Slice; uv: Slice; info: Slice; index: Slice; ball: Ball }[];
  rings: readonly { set: SetName; mat: string; prof: readonly (readonly [number, number])[]; n: number; a0: number; a1: number }[];
  /** City blocks: `kind` says which of `kinds`, the kit's files. */
  houses: { n: number; at: Slice; yaw: Slice; scale: Slice; kind: Slice; kinds: readonly string[] };
  lamps: readonly { set: SetName; n: number; at: Slice; look: Slice }[];
  lights: readonly { set: SetName; at: XYZ; watts: number; color: XYZ; r: number }[];
  people: readonly { set: SetName; pose: string; at: XYZ; yaw: number; k: number; up: XYZ | null; tile: boolean; late: number }[];
  files: readonly FileOfPeople[];
  steam: readonly { set: SetName; at: XYZ; w: number; h: number; k: number; warm: number }[];
  /** Trains on the terraces' rails: radius, height, where the head stands (radians from north), way round. */
  trains: readonly { r: number; z: number; a: number; cars: number; hot: boolean; way: 1 | -1 }[];
  shuttles: readonly { x: number; y: number; z: number; cars: number; hot: boolean }[];
  /** The housings' legs, pin to foot. */
  struts: readonly { a: XYZ; b: XYZ }[];
  cables: readonly { a: XYZ; b: XYZ; side: 1 | -1; sag: number; r: number }[];
  hammers: { n: number; step: number; at: XYZ; along: XYZ; right: XYZ; yaw: number };
  /** Copies of the kit's files. */
  /** What the gangs haul: a billet on runners, its head toward them, and how many beats they are behind. */
  sleds: readonly { set: SetName; at: XYZ; yaw: number; late: number }[];
  parts: readonly { set: SetName; part: string; at: XYZ; yaw: number; scale: XYZ }[];
}

export const HELIOS = `${import.meta.env.BASE_URL}helios/`;

/** The world's numbers and the buffer they point into. */
export class Shape {
  private constructor(
    readonly info: WorldInfo,
    /** The buffer `info` points into: the rules read the same boxes. */
    readonly bin: ArrayBuffer,
  ) {}

  static async load(): Promise<Shape> {
    const get = async (name: string) => {
      const r = await fetch(HELIOS + name);
      if (!r.ok) throw new Error(`World VI is missing ${name}: ${r.status}`);
      return r;
    };
    const [info, bin] = await Promise.all([get('world.json').then((r) => r.json() as Promise<WorldInfo>), get('world.bin').then((r) => r.arrayBuffer())]);
    if (bin.byteLength !== info.bytes) throw new Error('World VI: world.json and world.bin come from different exports.');
    info.mats.forEach((m, i) => {
      if (matter(m) !== i) throw new Error('World VI: world.json lists its matter in another order than matter.ts. Export it again.');
    });
    return new Shape(info, bin);
  }

  floats = ([at, n]: Slice) => new Float32Array(this.bin, at, n);
  bytes = ([at, n]: Slice) => new Uint8Array(this.bin, at, n);

  /** Every box of a set as instances of one box, a geometry for each sector, the biggest first. */
  boxes(set: SetName): { geometry: InstancedBufferGeometry; falls: readonly number[] }[] {
    return this.info.sets
      .filter((s) => s.set === set)
      .map((s) => {
        const g = boxInstances(this.floats(s.at), this.floats(s.size), new Int16Array(this.bin, s.quat[0], s.quat[1]), this.bytes(s.info));
        g.boundingSphere = sphere(s.ball);
        return { geometry: g, falls: s.falls };
      });
  }

  /** What is not a box: plates and linings, and the rings turned here on the lathe. */
  meshes(set: SetName): BufferGeometry[] {
    const stored = this.info.meshes
      .filter((m) => m.set === set)
      .map((m) => {
        const g = new BufferGeometry();
        g.setAttribute('position', new BufferAttribute(this.floats(m.at), 3));
        g.setAttribute('normal', new BufferAttribute(new Int8Array(this.bin, m.normal[0], m.normal[1]), 3, true));
        g.setAttribute('uv', new BufferAttribute(this.floats(m.uv), 2));
        g.setAttribute('aInfo', new BufferAttribute(this.bytes(m.info), 2));
        g.setIndex(new BufferAttribute(new Uint32Array(this.bin, m.index[0], m.index[1]), 1));
        g.boundingSphere = sphere(m.ball);
        return g;
      });
    const rings = this.info.rings.filter((r) => r.set === set);
    return rings.length ? [...stored, ...this.lathe(rings, false)] : stored;
  }

  /** The back of the bowl, from its rim down the wall and out over the spoil. */
  outside(): BufferGeometry[] {
    return this.lathe(this.info.rings.filter((r) => r.set === 'bowl'), true);
  }

  /** The rings of a set on one side of the rim, cut into sectors a camera can leave out. */
  private lathe(rings: WorldInfo['rings'], outside: boolean): BufferGeometry[] {
    const sectors = rings[0]!.a1 - rings[0]!.a0 > 6 ? 4 : 1;
    return Array.from({ length: sectors }, (_, s) => {
      const at: number[] = [];
      const normal: number[] = [];
      const uv: number[] = [];
      const info: number[] = [];
      const index: number[] = [];
      for (const ring of rings) {
        const n = Math.ceil(ring.n / 4 / sectors);
        const mat = matter(ring.mat);
        const from = ring.a0 + ((ring.a1 - ring.a0) * s) / sectors;
        const span = (ring.a1 - ring.a0) / sectors;
        for (let k = 0; k + 1 < ring.prof.length; k++) {
          const [r0, z0] = ring.prof[k]!;
          const [r1, z1] = ring.prof[k + 1]!;
          if (Math.min(r0, r1) >= RIM !== outside) continue;
          const long = Math.hypot(r1 - r0, z1 - z0);
          const nr = -(z1 - z0) / long;
          const nz = (r1 - r0) / long;
          const base = at.length / 3;
          for (let i = 0; i <= n; i++) {
            const a = from + (span * i) / n;
            const [x, z] = [Math.sin(a), -Math.cos(a)];
            at.push(r0 * x, z0, r0 * z, r1 * x, z1, r1 * z);
            normal.push(nr * x, nz, nr * z, nr * x, nz, nr * z);
            uv.push(a * Math.max(r0, r1), 0, a * Math.max(r0, r1), long);
            info.push(mat, 127, mat, 127);
            if (i < n) {
              const q = base + i * 2;
              index.push(q, q + 2, q + 3, q, q + 3, q + 1);
            }
          }
        }
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
      g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
      g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
      g.setAttribute('aInfo', new BufferAttribute(new Uint8Array(info), 2));
      g.setIndex(index);
      g.computeBoundingSphere();
      return g;
    });
  }
}

const sphere = ([x, y, z, r]: Ball) => new Sphere(new Vector3(x, y, z), r);
const UNIT_BOX = new BoxGeometry(1, 1, 1);
// BoxGeometry orders each pair positive face first. The vertex shader turns it toward the eye or sun.
UNIT_BOX.setIndex(Array.from(UNIT_BOX.index!.array).filter((_, i) => i % 12 < 6));

/** One box drawn many times: centre, size, turn, and matter with its own random number. */
export function boxInstances(at: Float32Array, size: Float32Array, quat: Int16Array | Float32Array, info: Uint8Array): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', UNIT_BOX.getAttribute('position'));
  g.setAttribute('normal', UNIT_BOX.getAttribute('normal'));
  g.setIndex(UNIT_BOX.index);
  g.setAttribute('iAt', new InstancedBufferAttribute(at, 3));
  g.setAttribute('iSize', new InstancedBufferAttribute(size, 3));
  g.setAttribute('iQuat', new InstancedBufferAttribute(quat, 4, quat instanceof Int16Array));
  g.setAttribute('aInfo', new InstancedBufferAttribute(info, 2));
  g.instanceCount = at.length / 3;
  return g;
}
