import type { Vec3 } from '../../src/sim/math';
import { HULL_RADIUS } from '../../src/sim/craft';
import { newHit, Solids, type Placement, type Solid } from '../../src/sim/solids';

/**
 * Compares what can be seen with what can be hit. Ghosts are visible stone well outside every solid, which the
 * skiff would fly through. Phantoms are solid surface well away from any visible stone, which it would bump into
 * in open air. Both are sampled on surfaces, gathered into connected patches, and reported worst first.
 */

/** One visible thing in the world: triangles already in world space, and the solids it registers. */
export interface Piece {
  id: string;
  /** Mesh node name to triangles, world space. */
  parts: { name: string; triangles: Float32Array }[];
  solids: readonly Solid[];
}

export interface Finding {
  kind: 'ghost' | 'phantom';
  piece: string;
  node: string;
  /** Furthest any sample of the patch lies outside, metres. */
  excess: number;
  /** Area of the patch, square metres. */
  area: number;
  /** The worst sample. */
  at: Vec3;
}

export interface Scene {
  pieces: readonly Piece[];
  /** Height below which nothing can be reached: sea bed, land or the water itself. */
  floor(x: number, z: number): number;
}

export interface Tolerance {
  /** A sample this far outside counts. */
  sample: number;
  /** A patch is reported once it reaches this far out and covers this much area. */
  excess: number;
  area: number;
}

/** Visible stone this far outside a solid is trim a skiff brushes past. */
export const GHOST: Tolerance = { sample: 0.6, excess: 1.2, area: 1.5 };
/** Solid this far from anything visible is a wall of air. */
export const PHANTOM: Tolerance = { sample: 1.0, excess: 1.5, area: 3 };

/** Samples per square metre of visible stone, and of solid surface, which is broad and smooth. */
const DENSITY = 1;
const SOLID_DENSITY = 0.5;
/** Dense enough that few points of a face are more than half a metre from a sample. */
const SKIN_DENSITY = 6;
const CELL = 2.5;

const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

/** Places model-space triangles the way `placeSolid` places solids. */
export function placeTriangles(src: Float32Array, at: Placement): Float32Array {
  const c = Math.cos(at.yaw);
  const s = Math.sin(at.yaw);
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) {
    const x = src[i]! * at.scale;
    const y = src[i + 1]! * at.scale;
    const z = src[i + 2]! * at.scale;
    out[i] = at.x + x * c + z * s;
    out[i + 1] = at.y + y;
    out[i + 2] = at.z - x * s + z * c;
  }
  return out;
}

// ---------------------------------------------------------------- triangle BVH

interface BvhNode {
  min: [number, number, number];
  max: [number, number, number];
  left?: BvhNode;
  right?: BvhNode;
  start: number;
  count: number;
}

function area(t: Float32Array, i: number): number {
  const abx = t[i + 3]! - t[i]!, aby = t[i + 4]! - t[i + 1]!, abz = t[i + 5]! - t[i + 2]!;
  const acx = t[i + 6]! - t[i]!, acy = t[i + 7]! - t[i + 1]!, acz = t[i + 8]! - t[i + 2]!;
  return Math.hypot(aby * acz - abz * acy, abz * acx - abx * acz, abx * acy - aby * acx) / 2;
}

export class Bvh {
  private readonly order: Uint32Array;
  private readonly root: BvhNode;

  constructor(private readonly tri: Float32Array) {
    // A triangle with no area has no inside to measure, and its edges belong to its neighbours.
    this.order = Uint32Array.from({ length: tri.length / 9 }, (_, i) => i).filter((i) => area(tri, i * 9) > 0);
    const centroid = new Float32Array(tri.length / 3);
    for (const i of this.order)
      for (let k = 0; k < 3; k++) centroid[i * 3 + k] = (tri[i * 9 + k]! + tri[i * 9 + 3 + k]! + tri[i * 9 + 6 + k]!) / 3;
    this.root = this.build(0, this.order.length, centroid);
  }

