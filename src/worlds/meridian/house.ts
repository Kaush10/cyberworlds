import { full } from '../../sim/people';
import { add, DEG, lerpV, scale, v3, type Vec3 } from '../../sim/world/space';
import type { RunLine, Solid } from '../../sim/world/types';
import { onRing, ringOf, TILT_NOW } from './ring';

/**
 * The governor's house, on the crown of the rim: one tall shell of cast stone. It was built square to the ring and leans
 * as the ring leans, 50 degrees now, so its floor is a hillside and old rain lies in the fold under its north side.
 *
 * Everything in it stands on one line. A slit up the south side, where the stars were counted; before it one standing
 * stone with its back to the slit, worn hollow by the one body that leaned there; and in the floor, where that body looked,
 * a round glass that shows the harbour and its lamps far below. The way in is the outline of a body, and the evening
 * comes in by it onto the stone.
 *
 * The room's own axes are the ring's, from the middle of its floor: x along the rim (east), y out from the ring's middle
 * (the room's up), z the way the lens looks (south and up). assets/blender/places/room.py holds the same numbers.
 */
export const HOUSE = { base: 2000, mid: -18, x: 24, y: 40, z: 30, wall: 3 } as const;

/** A point of the room in ring space. */
export const inHouse = (x: number, y: number, z: number): Vec3 => v3(HOUSE.mid + x, HOUSE.base + y, z);

/** Each long side is an arc from the floor to the ridge: this far past the middle its centre stands, and its radius. */
const PAST = (HOUSE.y ** 2 - HOUSE.z ** 2) / (2 * HOUSE.z);
export const ARC = { past: PAST, r: HOUSE.z + PAST } as const;
/** How far out from the middle a long side stands at a height. */
export const sideAt = (y: number): number => Math.sqrt(Math.max(ARC.r ** 2 - y * y, 0)) - ARC.past;

/** The way in, through the west end: the outline of one of their bodies, six times over; its foot is cut off by the floor. */
export const DOOR = { y: 12.9, z: -7.7, half: 13.5, wide: 3.7 } as const;

/** The line everything stands on. */
const AXIS = -6;
const LEANS = 24 * DEG;
/** Up the standing stone's face, and out of it. */
const UP = v3(0, Math.cos(LEANS), Math.sin(LEANS));
const OUT = v3(0, Math.sin(LEANS), -Math.cos(LEANS));
/** The standing stone: its foot, how tall it is up its face, half its breadth, and how far before its middle its face lies. The print in it: how far up its middle is, half its length and breadth, how deep. */
export const SEAT = { x: AXIS, z: 0, tall: 7.8, broad: 2.15, face: 0.95, up: UP, out: OUT, print: { at: 4.75, half: 2.5, wide: 1.3, deep: 0.62 } } as const;
/** A point before the stone's face: metres up it, and out of it. */
const beforeSeat = (up: number, out: number): Vec3 => add(v3(SEAT.x, 0, SEAT.z), add(scale(UP, up), scale(OUT, SEAT.face + out)));
/** Where one leans in the print. */
export const LEANT = beforeSeat(SEAT.print.at, 0.75);

/** The glass in the floor. It is also what listens here: the governor spoke to it. */
export const GLASS = { x: AXIS, z: -10.1, r: 4.4, deep: 0.35 } as const;
/** The plumb line: made to hang over the middle of the glass. */
export const PLUMB = { top: v3(AXIS, 33, GLASS.z), length: 15.5 } as const;
/** The slit the stars were counted through: half its width, and its bottom; it runs to the ridge. */
export const SLIT = { x: AXIS, half: 2, from: 3.6 } as const;
/** The crown's own lamp, on the house's south face, in ring space. */
export const CROWN_LAMP = v3(0, HOUSE.base + 21, 38);

/** Metres up a wall standing in the fold that the rain reaches at the lean the house was found at. */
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

/** The room as it stops a body: its floor, its two arched sides in flat lengths, its ends with the way in, and the stone. */
export function houseSolids(): Solid[] {
  const { x, y, z, wall } = HOUSE;
  const mid = wall / 2;
  // The floor reaches out under the walls: a corner left open lets a fast body through.
  const solids = [box(v3(0, -mid, 0), v3(2 * (x + wall), wall, 2 * (z + wall)), 'house-floor'), box(v3(x + mid, y / 2, 0), v3(wall, y, 2 * z), 'house-wall')];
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
  // The west end: over the way in, and to each side of it in steps that keep to its outline.
  const over = DOOR.y + DOOR.half;
  solids.push(box(v3(-x - mid, (over + y) / 2, 0), v3(wall, y - over, 2 * z), 'house-wall'));
  const steps = 7;
  for (let i = 0; i < steps; i++) {
    const [y0, y1] = [(over * i) / steps, (over * (i + 1)) / steps];
    const half = DOOR.wide * full(((y0 + y1) / 2 - DOOR.y) / DOOR.half);
    for (const [z0, z1] of [[-z, DOOR.z - half], [DOOR.z + half, z]] as const) solids.push(box(v3(-x - mid, (y0 + y1) / 2, (z0 + z1) / 2), v3(wall, y1 - y0, z1 - z0), 'house-wall'));
  }
  const stone = add(v3(SEAT.x, 0, SEAT.z), add(scale(UP, SEAT.tall / 2), scale(OUT, -0.35)));
  solids.push(box(stone, v3(2 * SEAT.broad, SEAT.tall, 1.6), 'house-seat', v3(LEANS, 0, 0)));
  return solids;
}

