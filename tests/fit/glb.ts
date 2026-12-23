import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

/** A shipped model read without a browser: every mesh node's triangles in model space, at any pose. */

type Mat = Float64Array;

interface GltfNode {
  name?: string;
  mesh?: number;
  children?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
  matrix?: number[];
  extras?: { spin?: number };
}

interface Accessor {
  bufferView?: number;
  byteOffset?: number;
  componentType: number;
  count: number;
  type: string;
  normalized?: boolean;
}

interface Gltf {
  nodes: GltfNode[];
  materials?: { name?: string }[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number; material?: number; mode?: number; extensions?: Record<string, { bufferView: number; attributes: Record<string, number> }> }[] }[];
  accessors: Accessor[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
  animations?: { name: string; channels: { sampler: number; target: { node: number; path: string } }[]; samplers: { input: number; output: number; interpolation?: string }[] }[];
  scenes: { nodes: number[] }[];
}

/** Triangles of one mesh node, model space, three floats per corner, nine per triangle. */
export interface Part {
  /** The node's own name. */
  name: string;
  /** The nearest top-level node above it, which is what the realm places. */
  root: string;
  triangles: Float32Array;
}

export interface Pose {
  /** Name of a clip and the time into it, in seconds. */
  clip?: { name: string; time: number };
  /** Turn of every `spin` node about its local up axis, as seconds of spinning at its own rate. */
  spun?: number;
}

const SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

interface Decoder {
  Decoder: new () => DracoDecoder;
  DecoderBuffer: new () => { Init(data: Int8Array, length: number): void };
  Mesh: new () => { num_points(): number; num_faces(): number };
  DT_FLOAT32: number;
  HEAPF32: Float32Array;
  HEAPU32: Uint32Array;
  _malloc(bytes: number): number;
  _free(ptr: number): void;
  destroy(o: unknown): void;
}

interface DracoDecoder {
  DecodeBufferToMesh(buffer: unknown, mesh: unknown): { ok(): boolean; error_msg(): string };
  GetAttributeByUniqueId(mesh: unknown, id: number): unknown;
  GetAttributeDataArrayForAllPoints(mesh: unknown, att: unknown, type: number, bytes: number, ptr: number): boolean;
  GetTrianglesUInt32Array(mesh: unknown, bytes: number, ptr: number): boolean;
}

let draco: Promise<Decoder> | null = null;
/** three ships the decoder as a classic script inside an ES module package, so it is evaluated as one. */
function decoder(): Promise<Decoder> {
  const require = createRequire(import.meta.url);
  const file = require.resolve('three/examples/jsm/libs/draco/gltf/draco_decoder.js');
  const script = new Function('require', '__dirname', `${readFileSync(file, 'utf8')}\nreturn DracoDecoderModule;`);
  draco ??= (script(require, path.dirname(file)) as () => Promise<Decoder>)();
  return draco;
}

function decodeDraco(d: Decoder, bytes: Uint8Array, positionId: number): { positions: Float32Array; indices: Uint32Array } {
  const dec = new d.Decoder();
  const buffer = new d.DecoderBuffer();
  buffer.Init(new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength), bytes.byteLength);
  const mesh = new d.Mesh();
  const status = dec.DecodeBufferToMesh(buffer, mesh);
  if (!status.ok()) throw new Error(`draco: ${status.error_msg()}`);
  const points = mesh.num_points();
  const faces = mesh.num_faces();
  const att = dec.GetAttributeByUniqueId(mesh, positionId);
  const pBytes = points * 12;
  const pPtr = d._malloc(pBytes);
  dec.GetAttributeDataArrayForAllPoints(mesh, att, d.DT_FLOAT32, pBytes, pPtr);
  const positions = new Float32Array(d.HEAPF32.buffer, pPtr, points * 3).slice();
  d._free(pPtr);
  const iBytes = faces * 12;
  const iPtr = d._malloc(iBytes);
  dec.GetTrianglesUInt32Array(mesh, iBytes, iPtr);
  const indices = new Uint32Array(d.HEAPU32.buffer, iPtr, faces * 3).slice();
  d._free(iPtr);
  d.destroy(mesh);
  d.destroy(buffer);
  d.destroy(dec);
  return { positions, indices };
}

