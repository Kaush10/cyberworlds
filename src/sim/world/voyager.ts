import type { Hands as BodyHands, Voyager } from '../voyager';
import type { Ride } from './ride';
import type { Pose, Vec3 } from './space';
import type { Medium, PartId } from './types';

/**
 * The seam between a world and the Voyager's body (`src/sim/voyager.ts`). The body moves; the world reads this:
 * where it is, how it moves, what it touches and what its signal did this step.
 */

/** The body's four ways of moving, and three the world adds: carried by the story as it leaves, lying in a seat made for it, and going down into its water. */
export type Mode = 'adrift' | 'skim' | 'lift' | 'fold' | 'run' | 'seat' | 'dive';

export interface Touch {
  medium: Medium;
  part?: PartId;
}

/** How it goes under water: led in or out through one of the ways down, or loose. */
export interface Diving {
  way: 'in' | 'loose' | 'out';
  /** Which way down it took. */
  hall: number;
  /** Petals spread: it rises. */
  open: boolean;
  /** It has been turned by hand since it came out: the current leaves its heading alone. */
  steered: boolean;
  leapWas: boolean;
  turning: number;
}

export interface VoyagerState {
  /** The body itself: springs, cushion, glide and run. The picture reads its pose from here. */
  body: Voyager;
  at: Vec3;
  vel: Vec3;
  /** 0 faces north (-z), positive turns left. */
  yaw: number;
  mode: Mode;
  touch: Touch;
  /** The part it rides and where on it, so it moves with that part. */
  on?: { part: PartId; local: Vec3; pose: Pose };
  /** The line it runs, while running. */
  run?: { line: string; part: PartId };
  /** How it rides, while the line it runs is one that can be carved. */
  ride?: Ride;
  /** How it lies in the world, eased: the way its slit faces, and the way out of its back. */
  lie: { fwd: Vec3; up: Vec3 };
  seat?: string;
  /** How it goes, while it is under the water of a world that has a deep. */
  dive?: Diving;
  /** The warm slit of light, 0..1, brighter while it speaks. */
  slit: number;
  /** What the signal did this step: a pulse sent, the medium a carrier runs through. */
  signal: { pulse: boolean; carrier: Medium | null; held: number; last: boolean };
  /** Seconds in the present mode. */
  since: number;
}

/** What the player's hands ask for: the body's hands, and where the player looks, so a carrier goes to the ear it is held into. */
export interface Hands extends BodyHands {
  aim?: Vec3;
}

export const NO_HANDS: Hands = Object.freeze({ steer: 0, throttle: 0, leap: false, signal: false });
