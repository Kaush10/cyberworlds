import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, type PerspectiveCamera, type ShaderMaterial, Vector3, Vector4 } from 'three';
import { bargeAtInto, type BargePose, barges } from './barges';
import { LANE_STEPS, type Lanes } from './lights';
import { LAMPS } from './matter';
import type { KitInfo, Placed } from './places';
import type { Bar, WorldInfo } from './world';

/**
 * The near kit: the city's houses, the wall's torn end, what hangs on the walls, the craft, the boats and the people.
 * Every part is one shape drawn many times, near and far, from two files: kit.py packs the shapes, export.py says where
 * each stands. The city's own surface colours them all, so a part costs one draw, whatever it is made of.
 */

/** Bytes of a corner, as kit.py packs it. */
const CORNER = 20;

/** Metres to the far shape, to nothing at all, and to the shape for a mile off where there is one, in a frame as fine as `FINE`; a coarser one changes sooner. */
const SEEN: Record<string, readonly [far: number, gone: number, speck?: number]> = {
  block: [465, Infinity, 2070],
  street: [500, Infinity],
  span: [350, Infinity],
  tear: [1060, Infinity, 2270],
  trim: [80, 380],
  person: [52, 800],
  craft: [270, 1050],
  boat: [300, Infinity],
  ledge: [300, 300],
};
const FINE = 2300;
const COARSE = 0.2;
const SPECK = 1050;
/** Past this the sparks of the lanes stand for the craft. */
const SPARK = 2300;
/** Metres the eye goes, and radians it turns, before what is near, far and in sight is sorted afresh. */
const SORTS = 4;
const TURNS = 0.1;
/** Below this height the water shows the city upside down, and what only the water shows is drawn too. */
export const MIRRORED = 440;

/** Numbers of one instance: place and its own dice; turn; size and how it moves; light tile, texels, and one spare. */
const WIDE = 16;
const STILL = 0, HANGS = 1, WALKS = 2, FLIES = 3, FLOATS = 4;

interface Drawn {
  mesh: Mesh;
  data: InstancedInterleavedBuffer;
  geometry: InstancedBufferGeometry;
  count: number;
  /** Metres from its own zero to its furthest corner. */
  radius: number;
  /** Left out of water reflections (people, wall trim, far tears). */
  left: boolean;
  /** The same ones in their far shape, for the water. */
  mirrored?: Mesh;
}

const dice = (n: number) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

/** The shapes, each ready to be drawn as often as asked. */
function shapes(info: KitInfo, bin: ArrayBuffer, matters: readonly string[]): Map<string, BufferGeometry> {
  const out = new Map<string, BufferGeometry>();
  const place = info.matter.map((m) => {
    const k = matters.indexOf(m);
    if (k < 0) throw new Error(`the kit names a matter the engine does not have: ${m}`);
    return k;
  });
  let o = 0;
  const v = new DataView(bin);
  for (const p of info.parts) {
    const pos = new Uint16Array(p.verts * 4), nrm = new Int8Array(p.verts * 4), uv = new Uint16Array(p.verts * 2), skin = new Uint8Array(p.verts * 4);
    for (let i = 0; i < p.verts; i++, o += CORNER) {
      for (let k = 0; k < 3; k++) pos[i * 4 + k] = v.getUint16(o + k * 2, true);
      pos[i * 4 + 3] = place[v.getUint8(o + 6)]! + 256 * v.getUint8(o + 7);
      for (let k = 0; k < 4; k++) (nrm[i * 4 + k] = v.getInt8(o + 8 + k)), (skin[i * 4 + k] = v.getUint8(o + 16 + k));
      for (let k = 0; k < 2; k++) uv[i * 2 + k] = v.getUint16(o + 12 + k * 2, true);
    }
    const g = new BufferGeometry();
    g.setAttribute('aPos', new BufferAttribute(pos, 4));
    // Three counts corners by this name; the shader does not read it.
    g.setAttribute('position', g.getAttribute('aPos'));
    g.setAttribute('aNormal', new BufferAttribute(nrm, 4, true));
    g.setAttribute('aUv', new BufferAttribute(uv, 2));
    g.setAttribute('aSkin', new BufferAttribute(skin, 4, true));
    g.setIndex(new BufferAttribute(new Uint16Array(bin.slice(o, o + p.tris * 6)), 1));
    o += p.tris * 6;
    o += -o & 3;
    out.set(p.name, g);
  }
  if (o !== bin.byteLength) throw new Error(`kit.bin does not match kit.json: read ${o} of ${bin.byteLength} bytes`);
  return out;
}

