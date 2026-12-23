import type { Paint, Terrain } from '../realms/terrain';
import { clamp } from '../sim/math';

const ROOT = 16384;
const DEPTH = 14;
const PLAYABLE = 1450;
/** Beyond this the sea is open and empty, and the camera's far plane is near. */
const HORIZON = 8600;
/** Quadtree level of a tile: 256 m squares, each culled on its own. Cells coarser than this are tiles by themselves. */
const TILE_LEVEL = 6;

/**
 * The landscape as plain arrays, ready to cross from a worker. Each tile has its own vertices, so tiles can be
 * drawn or skipped independently; a vertex on a tile border is computed identically on both sides, so no seam opens.
 */
export interface LandTiles {
  positions: Float32Array;
  normals: Float32Array;
  paint: Uint8Array;
  /** Indices local to each tile's first vertex. */
  index: Uint32Array;
  /** Per tile: first vertex, vertex count, first index, index count. */
  tiles: Uint32Array;
}

/** Packs a quadtree node: level, then column and row at that level. */
const key = (level: number, i: number, j: number) => level * 2 ** 28 + i * 2 ** 14 + j;

/**
 * One seamless triangulation of the whole landscape from a restricted quadtree. Cells split where the
 * height field bends away from flat, so shorelines, dunes and quays get metre-sized triangles while the
 * lagoon floor and the far mainland stay coarse. Neighbours differ by at most one level, and a cell beside
 * a finer one fans from its centre to the shared edge midpoints, so no cracks open.
 */
export function buildLandTiles(terrain: Terrain, detail = 1): LandTiles {
  // A lighter quality profile asks for less detail: every tolerance and every forced split grows coarser.
  const coarse = clamp(detail ** -1.5, 1, 3);
  const heights = new Map<number, number>();
  const height = (x: number, z: number) => {
    const k = Math.round((x + ROOT / 2) * 2) * 65536 + Math.round((z + ROOT / 2) * 2);
    let h = heights.get(k);
    if (h === undefined) heights.set(k, (h = terrain.ground(x, z)));
    return h;
  };

  const internal = new Set<number>();
  const leaves = new Set<number>();
  const refine = (level: number, i: number, j: number) => {
    if (level < DEPTH && wantsSplit(level, i, j, height, coarse)) {
      internal.add(key(level, i, j));
      for (let c = 0; c < 4; c++) refine(level + 1, i * 2 + (c & 1), j * 2 + (c >> 1));
    } else leaves.add(key(level, i, j));
  };
  refine(0, 0, 0);
  balance(internal, leaves);
  return emit(terrain, internal, leaves, height);
}

const cellSize = (level: number) => ROOT / 2 ** level;

function wantsSplit(level: number, i: number, j: number, height: (x: number, z: number) => number, coarse: number): boolean {
  const size = cellSize(level);
  const x0 = i * size - ROOT / 2;
  const z0 = j * size - ROOT / 2;
  const cx = x0 + size / 2;
  const cz = z0 + size / 2;
  const centre = Math.hypot(cx, cz);
  if (centre - size * 0.71 > HORIZON) return false;
  // Nearest any camera in the playable water can be to this cell.
  const far = Math.max(0, centre - PLAYABLE - size * 0.71);
  if (size > (far > 0 ? 96 + far * 0.12 : 48)) return true;
  if (size <= (1 + far * 0.005) * coarse) return false;
  const corners = [height(x0, z0), height(x0 + size, z0), height(x0, z0 + size), height(x0 + size, z0 + size)];
  const n = size >= 32 ? 4 : 2;
  let lo = Infinity;
  let hi = -Infinity;
  let error = 0;
  for (let b = 0; b <= n; b++) {
    for (let a = 0; a <= n; a++) {
      const u = a / n;
      const v = b / n;
      const h = height(x0 + u * size, z0 + v * size);
      const flat = (corners[0]! * (1 - u) + corners[1]! * u) * (1 - v) + (corners[2]! * (1 - u) + corners[3]! * u) * v;
      error = Math.max(error, Math.abs(h - flat));
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
  }
  // The waterline is where the eye rests: keep it fine enough for the wet line and the foam to follow it.
  if (lo < 0.1 && hi > -0.1 && size > (far > 0 ? 8 + far * 0.02 : 2) * coarse) return true;
  // Through clear shallows the water's colour reads the bed's depth, so a long flat triangle shows as a straight-edged slab.
  if (far === 0 && hi > -18 && lo < -0.5 && size > 8 * coarse) return true;
  // Steep ground above the water is seen close: long triangles across a slope shade like folded card.
  if (far === 0 && hi > -1 && hi - lo > size * 1.1 && size > 2 * coarse) return true;
  const shallow = clamp(1 - Math.min(Math.abs(lo), Math.abs(hi)) / 3, 0, 1);
  // Normals come from the true surface, so geometry only has to hold silhouettes and the waterline. Far away
  // that is a fraction of a pixel seen from the nearest the camera can come.
  const tolerance = far > 0 ? 0.6 + far * 0.0022 : hi < -1 ? 0.12 + 0.03 * Math.min(-hi, 18) + 0.08 * Math.max(-hi - 18, 0) : 0.27 - 0.13 * shallow;
  return error > tolerance * coarse;
}

/** Splits leaves until no leaf borders a cell more than one level finer. */
function balance(internal: Set<number>, leaves: Set<number>): void {
  const side = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ] as const;
  let queue = [...leaves];
  while (queue.length > 0) {
    const next: number[] = [];
    for (const k of queue) {
      if (!leaves.has(k)) continue;
      const level = Math.floor(k / 2 ** 28);
      const i = Math.floor(k / 2 ** 14) % 2 ** 14;
      const j = k % 2 ** 14;
      const crowded = side.some(([di, dj]) => {
        const ni = i + di;
        const nj = j + dj;
        if (!internal.has(key(level, ni, nj))) return false;
        // The neighbour's two children that face this cell. A child's index is its x half plus twice its z half.
        const near = di !== 0 ? [di < 0 ? 1 : 0, di < 0 ? 3 : 2] : [dj < 0 ? 2 : 0, dj < 0 ? 3 : 1];
        return near.some((c) => internal.has(key(level + 1, ni * 2 + (c & 1), nj * 2 + (c >> 1))));
      });
      if (!crowded) continue;
      leaves.delete(k);
      internal.add(k);
      for (let c = 0; c < 4; c++) {
        const child = key(level + 1, i * 2 + (c & 1), j * 2 + (c >> 1));
        leaves.add(child);
        next.push(child);
      }
      for (const [di, dj] of side) {
        for (let up = 0; up <= 1; up++) {
          const l = level - up;
          const ni = (i >> up) + di;
          const nj = (j >> up) + dj;
          const n = key(l, ni, nj);
          if (leaves.has(n)) next.push(n);
        }
      }
    }
    queue = next;
  }
}

