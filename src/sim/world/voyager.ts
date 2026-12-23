import type { Medium, PartId } from './types';
import type { Vec3 } from './space';

/**
 * The seam between the world and whatever moves the Voyager. The world reads only this; a mover writes it.
 * `mover.ts` is a plain one so the world can be played now; the movement work replaces it behind this type.
 */

export type Mode = 'seed' | 'skim' | 'air' | 'ground' | 'run' | 'seat';

export interface Touch {
  medium: Medium;
  part?: PartId;
}

export interface VoyagerState {
  at: Vec3;
  vel: Vec3;
  /** Heading, radians about y; 0 faces north (-z), positive turns toward west... no: positive turns left, toward west. */
  yaw: number;
  mode: Mode;
  /** Plates closed round the core in the air: it drops. */
  folded: boolean;
  /** Carried by a part: its place in that part's space. */
  on?: { part: PartId; local: Vec3 };
  run?: { line: string; s: number; dir: 1 | -1; speed: number };
  seat?: string;
  touch: Touch;
  /** 0 a closed seed .. 1 wings full open. For the picture. */
  plates: number;
  /** The warm slit of light, 0..1, brighter while it speaks. */
  slit: number;
  /** Seconds since it last left a line, so it does not snap straight back. */
  offLine: number;
  /** Seconds in the present mode. */
  since: number;
}

/** What the player's hands ask for this instant. The only input the world takes. */
export interface Hands {
  /** x: -1 left .. 1 right. y: -1 back .. 1 forward (in the air: forward dives). */
  stick: { x: number; y: number };
  /** Leap off water, a surface or a line; in the air, held: fold and drop. */
  jump: boolean;
  /** Tap for a pulse, hold for a carrier. */
  signal: boolean;
  /** Where the player looks, a unit vector in the world. A carrier goes to the ear it is held into. */
  aim?: Vec3;
}

export const NO_HANDS: Hands = Object.freeze({ stick: Object.freeze({ x: 0, y: 0 }), jump: false, signal: false }) as Hands;
