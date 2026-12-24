import { Box3, BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';

type Numbers = Uint8Array | Int16Array | Int32Array | Uint16Array | Uint32Array | Float32Array;
const KINDS = { uint8: Uint8Array, int16: Int16Array, int32: Int32Array, uint16: Uint16Array, uint32: Uint32Array, float32: Float32Array, float16: Uint16Array } as const;
type Kind = keyof typeof KINDS;

/** Triangles a chunk holds: small enough to leave out what the eye does not face. */
const CHUNK = 24000;

/** What the design scripts exported (assets/blender/continuum), read once. Places come out in the engine's axes. */
export class Shape {
  private constructor(
    private readonly table: Record<string, [Kind, number, number]>,
    private readonly data: Uint8Array,
  ) {}

  static async load(): Promise<Shape> {
    const answer = await fetch(`${import.meta.env.BASE_URL}continuum/world.bin.gz`);
    let bytes = new Uint8Array(await answer.arrayBuffer());
    // Some servers have already unpacked it on the way.
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const head = new DataView(bytes.buffer).getUint32(0, true);
    return new Shape(JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + head))), bytes.subarray(8 + head));
  }

  has(name: string) {
    return name in this.table;
  }

  /** One array; its bytes were stored lowest digits first, all together. */
  read(name: string): Numbers {
    const row = this.table[name];
    if (!row) throw new Error(`The world's file holds no "${name}".`);
    const [kind, from, count] = row;
    const Type = KINDS[kind];
    const size = Type.BYTES_PER_ELEMENT;
    const out = new Uint8Array(count * size);
    for (let b = 0; b < size; b++) for (let i = 0, at = from + b * count; i < count; i++) out[i * size + b] = this.data[at + i]!;
    return new Type(out.buffer) as Numbers;
  }

  floats(name: string) {
    return this.read(name) as Float32Array;
  }

  private triangles(name: string): Uint32Array {
    const a = this.read(name) as Uint32Array;
    let newest = -1;
    for (let i = 0; i < a.length; i++) {
      const v = newest + 1 - a[i]!;
      a[i] = v;
      if (v > newest) newest = v;
    }
    return a;
  }

  /** The land: points on an even grid, their heights in steps of 5 cm. `run` is the water that has cut down through it. */
  land(name: 'island' | 'near', west: number, south: number, cell: number): BufferGeometry[] {
    const at = this.read(`${name}.at`) as Int16Array;
    const n = at.length / 3;
    const p = new Float32Array(at.length);
    let i = 0;
    let j = 0;
    let h = 0;
    for (let k = 0; k < n; k++) {
      i = (i + at[k * 3]!) & 0xffff;
      j = (j + at[k * 3 + 1]!) & 0xffff;
      h = (h + at[k * 3 + 2]!) & 0xffff;
      p[k * 3] = west + i * cell;
      p[k * 3 + 1] = h / 20 - 64;
      p[k * 3 + 2] = -(south + j * cell);
    }
    return chunks(this.triangles(`${name}.tri`), { position: new BufferAttribute(p, 3), aRun: new BufferAttribute(this.read(`${name}.run`), 1, true) });
  }

  /** Half of the arc: `aOwn` is how far along it a point lies (0 to 1), how high its land rises, and hull, land or broken face. */
  arc(name: 'arc0' | 'arc1'): BufferGeometry[] {
    const sum = (a: Int32Array, width: number, scale: number) => {
      const out = new Float32Array(a.length);
      const now = new Array<number>(width).fill(0);
      for (let k = 0; k < a.length; k++) out[k] = (now[k % width]! += a[k]!) / scale;
      return out;
    };
    const at = sum(this.read(`${name}.at`) as Int32Array, 3, 8);
    for (let k = 0; k < at.length; k += 3) {
      const north = at[k + 1]!;
      at[k + 1] = at[k + 2]!;
      at[k + 2] = -north;
    }
    return chunks(this.triangles(`${name}.tri`), {
      position: new BufferAttribute(at, 3),
      uv: new BufferAttribute(sum(this.read(`${name}.uv`) as Int32Array, 2, 32768), 2),
      aOwn: new BufferAttribute(this.floats(`${name}.own`), 3),
    });
  }
}

/** Neighbouring triangles lie together in the file, so every run of them is one place. */
function chunks(index: Uint32Array, attributes: Record<string, BufferAttribute>): BufferGeometry[] {
  const parts = Math.max(1, Math.round(index.length / 3 / CHUNK));
  const each = Math.ceil(index.length / 3 / parts) * 3;
  const p = attributes.position!.array;
  return Array.from({ length: parts }, (_, k) => {
    const own = index.subarray(k * each, (k + 1) * each);
    const box = new Box3().makeEmpty();
    const at = new Vector3();
    for (const v of own) box.expandByPoint(at.fromArray(p, v * 3));
    const g = new BufferGeometry();
    for (const [name, a] of Object.entries(attributes)) g.setAttribute(name, a);
    g.setIndex(new BufferAttribute(own, 1));
    g.boundingBox = box;
    g.boundingSphere = box.getBoundingSphere(new Sphere());
    return g;
  });
}
