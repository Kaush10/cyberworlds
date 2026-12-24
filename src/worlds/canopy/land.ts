/**
 * World II's land as its recipe left it (assets/blender/canopy/land.py): the crater and the land round it, the roof of
 * crowns over the mere, the rifts in that roof, the woven floor under the star and the gaps in it, and where every tree,
 * bough and ring stands. The rules stand on it and the picture is drawn from it, so both read the same numbers.
 */

export type XYZ = readonly [number, number, number];

export interface GridSize {
  /** Metres from the middle to an edge, and cells along a side. */
  half: number;
  n: number;
}

export interface Bough {
  /** From the fork up to where it goes into its crown. */
  points: readonly XYZ[];
  /** Thick at the fork, thin at the crown. */
  radius: readonly [number, number];
}

export interface GreatTree {
  /** Where it stands on the mere, x and z. */
  at: readonly [number, number];
  /** Which way it stands from the star, radians from +x toward +z. */
  angle: number;
  radius: number;
  /** Height where it parts into its boughs, and how far over it stands there. */
  fork: number;
  lean: readonly [number, number];
  /** Turns its bark makes round it from the water to the fork. */
  twist: number;
  /** Around it, radians, the fins its roots stand on. */
  buttresses: number[];
  seed: number;
  boughs: Bough[];
  /** Height of the roof's underside over it. */
  top: number;
}

export interface LesserTree {
  at: readonly [number, number];
  radius: number;
  top: number;
  seed: number;
}

export interface Ring {
  id: 'horizon' | 'meridian-a' | 'meridian-b' | 'inner';
  radius: number;
  tube: number;
  /** The axis it lies round, as it lies held. */
  normal: XYZ;
}

export interface LandInfo {
  star: { at: XYZ; radius: number; sway: number };
  wall: { foot: number; rim: number; height: number };
  rim: { radius: number; top: number; reach: number };
  floor: { top: number; reach: number; knot: number; edge: number };
  rings: Ring[];
  great: GreatTree[];
  lesser: LesserTree[];
  /** Where a beam hangs in the woven floor: x, z on its plane, width, and the way across the gap. */
  beams: (readonly [number, number, number, number, number])[];
  grids: { roof: GridSize; rift: GridSize; nest: GridSize & { base: number }; ground: GridSize; middle: GridSize; far: GridSize; tall: number; low: number };
}

/** A grid of numbers laid over the ground, read between its cells. */
export class Grid {
  private readonly cell: number;

  constructor(
    readonly size: GridSize,
    readonly values: Float32Array,
    /** Numbers each cell holds side by side. */
    readonly channels = 1,
  ) {
    this.cell = (2 * size.half) / size.n;
  }

  /** Channel c at x, z; at the edge's value beyond the edge. */
  at(x: number, z: number, c = 0): number {
    const { n } = this.size;
    const fx = Math.min(Math.max((x + this.size.half) / this.cell - 0.5, 0), n - 1.001);
    const fz = Math.min(Math.max((z + this.size.half) / this.cell - 0.5, 0), n - 1.001);
    const j = Math.floor(fx), k = Math.floor(fz);
    const u = fx - j, v = fz - k;
    const s = this.channels, w = this.values;
    const i = (k * n + j) * s + c;
    const a = w[i]! + (w[i + s]! - w[i]!) * u;
    const b = w[i + n * s]! + (w[i + n * s + s]! - w[i + n * s]!) * u;
    return a + (b - a) * v;
  }
}

export interface Land {
  info: LandInfo;
  /** Height of the roof's top and of its underside. */
  top: Grid;
  under: Grid;
  /** How much of the star, and of the sky, the roof's top sees, 0..1. */
  light: Grid;
  /** Metres to the nearest rift's edge, under 0 inside one. */
  rift: Grid;
  /** The woven floor, as the star sees it on the plane y = base: metres to a gap's edge, and how open each cell is. */
  woven: Grid;
  /** The ground: the crater's, finely; the land round it; and out to the horizon. */
  ground: Grid;
  middle: Grid;
  far: Grid;
}

/** Height of the ground at x, z, from the finest grid that holds it. */
export function groundAt(land: Land, x: number, z: number): number {
  const out = Math.max(Math.abs(x), Math.abs(z));
  return out < land.info.grids.ground.half - 30 ? land.ground.at(x, z) : out < land.info.grids.middle.half - 60 ? land.middle.at(x, z) : land.far.at(x, z);
}

/** Where on the woven floor's plane a line from the star through x, y, z crosses it. */
export function onWoven(info: LandInfo, x: number, y: number, z: number): [number, number] {
  const [sx, sy, sz] = info.star.at;
  const k = (sy - info.grids.nest.base) / Math.max(sy - y, 1);
  return [sx + (x - sx) * k, sz + (z - sz) * k];
}