  private build(start: number, count: number, centroid: Float32Array): BvhNode {
    const min: [number, number, number] = [Infinity, Infinity, Infinity];
    const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (let i = start; i < start + count; i++) {
      const t = this.order[i]! * 9;
      for (let v = 0; v < 9; v++) {
        const k = v % 3;
        min[k] = Math.min(min[k]!, this.tri[t + v]!);
        max[k] = Math.max(max[k]!, this.tri[t + v]!);
      }
    }
    const node: BvhNode = { min, max, start, count };
    if (count <= 6) return node;
    const axis = [0, 1, 2].reduce((a, b) => (max[b]! - min[b]! > max[a]! - min[a]! ? b : a));
    select(this.order, start, start + count - 1, start + (count >> 1), (i) => centroid[i * 3 + axis]!);
    const half = count >> 1;
    node.left = this.build(start, half, centroid);
    node.right = this.build(start + half, count - half, centroid);
    return node;
  }

  /** Distance to the nearest triangle, or `limit` if none is closer. */
  distance(p: Vec3, limit: number): number {
    let best = limit;
    const stack: BvhNode[] = [this.root];
    while (stack.length > 0) {
      const node = stack.pop()!;
      const dx = Math.max(node.min[0] - p.x, 0, p.x - node.max[0]);
      const dy = Math.max(node.min[1] - p.y, 0, p.y - node.max[1]);
      const dz = Math.max(node.min[2] - p.z, 0, p.z - node.max[2]);
      if (dx * dx + dy * dy + dz * dz >= best * best) continue;
      if (node.left) {
        stack.push(node.left, node.right!);
        continue;
      }
      for (let i = node.start; i < node.start + node.count; i++) best = Math.min(best, pointTriangle(p, this.tri, this.order[i]! * 9));
    }
    return best;
  }

  /** Whether a ray from `p` along unit `d` meets any triangle. Nearer boxes first, so a hit ends it early. */
  hits(p: Vec3, d: Vec3): boolean {
    // A zero component becomes a huge reciprocal, which the slab test handles as a ray parallel to that face.
    const inv = { x: 1 / (d.x || 1e-12), y: 1 / (d.y || 1e-12), z: 1 / (d.z || 1e-12) };
    const stack: BvhNode[] = [this.root];
    while (stack.length > 0) {
      const node = stack.pop()!;
      if (node.left) {
        const a = rayBox(p, inv, node.left.min, node.left.max);
        const b = rayBox(p, inv, node.right!.min, node.right!.max);
        if (a >= 0 && b >= 0) {
          if (a < b) stack.push(node.right!, node.left);
          else stack.push(node.left, node.right!);
        } else if (a >= 0) stack.push(node.left);
        else if (b >= 0) stack.push(node.right!);
        continue;
      }
      for (let i = node.start; i < node.start + node.count; i++) if (rayTriangle(p, d, this.tri, this.order[i]! * 9)) return true;
    }
    return false;
  }
}

/** Entry distance of a ray into a box, or -1 if it misses. `inv` holds the reciprocal of the ray's direction. */
function rayBox(p: Vec3, inv: Vec3, min: number[], max: number[]): number {
  let a = (min[0]! - p.x) * inv.x;
  let b = (max[0]! - p.x) * inv.x;
  let lo = Math.min(a, b);
  let hi = Math.max(a, b);
  a = (min[1]! - p.y) * inv.y;
  b = (max[1]! - p.y) * inv.y;
  lo = Math.max(lo, Math.min(a, b));
  hi = Math.min(hi, Math.max(a, b));
  a = (min[2]! - p.z) * inv.z;
  b = (max[2]! - p.z) * inv.z;
  lo = Math.max(lo, Math.min(a, b));
  hi = Math.min(hi, Math.max(a, b));
  return hi >= Math.max(lo, 0) ? Math.max(lo, 0) : -1;
}

