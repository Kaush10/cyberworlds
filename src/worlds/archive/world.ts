import {
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Sphere,
  type Texture,
  TextureLoader,
  Vector3,
} from 'three';
import type { RGB } from '../../render/hours';
import type { KitFiles } from './kit';
import { type KitInfo, placed } from './places';
import { BOX, VERT } from './solids';

export const BASE = `${import.meta.env.BASE_URL}archive/`;

type Triple = [number, number, number];

/** A drawing of many boxes, or a mesh, that stands together and can be left out together. */
export interface Part {
  group: string;
  at: Triple;
  r: number;
}

/** A bar the people live on: they swing along it, hang still from it, or pass cans up it. */
export interface Bar {
  group: string;
  kind: 'swing' | 'still' | 'chain';
  at: Triple[];
}

/** What assets/blender/archive/export.py writes beside world.bin. Engine axes, metres. */
export interface WorldInfo {
  atlas: [number, number];
  matter: string[];
  boxes: number;
  chunks: (Part & { first: number; count: number })[];
  meshes: (Part & { verts: number; tris: number; min: Triple; step: Triple; uvMin: [number, number]; uvStep: [number, number] })[];
  lamps: { group: string; count: number }[];
  lampNames: string[];
  /** Lines of craft: the places they started from. On a cableway only every so many of the places holds a car. */
  lanes: { pitch: number; s: number; at: Triple[]; every?: number }[];
  /** Place, turn, length. */
  boats: number[][];
  /** Name, place, width, height. */
  cards: [string, number, number, number, number, number][];
  /** The parts of the near kit that places.bin names by number. */
  places: string[];
  bars: Bar[];
  /** The one lamp, now and when the ending has turned it. */
  lamp: { at: Triple; to: Triple; after: { at: Triple; to: Triple } };
  /** Height of the back under each of the eight spouts. */
  spouts: number[];
  /** Small lamps near an eye: place, watts, radius, colour. */
  near: number[][];
  views: Record<string, [Triple, Triple, number]>;
}

export interface BoxPart extends Part {
  count: number;
  geometry: InstancedBufferGeometry;
}
export interface MeshPart extends Part {
  verts: number;
  geometry: BufferGeometry;
  place: { min: RGB; step: RGB; uvMin: [number, number]; uvStep: [number, number] };
}
export interface LampPart {
  group: string;
  /** Place, size across, up and through, turn, name: eight numbers a lamp. */
  rows: Float32Array;
}

export interface World {
  info: WorldInfo;
  boxes: BoxPart[];
  meshes: MeshPart[];
  lamps: LampPart[];
}


/** The six faces of a box, four corners each: which face, and where on it. */
/** Three faces, the most an eye can see of a box; the shader picks which. */
function corners(): { corner: BufferAttribute; index: BufferAttribute } {
  const at: number[] = [];
  const index: number[] = [];
  for (let f = 0; f < 3; f++) {
    at.push(f, 0, 0, f, 1, 0, f, 1, 1, f, 0, 1);
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => k + f * 4));
  }
  return { corner: new BufferAttribute(new Float32Array(at), 3), index: new BufferAttribute(new Uint16Array(index), 1) };
}

