import { DEG, v3, type Vec3 } from '../../sim/world/space';

/**
 * The ring's own plane, and the one place where a point on it becomes a point in the world.
 *
 * Ring space is written as the ring would stand upright: x along the axle (east), s up the plane from the axle at sea
 * level (y in the part's space), n off the plane (z in the part's space). +n is the face that looks at the sky; -n is
 * the underside, over the harbour. The ring turns about the axle by its tilt; a lean of L degrees, crown to the north,
 * is a tilt of -L. Height = s cos L + n sin L, north = s sin L - n cos L.
 */

export const RING = { centreY: 500, outer: 1500, inner: 1410, depth: 90, width: 120 } as const;
/** How far the ring leans, crown to the north: now, and once the restart has stood it up. */
export const LEAN_NOW = 50 * DEG;
export const LEAN_AFTER = 10 * DEG;
export const TILT_NOW = -LEAN_NOW;
export const TILT_AFTER = -LEAN_AFTER;

/** A point of ring space (x, s, n) in the world, with the ring at `tilt`. */
export function onRing(x: number, s: number, n: number, tilt = TILT_NOW): Vec3 {
  const c = Math.cos(tilt);
  const k = Math.sin(tilt);
  return v3(x, s * c - n * k, s * k + n * c);
}

/** A world point in ring space, with the ring at `tilt`: x, s up the plane, n off it. */
export function ringOf(p: Vec3, tilt = TILT_NOW): Vec3 {
  const c = Math.cos(tilt);
  const k = Math.sin(tilt);
  return v3(p.x, p.y * c + p.z * k, -p.y * k + p.z * c);
}

/** A direction of ring space in the world (no offset). */
export const ringDir = onRing;

/** The angle a slat or a hung part must be turned, in ring space, to lie level in the world with the ring at `tilt`. */
export const levelAt = (tilt: number): number => -tilt;

/** Rows of slats: centres every 32 m up the plane. */
export const ROW_PITCH = 32;
export const ROW0 = -46;
export const rowAt = (k: number): number => ROW0 + k * ROW_PITCH;
export const MULLIONS = [-1200, -900, -600, -300, 0, 300, 600, 900, 1200];
/** Half the width of the lens at height s up the plane, inside the rim's inner face. */
export const innerHalf = (s: number): number => Math.sqrt(Math.max(0, RING.inner ** 2 - (s - RING.centreY) ** 2));

/**
 * The tear: a long gash that opens at the east rim from s 600 to 1,420 and narrows to a point at x -570, s 830.
 * Going east along the row at s, whole glass ends at the x returned (before its own ragged give or take); past it,
 * open sky. Rows outside the tear are whole: null.
 */
export const TEAR = { from: 600, to: 1420, point: -570, east: 1330, jag: 120 } as const;
export function tearEnd(s: number): number | null {
  if (s <= TEAR.from || s >= TEAR.to) return null;
  const q = (s - TEAR.from) / (TEAR.to - TEAR.from);
  const w = Math.min(q / 0.28, (1 - q) / 0.72);
  return TEAR.east - (TEAR.east - TEAR.point) * w ** 0.55;
}

/** Height of the glass plane over a point `north` metres north of the axle, at the lean the harbour was built for. */
export const glassOver = (north: number): number => north / Math.tan(LEAN_NOW);