/** Hoare quickselect: puts the `k`th smallest of `order[lo..hi]` by `key` at `k`, smaller before, larger after. */
function select(order: Uint32Array, lo: number, hi: number, k: number, key: (i: number) => number): void {
  while (lo < hi) {
    const pivot = key(order[(lo + hi) >> 1]!);
    let i = lo;
    let j = hi;
    while (i <= j) {
      while (key(order[i]!) < pivot) i++;
      while (key(order[j]!) > pivot) j--;
      if (i <= j) {
        const t = order[i]!;
        order[i++] = order[j]!;
        order[j--] = t;
      }
    }
    if (k <= j) hi = j;
    else if (k >= i) lo = i;
    else return;
  }
}

function rayTriangle(p: Vec3, d: Vec3, t: Float32Array, i: number): boolean {
  const e1x = t[i + 3]! - t[i]!, e1y = t[i + 4]! - t[i + 1]!, e1z = t[i + 5]! - t[i + 2]!;
  const e2x = t[i + 6]! - t[i]!, e2y = t[i + 7]! - t[i + 1]!, e2z = t[i + 8]! - t[i + 2]!;
  const px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-12) return false;
  const inv = 1 / det;
  const sx = p.x - t[i]!, sy = p.y - t[i + 1]!, sz = p.z - t[i + 2]!;
  const u = (sx * px + sy * py + sz * pz) * inv;
  if (u < 0 || u > 1) return false;
  const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
  const v = (d.x * qx + d.y * qy + d.z * qz) * inv;
  if (v < 0 || u + v > 1) return false;
  return (e2x * qx + e2y * qy + e2z * qz) * inv > 1e-4;
}

function pointTriangle(p: Vec3, t: Float32Array, i: number): number {
  // Ericson, Real-Time Collision Detection 5.1.5.
  const ax = t[i]!, ay = t[i + 1]!, az = t[i + 2]!;
  const abx = t[i + 3]! - ax, aby = t[i + 4]! - ay, abz = t[i + 5]! - az;
  const acx = t[i + 6]! - ax, acy = t[i + 7]! - ay, acz = t[i + 8]! - az;
  const apx = p.x - ax, apy = p.y - ay, apz = p.z - az;
  const d1 = abx * apx + aby * apy + abz * apz;
  const d2 = acx * apx + acy * apy + acz * apz;
  const at = (u: number, v: number) => Math.hypot(apx - abx * u - acx * v, apy - aby * u - acy * v, apz - abz * u - acz * v);
  if (d1 <= 0 && d2 <= 0) return at(0, 0);
  const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz;
  const d3 = abx * bpx + aby * bpy + abz * bpz;
  const d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return at(1, 0);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return at(d1 / (d1 - d3), 0);
  const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz;
  const d5 = abx * cpx + aby * cpy + abz * cpz;
  const d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return at(0, 1);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return at(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    return at(1 - w, w);
  }
  const denom = 1 / (va + vb + vc);
  return at(vb * denom, vc * denom);
}

/** Visible surface as dense points in metre cells: a quick answer to "is any stone within a metre of here?". */
class Skin {
  private readonly cells = new Map<number, number[]>();
  private readonly min: [number, number, number];
  private readonly span: [number, number];

  constructor(tri: Float32Array, box: Box) {
    // Cells count from the corner of the part's box, so keys stay small integers.
    this.min = [Math.floor(box.min[0]) - 2, Math.floor(box.min[1]) - 2, Math.floor(box.min[2]) - 2];
    this.span = [Math.ceil(box.max[0] - box.min[0]) + 5, Math.ceil(box.max[2] - box.min[2]) + 5];
    sampleTriangles(tri, rng(5), (x, y, z) => {
      const k = this.key(Math.floor(x), Math.floor(y), Math.floor(z));
      const list = this.cells.get(k);
      if (list) list.push(x, y, z);
      else this.cells.set(k, [x, y, z]);
    }, SKIN_DENSITY);
  }

