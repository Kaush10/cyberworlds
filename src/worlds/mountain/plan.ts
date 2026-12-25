import { RIDE } from '../../sim/voyager';
import { add, norm, scale, v3, type Vec3 } from '../../sim/world/space';
import type { Ear, Line, Part, Place, WorldPlan } from '../../sim/world/types';
import { FLOOR, type Rock } from './rock';
import { drumShape, mountainShape, stumpShape } from './solids';

/**
 * World V, the Crystalline Conduit, as data: the mountain and its stump as the picture's own grid of heights, the drums
 * between them. Nothing of how it looks. North is -z. The lake is y = 0,
 * the slit's floor FLOOR over it, and the mountain moves only up and down: it turns about a line so far off that a turn
 * is a lift.
 */

export const MOUNTAIN = 'mountain';
export const STUMP = 'stump';
const AXIS = 1e7;
/** The turn that lifts the mountain by `m` metres. */
export const lifted = (m: number): number => m / AXIS;
/** The middle of the stump, the recipes' x east and y north. */
const MIDDLE = { x: -50, y: 0 };
/** Metres the mountain rises once every river is given to the drums: the east comes clear of the stump. */
export const RISE = 50;
/** Where the light runs through the slit once it is open, west to east: north of it and south of it no drum stands. */
export const LANE = { z: 80, y: FLOOR + 8 } as const;

export interface MountainPlan extends WorldPlan {
  rock: Rock;
  /** The drum the people turn first, and where its ear is. */
  crown: number;
  /** Where the Voyager is carried in from, over the salt, and where the hands take it: out from the stump's foot. */
}

const WORDS: Line[] = [
  { id: 'instructions', text: 'The mountain floats. Find what lifts it.' },
  { id: 'gap', text: 'A mountain, cut off at the knees and lifted. There are lamps under it.' },
  { id: 'slit', text: 'A roof four kilometres wide, and people living under all of it.' },
  { id: 'lent', text: 'It came down a metre while I watched. They marked the floor.' },
  { id: 'people', text: 'I tapped the floor. Forty lamps went up, to see who it was.' },
  { id: 'sluice', text: 'They catch a river at the lip and pour it into a drum.' },
  { id: 'up', text: 'It went up. Two thousand metres of stone, and seven rivers with it.' },
  { id: 'dry', text: 'Under the lip the falls are threads. The lake is not filling.' },
  { id: 'through', text: 'The light went all the way through. They had never seen the east.' },
  { id: 'chose', text: 'Recorded: they chose to hold it up. It cost them the rivers.' },
];

/** Which drum stands nearest a point, recipes' axes. */
const nearestDrum = (rock: Rock, x: number, y: number) =>
  rock.info.jacks.reduce((best, j, k) => (Math.hypot(j[0] - x, j[1] - y) < Math.hypot(rock.info.jacks[best]![0] - x, rock.info.jacks[best]![1] - y) ? k : best), 0);

export function buildMountain(rock: Rock): MountainPlan {
  const mountain = mountainShape(rock);
  const stump = stumpShape(rock);
  const { jacks, falls } = rock.info;
  const drums = jacks.map(([x, y, r]) => drumShape(x, y, r));
  const parts: Part[] = [
    { id: STUMP, solids: [], shapes: [stump, ...drums] },
    { id: MOUNTAIN, pivot: { at: v3(0, 0, -AXIS), axis: v3(-1, 0, 0) }, angle: 0, solids: [], shapes: [mountain] },
  ];
  const crown = nearestDrum(rock, -1120, 50);
  const [cx, cy] = jacks[crown]!;
  const lip6 = falls[6]!.pts[falls[6]!.pts.findIndex((q) => q[3]! < 1)]!;
  // The sluice stands just inside the rim where the westmost water comes over.
  const inward = norm(v3(MIDDLE.x - lip6[0]!, 0, lip6[1]! - MIDDLE.y));
  const sluice = add(v3(lip6[0]!, FLOOR + 3, -lip6[1]!), scale(inward, 70));
  const ears: Ear[] = [
    { id: 'sluice', part: STUMP, at: sluice, job: 'sluice', latchSeconds: 5, tone: 233 },
    { id: 'crown', part: STUMP, at: v3(cx, FLOOR + 6, -cy + 31), job: 'crown', latchSeconds: 8, tone: 117 },
  ];
  const places: Place[] = [{ id: 'slit', at: v3(MIDDLE.x, FLOOR + 60, 0), half: v3(2100, 62, 1750) }];
  const t = -2.55, out = v3(Math.cos(t), 0, -Math.sin(t));
  return {
    id: 'mountain',
    rock,
    crown,
    parts,
    ears,
    places,
    words: WORDS,
    // The salt gives back the day before, up the mountain's western foot.
    thermals: [{ at: v3(-2350, 0, 1000), radius: 115, high: 540, rises: 14 }],
    start: { at: v3(MIDDLE.x + out.x * 2780, RIDE, out.z * 2780), yaw: Math.atan2(out.x, out.z), mode: 'skim', pace: 40 },
    bound: { at: v3(MIDDLE.x, 0, 0), radius: 6500 },
    sun: norm(v3(-0.88, -0.07, 0.47)),
  };
}

/** How the light from the west would run through the open slit and out of its east mouth, toward the last world. */
export const beamAt = (s: number): Vec3 => v3(-2400 + s, LANE.y, LANE.z);
