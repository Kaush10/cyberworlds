import { BufferAttribute, BufferGeometry, Matrix4, Sphere, Vector3 } from 'three';
import { between, rounded, type Rounded } from './rounded';

const BASE = `${import.meta.env.BASE_URL}zenith/`;

type Triple = [number, number, number];
export type Kind = 'G' | 'M' | 'S' | 'C';
export const KINDS: readonly Kind[] = ['G', 'M', 'S', 'C'];
export type Hour = 'sunset' | 'dusk';
type Stored = 'u8' | 'u16' | 'u32' | 'f32';
export type Numbers = Uint8Array | Uint16Array | Uint32Array | Float32Array;
/** Sixteen numbers, row by row. */
export type Rows = number[];

/** What assets/blender/zenith/pack.py writes beside world.bin. The design's axes, metres: z up from the cloud. */
export interface WorldInfo {
  /** Length of a town, its half widths, how far it curls, how thick its ribs are, and its storeys by corners. */
  kinds: Record<Kind, { L: number; A: number; B: number; K: number; r: number; grid: [number, number] }>;
  /** Each town the crown holds. D is a great one whose lights are out. */
  held: [Kind | 'D', Rows][];
  /** Empty mouths. */
  empty: [string, Rows][];
  /** Where the four other cities stand. */
  cities: Rows[];
  /** View, place, height, turn, lean, pose. */
  people: [string, number, number, number, number, number, number, string][];
  /** Matter, what it belongs to, town, view, first point, points. */
  lines: [string, string, string | null, string | null, number, number][];
  /** Towns a view sets by itself. */
  props: [string, Kind, Rows][];
  /** Towns that were let go, standing in the marsh. */
  marsh: [Kind, Rows][];
  views: Record<string, [Triple, Triple, number, number]>;
  balcony: Record<string, Rows>;
  /** Points of each arm, and whether it is one of the eight great ones. */
  roads: [number, boolean][];
  boxes: Record<string, [Triple, Triple]>;
  arrays: Record<string, [Stored, number, number]>;
}

const VIEWS_OF: Record<Stored, (b: ArrayBuffer, at: number, n: number) => Numbers> = {
  u8: (b, at, n) => new Uint8Array(b, at, n),
  u16: (b, at, n) => new Uint16Array(b, at, n),
  u32: (b, at, n) => new Uint32Array(b, at, n),
  f32: (b, at, n) => new Float32Array(b, at, n),
};

export async function unpacked(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const raw = await res.arrayBuffer();
  // Some servers have already undone the gzip on the way.
  const head = new Uint8Array(raw, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return raw;
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** A shape as it is stored: its corners as shares of a box, to be undone in the shader. */
export interface Shape {
  geometry: BufferGeometry;
  box: Box;
}
export interface Box {
  lo: Vector3;
  size: Vector3;
}

/** The stored world, asked by name. */
export class World {
  private constructor(
    readonly info: WorldInfo,
    private readonly bin: ArrayBuffer,
  ) {}

  static async load(): Promise<World> {
    const [info, bin] = await Promise.all([fetch(`${BASE}world.json`).then((r) => r.json() as Promise<WorldInfo>), unpacked(`${BASE}world.bin.gz`)]);
    return new World(info, bin);
  }

  has(name: string): boolean {
    return name in this.info.arrays;
  }

  numbers(name: string): Numbers {
    const a = this.info.arrays[name];
    if (!a) throw new Error(`World III's file has no ${name}`);
    return VIEWS_OF[a[0]](this.bin, a[1], a[2]);
  }

  box(name: string): Box {
    const b = this.info.boxes[name];
    if (!b) throw new Error(`World III's file has no box for ${name}`);
    const lo = new Vector3(...b[0]);
    return { lo, size: new Vector3(...b[1]).sub(lo) };
  }

  /** Places in metres, three a corner. */
  metres(name: string, box: Box): Float32Array {
    const v = this.numbers(name);
    const out = new Float32Array((v.length / 4) * 3);
    for (let i = 0, o = 0; i < v.length; i += 4) {
      out[o++] = box.lo.x + (v[i]! / 65535) * box.size.x;
      out[o++] = box.lo.y + (v[i + 1]! / 65535) * box.size.y;
      out[o++] = box.lo.z + (v[i + 2]! / 65535) * box.size.z;
    }
    return out;
  }

  shape(name: string, boxName: string): Shape {
    const box = this.box(boxName);
    const at = this.numbers(`${name}/v`);
    const index = new BufferAttribute(this.numbers(`${name}/t`), 1);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(at, 4, true));
    g.setIndex(index);
    this.turned(g, box);
    return { geometry: g, box };
  }

  /** Gives a stored shape its normals and its bounds. */
  private turned(g: BufferGeometry, box: Box) {
    const at = g.getAttribute('position').array, metres = new Float32Array((at.length / 4) * 3), m = new BufferGeometry();
    for (let i = 0, o = 0; i < at.length; i += 4) for (const [k, axis] of (['x', 'y', 'z'] as const).entries()) metres[o++] = box.lo[axis] + (at[i + k]! / 65535) * box.size[axis];
    m.setAttribute('position', new BufferAttribute(metres, 3));
    m.setIndex(g.getIndex());
    m.computeVertexNormals();
    m.computeBoundingSphere();
    const n = m.getAttribute('normal').array, normal = new Int8Array((n.length / 3) * 4);
    for (let i = 0, o = 0; i < n.length; i += 3, o += 4) for (let k = 0; k < 3; k++) normal[o + k] = Math.round(n[i + k]! * 127);
    g.setAttribute('normal', new BufferAttribute(normal, 4, true));
    g.boundingSphere = m.boundingSphere?.clone() ?? new Sphere();
  }

  /** The same shape with its corners rounded, for an eye close by. */
  round(shape: BufferGeometry, boxName: string): Rounded {
    const r = rounded(shape);
    this.turned(r.geometry, this.box(boxName));
    return r;
  }
  litRound(r: Rounded, light: string): BufferGeometry {
    const g = r.geometry.clone();
    for (const [hour, attribute] of [['sunset', 'aDay'], ['dusk', 'aDusk']] as const) g.setAttribute(attribute, new BufferAttribute(between(this.numbers(`${light}/${hour}`), r.from), 4, true));
    return g;
  }

  /** The same shape with a light of its own, read through `near` where it is a thinner one than the light was traced for. */
  lit(shape: BufferGeometry, light: string, near?: Numbers): BufferGeometry {
    const g = new BufferGeometry();
    g.setIndex(shape.getIndex());
    for (const name of ['position', 'normal'] as const) g.setAttribute(name, shape.getAttribute(name));
    g.boundingSphere = shape.boundingSphere;
    for (const [hour, attribute] of [['sunset', 'aDay'], ['dusk', 'aDusk']] as const) {
      const all = this.numbers(`${light}/${hour}`);
      let own = all;
      if (near) {
        const thin = new Uint8Array(near.length * 4);
        for (let i = 0; i < near.length; i++) for (let k = 0; k < 3; k++) thin[i * 4 + k] = all[near[i]! * 4 + k]!;
        own = thin;
      }
      g.setAttribute(attribute, new BufferAttribute(own, 4, true));
    }
    return g;
  }
}

/** Turns the design's axes into the engine's: x east, y up from the marsh, z south. */
export const fromDesign = (level: number) => new Matrix4().set(1, 0, 0, 0, 0, 0, 1, level, 0, -1, 0, 0, 0, 0, 0, 1);
export const matrix = (r: Rows) => new Matrix4().fromArray(r).transpose();
