import { add, DEG, v3, type Vec3 } from '../../sim/world/space';
import type { RunLine, Solid } from '../../sim/world/types';
import { onRing, ringOf, TILT_NOW } from './ring';

/**
 * The governor's house, on the crown of the rim. It was built square to the ring and leans as the ring leans: 50
 * degrees now, so its floor is a hillside, old rain lies in the fold under its north wall, and a plumb line hangs 24 m
 * off the mark it was made to hang over. As the ring stands up the line swings home and the rain runs out over the floor.
 *
 * The room's own axes are the ring's, with the floor at height 0: x along the rim (east), y out from the ring's middle
 * (the room's up), z the way the lens looks (south and up). Numbers from the picture of the crown (`6-crown`, `6-seat`).
 */
export const HOUSE = { base: 2000, x: 45, y: 40, z: 30, wall: 3 } as const;

/** A point of the room in ring space. */
export const inHouse = (x: number, y: number, z: number): Vec3 => v3(x, HOUSE.base + y, z);

/** The governor's wheel stands across the lens's axis, a third of it under the floor as the ring is in the sea. */
export const WHEEL = { y: 13, z: 6, r: 25 } as const;
/** The way in: a round door in the east wall, just clear of the pool. */
export const DOOR = { y: 9.4, z: -15.2, r: 5.5 } as const;
/** The seat on the wheel's own axis, held out from the floor on one stalk, and the governor's glass eye before it. */
export const SEAT = v3(0, 13, -5);
export const EAR = v3(3.5, 6, -0.5);
/** The plumb line: where it hangs from, how long it is, and its mark on the floor straight under that. */
export const PLUMB = { top: v3(-10, 37.6, -4), length: 31, rings: [1.2, 3, 5] } as const;
/** The hatch in the roof, with the three holes every door here has: middles in x and z, and their radius. */
export const HATCH = { holes: [[-29, -19.3], [-32.1, -24.8], [-25.9, -24.8]], r: 2.6 } as const;
/** The slit the lens is looked at through: half its width, its bottom and its top. */
export const SLIT = { half: 2.2, from: 3.6, to: 37.6 } as const;
/** The crown's own lamp, on the house's south face, in ring space. */
export const CROWN_LAMP = inHouse(0, 21, 38);

/** Metres up the north wall that the rain reaches at the lean the house was found at. */
const POOL_WALL = 17.7;
/**
 * The pool at a tilt: how far it lies out over the floor from the fold, how far up the wall, and how high its level is
 * over the fold. The same water always, so as the floor comes level it runs out across it, thin.
 */
export function poolAt(tilt: number): { floor: number; wall: number; high: number } {
  const lean = Math.max(-tilt, 0.5 * DEG);
  const water = (POOL_WALL * POOL_WALL) / Math.tan(-TILT_NOW);
  const floor = Math.min(Math.sqrt(water / Math.tan(lean)), 2 * HOUSE.z);
  return { floor, wall: floor * Math.tan(lean), high: floor * Math.sin(lean) };
}
/** Where the plumb's bob hangs in the room at a tilt. */
export function bobAt(tilt: number, swing = 0): Vec3 {
  const a = -tilt + swing;
  return add(PLUMB.top, v3(0, -PLUMB.length * Math.cos(a), -PLUMB.length * Math.sin(a)));
}

const box = (at: Vec3, size: Vec3, is: string, rot?: Vec3): Solid => ({ at: inHouse(at.x, at.y, at.z), size, is, ...(rot ? { rot } : {}) });

