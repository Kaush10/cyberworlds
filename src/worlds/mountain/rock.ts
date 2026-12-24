/**
 * World V's rock as its files keep it (assets/blender/mountain/bake.py), for the rules and the picture alike. The recipes
 * have x east and y north; here, as everywhere in the game, z is south, so a recipe's y is -z. Heights are in the stone's
 * own frame, 0 at the cut, until they are set in the world: the lake is y = 0 and the slit's floor stands FLOOR over it.
 */

/** One water from its spring to the lake: x, y (north), height over its own stone, how much it rides the mountain (1) or the stump (0), width, how hard it lands. */
export interface FallInfo {
  pts: number[][];
  side: [number, number];
}

export interface RockInfo {
  /** West edge, south edge, metres a point, points across and up. */
  grid: [number, number, number, number, number];
  steps: [number, number];
  bases: [number, number];
  none: number;
  /** Where the light under the roof was worked out: west, south, width, height, and for how many heights of the gap. */
  light: [number, number, number, number, number];
  stump: number;
  lake: number;
  centre: [number, number];
  peak: [number, number, number];
  /** The gap at the west lip as it is lent today. */
  west: number;
  /** Each drum: x, y (north), radius. */
  jacks: [number, number, number][];
  falls: FallInfo[];
}

export interface Rock {
  info: RockInfo;
  /** The mountain's skin over its own sole, row by row from the south; NaN where there is no mountain. */
  top: Float32Array;
  /** The stump's skin under its cut; NaN on the slit's floor, which is the same everywhere. */
  stump: Float32Array;
}

/** Metres from the lake up to the cut, which is the slit's floor. */
export const FLOOR = 202;
/** The gap is a straight line: it grows this much a metre west of where the mountain touches down today. */
export const SLOPE = 0.0345;
export const TOUCH = 1420;
/** How high the sole stands over the floor at x, when the mountain has come down `drop` metres from today. */
export const gapAt = (x: number, drop: number): number => Math.max(0, (TOUCH - x) * SLOPE - drop);

/** Undoes bake.py's `told`: each step is what it differs from left + up - up-left. */
function untold(r: Uint16Array, nx: number, ny: number, step: number, base: number, none: number): Float32Array {
  const q = new Uint16Array(nx * ny);
  const out = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const p = j === 0 ? (i === 0 ? 0 : q[k - 1]!) : i === 0 ? q[k - nx]! : q[k - 1]! + q[k - nx]! - q[k - nx - 1]!;
      const v = (r[k]! + p) & 0xffff;
      q[k] = v;
      out[k] = v === none ? NaN : base + v * step;
    }
  return out;
}

export function unpackRock(info: RockInfo, bytes: ArrayBuffer): Rock {
  const [, , , nx, ny] = info.grid;
  const n = nx * ny;
  const all = new Uint16Array(bytes);
  return {
    info,
    top: untold(all.subarray(0, n), nx, ny, info.steps[0], info.bases[0], info.none),
    stump: untold(all.subarray(n, 2 * n), nx, ny, info.steps[1], info.bases[1], info.none),
  };
}

/** A height of the grid at a place, between its four nearest points: NaN if any of them has none. */
export function heightAt(rock: Rock, field: Float32Array, x: number, z: number): number {
  const [x0, y0, dx, nx, ny] = rock.info.grid;
  const gx = (x - x0) / dx;
  const gy = (-z - y0) / dx;
  const i = Math.floor(gx);
  const j = Math.floor(gy);
  if (i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1) return NaN;
  const fx = gx - i;
  const fy = gy - j;
  const k = j * nx + i;
  const a = field[k]!, b = field[k + 1]!, c = field[k + nx]!, d = field[k + nx + 1]!;
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

export const BASE = `${import.meta.env.BASE_URL}mountain/`;

async function unpacked(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const raw = await res.arrayBuffer();
  // Some servers have already undone the gzip on the way.
  const head = new Uint8Array(raw, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return raw;
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export async function loadRock(): Promise<Rock> {
  const [info, bytes] = await Promise.all([fetch(`${BASE}mountain.json`).then((r) => r.json() as Promise<RockInfo>), unpacked(`${BASE}rock.bin.gz`)]);
  return unpackRock(info, bytes);
}