  private key(x: number, y: number, z: number): number {
    return x - this.min[0] + (z - this.min[2]) * this.span[0] + (y - this.min[1]) * this.span[0] * this.span[1];
  }

  /** Whether a surface point lies within `r` (at most a metre) of `p`. */
  near(p: Vec3, r: number): boolean {
    const cx = Math.floor(p.x), cy = Math.floor(p.y), cz = Math.floor(p.z);
    if (cx < this.min[0] || cy < this.min[1] || cz < this.min[2]) return false;
    for (let x = cx - 1; x <= cx + 1; x++)
      for (let y = cy - 1; y <= cy + 1; y++)
        for (let z = cz - 1; z <= cz + 1; z++) {
          const list = this.cells.get(this.key(x, y, z));
          if (!list) continue;
          for (let i = 0; i < list.length; i += 3) {
            const dx = list[i]! - p.x, dy = list[i + 1]! - p.y, dz = list[i + 2]! - p.z;
            if (dx * dx + dy * dy + dz * dz < r * r) return true;
          }
        }
    return false;
  }
}

// ---------------------------------------------------------------- surface samples

function sampleTriangles(tri: Float32Array, random: () => number, visit: (x: number, y: number, z: number) => void, density = DENSITY): void {
  for (let i = 0; i < tri.length; i += 9) {
    const abx = tri[i + 3]! - tri[i]!, aby = tri[i + 4]! - tri[i + 1]!, abz = tri[i + 5]! - tri[i + 2]!;
    const acx = tri[i + 6]! - tri[i]!, acy = tri[i + 7]! - tri[i + 1]!, acz = tri[i + 8]! - tri[i + 2]!;
    const area = Math.hypot(aby * acz - abz * acy, abz * acx - abx * acz, abx * acy - aby * acx) / 2;
    const n = Math.floor(area * density + random());
    for (let k = 0; k < n; k++) {
      let u = random();
      let v = random();
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      visit(tri[i]! + abx * u + acx * v, tri[i + 1]! + aby * u + acy * v, tri[i + 2]! + abz * u + acz * v);
    }
  }
}