function readAccessor(gltf: Gltf, bin: Uint8Array, index: number): Float32Array | Uint32Array {
  const acc = gltf.accessors[index]!;
  const size = SIZE[acc.type]!;
  const view = gltf.bufferViews[acc.bufferView!]!;
  const base = bin.byteOffset + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const width = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[acc.componentType]!;
  const stride = view.byteStride ?? width * size;
  const data = new DataView(bin.buffer);
  const integer = acc.componentType !== 5126 && !acc.normalized;
  const out = integer && size === 1 ? new Uint32Array(acc.count) : new Float32Array(acc.count * size);
  for (let i = 0; i < acc.count; i++)
    for (let k = 0; k < size; k++) {
      const at = base + i * stride + k * width;
      let v: number;
      switch (acc.componentType) {
        case 5126: v = data.getFloat32(at, true); break;
        case 5125: v = data.getUint32(at, true); break;
        case 5123: v = data.getUint16(at, true); if (acc.normalized) v /= 65535; break;
        case 5122: v = data.getInt16(at, true); if (acc.normalized) v = Math.max(v / 32767, -1); break;
        case 5121: v = data.getUint8(at); if (acc.normalized) v /= 255; break;
        default: v = data.getInt8(at); if (acc.normalized) v = Math.max(v / 127, -1);
      }
      out[i * size + k] = v;
    }
  return out;
}

const identity = (): Mat => new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

function multiply(a: Mat, b: Mat): Mat {
  const o = new Float64Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r]! * b[c * 4 + k]!;
      o[c * 4 + r] = s;
    }
  return o;
}

function compose(t: number[], q: number[], s: number[]): Mat {
  const [x, y, z, w] = q as [number, number, number, number];
  const m = new Float64Array([
    (1 - 2 * (y * y + z * z)) * s[0]!, 2 * (x * y + z * w) * s[0]!, 2 * (x * z - y * w) * s[0]!, 0,
    2 * (x * y - z * w) * s[1]!, (1 - 2 * (x * x + z * z)) * s[1]!, 2 * (y * z + x * w) * s[1]!, 0,
    2 * (x * z + y * w) * s[2]!, 2 * (y * z - x * w) * s[2]!, (1 - 2 * (x * x + y * y)) * s[2]!, 0,
    t[0]!, t[1]!, t[2]!, 1,
  ]);
  return m;
}

function slerp(a: number[], b: number[], t: number): number[] {
  let dot = a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]! + a[3]! * b[3]!;
  const sign = dot < 0 ? -1 : 1;
  dot *= sign;
  if (dot > 0.9995) {
    const o = a.map((v, i) => v + (b[i]! * sign - v) * t);
    const l = Math.hypot(...o);
    return o.map((v) => v / l);
  }
  const th = Math.acos(dot);
  const wa = Math.sin((1 - t) * th) / Math.sin(th);
  const wb = (Math.sin(t * th) / Math.sin(th)) * sign;
  return a.map((v, i) => v * wa + b[i]! * wb);
}

const mulQuat = (a: number[], b: number[]): number[] => {
  const [ax, ay, az, aw] = a as [number, number, number, number];
  const [bx, by, bz, bw] = b as [number, number, number, number];
  return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
};

export class Model {
  private readonly accessors = new Map<number, Float32Array>();

  private constructor(
    private readonly gltf: Gltf,
    private readonly bin: Uint8Array,
    private readonly meshes: Map<number, Float32Array>,
  ) {}

