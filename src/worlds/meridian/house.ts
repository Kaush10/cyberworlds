import { v3, type Vec3 } from '../../sim/world/space';
import type { Solid } from '../../sim/world/types';

/**
 * The governor's house, on the crown of the rim: one tall shell of cast stone, built square to the ring, that leans as the
 * ring leans. Its own axes are the ring's, from the middle of its floor: x along the rim (east), y out from the ring's
 * middle, z the way the lens looks (south and up).
 */
export const HOUSE = { base: 2000, mid: -18, x: 24, y: 40, z: 30, wall: 3 } as const;

/** A point of the house in ring space. */
export const inHouse = (x: number, y: number, z: number): Vec3 => v3(HOUSE.mid + x, HOUSE.base + y, z);

/** Each long side is an arc from the floor to the ridge: this far past the middle its centre stands, and its radius. */
const PAST = (HOUSE.y ** 2 - HOUSE.z ** 2) / (2 * HOUSE.z);
const ARC = { past: PAST, r: HOUSE.z + PAST };

/** The door in its west end: the outline of one of their bodies, six times over, with a light behind it. */
export const DOOR = { y: 12.9, z: -7.7, half: 13.5, wide: 3.7 } as const;
/** The crown's own lamp, on the house's south face, in ring space. */
export const CROWN_LAMP = v3(0, HOUSE.base + 21, 38);

const box = (at: Vec3, size: Vec3, is: string, rot?: Vec3): Solid => ({ at: inHouse(at.x, at.y, at.z), size, is, ...(rot ? { rot } : {}) });

/** The house as it stops a body: its floor, its two arched sides in flat lengths, and its ends. */
export function houseSolids(): Solid[] {
  const { x, y, z, wall } = HOUSE;
  const mid = wall / 2;
  const solids = [box(v3(0, -mid, 0), v3(2 * (x + wall), wall, 2 * (z + wall)), 'house-floor'), ...[-1, 1].map((s) => box(v3(s * (x + mid), y / 2, 0), v3(wall, y, 2 * z), 'house-wall'))];
  const pieces = 6;
  const top = Math.asin(y / ARC.r);
  for (let i = 0; i < pieces; i++) {
    const a = ((i + 0.5) / pieces) * top;
    const long = 2 * ARC.r * Math.tan(top / pieces / 2) + 1;
    for (const s of [-1, 1]) {
      const r = ARC.r + mid;
      solids.push(box(v3(0, r * Math.sin(a), s * (r * Math.cos(a) - ARC.past)), v3(2 * x, long, wall), 'house-wall', v3(-s * a, 0, 0)));
    }
  }
  return solids;
}
