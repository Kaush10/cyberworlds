import { along as alongPath, type Path, pathOf } from './path';
import { add, clamp, norm, scale, smooth, sub, v3, type Vec3 } from './space';

/**
 * What moves in a world of its own accord and takes the Voyager with it: winds, which are tubes of moving air laid along
 * a path, and swells, which are single waves that run along one. Both are data, so what carries a body and what is drawn
 * of it are the same thing.
 */

/** A wind: at each point of its path how fast it blows and how far round it reaches. It climbs and falls with its path. */
export interface Wind {
  id: string;
  points: { at: Vec3; speed: number; reach: number }[];
}

/** One long wave running along a path over the sea, metres and metres a second. */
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

const windPaths = new WeakMap<Wind, Path>();
export const windPath = (w: Wind): Path => {
  let p = windPaths.get(w);
  if (!p) windPaths.set(w, (p = pathOf(w.points.map((q) => q.at))));
  return p;
};

/** How far in from its edge a wind reaches its full strength, as a share of its reach. */
const EDGE = 0.45;
/** How hard a wind draws what it carries back to its middle, at its edge. */
const DRAWS = 0.6;

/** The wind at a place: a velocity, or nothing in still air. Where two winds cross, the stronger. `lulled` ones do not blow. */
export function windAt(winds: readonly Wind[] | undefined, at: Vec3, lulled?: ReadonlySet<string>): Vec3 | undefined {
  let best: Vec3 | undefined;
  let most = 0.5;
  for (const w of winds ?? []) {
    if (lulled?.has(w.id)) continue;
    const n = windPath(w).nearest(at);
    const a = w.points[n.i]!;
    const b = w.points[n.i + 1]!;
    const reach = a.reach + (b.reach - a.reach) * n.t;
    // Past either end there is no wind, and its ends are round.
    if (n.gap >= reach) continue;
    const share = n.gap / reach;
    const speed = (a.speed + (b.speed - a.speed) * n.t) * smooth((1 - share) / EDGE);
    if (speed <= most) continue;
    most = speed;
    best = scale(norm(add(n.dir, scale(norm(sub(n.point, at)), n.gap > 1 ? DRAWS * share : 0))), speed);
  }
  return best;
}

/** Where the wind that has a body will take it, `metres` on, and how steeply it goes there; nothing in still air. */
export function windAhead(winds: readonly Wind[] | undefined, at: Vec3, metres: number, lulled?: ReadonlySet<string>): { at: Vec3; dir: Vec3 } | undefined {
  let best: { at: Vec3; dir: Vec3 } | undefined;
  let least = Infinity;
  for (const w of winds ?? []) {
    if (lulled?.has(w.id)) continue;
    const path = windPath(w);
    const n = path.nearest(at);
    if (n.gap >= Math.min(least, w.points[n.i]!.reach)) continue;
    least = n.gap;
    best = alongPath(path, n.s + metres);
  }
  return best;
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

export interface Lifted {
  height: number;
  /** The velocity it gives what floats on it. */
  vx: number;
  vz: number;
  /** How hard it holds what it carries, 0..1. */
  hold: number;
}

/** What the swells do to the sea at a place: how high it stands there and the way it runs, or nothing on flat water. */
export function swellAt(swells: readonly Swell[], time: number, x: number, z: number): Lifted | undefined {
  let out: Lifted | undefined;
  for (const s of swells) {
    const path = swellPath(s);
    const d = (time - s.born) * s.speed;
    const grown = swellGrown(s, d);
    if (grown <= 0) continue;
    const n = path.nearest(v3(x, 0, z));
    const across = smooth((1 - n.gap / s.reach) / 0.5);
    if (across <= 0) continue;
    const ahead = n.s - d;
    const height = s.height * grown * across * swellShape(ahead);
    if (height < 0.02) continue;
    // Whatever lags on its back is hurried on, whatever runs ahead down its face is let settle: it is kept at the crest.
    const pace = s.speed * clamp(1 - (ahead + 4) / 60, 0.6, 1.5) * (0.3 + 0.7 * grown);
    const { dir } = alongPath(path, n.s);
    // It draws what it carries toward the middle of its way, so a bend does not lose it.
    const draw = n.gap > 0.5 ? (0.7 * Math.min(n.gap, 40)) / n.gap : 0;
    if (!out || height > out.height)
      out = { height, vx: dir.x * pace + (n.point.x - x) * draw, vz: dir.z * pace + (n.point.z - z) * draw, hold: clamp((height / s.height) * 2, 0, 1) };
  }
  return out;
}
