import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three';

const SIZE = 256;

/** Tileable gradient noise over a `period` x `period` lattice that spans the whole texture. */
function gradient(period: number, seed: number): Float32Array {
  let state = seed;
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const grid = new Float32Array(period * period * 2);
  for (let i = 0; i < period * period; i++) {
    const a = random() * Math.PI * 2;
    grid[i * 2] = Math.cos(a);
    grid[i * 2 + 1] = Math.sin(a);
  }
  const corner = (cx: number, cy: number, dx: number, dy: number) => {
    const k = ((cy % period) * period + (cx % period)) * 2;
    return grid[k]! * dx + grid[k + 1]! * dy;
  };
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const out = new Float32Array(SIZE * SIZE);
  const cell = SIZE / period;
  for (let y = 0; y < SIZE; y++) {
    const fy = y / cell;
    const iy = Math.floor(fy);
    const ty = fy - iy;
    const v = fade(ty);
    for (let x = 0; x < SIZE; x++) {
      const fx = x / cell;
      const ix = Math.floor(fx);
      const tx = fx - ix;
      const u = fade(tx);
      const a = corner(ix, iy, tx, ty) + (corner(ix + 1, iy, tx - 1, ty) - corner(ix, iy, tx, ty)) * u;
      const b = corner(ix, iy + 1, tx, ty - 1) + (corner(ix + 1, iy + 1, tx - 1, ty - 1) - corner(ix, iy + 1, tx, ty - 1)) * u;
      out[y * SIZE + x] = a + (b - a) * v;
    }
  }
  return out;
}

/** Sums octaves starting at `period`, each twice as fine and half as strong. */
function fbm(period: number, octaves: number, seed: number): Float32Array {
  const sum = new Float32Array(SIZE * SIZE);
  for (let o = 0, weight = 1; o < octaves; o++, weight *= 0.5) {
    const layer = gradient(period << o, seed + o * 7919);
    for (let i = 0; i < sum.length; i++) sum[i]! += layer[i]! * weight;
  }
  return sum;
}

/**
 * Four independent noises, generated once and sampled triplanar by every surface:
 *   R broad cloudy fbm, G medium fbm, B fbm whose 0.5 iso-line draws veins and cracks, A fine grain.
 * Each channel is centred on 0.5 with about three standard deviations of range.
 */
export function createNoiseTexture(anisotropy: number): DataTexture {
  const channels = [fbm(4, 4, 11), fbm(16, 3, 23), fbm(3, 4, 37), fbm(64, 2, 53)];
  const data = new Uint8Array(SIZE * SIZE * 4);
  channels.forEach((values, c) => {
    let mean = 0;
    for (const v of values) mean += v;
    mean /= values.length;
    let variance = 0;
    for (const v of values) variance += (v - mean) ** 2;
    const scale = 128 / (3 * Math.sqrt(variance / values.length));
    for (let i = 0; i < values.length; i++) data[i * 4 + c] = Math.max(0, Math.min(255, Math.round(128 + (values[i]! - mean) * scale)));
  });
  const texture = new DataTexture(data, SIZE, SIZE, RGBAFormat, UnsignedByteType);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}