async function unpacked(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const raw = await res.arrayBuffer();
  // Some servers have already undone the gzip on the way.
  const head = new Uint8Array(raw, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return raw;
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

const lightmap = (name: string): Promise<Texture> =>
  new TextureLoader().loadAsync(BASE + name).then((t) => {
    t.flipY = false;
    t.wrapS = t.wrapT = ClampToEdgeWrapping;
    t.minFilter = t.magFilter = LinearFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  });

const sphere = (p: Part) => new Sphere(new Vector3(...p.at), p.r);

export async function loadWorld(): Promise<World & { bin: ArrayBuffer; kit: KitFiles; light: { before: Texture; after: Texture } }> {
  const [info, bin, kit, shapes, places, before, after] = await Promise.all([
    fetch(`${BASE}world.json`).then((r) => r.json() as Promise<WorldInfo>),
    unpacked(`${BASE}world.bin.gz`),
    fetch(`${BASE}kit.json`).then((r) => r.json() as Promise<KitInfo>),
    unpacked(`${BASE}kit.bin.gz`),
    unpacked(`${BASE}places.bin.gz`),
    lightmap('light-before.webp'),
    lightmap('light-after.webp'),
  ]);
  const view = new DataView(bin);
  const { corner, index } = corners();

  const boxes = info.chunks.map((c): BoxPart => {
    const at = new Float32Array(c.count * 3);
    const size = new Float32Array(c.count * 4);
    const tile = new Uint16Array(c.count * 2);
    const kind = new Uint8Array(c.count * 4);
    for (let i = 0, o = c.first * BOX; i < c.count; i++, o += BOX) {
      for (let k = 0; k < 3; k++) {
        at[i * 3 + k] = view.getFloat32(o + k * 4, true);
        size[i * 4 + k] = view.getUint16(o + 12 + k * 2, true);
      }
      size[i * 4 + 3] = view.getInt16(o + 18, true);
      tile[i * 2] = view.getUint16(o + 20, true);
      tile[i * 2 + 1] = view.getUint16(o + 22, true);
      for (let k = 0; k < 4; k++) kind[i * 4 + k] = view.getUint8(o + 24 + k);
    }
    const g = new InstancedBufferGeometry();
    g.setAttribute('aCorner', corner);
    // Three counts vertices by this name; the shader does not read it.
    g.setAttribute('position', corner);
    g.setIndex(index);
    g.setAttribute('iAt', new InstancedBufferAttribute(at, 3));
    g.setAttribute('iSize', new InstancedBufferAttribute(size, 4));
    g.setAttribute('iTile', new InstancedBufferAttribute(tile, 2));
    g.setAttribute('iKind', new InstancedBufferAttribute(kind, 4));
    g.instanceCount = c.count;
    g.boundingSphere = sphere(c);
    return { ...c, geometry: g };
  });

  let o = info.boxes * BOX;
  const meshes = info.meshes.map((m): MeshPart => {
    const pos = new Uint16Array(m.verts * 4);
    const nrm = new Int8Array(m.verts * 4);
    const uv = new Uint16Array(m.verts * 2);
    const light = new Uint16Array(m.verts * 2);
    for (let i = 0; i < m.verts; i++, o += VERT) {
      for (let k = 0; k < 3; k++) {
        pos[i * 4 + k] = view.getUint16(o + k * 2, true);
        nrm[i * 4 + k] = view.getInt8(o + 8 + k);
      }
      pos[i * 4 + 3] = view.getUint8(o + 6);
      for (let k = 0; k < 2; k++) {
        uv[i * 2 + k] = view.getUint16(o + 12 + k * 2, true);
        light[i * 2 + k] = view.getUint16(o + 16 + k * 2, true);
      }
    }
    const index = new Uint32Array(bin.slice(o, o + m.tris * 12));
    o += m.tris * 12;
    const g = new BufferGeometry();
    g.setAttribute('aPos', new BufferAttribute(pos, 4));
    g.setAttribute('position', g.getAttribute('aPos'));
    g.setAttribute('aNormal', new BufferAttribute(nrm, 4, true));
    g.setAttribute('aUv', new BufferAttribute(uv, 2));
    g.setAttribute('aLight', new BufferAttribute(light, 2));
    g.setIndex(new BufferAttribute(index, 1));
    g.boundingSphere = sphere(m);
    return { ...m, geometry: g, place: { min: m.min, step: m.step, uvMin: m.uvMin, uvStep: m.uvStep } };
  });

  const lamps = info.lamps.map(({ group, count }): LampPart => {
    const rows = new Float32Array(bin.slice(o, o + count * 32));
    o += count * 32;
    return { group, rows };
  });
  // Last, where the ending leaves each corner of the lamp's arm.
  const arm = meshes.find((m) => m.group === 'arm');
  if (arm) {
    arm.geometry.setAttribute('aThen', new BufferAttribute(new Float32Array(bin.slice(o, o + arm.verts * 12)), 3));
    o += arm.verts * 12;
    arm.geometry.setAttribute('aThenNormal', new BufferAttribute(new Int8Array(bin.slice(o, o + arm.verts * 4)), 4, true));
    o += arm.verts * 4;
  }
  if (o !== bin.byteLength) throw new Error(`world.bin does not match world.json: read ${o} of ${bin.byteLength} bytes`);
  return { info, bin, kit: { info: kit, bin: shapes, places: placed(info.places, places) }, boxes, meshes, lamps, light: { before, after } };
}