/** Points spread over a solid's surface: evenly, except on a round cone, whose points are pressed in from a capsule. */
export function* sampleSolid(s: Solid, random: () => number): Generator<Vec3> {
  if (s.kind === 'capsule' && s.rb !== undefined) {
    const one = new Solids([[s]]);
    const hit = newHit();
    for (const p of sampleSolid({ kind: 'capsule', a: s.a, b: s.b, r: Math.max(s.r, s.rb) }, random)) {
      const { distance, nx, ny, nz } = one.nearest(p.x, p.y, p.z, Infinity, hit);
      yield { x: p.x - nx * distance, y: p.y - ny * distance, z: p.z - nz * distance };
    }
    return;
  }
  if (s.kind === 'box') {
    const [u, v] = s.axes ?? [
      [Math.cos(s.yaw), 0, -Math.sin(s.yaw)],
      [0, 1, 0],
    ];
    const w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
    const [hx, hy, hz] = s.h;
    const faces: [number, number, number][] = [
      [0, hy * hz * 4, 0],
      [1, hx * hz * 4, 0],
      [2, hx * hy * 4, 0],
    ];
    for (const [axis, area] of faces)
      for (const side of [-1, 1])
        for (let k = 0, n = Math.floor(area * SOLID_DENSITY + random()); k < n; k++) {
          const l = [(random() * 2 - 1) * hx, (random() * 2 - 1) * hy, (random() * 2 - 1) * hz];
          l[axis] = side * s.h[axis]!;
          const [a, b, d] = l as [number, number, number];
          yield { x: s.c[0] + a * u[0] + b * v[0] + d * w[0], y: s.c[1] + a * u[1] + b * v[1] + d * w[1], z: s.c[2] + a * u[2] + b * v[2] + d * w[2] };
        }
    return;
  }
  if (s.kind === 'capsule') {
    const e = { x: s.b[0] - s.a[0], y: s.b[1] - s.a[1], z: s.b[2] - s.a[2] };
    const length = Math.hypot(e.x, e.y, e.z);
    const [u, v] = basis(length > 0 ? { x: e.x / length, y: e.y / length, z: e.z / length } : { x: 0, y: 1, z: 0 });
    const side = 2 * Math.PI * s.r * length;
    const area = side + 4 * Math.PI * s.r * s.r;
    for (let k = 0, n = Math.floor(area * SOLID_DENSITY + random()); k < n; k++) {
      if (random() * area < side) {
        const t = random();
        const a = random() * Math.PI * 2;
        const ox = u.x * Math.cos(a) + v.x * Math.sin(a), oy = u.y * Math.cos(a) + v.y * Math.sin(a), oz = u.z * Math.cos(a) + v.z * Math.sin(a);
        yield { x: s.a[0] + e.x * t + ox * s.r, y: s.a[1] + e.y * t + oy * s.r, z: s.a[2] + e.z * t + oz * s.r };
      } else {
        // The two caps together are one sphere: each hemisphere sits on the end it faces.
        const z = random() * 2 - 1;
        const th = random() * Math.PI * 2;
        const q = Math.sqrt(1 - z * z);
        const d = { x: q * Math.cos(th), y: q * Math.sin(th), z };
        const end = d.x * e.x + d.y * e.y + d.z * e.z >= 0 ? s.b : s.a;
        yield { x: end[0] + d.x * s.r, y: end[1] + d.y * s.r, z: end[2] + d.z * s.r };
      }
    }
    return;
  }
  const n = { x: s.n[0], y: s.n[1], z: s.n[2] };
  const [u, v] = basis(n);
  if (s.h !== undefined) {
    // The two flat faces, then the outer and inner walls; each picked by its share of the area.
    const outer = s.R + s.r;
    const inner = Math.max(s.R - s.r, 0);
    const faces = Math.PI * (outer * outer - inner * inner);
    const walls = 2 * Math.PI * (outer + inner) * 2 * s.h;
    for (let k = 0, count = Math.floor((2 * faces + walls) * SOLID_DENSITY + random()); k < count; k++) {
      const a = random() * Math.PI * 2;
      let out: number;
      let up: number;
      if (random() * (2 * faces + walls) < 2 * faces) {
        out = Math.sqrt(inner * inner + random() * (outer * outer - inner * inner));
        up = random() < 0.5 ? -s.h : s.h;
      } else {
        out = random() * (outer + inner) < outer ? outer : inner;
        up = (random() * 2 - 1) * s.h;
      }
      const rx = u.x * Math.cos(a) + v.x * Math.sin(a), ry = u.y * Math.cos(a) + v.y * Math.sin(a), rz = u.z * Math.cos(a) + v.z * Math.sin(a);
      yield { x: s.c[0] + rx * out + n.x * up, y: s.c[1] + ry * out + n.y * up, z: s.c[2] + rz * out + n.z * up };
    }
    return;
  }
  const area = 4 * Math.PI * Math.PI * s.R * s.r;
  for (let k = 0, count = Math.floor(area * SOLID_DENSITY + random()); k < count; k++) {
    const a = random() * Math.PI * 2;
    let b: number;
    // The outer side of a torus has more area than the inner: accept by radius.
    do b = random() * Math.PI * 2;
    while (random() * (s.R + s.r) > s.R + s.r * Math.cos(b));
    const out = s.R + s.r * Math.cos(b);
    const up = s.r * Math.sin(b);
    const rx = u.x * Math.cos(a) + v.x * Math.sin(a), ry = u.y * Math.cos(a) + v.y * Math.sin(a), rz = u.z * Math.cos(a) + v.z * Math.sin(a);
    yield { x: s.c[0] + rx * out + n.x * up, y: s.c[1] + ry * out + n.y * up, z: s.c[2] + rz * out + n.z * up };
  }
}

