import type { Hands, Voyager } from '../voyager';
import { handsAtRest } from '../voyager';
import type { Pose, Vec3 } from './space';
import type { Medium, PartId } from './types';

/**
 * The seam between a world and the Voyager's body (`src/sim/voyager.ts`). The body moves; the world reads this:
 * where it is, how it moves, what it touches and what it said this step.
 */

/** The body's two ways of moving, and one the world adds: carried by the story. */
export type Mode = 'adrift' | 'skim' | 'lift';

export interface VoyagerState {
  /** The body itself. The picture reads its pose from here. */
  body: Voyager;
  at: Vec3;
  vel: Vec3;
  /** 0 faces north (-z), positive turns left. */
  yaw: number;
  mode: Mode;
  touch: { medium: Medium; part?: PartId };
  /** The part it rides and where on it, so it moves with that part. */
  on?: { part: PartId; local: Vec3; pose: Pose };
  /** How it lies in the world, eased: the way its slit faces, and the way out of its back. */
  lie: { fwd: Vec3; up: Vec3 };
  /** The warm slit of light, 0..1, brighter while it speaks. */
  slit: number;
  /** Whether it spoke this step, whether the key was down a step ago, and the organ that answered and is at work. */
  signal: { pulse: boolean; last: boolean; ear?: string };
  /** Seconds in the present mode. */
  since: number;
}

export type { Hands };
export const NO_HANDS: Hands = Object.freeze(handsAtRest());
