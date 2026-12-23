import type { BufferGeometry } from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

/** A coarser index list over a geometry's own vertices and its worst error, in geometry units. */
export interface Simplified {
  indices: Uint32Array;
  error: number;
}

/** Levels judged by shape alone, for the shadow passes, and by shape, colour and shading together, for the view. */
export interface GeometryLevels {
  shape: Simplified[];
  /** The same array as `shape` when the geometry has nothing but shape to judge. */
  look: Simplified[];
}

/** What the simplifier reads from a geometry, packed into plain arrays that can cross to a worker. */
export interface LevelInput {
  indices: Uint32Array;
  positions: Float32Array;
  /** Colour and normal side by side, or null when the geometry has neither. */
  attributes: Float32Array | null;
  weights: number[];
}

/** Must resolve before `buildLevels` runs: the simplifier is compiled once per thread. */
export const levelsReady: Promise<void> = MeshoptSimplifier.ready;

/** Fractions of the full triangle count the coarser levels aim for: close enough that each step is a small one. */
const RATIOS = [0.6, 0.4, 0.25, 0.15, 0.08, 0.04];
/** Geometries smaller than this are already as cheap as a level could make them. */
const SMALLEST = 96;
/**
 * Metres of error one unit of colour or normal counts as when judging a level for the view: a 5% shift in baked
 * occlusion then passes only where 5 cm would, so colour never slides visibly across a coarser surface.
 */
const COLOUR_WEIGHT = 1;
const NORMAL_WEIGHT = 0.5;
const NONE: GeometryLevels = { shape: [], look: [] };

const cache = new WeakMap<BufferGeometry, GeometryLevels>();

/** A geometry's levels, from what `keepLevels` stored or else worked out here and now. */
export function levelsOf(geometry: BufferGeometry): GeometryLevels {
  let levels = cache.get(geometry);
  if (!levels) {
    const input = levelInput(geometry);
    levels = input ? buildLevels(input) : NONE;
    cache.set(geometry, levels);
  }
  return levels;
}

export function keepLevels(geometry: BufferGeometry, levels: GeometryLevels): void {
  cache.set(geometry, levels);
}

export function hasLevels(geometry: BufferGeometry): boolean {
  return cache.has(geometry);
}

/** The simplifier's input for a geometry, or null when it is too small or unindexed to be worth a level. */
export function levelInput(geometry: BufferGeometry): LevelInput | null {
  const index = geometry.index;
  if (!index || index.count / 3 < SMALLEST) return null;
  const attributes = pack(geometry, ['color', 'normal']);
  return {
    indices: Uint32Array.from(index.array),
    positions: pack(geometry, ['position'])!.data,
    attributes: attributes?.data ?? null,
    weights: attributes ? attributes.names.flatMap((n) => Array<number>(3).fill(n === 'color' ? COLOUR_WEIGHT : NORMAL_WEIGHT)) : [],
  };
}

/**
 * Coarser index lists over a geometry's own vertices, each with its worst error. Open borders stay locked,
 * so parts that meet along seams, and land tiles that meet along their edges, never crack apart.
 */
export function buildLevels({ indices, positions, attributes, weights }: LevelInput): GeometryLevels {
  const run = (simplifyTo: (target: number) => [Uint32Array, number]) => {
    const out: Simplified[] = [];
    let last = indices.length;
    for (const ratio of RATIOS) {
      const [coarse, error] = simplifyTo(Math.floor((indices.length * ratio) / 3) * 3);
      // Stop once the locked borders hold it: a level that saves little costs memory and buys nothing.
      if (coarse.length > last * 0.85 || coarse.length === 0) break;
      out.push({ indices: coarse, error });
      last = coarse.length;
    }
    return out;
  };
  const flags = ['LockBorder', 'ErrorAbsolute', 'Prune'] as const;
  const shape = run((target) => MeshoptSimplifier.simplify(indices, positions, 3, target, Number.MAX_VALUE, flags));
  const look = attributes
    ? run((target) => MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, attributes, weights.length, weights, null, target, Number.MAX_VALUE, flags))
    : shape;
  return { shape, look };
}

/** The named three-component attributes a geometry has, packed tightly side by side for the simplifier. */
function pack(geometry: BufferGeometry, wanted: readonly string[]): { names: string[]; data: Float32Array } | null {
  const names = wanted.filter((n) => geometry.hasAttribute(n));
  if (names.length === 0) return null;
  const count = geometry.getAttribute('position').count;
  const data = new Float32Array(count * names.length * 3);
  names.forEach((name, a) => {
    const attribute = geometry.getAttribute(name);
    for (let i = 0, o = a * 3; i < count; i++, o += names.length * 3) {
      data[o] = attribute.getX(i);
      data[o + 1] = attribute.getY(i);
      data[o + 2] = attribute.getZ(i);
    }
  });
  return { names, data };
}