/** Two unit vectors square to `n` and to each other. */
function basis(n: Vec3): [Vec3, Vec3] {
  const h = Math.abs(n.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const ux = h.y * n.z - h.z * n.y, uy = h.z * n.x - h.x * n.z, uz = h.x * n.y - h.y * n.x;
  const l = Math.hypot(ux, uy, uz);
  const u = { x: ux / l, y: uy / l, z: uz / l };
  return [u, { x: n.y * u.z - n.z * u.y, y: n.z * u.x - n.x * u.z, z: n.x * u.y - n.y * u.x }];
}

// ---------------------------------------------------------------- patches

interface Sample {
  p: Vec3;
  excess: number;
}

/** Joins the samples that stand out past the tolerance into patches, and keeps the patches large enough to matter. */
function patches(samples: Sample[], density: number, kind: Finding['kind'], piece: string, node: string, tol: Tolerance): Finding[] {
  const key = (p: Vec3) => `${Math.floor(p.x / CELL)},${Math.floor(p.y / CELL)},${Math.floor(p.z / CELL)}`;
  const cells = new Map<string, Sample[]>();
  for (const s of samples) {
    if (s.excess < tol.excess) continue;
    const k = key(s.p);
    const list = cells.get(k);
    if (list) list.push(s);
    else cells.set(k, [s]);
  }
  const seen = new Set<string>();
  const out: Finding[] = [];
  for (const start of cells.keys()) {
    if (seen.has(start)) continue;
    seen.add(start);
    const queue = [start];
    let count = 0;
    let worst: Sample | null = null;
    while (queue.length > 0) {
      const k = queue.pop()!;
      for (const s of cells.get(k)!) {
        count++;
        if (!worst || s.excess > worst.excess) worst = s;
      }
      const [x, y, z] = k.split(',').map(Number) as [number, number, number];
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dz = -1; dz <= 1; dz++) {
            const n = `${x + dx},${y + dy},${z + dz}`;
            if (!seen.has(n) && cells.has(n)) {
              seen.add(n);
              queue.push(n);
            }
          }
    }
    const area = count / density;
    if (worst && area >= tol.area)
      out.push({ kind, piece, node, excess: worst.excess, area, at: worst.p });
  }
  return out;
}

// ---------------------------------------------------------------- the comparison

/** Directions out of a point: up and around the horizon. Down is left out, as sunken shells have no floor. */
const ESCAPES: Vec3[] = [
  { x: 0, y: 1, z: 0 },
  ...Array.from({ length: 8 }, (_, i) => ({ x: Math.cos((i * Math.PI) / 4), y: 0, z: Math.sin((i * Math.PI) / 4) })),
];
/** Cells this wide share one escape test. */
const ESCAPE_CELL = 5;

/** How far a solid can reach to cover stone, and stone to explain a solid. Anything further apart is never compared. */
const NEAR = 40;
/** Stone further than this from every solid is reported as this far: unheld either way, and costly to measure. */
const MEASURED = 10;

interface Box {
  min: [number, number, number];
  max: [number, number, number];
}

const overlaps = (a: Box, b: Box, pad: number) => [0, 1, 2].every((k) => a.min[k]! - pad <= b.max[k]! && b.min[k]! - pad <= a.max[k]!);

function triangleBox(tri: Float32Array): Box {
  const box: Box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (let i = 0; i < tri.length; i++) {
    const k = i % 3;
    box.min[k] = Math.min(box.min[k]!, tri[i]!);
    box.max[k] = Math.max(box.max[k]!, tri[i]!);
  }
  return box;
}

