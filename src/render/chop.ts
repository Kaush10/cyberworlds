import { DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';

const SIZE = 256;
const WAVES = 220;

/**
 * Wind chop as a tile that repeats: the slope along x (the wind) and y in RG, and its square in B, for an rms slope of
 * one. The mipmaps average all three, so B less the square of RG is what a pixel can no longer see: roughness.
 */
export function chopTexture(anisotropy: number): DataTexture {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sx = new Float32Array(SIZE * SIZE);
  const sy = new Float32Array(SIZE * SIZE);
  const table = (k: number, phase: number, f: (a: number) => number) => Float32Array.from({ length: SIZE }, (_, i) => f((2 * Math.PI * k * i) / SIZE + phase));
  for (let w = 0; w < WAVES; w++) {
    const turns = 3 * 14 ** rnd();
    const a = ((rnd() + rnd() + rnd()) / 1.5 - 1) * 1.5;
    const kx = Math.round(turns * Math.cos(a));
    const ky = Math.round(turns * Math.sin(a));
    const k = Math.hypot(kx, ky);
    if (k === 0) continue;
    const phase = rnd() * 2 * Math.PI;
    const cx = table(kx, phase, Math.cos);
    const nx = table(kx, phase, Math.sin);
    const cy = table(ky, 0, Math.cos);
    const ny = table(ky, 0, Math.sin);
    for (let j = 0; j < SIZE; j++)
      for (let i = 0; i < SIZE; i++) {
        const c = cx[i]! * cy[j]! - nx[i]! * ny[j]!;
        sx[j * SIZE + i]! += (c * kx) / k;
        sy[j * SIZE + i]! += (c * ky) / k;
      }
  }
  const rms = Math.sqrt(sx.reduce((s, v, i) => s + v * v + sy[i]! * sy[i]!, 0) / sx.length);
  const data = new Uint16Array(SIZE * SIZE * 4);
  sx.forEach((v, i) => {
    const x = v / rms;
    const y = sy[i]! / rms;
    data.set([x, y, x * x + y * y, 1].map(DataUtils.toHalfFloat), i * 4);
  });
  const t = new DataTexture(data, SIZE, SIZE, RGBAFormat, HalfFloatType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}
