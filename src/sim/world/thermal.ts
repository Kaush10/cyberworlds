import { smoothstep } from '../math';
import type { Thermal, WorldState } from './types';

/** Seconds a column takes to stand up once the organ that starts it has done its work. */
const STANDS = 7;

/** How far a column of warm air has stood up, 0 to 1. */
export function stands({ ear }: Thermal, { ears, time }: Pick<WorldState, 'ears' | 'time'>): number {
  if (ear === undefined) return 1;
  const { latched, lit } = ears.get(ear)!;
  return latched ? smoothstep(0, STANDS, time - lit) : 0;
}

/** How fast the air itself goes up at a point, m/s: most in the heart of a column, and nothing at its foot, its rim and its head. */
export function uplift(thermals: readonly Thermal[], state: Pick<WorldState, 'ears' | 'time'>, x: number, y: number, z: number): number {
  let most = 0;
  for (const t of thermals) {
    const out = Math.hypot(x - t.at.x, z - t.at.z) / t.radius, up = (y - t.at.y) / t.high;
    if (out >= 1 || up <= 0 || up >= 1) continue;
    most = Math.max(most, t.rises * stands(t, state) * (1 - smoothstep(0.35, 1, out)) * smoothstep(0, 0.06, up) * (1 - smoothstep(0.72, 1, up)));
  }
  return most;
}