export async function loadLand(base = import.meta.env.BASE_URL): Promise<Land> {
  const [info, bytes] = await Promise.all([
    fetch(`${base}canopy/land.json`).then((r) => r.json() as Promise<LandInfo>),
    fetch(`${base}canopy/land.bin.gz`).then((r) => r.arrayBuffer()).then(unpack),
  ]);
  return readLand(info, bytes);
}

/** Some servers have already unpacked it on the way. */
async function unpack(buffer: ArrayBuffer): Promise<Uint8Array> {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** The grids in the order the recipe wrote them. */
export function readLand(info: LandInfo, bytes: Uint8Array): Land {
  const g = info.grids;
  let at = 0;
  // A uint16 grid has its low bytes all before its high bytes.
  const tall = (size: GridSize, low: number) => {
    const count = size.n * size.n;
    const out = new Float32Array(count);
    for (let i = 0; i < count; i++) out[i] = ((bytes[at + i]! | (bytes[at + count + i]! << 8)) / 65535) * g.tall + low;
    at += 2 * count;
    return new Grid(size, out);
  };
  const small = (size: GridSize, read: (b: number, c: number) => number) => {
    const count = size.n * size.n * 2;
    const out = new Float32Array(count);
    for (let i = 0; i < count; i++) out[i] = read(bytes[at + i]!, i & 1);
    at += count;
    return new Grid(size, out, 2);
  };
  const top = tall(g.roof, 0);
  const under = tall(g.roof, 0);
  const light = small(g.roof, (b) => b / 255);
  const rift = small(g.rift, (b, c) => (c ? b / 255 : (b / 255) * 80 - 40));
  const woven = small(g.nest, (b, c) => (c ? b / 255 : (b / 255) * 32 - 16));
  const ground = tall(g.ground, g.low);
  const middle = tall(g.middle, g.low);
  const far = tall(g.far, g.low);
  if (at !== bytes.length) throw new Error(`World II's land file holds ${bytes.length} bytes; its grids take ${at}.`);
  return { info, top, under, light, rift, woven, ground, middle, far };
}

/** Low branches, shared by bark, leaves and collision. */
export function lowWood(land: Land) {
  const result: (Bough & { seed: number; root: boolean })[] = [];
  for (const { at: [x, z], radius: r, seed } of land.info.lesser) {
    if (Math.abs(x) > 720 || z < -490 || z > 1900) continue;
    for (let i = 0; i < 9; i++) {
      const a = seed + i * 2.4;
      const at = (d: number, h: number, skew: number): XYZ => [x + r * d * Math.cos(a + skew), r * h, z + r * d * Math.sin(a + skew)];
      const knee = at(1.85, 0.58 + 0.25 * Math.cos(a), 0.21);
      const foot = at(2.7 + 0.6 * Math.sin(a), 0.15, -0.03);
      result.push({ points: [at(0.72, 2.8 + Math.sin(a), 0), at(1.35, 1.1, 0.18), knee, foot, at(3.4, -0.35, 0.04)], radius: [r * 0.32, r * 0.047], seed: seed + i, root: true });
    }
  }
  for (const arch of [
    [[-513, 152, 1410], [-287, 245, 1445], [-87, 268, 1380], [132, 221, 1210], [221, 146, 1150]],
    [[-310, 107, 1012], [-191, 207, 944], [-38, 235, 913], [64, 215, 870], [165, 120, 892]],
    [[-264, 51, 726], [-211, 131, 705], [-123, 145, 708], [-36, 86, 767]],
    [[-476, 6, 552], [-443, 13, 491], [-407, 9, 460], [-357, -7, 407]],
    [[165, 12, 892], [186, 7, 783], [231, 11, 670], [313, -6, 602]],
    [[-310, 17, 1012], [-353, 8, 963], [-391, 4, 930], [-418, -9, 860]],
  ] as const) {
    const r = arch[0][1] > 30 ? 18 : 11;
    // Round the elbows before making the collision chain as well as the bark.
    const points: XYZ[] = [arch[0]];
    for (let i = 1; i < arch.length; i++) {
      const [x, y, z] = arch[i - 1]!, [u, v, w] = arch[i]!;
      for (const f of [0.24, 0.76]) points.push([x + (u - x) * f, y + (v - y) * f, z + (w - z) * f]);
    }
    points.push(arch[arch.length - 1]!);
    result.push({ points, radius: [r, r * 0.54], seed: arch[0][0], root: false });
  }
  return result;
}