export interface KitFiles {
  info: KitInfo;
  bin: ArrayBuffer;
  places: Placed[];
}
export type KitMatter = (part: KitInfo['parts'][number], within: { min: number[]; size: number[] }) => ShaderMaterial;

export class Kit {
  readonly object = new Group();
  /** The lamps nearest to the eye, for people and what hangs where they live: place and strength, then colour. */
  readonly lampAt = Array.from({ length: LAMPS }, () => new Vector4());
  readonly lampHue = Array.from({ length: LAMPS }, () => new Vector3());
  private readonly drawn = new Map<string, Drawn>();
  private readonly drawnList: Drawn[] = [];
  private readonly moving: Drawn[] = [];
  private readonly craftDrawn: [Drawn | undefined, Drawn | undefined, Drawn | undefined] = [undefined, undefined, undefined];
  private readonly boatDrawn: [Drawn | undefined, Drawn | undefined] = [undefined, undefined];
  private readonly bargePose: BargePose = { z: 0, y: 0, yaw: 0, grown: 0 };
  private readonly still: { row: Float32Array; at: [number, number, number]; near: string; far?: string; speck?: string; reach: readonly [number, number, number?]; hour: Placed['hour'] }[] = [];
  private readonly fleet;
  private readonly fixed: string[];
  private readonly sorted = { x: Infinity, y: 0, z: 0, after: false, way: new Vector3(), up: new Vector3(), angle: 0, scale: 1 };
  /** The share of the kit's distances that this frame's own fineness can show. */
  private scale = 1;
  /** Four side planes, in camera space. The city fills a much wider arc than the frame. */
  private readonly sight = { eye: new Vector3(), way: new Vector3(), up: new Vector3(), right: new Vector3(), h: 0, v: 0 };

