import { clamp, smoothstep, type Vec3 } from './math';

/** When a stream or updraft runs. A number is the index of the relay that must be awake. */
export type Gate = 'always' | number | 'all';

/** A river inside the sea or the air. It carries the craft along a path. */
export interface Stream {
  id: string;
  medium: 'water' | 'sky';
  path: readonly Vec3[];
  radius: number;
  /** Added top speed at the centre, m/s. */
  push: number;
  opens: Gate;
}

/** A rising column of warm air. */
export interface Thermal {
  id: string;
  x: number;
  z: number;
  radius: number;
  top: number;
  /** Climb rate at the centre, m/s. */
  lift: number;
  opens: Gate;
}

export interface Bounds {
  /** Distance from the origin where the homeward wind begins, and where it wins. */
  soft: number;
  hard: number;
}

export interface FlowSample {
  /** Unit direction of the strongest stream, weighted by `current`. */
  dir: Vec3;
  current: number;
  push: number;
  lift: number;
  liftStrength: number;
  /** Homeward wind acceleration. */
  homeX: number;
  homeZ: number;
  /** 0 inside the realm, 1 at the hard edge. */
  edge: number;
}

export const newFlow = (): FlowSample => ({
  dir: { x: 0, y: 0, z: 0 },
  current: 0,
  push: 0,
  lift: 0,
  liftStrength: 0,
  homeX: 0,
  homeZ: 0,
  edge: 0,
});

export type IsOpen = (gate: Gate) => boolean;

const WATER_REACH = 5;

export class Flow {
  constructor(
    private readonly streams: readonly Stream[],
    private readonly thermals: readonly Thermal[],
    private readonly bounds: Bounds,
  ) {}

  /** `height` is above the supporting surface, `p.y` is absolute. */
  sample(p: Vec3, height: number, isOpen: IsOpen, out: FlowSample): FlowSample {
    out.current = 0;
    out.push = 0;
    out.lift = 0;
    out.liftStrength = 0;
    for (const s of this.streams) {
      if (!isOpen(s.opens)) continue;
      if (s.medium === 'water' && height > WATER_REACH) continue;
      for (let i = 0; i + 1 < s.path.length; i++) {
        const a = s.path[i]!;
        const b = s.path[i + 1]!;
        const ex = b.x - a.x;
        const ey = s.medium === 'sky' ? b.y - a.y : 0;
        const ez = b.z - a.z;
        const len = Math.hypot(ex, ey, ez);
        const wx = p.x - a.x;
        const wy = s.medium === 'sky' ? p.y - a.y : 0;
        const wz = p.z - a.z;
        const t = clamp((wx * ex + wy * ey + wz * ez) / (len * len), 0, 1);
        const cx = ex * t - wx;
        const cy = ey * t - wy;
        const cz = ez * t - wz;
        const away = Math.hypot(cx, cy, cz);
        const strength = 1 - smoothstep(s.radius * 0.45, s.radius, away);
        if (strength <= out.current) continue;
        out.current = strength;
        out.push = s.push * strength;
        roundCorner(s, i, t * len, out.dir);
        // Bend gently toward the centre line so the stream carries rather than ejects.
        const pull = (0.35 * away) / s.radius / Math.max(away, 1e-6);
        out.dir.x += cx * pull;
        out.dir.y += cy * pull;
        out.dir.z += cz * pull;
      }
    }
    for (const t of this.thermals) {
      if (!isOpen(t.opens)) continue;
      const away = Math.hypot(p.x - t.x, p.z - t.z);
      const strength = (1 - smoothstep(t.radius * 0.6, t.radius, away)) * (1 - smoothstep(t.top - 18, t.top, p.y));
      if (strength > out.liftStrength) {
        out.liftStrength = strength;
        out.lift = t.lift * strength;
      }
    }
    const r = Math.hypot(p.x, p.z);
    out.edge = smoothstep(this.bounds.soft, this.bounds.hard, r);
    out.homeX = r > 0 ? -p.x / r : 0;
    out.homeZ = r > 0 ? -p.z / r : 0;
    return out;
  }
}

const leg = { x: 0, y: 0, z: 0 };

/** Puts the unit direction of a stream's leg `i` in `leg` and returns the leg's length. */
function legOf(s: Stream, i: number): number {
  const a = s.path[i]!;
  const b = s.path[i + 1]!;
  leg.x = b.x - a.x;
  leg.y = s.medium === 'sky' ? b.y - a.y : 0;
  leg.z = b.z - a.z;
  const len = Math.hypot(leg.x, leg.y, leg.z);
  leg.x /= len;
  leg.y /= len;
  leg.z /= len;
  return len;
}

/**
 * The stream's heading `along` metres into leg `i`, rounded into the neighbouring leg near each bend, so a carried
 * hull turns and climbs through a bend instead of being snapped onto the next leg's heading. Both legs agree halfway
 * round, where the nearest leg changes.
 */
function roundCorner(s: Stream, i: number, along: number, out: Vec3): void {
  const len = legOf(s, i);
  const x = leg.x;
  const y = leg.y;
  const z = leg.z;
  let w = 0;
  if (along > len / 2 && i + 2 < s.path.length) {
    const next = legOf(s, i + 1);
    const round = Math.min(s.radius, len / 2, next / 2);
    w = 0.5 * smoothstep(len - round, len, along);
  } else if (along < len / 2 && i > 0) {
    const prev = legOf(s, i - 1);
    const round = Math.min(s.radius, len / 2, prev / 2);
    w = 0.5 * (1 - smoothstep(0, round, along));
  }
  out.x = x + (leg.x - x) * w;
  out.y = y + (leg.y - y) * w;
  out.z = z + (leg.z - z) * w;
  const size = Math.hypot(out.x, out.y, out.z);
  out.x /= size;
  out.y /= size;
  out.z /= size;
}