function solidBox(solids: readonly Solid[]): Box {
  const box: Box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  const grow = (p: readonly number[], r: number) => {
    for (let k = 0; k < 3; k++) {
      box.min[k] = Math.min(box.min[k]!, p[k]! - r);
      box.max[k] = Math.max(box.max[k]!, p[k]! + r);
    }
  };
  for (const s of solids) {
    if (s.kind === 'capsule') {
      grow(s.a, s.r);
      grow(s.b, s.rb ?? s.r);
    } else grow(s.c, s.kind === 'ring' ? Math.hypot(s.R + s.r, s.h ?? 0) : Math.hypot(...s.h));
  }
  return box;
}

/** Names a solid in a report: its kind, its place in the piece, and the node it rides or belongs to. */
const label = (s: Solid, index: number) => `${s.kind}#${index}${'mover' in s && s.mover ? `@${s.mover}` : s.node ? `@${s.node}` : ''}`;

/** A cheap fingerprint of numbers, so unchanged parts are not measured twice. */
function fingerprint(values: ArrayLike<number>): string {
  let h1 = 0x811c9dc5;
  let h2 = 0;
  for (let i = 0; i < values.length; i++) {
    const v = Math.round(values[i]! * 1000);
    h1 = Math.imul(h1 ^ v, 16777619);
    h2 = (h2 * 31 + v) | 0;
  }
  return `${values.length}:${h1 >>> 0}:${h2 >>> 0}`;
}

const solidNumbers = (solids: readonly Solid[]) =>
  solids.flatMap((s) =>
    s.kind === 'capsule'
      ? [...s.a, ...s.b, s.r, s.rb ?? s.r]
      : s.kind === 'ring'
        ? [...s.c, ...s.n, s.R, s.r, s.h ?? 0]
        : [...s.c, ...s.h, s.yaw, ...(s.axes?.flat() ?? [])],
  );

/**
 * Measures scenes, remembering every part and piece it has measured with the same neighbours, so a run over
 * several states of one realm pays only for what moved.
 */
export class Inspector {
  private readonly ghostCache = new Map<string, Finding[]>();
  private readonly phantomCache = new Map<string, Finding[]>();
  private readonly trees = new Map<string, Bvh>();
  private readonly skins = new Map<string, Skin>();

  constructor(
    private readonly ghost = GHOST,
    private readonly phantom = PHANTOM,
  ) {}

