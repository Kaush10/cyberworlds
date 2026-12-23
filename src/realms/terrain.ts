import { clamp, fbm2, lerp, smoothstep } from '../sim/math';
import type { Ground } from '../sim/sea';

export interface Islet {
  x: number;
  z: number;
  /** Shoreline radius before the coast is roughened. */
  radius: number;
  peak: number;
}

/**
 * Lagoon floor with islets standing on wide, shallow aprons.
 * The profile is flat where it crosses the waterline, which gives every islet a beach.
 */
export function islands(islets: readonly Islet[], floor: { inner: number; outer: number; from: number; to: number }): Ground {
  return (x, z) => {
    const base = lerp(floor.inner, floor.outer, smoothstep(floor.from, floor.to, Math.hypot(x, z)));
    let height = base;
    let rough: number | null = null;
    for (const islet of islets) {
      const reach = Math.hypot(x - islet.x, z - islet.z) / islet.radius;
      if (reach > 2.3) continue;
      rough ??= fbm2(x / 70 + 31, z / 70 - 12, 4) - 0.47;
      const inland = 1 - reach + rough * 0.9;
      const h =
        inland < 0
          ? base * smoothstep(0, 0.85, -inland) - 0.15
          : islet.peak * smoothstep(0, 0.95, inland) ** 1.35 * (1 + rough * clamp(inland * 2, 0, 1)) + 1.6 * smoothstep(0, 0.12, inland) - 0.15;
      height = Math.max(height, h);
    }
    return height;
  };
}
