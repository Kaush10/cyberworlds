import { v3, type Vec3 } from '../../sim/world/space';
import type { Solid } from '../../sim/world/types';

/**
 * The governor's house, on the crown of the rim: one block of cast stone, built square to the ring, that leans as the
 * ring leans. Its own axes are the ring's, from the middle of its floor: x along the rim (east), y out from the ring's
 * middle, z the way the lens looks (south and up). It is x and z metres to a side of its middle, and y high.
 */
export const HOUSE = { base: 2000, x: 45, y: 40, z: 30 } as const;

/** Where the governor stands in it, in ring space. */
export const inHouse = (x: number, y: number, z: number): Vec3 => v3(x - 18, HOUSE.base + y, z);

/** The door in its west end: the outline of one of their bodies, six times over, with a light behind it. */
export const DOOR = { y: 12.9, z: -7.7, half: 13.5, wide: 3.7 } as const;
/** The crown's own lamp, on the house's south face, in ring space. */
export const CROWN_LAMP = v3(0, HOUSE.base + 21, 38);

/** The house as it stops a body: the block, and the roof that stands out over it. */
export const houseSolids = (): Solid[] => [
  { at: v3(0, HOUSE.base + HOUSE.y / 2 - 2, 0), size: v3(2 * HOUSE.x, HOUSE.y + 4, 2 * HOUSE.z), is: 'house-wall' },
  { at: v3(0, HOUSE.base + HOUSE.y - 0.3, 0), size: v3(2 * HOUSE.x + 5, 4.6, 2 * HOUSE.z + 5), is: 'house-wall' },
  { at: v3(0, HOUSE.base + HOUSE.y + 7, 0), size: v3(26, 10, 26), is: 'house-wall' },
];