  inspect(scene: Scene): { ghosts: Finding[]; phantoms: Finding[] } {
    const parts = scene.pieces.flatMap((piece) =>
      piece.parts.map((part) => ({ piece, part, box: triangleBox(part.triangles), key: fingerprint(part.triangles) })),
    );
    const held = scene.pieces
      .filter((p) => p.solids.length > 0)
      .map((piece) => ({ piece, box: solidBox(piece.solids), key: fingerprint(solidNumbers(piece.solids)) }));
    // Many samples share a column, and the floor is costly to find.
    const floors = new Map<string, number>();
    const reachable = (x: number, y: number, z: number) => {
      const key = `${Math.round(x)},${Math.round(z)}`;
      let floor = floors.get(key);
      if (floor === undefined) floors.set(key, (floor = scene.floor(Math.round(x), Math.round(z))));
      return y > floor;
    };
    const hit = newHit();

    const ghosts = parts.flatMap(({ piece, part, box, key }) => {
      const near = held.filter((h) => overlaps(h.box, box, NEAR));
      const id = `${piece.id}/${part.name}/${key}/${near.map((h) => h.key).join(',')}`;
      let found = this.ghostCache.get(id);
      if (!found) {
        const local = new Solids(near.map((h) => h.piece.solids));
        const samples: Sample[] = [];
        const random = rng(11);
        sampleTriangles(part.triangles, random, (x, y, z) => {
          if (!reachable(x, y, z)) return;
          const d = local.nearest(x, y, z, MEASURED, hit).distance;
          if (d > this.ghost.sample) samples.push({ p: { x, y, z }, excess: Math.min(d, MEASURED) });
        });
        this.ghostCache.set(id, (found = patches(samples, DENSITY, 'ghost', piece.id, part.name, this.ghost)));
      }
      return found;
    });

    const phantoms = held.flatMap(({ piece, box, key }) => {
      const near = parts.filter((p) => overlaps(p.box, box, NEAR));
      const others = held.filter((h) => overlaps(h.box, box, 1));
      const id = `${piece.id}/${key}/${near.map((p) => p.key).join(',')}/${others.map((h) => h.key).join(',')}`;
      let found = this.phantomCache.get(id);
      if (!found) {
        const trees = near.map((p) => {
          let tree = this.trees.get(p.key);
          if (!tree) this.trees.set(p.key, (tree = new Bvh(p.part.triangles)));
          return tree;
        });
        const skins = near.map((p) => {
          let skin = this.skins.get(p.key);
          if (!skin) this.skins.set(p.key, (skin = new Skin(p.part.triangles, p.box)));
          return skin;
        });
        const gap = (p: Vec3, limit: number) => trees.reduce((d, t) => t.distance(p, d), limit);
        const escapes = (p: Vec3) => ESCAPES.some((d) => trees.every((t) => !t.hits(p, d)));
        const union = new Solids(others.map((h) => h.piece.solids));
        const random = rng(29);
        const far = new Map<string, (Sample & { hull: Vec3 })[]>();
        const owner = new Map<Sample, number>();
        piece.solids.forEach((s, index) => {
          const own = new Solids([[s]]);
          for (const p of sampleSolid(s, random)) {
            if (!reachable(p.x, p.y, p.z)) continue;
            // Only the outer skin of the union can be touched: a step out from this solid must leave every other
            // one too, which also skips faces two solids share.
            const { nx, ny, nz } = own.nearest(p.x, p.y, p.z, Infinity, hit);
            if (union.nearest(p.x + nx * 0.15, p.y + ny * 0.15, p.z + nz * 0.15, 1, hit).distance < 0) continue;
            if (skins.some((skin) => skin.near(p, this.phantom.sample))) continue;
            const cell = `${Math.floor(p.x / ESCAPE_CELL)},${Math.floor(p.y / ESCAPE_CELL)},${Math.floor(p.z / ESCAPE_CELL)}`;
            // Where a hull resting on the solid here would sit: a recess narrower than a hull is never felt.
            const sample = { p, excess: 0, hull: { x: p.x + nx * HULL_RADIUS, y: p.y + ny * HULL_RADIUS, z: p.z + nz * HULL_RADIUS } };
            owner.set(sample, index);
            const list = far.get(cell);
            if (list) list.push(sample);
            else far.set(cell, [sample]);
          }
        });
        // Far from every face is either open air or deep inside stone. One ray test per cell tells which, and one
        // measure per cell says how much nearer a resting hull is to the solid than to any stone.
        const samples = [...far.values()].flatMap((cell) => {
          const { p, hull } = cell[0]!;
          if (!escapes(p)) return [];
          const excess = gap(hull, NEAR + HULL_RADIUS) - HULL_RADIUS;
          for (const s of cell) s.excess = excess;
          return cell;
        });
        const bySolid = new Map<number, Sample[]>();
        for (const s of samples) {
          const index = owner.get(s)!;
          const list = bySolid.get(index);
          if (list) list.push(s);
          else bySolid.set(index, [s]);
        }
        found = [...bySolid].flatMap(([index, own]) => patches(own, SOLID_DENSITY, 'phantom', piece.id, label(piece.solids[index]!, index), this.phantom));
        this.phantomCache.set(id, found);
      }
      return found;
    });

    const worst = (a: Finding, b: Finding) => b.excess * b.area - a.excess * a.area;
    return { ghosts: ghosts.sort(worst), phantoms: phantoms.sort(worst) };
  }
}
