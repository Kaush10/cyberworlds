import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, Vector4 } from 'three';
import { Sea, type SeaDefinition } from '../sim/sea';

/**
 * The GPU side of `Sea`: its wave terms packed into uniforms, and its `swell` and `ground` baked into maps.
 * `surfacePoint` mirrors the vertex shader's displacement on the CPU so tests can hold the two together.
 */

export interface WaveUniforms {
  /** kx, kz, amplitude, push. */
  uWave: { value: Vector4[] };
  /** dx, dz, wavelength, felt (1 or 0). */
  uWaveShape: { value: Vector4[] };
  /** omega * time wrapped to one turn, computed in double precision. */
  uWavePhase: { value: Float32Array };
}

const TURN = Math.PI * 2;

export function waveUniforms(sea: Sea): WaveUniforms {
  return {
    uWave: { value: sea.terms.map((t) => new Vector4(t.kx, t.kz, t.amplitude, t.push)) },
    uWaveShape: { value: sea.terms.map((t) => new Vector4(t.dx, t.dz, TURN / Math.hypot(t.kx, t.kz), t.felt ? 1 : 0)) },
    uWavePhase: { value: new Float32Array(sea.terms.length) },
  };
}

export function setWavePhases(sea: Sea, time: number, phases: Float32Array): void {
  for (let i = 0; i < phases.length; i++) phases[i] = (sea.terms[i]!.omega * time) % TURN;
}

/**
 * A square map of the realm. Texel centres sit at origin + (i + 0.5) * span / size. Plain data, so a worker can bake it
 * and hand it over; `seaMapTexture` uploads it.
 */
export interface SeaMap {
  /** x, z of the lower corner, and the side in metres. */
  bounds: Vector4;
  /** swell, ground, openness, distance offshore, for the CPU: the agreement test and the mirror's choice of what to draw. */
  data: Float32Array;
  /** The same as half floats, for the GPU. */
  half: Uint16Array;
  size: number;
}

export interface SeaMaps {
  far: SeaMap;
  near: SeaMap;
}

/**
 * Bakes `swell`, `ground`, the shelter's openness and the distance to shore at two scales: far reaches the horizon,
 * near covers everywhere the craft can go. The realm's ground is slow to evaluate, so each level starts from the
 * coarser one and only evaluates it again where the water can be shallow enough to matter.
 */
export function bakeSeaMaps(definition: SeaDefinition, ground: (x: number, z: number) => number): SeaMaps {
  const coarse = sampleGrid(-2048, 4096, 128, ground, null, -Infinity, Infinity);
  const far = sampleGrid(-2048, 4096, 512, ground, coarse, -22, 6);
  const near = sampleGrid(-1536, 3072, 1024, ground, far, -11, 3);
  return { far: toMap(definition, far), near: toMap(definition, near) };
}

interface Grid {
  origin: number;
  span: number;
  size: number;
  values: Float32Array;
}

const texelCentre = (grid: Grid, i: number) => grid.origin + ((i + 0.5) * grid.span) / grid.size;

/** Matches the GPU's linear filter with clamp-to-edge. */
function bilinear({ origin, span, size, values }: Grid, channels: number, channel: number, x: number, z: number): number {
  const fx = Math.min(Math.max(((x - origin) / span) * size - 0.5, 0), size - 1);
  const fz = Math.min(Math.max(((z - origin) / span) * size - 0.5, 0), size - 1);
  const x0 = Math.min(Math.floor(fx), size - 2);
  const z0 = Math.min(Math.floor(fz), size - 2);
  const tx = fx - x0;
  const tz = fz - z0;
  const k = (z0 * size + x0) * channels + channel;
  const row = size * channels;
  const lower = values[k]! * (1 - tx) + values[k + channels]! * tx;
  const upper = values[k + row]! * (1 - tx) + values[k + row + channels]! * tx;
  return lower * (1 - tz) + upper * tz;
}

/** Samples the ground where the water can tell: wherever `from` says heights between `low` and `high` could lie nearby. Elsewhere `from` is close enough. */
function sampleGrid(origin: number, span: number, size: number, ground: (x: number, z: number) => number, from: Grid | null, low: number, high: number): Grid {
  const grid: Grid = { origin, span, size, values: new Float32Array(size * size) };
  const worth = from && neighbourhoodsWithin(from, low, high);
  for (let j = 0; j < size; j++) {
    const z = texelCentre(grid, j);
    for (let i = 0; i < size; i++) {
      const x = texelCentre(grid, i);
      grid.values[j * size + i] = !from || worth![texelAt(from, z) * from.size + texelAt(from, x)] ? ground(x, z) : bilinear(from, 1, 0, x, z);
    }
  }
  return grid;
}

const texelAt = (grid: Grid, v: number) => Math.min(Math.max(Math.floor(((v - grid.origin) / grid.span) * grid.size), 0), grid.size - 1);