  constructor(files: KitFiles, private readonly info: WorldInfo, private readonly lanes: Lanes, matters: readonly string[], matter: KitMatter, private readonly pxPerRad: { value: number }) {
    const { places } = files;
    this.fleet = barges(info.boats);
    const geometry = shapes(files.info, files.bin, matters);
    const has = (name: string) => (geometry.has(name) ? name : undefined);
    const need = new Map<string, number>();
    const want = (name: string | undefined, n = 1) => name && need.set(name, (need.get(name) ?? 0) + n);

    const stand = (p: Placed, seed: number, moves = STILL, extra: readonly [number, number] = p.tile) => {
      const kind = p.part.split('_')[0]!;
      const row = new Float32Array([...p.at, seed, ...p.turn, ...p.size, moves, ...extra, p.texels, 0]);
      // Far off, how one of them hangs can no longer be told, and one shape stands for all.
      // A small thing is as well drawn whole as in a second drawing of its own.
      const small = kind === 'trim' && files.info.parts.find((q) => q.name === p.part)!.tris < 420;
      const far = small ? undefined : has(`${kind === 'person' ? 'person_still' : p.part}_far`);
      const speck = has(`${p.part}_speck`);
      this.still.push({ row, at: p.at, near: p.part, ...(far ? { far } : {}), ...(speck ? { speck } : {}), reach: SEEN[kind] ?? [Infinity, Infinity], hour: p.hour });
      want(p.part);
      want(far);
      want(speck);
    };
    places.forEach((p, i) => stand(p, dice(i), p.part.startsWith('person') ? HANGS : STILL));
    // The streets the flood stood in, each round its own house's foot, and all at one depth whatever the house's size.
    places.forEach((p, i) => {
      const part = p.part.replace('block', 'street');
      if (part !== p.part && has(part)) stand({ ...p, part, size: [p.size[0], 1, p.size[2]], tile: [0, 0], texels: 0, hour: 'after' }, dice(i));
    });
    // More of them on their way home, hand over hand, each a few reaches behind the one before.
    info.bars.forEach((bar, b) => walkers(bar, b).forEach((p, i) => stand(p.placed, dice(b * 50 + i), WALKS, [p.length, p.start])));

    for (const name of ['craft', 'craft_far', 'craft_speck']) want(has(name), lanes.craft.length / 4);
    for (const name of ['boat', 'boat_far']) want(has(name), this.fleet.length);
    for (const [name, n] of need) {
      const part = files.info.parts.find((p) => p.name === name)!;
      const g = new InstancedBufferGeometry();
      const shape = geometry.get(name)!;
      for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a);
      g.setIndex(shape.index);
      const data = new InstancedInterleavedBuffer(new Float32Array(n * WIDE), WIDE).setUsage(DynamicDrawUsage);
      ['iP', 'iQ', 'iS', 'iT'].forEach((k, i) => g.setAttribute(k, new InterleavedBufferAttribute(data, 4, i * 4)));
      g.instanceCount = 0;
      // The far shape is lit by the near one's box, or a house would change its light as it changed its shape.
      const whole = files.info.parts.find((p) => p.name === name.replace(/_(far|speck)$/, '')) ?? part;
      const mesh = new Mesh(g, matter(part, { min: whole.min, size: whole.step.map((s) => s * 65535) }));
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.object.add(mesh);
      const radius = Math.hypot(...part.min.map((lo, k) => Math.max(Math.abs(lo), Math.abs(lo + part.step[k]! * 65535))));
      const entry: Drawn = { mesh, data, geometry: g, count: 0, radius, left: /^(person|trim|tear)/.test(name) };
      this.drawn.set(name, entry);
      this.drawnList.push(entry);
    }
    this.fixed = [...this.drawn.keys()].filter((n) => !MOVING.includes(n));
    for (const n of MOVING) {
      const d = this.drawn.get(n);
      if (d) this.moving.push(d);
    }
    this.craftDrawn[0] = this.drawn.get('craft');
    this.craftDrawn[1] = this.drawn.get('craft_far');
    this.craftDrawn[2] = this.drawn.get('craft_speck');
    this.boatDrawn[0] = this.drawn.get('boat');
    this.boatDrawn[1] = this.drawn.get('boat_far');
    for (const [name, d] of this.drawn) {
      if (name.startsWith('craft') || name.endsWith('_speck')) continue;
      const far = this.drawn.get(`${name.replace('_far', '')}_speck`) ?? this.drawn.get(`${name}_far`);
      if (!far) continue;
      const g = new InstancedBufferGeometry();
      for (const [k, a] of Object.entries(far.geometry.attributes)) g.setAttribute(k, a instanceof InterleavedBufferAttribute ? d.geometry.getAttribute(k) : a);
      g.setIndex(far.geometry.index);
      d.mirrored = new Mesh(g, far.mesh.material);
      d.mirrored.frustumCulled = d.mirrored.visible = false;
      this.object.add(d.mirrored);
    }
  }

  /** `eye` is where the camera stands in the city's own space. */
  update(camera: PerspectiveCamera, eye: Vector3, time: number, after: number): void {
    const { sight, sorted } = this;
    sight.eye.copy(eye);
    camera.getWorldDirection(sight.way);
    sight.up.setFromMatrixColumn(camera.matrixWorld, 1);
    sight.right.setFromMatrixColumn(camera.matrixWorld, 0);
    sight.v = (camera.fov * Math.PI) / 360;
    sight.h = Math.atan(Math.tan(sight.v) * camera.aspect);
    const mdx = eye.x - sorted.x, mdy = eye.y - sorted.y, mdz = eye.z - sorted.z;
    const moved = Math.sqrt(mdx * mdx + mdy * mdy + mdz * mdz);
    const late = after > 0.5;
    this.scale = Math.min(1, Math.max(COARSE, this.pxPerRad.value / FINE));
    if (moved > SORTS || late !== sorted.after || Math.abs(this.scale - sorted.scale) > 0.05 || sorted.way.angleTo(sight.way) > TURNS || sorted.up.angleTo(sight.up) > TURNS || Math.abs(sorted.angle - sight.h) > 0.04) {
      sorted.x = eye.x; sorted.y = eye.y; sorted.z = eye.z;
      sorted.after = late; sorted.angle = sight.h; sorted.scale = this.scale;
      sorted.way.copy(sight.way);
      sorted.up.copy(sight.up);
      this.sort(eye, late);
      if (moved > SORTS) this.light(eye);
    }
    this.move(eye, time);
  }

  /** Work out the side planes once per batch. Leave room for the eye to move and turn until the next sort. */
  private visible(spare: number) {
    const { eye, way, right, up, h, v } = this.sight;
    const ch = Math.cos(h + spare), sh = Math.sin(h + spare);
    const cv = Math.cos(v + spare), sv = Math.sin(v + spare);
    const inFrame = (x: number, y: number, z: number, r: number) => {
      const depth = x * way.x + y * way.y + z * way.z;
      if (Math.abs(x * right.x + y * right.y + z * right.z) * ch > depth * sh + r) return false;
      return Math.abs(x * up.x + y * up.y + z * up.z) * cv <= depth * sv + r;
    };
    return (x: number, y: number, z: number, radius: number, d: number) => {
      const r = radius + (spare ? SORTS : 0);
      const dx = x - eye.x, dz = z - eye.z;
      return d < r || inFrame(dx, y - eye.y, dz, r) || (eye.y < MIRRORED + SORTS && inFrame(dx, -y - eye.y, dz, r));
    };
  }

  /** The water is too rough to show anybody, or what hangs on a wall, or the torn ends a mile off, and shows the rest in its far shape. */
  mirrored(on: boolean): void {
    const list = this.drawnList;
    for (let i = 0; i < list.length; i++) {
      const d = list[i]!;
      const has = d.count > 0;
      d.mesh.visible = has && !(on && (d.left || d.mirrored));
      if (!d.mirrored) continue;
      d.mirrored.visible = on && !d.left && has;
      (d.mirrored.geometry as InstancedBufferGeometry).instanceCount = d.count;
    }
  }

  private begin(names: readonly string[]) {
    for (const n of names) {
      const d = this.drawn.get(n);
      if (d) d.count = 0;
    }
  }
  private put(name: string, row: ArrayLike<number>) {
    const d = this.drawn.get(name)!;
    (d.data.array as Float32Array).set(row, d.count++ * WIDE);
  }
  private end(names: readonly string[]) {
    for (const n of names) {
      const d = this.drawn.get(n);
      if (!d) continue;
      d.geometry.instanceCount = d.count;
      d.mesh.visible = d.count > 0;
      d.data.clearUpdateRanges();
      d.data.addUpdateRange(0, d.count * WIDE);
      d.data.needsUpdate = true;
    }
  }

  private sort(eye: Vector3, late: boolean) {
    const seen = this.visible(TURNS * 1.6);
    this.begin(this.fixed);
    const ex = eye.x, ey = eye.y, ez = eye.z, sc = this.scale;
    for (let i = 0; i < this.still.length; i++) {
      const s = this.still[i]!;
      if (s.hour !== 'both' && (s.hour === 'after') !== late) continue;
      const sx = s.at[0], sy = s.at[1], sz = s.at[2];
      const dx = sx - ex, dy = sy - ey, dz = sz - ez;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > s.reach[1] * sc) continue;
      const name = s.speck && d > s.reach[2]! * sc ? s.speck : s.far && d > s.reach[0] * sc ? s.far : s.near;
      const maxS = Math.max(s.row[8]!, s.row[9]!, s.row[10]!);
      if (seen(sx, sy, sz, this.drawn.get(name)!.radius * maxS + (s.row[11] === WALKS ? s.row[12]! : 0), d)) this.put(name, s.row);
    }
    this.end(this.fixed);
  }

  private move(eye: Vector3, time: number) {
    const { way, right, up, h, v } = this.sight;
    const ch = Math.cos(h), sh = Math.sin(h), cv = Math.cos(v), sv = Math.sin(v);
    const ex = eye.x, ey = eye.y, ez = eye.z;
    const wx = way.x, wy = way.y, wz = way.z;
    const rx = right.x, ry = right.y, rz = right.z;
    const ux = up.x, uy = up.y, uz = up.z;
    const checkMirror = ey < MIRRORED + SORTS;
    const moving = this.moving;
    for (let i = 0; i < moving.length; i++) moving[i]!.count = 0;
    const { scale } = this;
    const sparkLimit = SPARK * scale, speckLimit = SPECK * scale, craftFar = SEEN.craft![0] * scale, boatFar = SEEN.boat![0] * scale;
    const [dCraft, dCraftFar, dCraftSpeck] = this.craftDrawn;
    const [dBoat, dBoatFar] = this.boatDrawn;
    const { rows, craft, count } = this.lanes;
    const stepsMinus1 = LANE_STEPS - 1, stepsMinus2 = LANE_STEPS - 2;
    for (let c = 0; c < count; c++) {
      const c4 = c * 4;
      const base = craft[c4]! * LANE_STEPS * 4;
      const L = rows[base + 3]!;
      const start = craft[c4 + 1]!;
      const go = (start + craft[c4 + 3]! * time) / L;
      const t = go - Math.floor(go);
      const tIn = t < 0.012 ? t / 0.012 : 1;
      const tOut = t > 0.988 ? (t - 0.988) / 0.012 : 0;
      const size = craft[c4 + 2]! * (tIn * tIn * (3 - 2 * tIn)) * (1 - tOut * tOut * (3 - 2 * tOut));
      if (size < 0.02) continue;
      const xStep = t * stepsMinus1;
      const idx = xStep >= stepsMinus2 ? stepsMinus2 : xStep | 0;
      const o = base + idx * 4;
      const f = xStep - idx;
      const rdx = rows[o + 4]! - rows[o]!, rdy = rows[o + 5]! - rows[o + 1]!, rdz = rows[o + 6]! - rows[o + 2]!;
      const x = rows[o]! + rdx * f;
      const y = rows[o + 1]! + rdy * f + Math.sin(time * 0.7 + start * 1.3) * 0.7;
      const z = rows[o + 2]! + rdz * f;
      const dx = x - ex, dy = y - ey, dz = z - ez;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > sparkLimit) continue;
      if (d >= 14) {
        const depth = dx * wx + dy * wy + dz * wz;
        let seen = Math.abs(dx * rx + dy * ry + dz * rz) * ch <= depth * sh + 14 && Math.abs(dx * ux + dy * uy + dz * uz) * cv <= depth * sv + 14;
        if (!seen && checkMirror) {
          const mdy = -y - ey;
          const mDepth = dx * wx + mdy * wy + dz * wz;
          seen = Math.abs(dx * rx + mdy * ry + dz * rz) * ch <= mDepth * sh + 14 && Math.abs(dx * ux + mdy * uy + dz * uz) * cv <= mDepth * sv + 14;
        }
        if (!seen) continue;
      }
      const w = f < 0.5 ? o - (idx > 0 ? 4 : 0) : o + (idx < stepsMinus2 ? 4 : 0);
      const k = Math.abs(f - 0.5);
      const exv = rows[w + 4]! - rows[w]!, eyv = rows[w + 5]! - rows[w + 1]!, ezv = rows[w + 6]! - rows[w + 2]!;
      const fx = rdx * (1 - k) + exv * k, fy = rdy * (1 - k) + eyv * k, fz = rdz * (1 - k) + ezv * k;
      const invL = 1 / (Math.sqrt(fx * fx + fy * fy + fz * fz) || 1);
      const nfy = fy * invL;
      const s = size / 1.25;
      // Turned about the plumb line, then its nose up or down.
      const yaw = Math.atan2(-fz * invL, fx * invL) * 0.5;
      const pitch = Math.asin(nfy < -1 ? -1 : nfy > 1 ? 1 : nfy) * 0.5;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const target = d > speckLimit ? dCraftSpeck : d > craftFar ? dCraftFar : dCraft;
      if (!target) continue;
      const arr = target.data.array as Float32Array;
      const off = target.count++ * WIDE;
      arr[off] = x; arr[off + 1] = y + 1.6 * size; arr[off + 2] = z; arr[off + 3] = (start * 0.137) % 1;
      arr[off + 4] = sy * sp; arr[off + 5] = sy * cp; arr[off + 6] = cy * sp; arr[off + 7] = cy * cp;
      arr[off + 8] = s; arr[off + 9] = s; arr[off + 10] = s; arr[off + 11] = FLIES;
      arr[off + 12] = 0; arr[off + 13] = 0; arr[off + 14] = 0; arr[off + 15] = 0;
    }
    const now = this.bargePose;
    for (let i = 0; i < this.fleet.length; i++) {
      const b = this.fleet[i]!;
      bargeAtInto(b, time, now);
      const s = (now.grown * b.length) / 24;
      if (s < 0.02) continue;
      const rock = Math.sin(time * 0.8 + b.z) * 0.009;
      const halfYaw = now.yaw * 0.5;
      const c = Math.cos(halfYaw), sd = Math.sin(halfYaw);
      const bdx = b.x - ex, bdz = now.z - ez;
      const target = Math.sqrt(bdx * bdx + ey * ey + bdz * bdz) > boatFar ? dBoatFar : dBoat;
      if (!target) continue;
      const arr = target.data.array as Float32Array;
      const off = target.count++ * WIDE;
      arr[off] = b.x; arr[off + 1] = now.y + 3.3 * s; arr[off + 2] = now.z; arr[off + 3] = dice(i);
      arr[off + 4] = rock * c; arr[off + 5] = sd; arr[off + 6] = -rock * sd; arr[off + 7] = c;
      arr[off + 8] = s; arr[off + 9] = s; arr[off + 10] = s; arr[off + 11] = FLOATS;
      arr[off + 12] = 0; arr[off + 13] = 0; arr[off + 14] = 0; arr[off + 15] = 0;
    }
    for (let i = 0; i < moving.length; i++) {
      const d = moving[i]!;
      d.geometry.instanceCount = d.count;
      d.mesh.visible = d.count > 0;
      d.data.clearUpdateRanges();
      d.data.addUpdateRange(0, d.count * WIDE);
      d.data.needsUpdate = true;
    }
  }

  private light(eye: Vector3) {
    const near = this.info.near
      .map((l) => ({ l, d: Math.hypot(l[0]! - eye.x, l[1]! - eye.y, l[2]! - eye.z) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, LAMPS);
    for (let i = 0; i < LAMPS; i++) {
      const l = near[i]?.l;
      // Watts in, what a grey thing gives back out, on the scale of the baked light.
      this.lampAt[i]!.set(l?.[0] ?? 0, l?.[1] ?? 0, l?.[2] ?? 0, ((l?.[3] ?? 0) / (4 * Math.PI * Math.PI)) * 0.68);
      this.lampHue[i]!.set(l?.[5] ?? 0, l?.[6] ?? 0, l?.[7] ?? 0);
    }
  }
}
const MOVING = ['craft', 'craft_far', 'craft_speck', 'boat', 'boat_far'];

/** Who goes along a straight bar: a crowd in knots, never a row. */
function walkers(bar: Bar, b: number): { placed: Placed; length: number; start: number }[] {
  if (bar.kind !== 'swing' || bar.at.length !== 2) return [];
  const [p, q] = bar.at as [[number, number, number], [number, number, number]];
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as const;
  const length = Math.hypot(...d);
  const yaw = Math.atan2(-d[0], -d[2]) / 2;
  const out: { placed: Placed; length: number; start: number }[] = [];
  for (let s = 1, i = 0; s < length - 3; s += i % 3 === 2 ? 11 + 9 * dice(b + i) : 2.7 + 1.6 * dice(b * 7 + i), i++) {
    const size = 0.8 + 0.25 * dice(i * 5 + b);
    out.push({ placed: { part: 'person_home', at: [...p], turn: [0, Math.sin(yaw), 0, Math.cos(yaw)], size: [size, size, size], tile: [0, 0], texels: 0, hour: 'both' }, length, start: s });
  }
  return out;
}
