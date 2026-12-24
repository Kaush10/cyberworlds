import type { Vec3 } from '../../sim/world/space';
import type { Shape } from '../../sim/world/types';
import { FLOOR, type Rock, SLOPE, TOUCH } from './rock';

/**
 * What a body meets at World V: the mountain and the stump as the grid of heights the picture is drawn from, and the drums.
 * A shape says how far off a point is: near, as far as the nearest of the columns of stone the grid's points stand for;
 * farther off, at least as far as the highest ground within a square of 16, 64 and 256 metres lets it be, so a body
 * feeling its way never steps through stone. Inside, by how steep the ground is round it.
 */

/** Where the grid has no stone. */
const EMPTY = -1e6;

interface Field {
  /** Heights a point, rows from the south; EMPTY where there is none. */
  h: Float32Array;
  /** One over the most a metre of the ground climbs about each point. */
  k: Float32Array;
  /** The highest ground in each square of 4, 16 and 64 points. */
  high: { cells: number; nx: number; ny: number; h: Float32Array }[];
  /** Metres from each empty point to the nearest with stone. */
  out: Float32Array;
}

function field(rock: Rock, src: Float32Array, empty: (v: number) => number): Field {
  const [, , dx, nx, ny] = rock.info.grid;
  const h = new Float32Array(src.length);
  for (let i = 0; i < src.length; i++) h[i] = Number.isNaN(src[i]!) ? empty(i) : src[i]!;
  const k = new Float32Array(h.length);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const c = h[j * nx + i]!;
      let most = 0;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const ii = i + a, jj = j + b;
          if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
          const o = h[jj * nx + ii]!;
          if (o > EMPTY && c > EMPTY) most = Math.max(most, Math.abs(o - c) / (dx * Math.max(Math.abs(a), Math.abs(b), 1)));
        }
      k[j * nx + i] = 1 / Math.sqrt(1 + most * most);
    }
  const high: Field['high'] = [];
  let from = { cells: 1, nx, ny, h };
  for (const cells of [4, 16, 64]) {
    const step = cells / from.cells;
    const mx = Math.ceil(nx / cells), my = Math.ceil(ny / cells);
    const m = new Float32Array(mx * my).fill(EMPTY);
    for (let j = 0; j < from.ny; j++)
      for (let i = 0; i < from.nx; i++) {
        const o = Math.floor(j / step) * mx + Math.floor(i / step);
        m[o] = Math.max(m[o]!, from.h[j * from.nx + i]!);
      }
    high.push((from = { cells, nx: mx, ny: my, h: m }));
  }
  return { h, k, high, out: outside(h, nx, ny, dx) };
}

