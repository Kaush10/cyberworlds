import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three';

/**
 * The grain every stone of World V is worn with, at every size it is seen at: one square that repeats, worked out once.
 * Red is its height, green and blue how it leans east and north, alpha the cracks in it. The stone shaders lay it on from
 * three sides at four sizes, each turned its own way, so no repeat lines up with another.
 */
const SIZE = 512;

function lattice(period: number, seed: number) {
  const g = new Float32Array(period * period * 2);
  let s = seed;
  for (let i = 0; i < period * period; i++) {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) | 0;
    const a = ((s >>> 0) / 4294967296) * Math.PI * 2;
    g[i * 2] = Math.cos(a);
    g[i * 2 + 1] = Math.sin(a);
  }
  return (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const dot = (dx: number, dy: number) => {
      const k = (((yi + dy) % period) + period) % period * period + ((((xi + dx) % period) + period) % period);
      return g[k * 2]! * (fx - dx) + g[k * 2 + 1]! * (fy - dy);
    };
    const a = dot(0, 0), b = dot(1, 0), c = dot(0, 1), d = dot(1, 1);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  };
}

export function grainTexture(): DataTexture {
  const octaves = [4, 8, 16, 32, 64, 128].map((p, i) => ({ p, n: lattice(p, 977 + i * 131), a: 0.55 ** i }));
  const cracks = [12, 28, 60].map((p, i) => ({ p, n: lattice(p, 4441 + i * 71), a: 0.6 ** i }));
  const h = new Float32Array(SIZE * SIZE);
  const c = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      let s = 0, r = 0;
      for (const o of octaves) s += o.a * o.n((x / SIZE) * o.p, (y / SIZE) * o.p);
      for (const o of cracks) r += o.a * (1 - Math.abs(o.n((x / SIZE) * o.p, (y / SIZE) * o.p) * 1.6));
      h[y * SIZE + x] = s;
      c[y * SIZE + x] = r / 2.0;
    }
  const data = new Uint8Array(SIZE * SIZE * 4);
  const at = (x: number, y: number) => h[(((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE))]!;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const k = (y * SIZE + x) * 4;
      const gx = (at(x + 1, y) - at(x - 1, y)) * SIZE * 0.5;
      const gy = (at(x, y + 1) - at(x, y - 1)) * SIZE * 0.5;
      data[k] = Math.round(Math.min(1, Math.max(0, 0.5 + h[y * SIZE + x]! * 0.75)) * 255);
      data[k + 1] = Math.round(Math.min(1, Math.max(0, 0.5 + gx / 40)) * 255);
      data[k + 2] = Math.round(Math.min(1, Math.max(0, 0.5 + gy / 40)) * 255);
      data[k + 3] = Math.round(Math.min(1, Math.max(0, (c[y * SIZE + x]! - 0.35) * 1.6)) * 255);
    }
  const t = new DataTexture(data, SIZE, SIZE, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/**
 * Reads the grain: `lean` gives the slope it lays on a surface, as a vector in the world, from three sides at one size
 * (one over metres). The square is 40 slope units across per unit of its green and blue.
 */
export const GRAIN = /* glsl */ `
uniform sampler2D uGrain;
vec3 sides(vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
vec2 turn2(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec4 grainAt(vec3 p, vec3 w, float s, float a) {
  return texture(uGrain, turn2(p.zy, a) * s) * w.x + texture(uGrain, turn2(p.xz, a) * s) * w.y + texture(uGrain, turn2(p.xy, a) * s) * w.z;
}
vec3 leanAt(vec3 p, vec3 w, float s, float a) {
  vec2 gx = turn2(texture(uGrain, turn2(p.zy, a) * s).gb - 0.5, -a), gy = turn2(texture(uGrain, turn2(p.xz, a) * s).gb - 0.5, -a), gz = turn2(texture(uGrain, turn2(p.xy, a) * s).gb - 0.5, -a);
  return vec3(gy.x * w.y + gz.x * w.z, gx.y * w.x + gz.y * w.z, gx.x * w.x + gy.y * w.y) * 40.0 * s;
}
vec3 tilted(vec3 n, vec3 g) { return normalize(n - (g - n * dot(g, n))); }
float part(float x, float a, float b) { return clamp((x - a) / (b - a), 0.0, 1.0); }
`;