function emit(terrain: Terrain, internal: Set<number>, leaves: Set<number>, height: (x: number, z: number) => number): LandTiles {
  const byTile = new Map<number, number[]>();
  for (const k of leaves) {
    const level = Math.floor(k / 2 ** 28);
    const up = Math.max(0, level - TILE_LEVEL);
    const tile = up > 0 ? key(TILE_LEVEL, (Math.floor(k / 2 ** 14) % 2 ** 14) >> up, (k % 2 ** 14) >> up) : k;
    let list = byTile.get(tile);
    if (!list) byTile.set(tile, (list = []));
    list.push(k);
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const paints: number[] = [];
  const triangles: number[] = [];
  const tiles: number[] = [];
  const paint: Paint = { stone: 0, rock: 0, dune: 0 };
  for (const cells of byTile.values()) {
    const first = positions.length / 3;
    const start = triangles.length;
    const index = new Map<number, number>();
    const vertex = (x: number, z: number) => {
      const k = Math.round((x + ROOT / 2) * 2) * 65536 + Math.round((z + ROOT / 2) * 2);
      let v = index.get(k);
      if (v !== undefined) return v;
      v = positions.length / 3 - first;
      index.set(k, v);
      const h = height(x, z);
      positions.push(x, h, z);
      // Central differences over a short span: the surface's own slope, independent of the triangle size.
      const e = 0.4 + Math.max(0, Math.hypot(x, z) - PLAYABLE) * 0.004;
      const dx = terrain.ground(x + e, z) - terrain.ground(x - e, z);
      const dz = terrain.ground(x, z + e) - terrain.ground(x, z - e);
      const length = Math.hypot(dx, 2 * e, dz);
      normals.push(-dx / length, (2 * e) / length, -dz / length);
      terrain.paint(x, z, paint);
      paints.push(Math.round(paint.stone * 255), Math.round(paint.rock * 255), Math.round(paint.dune * 255));
      return v;
    };
    const y = (v: number) => positions[(first + v) * 3 + 1]!;
    for (const k of cells) emitCell(k, internal, height, vertex, y, triangles);
    tiles.push(first, positions.length / 3 - first, start, triangles.length - start);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    paint: new Uint8Array(paints),
    index: new Uint32Array(triangles),
    tiles: new Uint32Array(tiles),
  };
}

/** Triangulates one leaf: two triangles, or a fan from its centre where a neighbour is finer. */
function emitCell(
  k: number,
  internal: Set<number>,
  height: (x: number, z: number) => number,
  vertex: (x: number, z: number) => number,
  y: (v: number) => number,
  triangles: number[],
): void {
  const level = Math.floor(k / 2 ** 28);
  const i = Math.floor(k / 2 ** 14) % 2 ** 14;
  const j = k % 2 ** 14;
  const size = cellSize(level);
  const x0 = i * size - ROOT / 2;
  const z0 = j * size - ROOT / 2;
  const x1 = x0 + size;
  const z1 = z0 + size;
  const xm = x0 + size / 2;
  const zm = z0 + size / 2;
  const finer = (di: number, dj: number) => internal.has(key(level, i + di, j + dj));
  const west = finer(-1, 0);
  const north = finer(0, 1);
  const east = finer(1, 0);
  const south = finer(0, -1);
  if (!west && !north && !east && !south) {
    const a = vertex(x0, z0);
    const b = vertex(x0, z1);
    const c = vertex(x1, z1);
    const d = vertex(x1, z0);
    // Cut along whichever diagonal follows the true surface better.
    const mid = height(xm, zm);
    const ac = Math.abs((y(a) + y(c)) / 2 - mid);
    const bd = Math.abs((y(b) + y(d)) / 2 - mid);
    if (ac <= bd) triangles.push(a, b, c, a, c, d);
    else triangles.push(a, b, d, b, c, d);
    return;
  }
  const ring = [vertex(x0, z0)];
  if (west) ring.push(vertex(x0, zm));
  ring.push(vertex(x0, z1));
  if (north) ring.push(vertex(xm, z1));
  ring.push(vertex(x1, z1));
  if (east) ring.push(vertex(x1, zm));
  ring.push(vertex(x1, z0));
  if (south) ring.push(vertex(xm, z0));
  const centre = vertex(xm, zm);
  for (let r = 0; r < ring.length; r++) triangles.push(centre, ring[r]!, ring[(r + 1) % ring.length]!);
}
