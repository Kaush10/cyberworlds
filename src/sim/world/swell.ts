import { type Path, pathOf } from './path';
import { smooth, v3, type Vec3 } from './space';

/** One long wave running along a path over the sea, metres and metres a second. It lifts what floats, and is drawn as it lifts. */
export interface Swell {
  points: Vec3[];
  speed: number;
  height: number;
  /** Half its width across its way. */
  reach: number;
  /** Metres along the path over which it rises at the start and lies down at the end. */
  rises: number;
  falls: number;
  /** World time at which it stood at the path's beginning. */
  born: number;
}

const swellPaths = new WeakMap<Vec3[], Path>();
export const swellPath = (s: Swell): Path => {
  let p = swellPaths.get(s.points);
  if (!p) swellPaths.set(s.points, (p = pathOf(s.points)));
  return p;
};

/** The shape of a swell along its way, by metres ahead of its crest: a steep face, a long back. */
const FACE = 16;
const BACK = 44;
export const swellShape = (ahead: number): number => Math.exp(-((ahead / (ahead > 0 ? FACE : BACK)) ** 2));
/** How much of its height it has when its crest stands `d` along its path. */
export function swellGrown(s: Swell, d: number): number {
  const total = swellPath(s).total;
  return d < 0 || d > total ? 0 : smooth(d / s.rises) * smooth((total - d) / s.falls);
}

/** How high the swells stand over still water at a place. */
export function swellAt(swells: readonly Swell[], time: number, x: number, z: number): number {
  let height = 0;
  for (const s of swells) {
    const d = (time - s.born) * s.speed;
    const grown = swellGrown(s, d);
    if (grown <= 0) continue;
    const n = swellPath(s).nearest(v3(x, 0, z));
    height = Math.max(height, s.height * grown * smooth((1 - n.gap / s.reach) / 0.5) * swellShape(n.s - d));
  }
  return height;
}