  static async load(file: string): Promise<Model> {
    const buf = readFileSync(file);
    const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    const jsonLength = view.getUint32(12, true);
    const gltf = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength))) as Gltf;
    const binStart = 20 + jsonLength + 8;
    const bin = bytes.subarray(binStart, binStart + view.getUint32(20 + jsonLength, true));
    const d = await decoder();
    const meshes = new Map<number, Float32Array>();
    gltf.meshes.forEach((mesh, index) => {
      const soups: Float32Array[] = [];
      for (const prim of mesh.primitives) {
        if ((prim.mode ?? 4) !== 4) continue;
        // Cloth gives way to a passing hull, so it is never stone to compare.
        if (prim.material !== undefined && gltf.materials?.[prim.material]?.name === 'cloth') continue;
        const ext = prim.extensions?.KHR_draco_mesh_compression;
        let positions: Float32Array;
        let indices: Uint32Array;
        if (ext) {
          const v = gltf.bufferViews[ext.bufferView]!;
          ({ positions, indices } = decodeDraco(d, bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), ext.attributes.POSITION!));
        } else {
          positions = readAccessor(gltf, bin, prim.attributes.POSITION!) as Float32Array;
          indices = prim.indices === undefined ? Uint32Array.from({ length: positions.length / 3 }, (_, i) => i) : Uint32Array.from(readAccessor(gltf, bin, prim.indices));
        }
        const soup = new Float32Array(indices.length * 3);
        for (let i = 0; i < indices.length; i++) soup.set(positions.subarray(indices[i]! * 3, indices[i]! * 3 + 3), i * 3);
        soups.push(soup);
      }
      const all = new Float32Array(soups.reduce((n, s) => n + s.length, 0));
      let at = 0;
      for (const s of soups) {
        all.set(s, at);
        at += s.length;
      }
      meshes.set(index, all);
    });
    return new Model(gltf, bin, meshes);
  }

  get clips(): { name: string; seconds: number }[] {
    return (this.gltf.animations ?? []).map((a) => ({
      name: a.name,
      seconds: Math.max(...a.samplers.map((s) => this.input(s.input).at(-1)!)),
    }));
  }

  private input(index: number): Float32Array {
    let v = this.accessors.get(index);
    if (!v) this.accessors.set(index, (v = readAccessor(this.gltf, this.bin, index) as Float32Array));
    return v;
  }

  /** Every mesh node's triangles in model space at `pose`, or only those of the top-level node `under`, in its own space. */
  parts(pose: Pose = {}, under?: string): Part[] {
    const { gltf } = this;
    const local = gltf.nodes.map((n) => ({ t: n.translation ?? [0, 0, 0], r: n.rotation ?? [0, 0, 0, 1], s: n.scale ?? [1, 1, 1] }));
    const anim = pose.clip && gltf.animations?.find((a) => a.name === pose.clip!.name);
    if (anim) {
      for (const ch of anim.channels) {
        const sampler = anim.samplers[ch.sampler]!;
        const times = this.input(sampler.input);
        const values = this.input(sampler.output);
        const size = ch.target.path === 'rotation' ? 4 : 3;
        const cubic = sampler.interpolation === 'CUBICSPLINE';
        const value = (k: number) => Array.from(values.subarray((cubic ? k * 3 + 1 : k) * size, (cubic ? k * 3 + 1 : k) * size + size));
        const t = Math.min(Math.max(pose.clip!.time, times[0]!), times.at(-1)!);
        let k = 0;
        while (k < times.length - 2 && times[k + 1]! < t) k++;
        const span = times[k + 1]! - times[k]!;
        const f = span > 0 && sampler.interpolation !== 'STEP' ? (t - times[k]!) / span : 0;
        const a = value(k);
        const b = value(Math.min(k + 1, times.length - 1));
        const v = ch.target.path === 'rotation' ? slerp(a, b, f) : a.map((x, i) => x + (b[i]! - x) * f);
        const target = local[ch.target.node]!;
        if (ch.target.path === 'translation') target.t = v;
        else if (ch.target.path === 'rotation') target.r = v;
        else if (ch.target.path === 'scale') target.s = v;
      }
    }
    // A spinner turns about its local up axis, which is glTF +Y.
    if (pose.spun)
      gltf.nodes.forEach((n, i) => {
        if (typeof n.extras?.spin !== 'number') return;
        const half = (n.extras.spin * pose.spun!) / 2;
        local[i]!.r = mulQuat(local[i]!.r, [0, Math.sin(half), 0, Math.cos(half)]);
      });

    const out: Part[] = [];
    const visit = (index: number, parent: Mat, root: string, placed = false) => {
      const n = gltf.nodes[index]!;
      const l = local[index]!;
      // A node placed on its own stands at the placement: its own offset in the file is dropped, as the renderer does.
      const own = placed ? compose([0, 0, 0], [0, 0, 0, 1], [1, 1, 1]) : n.matrix && !anim ? new Float64Array(n.matrix) : compose(l.t, l.r, l.s);
      const m = multiply(parent, own);
      if (n.mesh !== undefined) out.push({ name: n.name ?? `node${index}`, root, triangles: transformSoup(this.meshes.get(n.mesh)!, m) });
      for (const c of n.children ?? []) visit(c, m, root);
    };
    for (const index of gltf.scenes[0]!.nodes) {
      const name = gltf.nodes[index]!.name ?? '';
      if (under === undefined || name === under) visit(index, identity(), name, under !== undefined);
    }
    return out;
  }
}

function transformSoup(src: Float32Array, m: Mat): Float32Array {
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) {
    const x = src[i]!;
    const y = src[i + 1]!;
    const z = src[i + 2]!;
    out[i] = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
    out[i + 1] = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
    out[i + 2] = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
  }
  return out;
}

