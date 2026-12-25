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
/** The radial seams are worn smooth where the climbs come up from the water. */
export const SEAMS = 20;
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
  const top = untold(all.subarray(0, n), nx, ny, info.steps[0], info.bases[0], info.none);
  const stump = untold(all.subarray(n, 2 * n), nx, ny, info.steps[1], info.bases[1], info.none);
  // Cut the terraces into the shared height field. Leave the cut and the jack seats untouched.
  const [west, south, spacing] = info.grid;
  for (let i = 0; i < n; i++) {
    const height = FLOOR + stump[i]!;
    if (height > -13 && height < 196) {
      const x = west + (i % nx) * spacing, z = south + Math.floor(i / nx) * spacing;
      const a = Math.atan2(z, x + 50);
      const fault = 21 * Math.sin(19 * a) + 13 * Math.cos(41 * a) + 9 * Math.sin(125 * a);
      const rib = Math.max(0, Math.cos(166 * a + 0.012 * height + Math.sin(39 * a))) ** 5;
      const seam = Math.abs(Math.sin(a * SEAMS / 2));
      const taper = Math.min(1, Math.max(0, (seam - 0.24) / 0.23), (height + 13) / 45, (196 - height) / 56);
      const course = (height + fault + 6 * Math.sin(x * 0.024 + z * 0.017)) / 29;
      const shelf = (Math.floor(course) + 0.5 + 0.25 * (course - Math.floor(course))) * 29;
      stump[i] = Math.min(-1, stump[i]! + taper * (shelf - height + 41 * rib) * 0.86);
    }
  }
  // Outside the cut, seams throw out fans of fallen prisms. Trace each fan back
  // to the actual shore so the shelves work on the narrow northern side too.
  const [cx, cy] = info.centre;
  const falls = info.falls.map(f => f.pts[f.pts.length - 1]!);
  for (let i = 0; i < SEAMS * 3; i++) {
    const a = (i + 0.5) * Math.PI * 2 / (SEAMS * 3);
    const x = Math.cos(a), y = Math.sin(a);
    const across = (u: number, v: number) => (u - cx) * y - (v - cy) * x;
    if (falls.some(p => Math.abs(across(p[0]!, p[1]!)) < 112 && p[0]! * x + p[1]! * y > 0)) continue;
    const col = (r: number) => Math.round((cx + r * x - west) / spacing);
    const row = (r: number) => Math.round((cy + r * y - south) / spacing);
    let r = 1500;
    while (col(r) > 0 && col(r) < nx && row(r) > 0 && row(r) < ny && !(stump[row(r) * nx + col(r)]! < 16 - FLOOR)) r += spacing;
    const reach = 99 + 85 * Math.cos(5 * a + 0.6) ** 2;
    const height = 63 + 120 * Math.sin(13 * a) ** 2;
    const span = Math.ceil((reach + 63) / spacing);
    const u = col(r), v = row(r);
    for (let j = Math.max(1, v - span); j < Math.min(ny - 1, v + span); j++) {
      for (let k = Math.max(1, u - span); k < Math.min(nx - 1, u + span); k++) {
        const index = j * nx + k;
        const px = west + k * spacing, py = south + j * spacing;
        const d = (px - cx) * x + (py - cy) * y - r, s = across(px, py);
        if (d < -64 || d > reach || Math.abs(s) > 59 || stump[index]! > -8) continue;
        // The swell has gnawed at them, no two alike, and each step leans over more than two squares of the grid: any
        // steeper, and its edge would follow the squares.
        const gnaw = 5 * Math.sin(px * 0.071 + py * 0.032 + 7 * a) + 4 * Math.sin(py * 0.113 - px * 0.047);
        const f = Math.abs(s - d * 0.11) + gnaw;
        const face = Math.max(f / 52, (d + f * 0.55) / reach, -d / 65);
        const step = (1 - face) * 3, rise = Math.min(1, (step - Math.floor(step)) / 0.62);
        const ledge = 24 * (Math.floor(step) + rise) - 12;
        const shard = height * (1 - Math.max(Math.abs(d - reach * 0.28 + s * 0.6) / 62, f / 27)) - 4;
        const salt = Math.max(ledge, shard);
        const edge = Math.min(1, Math.min(k, nx - 1 - k, j, ny - 1 - j) / 9);
        stump[index] = Math.max(stump[index]!, (salt + 14) * edge - 14 - FLOOR);
      }
    }
  }
  return { info, top, stump };
}

/** Metres over the grid from every point to the nearest that has them already, by two sweeps, in place. */
export function spread(d: Float32Array, nx: number, ny: number, dx: number): Float32Array {
  const diag = dx * Math.SQRT2;
  const relax = (k: number, o: number, by: number) => {
    if (d[o]! + by < d[k]!) d[k] = d[o]! + by;
  };
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (i > 0) relax(k, k - 1, dx);
      if (j > 0) relax(k, k - nx, dx);
      if (i > 0 && j > 0) relax(k, k - nx - 1, diag);
      if (i < nx - 1 && j > 0) relax(k, k - nx + 1, diag);
    }
  for (let j = ny - 1; j >= 0; j--)
    for (let i = nx - 1; i >= 0; i--) {
      const k = j * nx + i;
      if (i < nx - 1) relax(k, k + 1, dx);
      if (j < ny - 1) relax(k, k + nx, dx);
      if (i < nx - 1 && j < ny - 1) relax(k, k + nx + 1, diag);
      if (i > 0 && j < ny - 1) relax(k, k + nx - 1, diag);
    }
  return d;
}

/**
 * The lip the mountain was sawn along, as metres inside it from every point of the grid. The grid only says yes or no every
 * four metres; softened over its neighbours, that is a line again.
 */
export function lipOf(rock: Rock): Float32Array {
  const [, , dx, nx, ny] = rock.info.grid;
  let soft = rock.stump.map((v) => (Number.isNaN(v) ? 0.5 : -0.5));
  for (const by of [1, nx, 1, nx, 1, nx]) {
    const from = soft;
    soft = from.map((v, k) => (k < nx || k >= from.length - nx ? v : (from[k - by]! + 2 * v + from[k + by]!) / 4));
  }
  const far = soft.map((v, k) => {
    if (k < nx || k >= soft.length - nx) return 1e6;
    const w = soft[k - 1]!, e = soft[k + 1]!, s = soft[k - nx]!, n = soft[k + nx]!;
    const crossed = v > 0 !== w > 0 || v > 0 !== e > 0 || v > 0 !== s > 0 || v > 0 !== n > 0;
    return crossed ? (Math.abs(v) * 2 * dx) / Math.hypot(e - w, n - s) : 1e6;
  });
  return spread(far, nx, ny, dx).map((d, k) => (soft[k]! > 0 ? d : -d));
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