/** Marks the texels whose 3 by 3 neighbourhood spans any height between `low` and `high`. */
function neighbourhoodsWithin({ size, values }: Grid, low: number, high: number): Uint8Array {
  const marks = new Uint8Array(size * size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let least = Infinity;
      let most = -Infinity;
      for (let v = Math.max(j - 1, 0); v <= Math.min(j + 1, size - 1); v++) {
        for (let u = Math.max(i - 1, 0); u <= Math.min(i + 1, size - 1); u++) {
          least = Math.min(least, values[v * size + u]!);
          most = Math.max(most, values[v * size + u]!);
        }
      }
      if (most > low && least < high) marks[j * size + i] = 1;
    }
  }
  return marks;
}

function toMap(definition: SeaDefinition, grid: Grid): SeaMap {
  let here = 0;
  // `Sea` owns the swell formula; feeding it the ground already sampled keeps that formula in one place.
  const atGround = new Sea(definition, () => here);
  const atDepth = new Sea(definition, () => -100);
  const { size, values } = grid;
  const shore = shoreDistance(grid);
  const data = new Float32Array(size * size * 4);
  const half = new Uint16Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    const z = texelCentre(grid, j);
    for (let i = 0; i < size; i++) {
      const x = texelCentre(grid, i);
      const k = j * size + i;
      here = values[k]!;
      data[k * 4] = atGround.swell(x, z);
      data[k * 4 + 1] = here;
      data[k * 4 + 2] = (atDepth.swell(x, z) - definition.calm) / (1 - definition.calm);
      data[k * 4 + 3] = shore[k]!;
    }
  }
  for (let i = 0; i < data.length; i++) half[i] = DataUtils.toHalfFloat(data[i]!);
  return { bounds: new Vector4(grid.origin, grid.origin, grid.span, 0), data, half, size };
}

export function seaMapTexture({ half, size }: SeaMap): DataTexture {
  const texture = new DataTexture(half, size, size, RGBAFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

const SHORE_REACH = 64;

/** Signed metres to the waterline, positive offshore, by a two-pass chamfer sweep seeded where the ground crosses zero. */
function shoreDistance({ size, span, values }: Grid): Float32Array {
  const texel = span / size;
  const d = new Float32Array(size * size).fill(SHORE_REACH / texel);
  const seed = (k: number, n: number) => {
    const g = values[k]!;
    const h = values[n]!;
    if (g < 0 === h < 0) return;
    const t = g / (g - h);
    d[k] = Math.min(d[k]!, t);
    d[n] = Math.min(d[n]!, 1 - t);
  };
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      if (i + 1 < size) seed(j * size + i, j * size + i + 1);
      if (j + 1 < size) seed(j * size + i, (j + 1) * size + i);
    }
  }
  const reach = (k: number, i: number, j: number, w: number) => (i >= 0 && i < size && j >= 0 && j < size ? Math.min(d[k]!, d[j * size + i]! + w) : d[k]!);
  for (let pass = 0; pass < 2; pass++) {
    const step = pass === 0 ? 1 : -1;
    for (let j = pass === 0 ? 0 : size - 1; j >= 0 && j < size; j += step) {
      for (let i = pass === 0 ? 0 : size - 1; i >= 0 && i < size; i += step) {
        const k = j * size + i;
        d[k] = reach(k, i - step, j, 1);
        d[k] = reach(k, i, j - step, 1);
        d[k] = reach(k, i - step, j - step, Math.SQRT2);
        d[k] = reach(k, i + step, j - step, Math.SQRT2);
      }
    }
  }
  for (let k = 0; k < d.length; k++) d[k] = Math.min(d[k]! * texel, SHORE_REACH) * (values[k]! < 0 ? 1 : -1);
  return d;
}

/** CPU twin of `seaMaps()` in GLSL, for one channel: near map inside its bounds, far map outside. */
export function sampleSeaMaps(maps: SeaMaps, channel: number, x: number, z: number): number {
  const n = maps.near.bounds;
  const inside = x > n.x + 4 && x < n.x + n.z - 4 && z > n.y + 4 && z < n.y + n.z - 4;
  const m = inside ? maps.near : maps.far;
  return bilinear({ origin: m.bounds.x, span: m.bounds.z, size: m.size, values: m.data }, 4, channel, x, z);
}

/** CPU twin of the vertex shader's Gerstner displacement of one rest point, felt waves only. */
export function surfacePoint(uniforms: WaveUniforms, swellAt: (x: number, z: number) => number, x: number, z: number): { x: number; y: number; z: number } {
  let ox = 0;
  let oy = 0;
  let oz = 0;
  uniforms.uWave.value.forEach((w, i) => {
    const shape = uniforms.uWaveShape.value[i]!;
    if (shape.w === 0) return;
    const theta = w.x * x + w.y * z - uniforms.uWavePhase.value[i]!;
    ox += Math.cos(theta) * w.w * shape.x;
    oz += Math.cos(theta) * w.w * shape.y;
    oy += Math.sin(theta) * w.z;
  });
  const first = swellAt(x, z);
  const swell = swellAt(x + ox * first, z + oz * first);
  return { x: x + ox * swell, y: oy * swell, z: z + oz * swell };
}