/** Turns about the fold, where the floor meets the north side. */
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
/** A point over the pool now, `x` along the room and `south` metres south of the fold, in ring space. */
export function overPool(x: number, south: number, up = RIDES): Vec3 {
  const fold = onRing(FOLD.x, FOLD.y, FOLD.z);
  return ringOf(v3(fold.x + x, fold.y + poolAt(TILT_NOW).high + up, fold.z + south));
}
/** Where the way in ends: on the water and come about, with the leaning floor, the glass and the stone before it. */
export const LANDING = overPool(13.1, 3.8);

/**
 * The way in, from the rim's flank: up over its edge, along under the house's north side with the harbour far below, round
 * its west end, and in out of the sunset by the door. In ring space.
 */
export function wayIn(from: Vec3): Vec3[] {
  const y = HOUSE.base + 9;
  const inside = [inHouse(-HOUSE.x - HOUSE.wall, 9, DOOR.z), inHouse(-HOUSE.x, 9, DOOR.z), inHouse(-16, 9.5, -9.5), overPool(-2.2, -4, 12.3), overPool(5.1, -7.6, 8.6), overPool(10.1, -7, 4.7), overPool(13.2, -2.4, 1.8), LANDING];
  return [from, v3(from.x - 34, from.y + 13, 65.5), v3(from.x - 64, from.y + 44, 68), v3(from.x - 96, 2018, 48), v3(126, 2016, 8), v3(82, 2012, -28), v3(44, y, -43), v3(0, y, -46), v3(-44, y, -46), v3(-66, y, -44), v3(-80, y, -35), v3(-84, y, -26), v3(-79, y, -15.5), v3(-65, y, DOOR.z - 0.5), ...inside];
}

/** From the still water up over the glass and the bare floor to the stone, and in one bend up its face into the print. */
export function wayToSeat(): RunLine {
  const [off, bend] = [2.7, 3];
  // South over the level water goes down toward the leaning floor: where the two ways meet, and round that corner wide.
  const south = v3(0, Math.sin(TILT_NOW), Math.cos(TILT_NOW));
  const level = poolAt(TILT_NOW).high + RIDES - HOUSE.z * Math.sin(-TILT_NOW);
  const meet = v3(SEAT.x, off, (level - off * Math.cos(TILT_NOW)) / Math.sin(-TILT_NOW));
  const [on, over] = [add(meet, scale(south, -5)), add(meet, v3(0, 0, 5))];
  const corner = [0, 0.25, 0.5, 0.75, 1].map((t): [Vec3, Vec3] => [lerpV(lerpV(on, meet, t), lerpV(meet, over, t), t), lerpV(v3(0, Math.cos(TILT_NOW), Math.sin(-TILT_NOW)), v3(0, 1, 0), t)]);
  // The bend at the stone's foot ends where its own line stands at that height.
  const foot = (off + bend * (1 - Math.sin(LEANS)) - (SEAT.face + 0.75) * OUT.y) / UP.y;
  const start = beforeSeat(foot, 0.75).z - bend * Math.cos(LEANS);
  const path: [Vec3, Vec3][] = [
    ...[[add(meet, scale(south, -15)), corner[0]![1]] as [Vec3, Vec3], ...corner].map(([p, up]): [Vec3, Vec3] => [inHouse(p.x, p.y, p.z), up]),
    ...[0, 13, 26, 39, 52, 66].map((deg): [Vec3, Vec3] => [inHouse(SEAT.x, off + bend * (1 - Math.cos(deg * DEG)), start + bend * Math.sin(deg * DEG)), v3(0, Math.cos(deg * DEG), -Math.sin(deg * DEG))]),
    [inHouse(LEANT.x, LEANT.y, LEANT.z), OUT],
  ];
  return { id: 'to-the-seat', part: 'governor', points: path.map(([p]) => p), faces: path.map(([, f]) => f), width: 5, stop: true, gentle: true };
}