/** The room as it stops a body: its floor with the slot the wheel turns in, walls with the door, the stalk and the seat. */
export function houseSolids(): Solid[] {
  const { x, y, z, wall } = HOUSE;
  const mid = wall / 2;
  const top = DOOR.y + DOOR.r;
  const foot = DOOR.y - DOOR.r;
  return [
    // Floor and roof reach out over the walls: a corner left open lets a fast body through.
    box(v3(0, -mid, 0), v3(2 * (x + wall), wall, 2 * (z + wall)), 'house-floor'),
    box(v3(0, y + mid, 0), v3(2 * (x + wall), wall, 2 * (z + wall)), 'house-roof'),
    box(v3(0, y / 2, -z - mid), v3(2 * (x + wall), y, wall), 'house-wall'),
    box(v3(0, y / 2, z + mid), v3(2 * (x + wall), y, wall), 'house-wall'),
    box(v3(-x - mid, y / 2, 0), v3(wall, y, 2 * z), 'house-wall'),
    box(v3(x + mid, foot / 2, 0), v3(wall, foot, 2 * z), 'house-wall'),
    box(v3(x + mid, (top + y) / 2, 0), v3(wall, y - top, 2 * z), 'house-wall'),
    box(v3(x + mid, DOOR.y, (DOOR.z + DOOR.r + z) / 2), v3(wall, 2 * DOOR.r, z - DOOR.z - DOOR.r), 'house-wall'),
    box(v3(x + mid, DOOR.y, (DOOR.z - DOOR.r - z) / 2), v3(wall, 2 * DOOR.r, z + DOOR.z - DOOR.r), 'house-wall'),
    // The north wall leans enough to be climbed; under the roof the corner is filled, or the two would squeeze a body out.
    box(v3(0, y, -z), v3(2 * x, 10, 10), 'house-wall', v3(45 * DEG, 0, 0)),
    box(v3(0, 6, -5.6), v3(2.2, 12, 2), 'house-stalk'),
    box(v3(0, SEAT.y - 0.4, SEAT.z - 0.2), v3(2.4, 0.8, 5), 'house-seat', v3(-24 * DEG, 0, 0)),
  ];
}

/** Turns about the fold, where the floor meets the north wall. */
export const FOLD = inHouse(0, 0, -HOUSE.z);
/** The still water, level in the world while the ring lies as it was found: something to skim on. */
export function poolSolid(): Solid {
  const { high, floor, wall } = poolAt(TILT_NOW);
  const from = -wall * Math.sin(-TILT_NOW);
  const to = floor * Math.cos(-TILT_NOW);
  return { at: add(FOLD, v3(0, high - 1, (from + to) / 2)), size: v3(2 * HOUSE.x, 2, to - from), is: 'house-pool' };
}

/** How high the Voyager rides over the pool. */
const RIDES = 1.6;
/** A point over the pool now, `south` metres south of the fold, in ring space. */
export function overPool(x: number, south: number, up = RIDES): Vec3 {
  const fold = onRing(FOLD.x, FOLD.y, FOLD.z);
  return ringOf(v3(x, fold.y + poolAt(TILT_NOW).high + up, fold.z + south));
}
/** Where the way in ends: on the water, inside the door, with the whole room before it. */
export const LANDING = overPool(21, -3);

/** The way in, from the rim's flank: up over its edge, through the round door and down onto the water. In ring space. */
export function wayIn(from: Vec3): Vec3[] {
  const door = inHouse(HOUSE.x + 1.5, DOOR.y, DOOR.z);
  return [from, v3(from.x - 34, from.y + 13, 65.5), v3(from.x - 64, from.y + 44, 68), v3(from.x - 96, 2018, 48), v3(120, 2017, 8), v3(86, 2012.5, -10), v3(62, door.y, door.z), door, inHouse(38, DOOR.y - 0.6, DOOR.z - 1.6), overPool(31, -2.6, 2), LANDING];
}

/** From the still water straight up to the seat: over the bare floor and, in one wide bend, up the stalk. */
export function wayToSeat(): RunLine {
  const [off, bend, stalk] = [2.8, 6, -9.5];
  const path: [Vec3, Vec3][] = [
    [overPool(0, -9), ringOf(v3(0, 1, 0))],
    [overPool(0, -2), ringOf(v3(0, 1, 0))],
    ...[-2, 0, 15, 30, 45, 60, 75, 90].map((deg): [Vec3, Vec3] => {
      const a = Math.max(deg, 0) * DEG;
      return [inHouse(0, off + bend * (1 - Math.cos(a)), stalk - bend + bend * Math.sin(a) + Math.min(deg, 0)), v3(0, Math.cos(a), -Math.sin(a))];
    }),
    [inHouse(0, SEAT.y + 0.9, stalk), v3(0, 0, -1)],
  ];
  return { id: 'to-the-seat', part: 'governor', points: path.map(([p]) => p), faces: path.map(([, f]) => f), width: 5, stop: true, gentle: true };
}
