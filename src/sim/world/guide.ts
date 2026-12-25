import type { Vec3 } from './space';

/** The one next thing in a world: what to do, in a few plain words, and where. The compass and the beacon both show it. */
export interface Goal {
  id: string;
  /** Said to the player: a verb and a thing. */
  label: string;
  at: Vec3;
  /** The organ to speak to there. Without one it is a place to fly to. */
  ear?: string;
}
