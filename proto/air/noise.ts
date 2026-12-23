import { Data3DTexture, DataTexture, LinearFilter, RedFormat, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three';

/** Tileable value noise baked once: 2D for water, decks and caustics, 3D (with inverted cells) for cloud bands. */
function lattice(n: number, rnd: () => number) {
  const v = new Float32Array(n * n * n);
  for (let i = 0; i < v.length; i++) v[i] = rnd();
  return v;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

function mulberry(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function noise2D(size = 256, period = 8): DataTexture {
  const rnd = mulberry(11);
  const grids = [0, 1, 2, 3].map(() => {
    const g = new Float32Array(period * period);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    return g;
  });
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * period;
      const fy = (y / size) * period;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const tx = smooth(fx - x0);
      const ty = smooth(fy - y0);
      for (let c = 0; c < 4; c++) {
        const g = grids[c]!;
        const at = (i: number, j: number) => g[((j % period) * period + (i % period)) | 0]!;
        const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
        const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
        data[(y * size + x) * 4 + c] = Math.round((a + (b - a) * ty) * 255);
      }
    }
  }
  const t = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function noise3D(size = 64, period = 8): Data3DTexture {
  const rnd = mulberry(29);
  const g = lattice(period, rnd);
  const pts: number[] = [];
  for (let i = 0; i < period ** 3; i++) pts.push(rnd(), rnd(), rnd());
  const data = new Uint8Array(size ** 3);
  const at = (i: number, j: number, k: number) => g[(((k + period) % period) * period + ((j + period) % period)) * period + ((i + period) % period)]!;
  for (let z = 0; z < size; z++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const f = [(x / size) * period, (y / size) * period, (z / size) * period] as const;
        const c = f.map(Math.floor) as [number, number, number];
        const t = f.map((v, i) => smooth(v - c[i]!)) as [number, number, number];
        const lerp = (a: number, b: number, s: number) => a + (b - a) * s;
        const v = lerp(
          lerp(lerp(at(c[0], c[1], c[2]), at(c[0] + 1, c[1], c[2]), t[0]), lerp(at(c[0], c[1] + 1, c[2]), at(c[0] + 1, c[1] + 1, c[2]), t[0]), t[1]),
          lerp(lerp(at(c[0], c[1], c[2] + 1), at(c[0] + 1, c[1], c[2] + 1), t[0]), lerp(at(c[0], c[1] + 1, c[2] + 1), at(c[0] + 1, c[1] + 1, c[2] + 1), t[0]), t[1]),
          t[2],
        );
        let best = 9;
        for (let dz = -1; dz <= 1; dz++)
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const cx = c[0] + dx;
              const cy = c[1] + dy;
              const cz = c[2] + dz;
              const idx = ((((cz + period) % period) * period + ((cy + period) % period)) * period + ((cx + period) % period)) * 3;
              const px = cx + pts[idx]! - f[0];
              const py = cy + pts[idx + 1]! - f[1];
              const pz = cz + pts[idx + 2]! - f[2];
              best = Math.min(best, px * px + py * py + pz * pz);
            }
        const cell = 1 - Math.min(Math.sqrt(best), 1);
        data[(z * size + y) * size + x] = Math.round(Math.min(1, v * 0.45 + cell * 0.55) * 255);
      }
    }
  }
  const t = new Data3DTexture(data, size, size, size);
  t.format = RedFormat;
  t.type = UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.magFilter = t.minFilter = LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