/** Metres from each point without stone to the nearest with it, by two sweeps. */
function outside(h: Float32Array, nx: number, ny: number, dx: number): Float32Array {
  const d = new Float32Array(nx * ny);
  for (let i = 0; i < d.length; i++) d[i] = h[i]! > EMPTY ? 0 : 1e6;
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

/** A grid of heights over a floor as a shape: solid under its skin, and over the floor itself if it has a sole there. */
function ground(rock: Rock, f: Field, base: (x: number) => number, sole: boolean, is: string, at: Vec3, radius: number): Shape {
  const [x0, y0, dx, nx, ny] = rock.info.grid;
  const cell = (x: number, z: number) => {
    const i = Math.round((x - x0) / dx), j = Math.round((-z - y0) / dx);
    return i < 0 || j < 0 || i >= nx || j >= ny ? -1 : j * nx + i;
  };
  /** The skin over a point, between its four nearest points: EMPTY if any of them has none. */
  const skin = (x: number, z: number): number => {
    const gx = (x - x0) / dx, gy = (-z - y0) / dx;
    const i = Math.floor(gx), j = Math.floor(gy);
    if (i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1) return EMPTY;
    const o = j * nx + i;
    const a = f.h[o]!, b = f.h[o + 1]!, c = f.h[o + nx]!, d = f.h[o + nx + 1]!;
    if (Math.min(a, b, c, d) <= EMPTY) return EMPTY;
    const fx = gx - i, fy = gy - j;
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  };
  return {
    at,
    radius,
    is,
    near(p, out) {
      const floor = base(p.x);
      const s = skin(p.x, p.z);
      if (s <= EMPTY && !sole) {
        // Past the grid the stump has gone down under the lake.
        Object.assign(out, { x: 0, y: 1, z: 0 });
        return p.y - (floor + rock.info.bases[1]);
      }
      const below = sole ? floor - p.y : -Infinity;
      const k = cell(p.x, p.z);
      if (s <= EMPTY && (k < 0 || f.out[k]! > 3 * dx)) {
        // Well off the stone: at least as far as the nearest stone across the ground.
        Object.assign(out, { x: 0, y: below > 0 ? -1 : 1, z: 0 });
        return Math.max(k < 0 ? 50 : f.out[k]! - dx, below);
      }
      if (s > EMPTY && below > 0) {
        Object.assign(out, { x: 0, y: -1, z: 0 });
        return below;
      }
      const up = s <= EMPTY ? Infinity : p.y - (floor + s);
      if (up <= 0) {
        // Inside, by the slope of the ground round it, and the way out of the skin from that slope.
        const e = 2;
        const sx = (skin(p.x + e, p.z) - skin(p.x - e, p.z)) / (2 * e), sz = (skin(p.x, p.z + e) - skin(p.x, p.z - e)) / (2 * e);
        const ok = Math.abs(sx) < 1e3 && Math.abs(sz) < 1e3;
        const n = ok ? Math.hypot(sx, 1, sz) : 1;
        Object.assign(out, ok ? { x: -sx / n, y: 1 / n, z: -sz / n } : { x: 0, y: 1, z: 0 });
        return up * (k < 0 ? 1 : f.k[k]!);
      }
      // Near, the nearest of the columns of stone the grid's points stand for: from the sole, or the deep, to the skin.
      const ci = Math.round((p.x - x0) / dx), cj = Math.round((-p.z - y0) / dx);
      let d = up;
      const toward = { x: 0, y: 1, z: 0 };
      for (let b = -2; b <= 2; b++)
        for (let a = -2; a <= 2; a++) {
          const ii = ci + a, jj = cj + b;
          if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
          const h = f.h[jj * nx + ii]!;
          if (h <= EMPTY) continue;
          const gx = x0 + ii * dx, foot = base(gx);
          const o = { x: p.x - gx, y: p.y - Math.min(Math.max(p.y, sole ? foot : -Infinity), foot + h), z: p.z + y0 + jj * dx };
          const r = Math.hypot(o.x, o.y, o.z);
          if (r < d && r > 1e-3) (d = r), Object.assign(toward, { x: o.x / r, y: o.y / r, z: o.z / r });
        }
      Object.assign(out, toward);
      if (d <= 2 * dx) return d;
      // Farther, at least as far as the highest ground in the squares about it lets it be; and no column within 6 m.
      let least = 1.5 * dx;
      for (const lv of f.high) {
        const span = lv.cells * dx;
        const si = Math.floor((p.x - x0) / span), sj = Math.floor((-p.z - y0) / span);
        let m = EMPTY;
        for (let b = -1; b <= 1; b++)
          for (let a = -1; a <= 1; a++) {
            const ii = si + a, jj = sj + b;
            if (ii >= 0 && jj >= 0 && ii < lv.nx && jj < lv.ny) m = Math.max(m, lv.h[jj * lv.nx + ii]!);
          }
        least = Math.max(least, Math.min(p.y - (floor + m) - span * 0.08 - 1, span));
      }
      return Math.min(d, least);
    },
  };
}

/** The mountain, in its own space as it stands today: its sole a straight plane 120 m over the floor at the west lip. */
export const soleAt = (x: number): number => FLOOR + (TOUCH - x) * SLOPE;

export function mountainShape(rock: Rock): Shape {
  const [x0, y0, dx, nx, ny] = rock.info.grid;
  const f = field(rock, rock.top, () => EMPTY);
  return ground(rock, f, soleAt, true, 'mountain', { x: x0 + (nx * dx) / 2, y: 1300, z: -(y0 + (ny * dx) / 2) }, 3300);
}

/** The stump: the slit's floor wherever the grid says floor, its torn face, and down past the lake. */
export function stumpShape(rock: Rock): Shape {
  const [x0, y0, dx, nx, ny] = rock.info.grid;
  const f = field(rock, rock.stump, () => 0);
  return ground(rock, f, () => FLOOR, false, 'stump', { x: x0 + (nx * dx) / 2, y: 0, z: -(y0 + (ny * dx) / 2) }, 3000);
}

/** One drum: from the floor up into the roof, as high as the roof can ever go. */
export function drumShape(x: number, y: number, r: number): Shape {
  const top = soleAt(x) + 60;
  return {
    at: { x, y: (FLOOR + top) / 2, z: -y },
    radius: Math.hypot(r, (top - FLOOR) / 2),
    is: 'drum',
    near(p, out) {
      const ox = p.x - x, oz = p.z + y;
      const flat = Math.hypot(ox, oz);
      const side = flat - r;
      const cap = Math.max(FLOOR - p.y, p.y - top);
      if (side > 0 && cap > 0) {
        const d = Math.hypot(side, cap);
        Object.assign(out, { x: (ox / flat) * (side / d), y: (p.y > top ? 1 : -1) * (cap / d), z: (oz / flat) * (side / d) });
        return d;
      }
      if (side > cap) {
        Object.assign(out, { x: ox / flat, y: 0, z: oz / flat });
        return side;
      }
      Object.assign(out, { x: 0, y: p.y > top ? 1 : -1, z: 0 });
      return cap;
    },
  };
}
