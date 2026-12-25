import type { Mood } from '../sim/shell';
import { asksToMove } from '../sim/voyager';
import { earAt, earIndex } from '../sim/world/signal';
import type { Vec3 } from '../sim/world/space';
import type { World } from '../sim/world/step';
import type { WorldState } from '../sim/world/types';
import type { Hands } from '../sim/world/voyager';
import { momentOf, type Moment, type Toward } from '../voyager/life';

/** A moment to show, and what it is about, where it is about a thing. */
export type Felt = readonly [Moment | null, Vec3?];

/** Seconds the hands must have asked for nothing before the Voyager shows more of itself than how it moves. */
const QUIET = 0.5;
/** Seconds it looks at an organ that answered. */
const LOOKS = 3.2;

/**
 * What the Voyager feels in any world. One thing at a time, each set off by something the player has just seen, and none
 * of it while the hands ask for something else. What a world has of its own to feel (`own`) comes before all the rest.
 */
export class Feels {
  moment: Moment | null = null;
  about: Vec3 | undefined;
  private quiet = 0;
  private answered: { at: Vec3; when: number } | undefined;

  constructor(
    private readonly world: World<unknown>,
    private readonly own?: () => Felt | undefined,
  ) {}

  /** After each step of the world, with the hands that drove it and the mood its shell is in. */
  step(state: WorldState, hands: Hands, mood: Mood, dt: number): void {
    const { time } = state;
    this.quiet = asksToMove(hands) ? 0 : this.quiet + dt;
    for (const e of state.events) if (e.kind === 'answer') this.answered = { at: earAt(state, earIndex(this.world.plan).get(e.ear)!), when: time };
    [this.moment, this.about] = this.felt(state, mood);
  }

  private felt(state: WorldState, mood: Mood): Felt {
    const { voyager: v, time } = state;
    if (this.quiet < QUIET || v.mode === 'adrift') return [null];
    const own = this.own?.();
    if (own) return own;
    if (this.answered && time - this.answered.when < LOOKS) return ['look', this.answered.at];
    if (state.goal) return ['look', state.goal.at];
    // What its shell feels by itself: a wall too near, and rest.
    return mood === 'afraid' || mood === 'resting' ? [momentOf({ mood })] : [null];
  }
}

/** Which way a thing lies from the Voyager as its moments want it: 0 straight behind, positive to starboard. */
export function towardIt(state: WorldState, about: Vec3): Toward {
  const { at, yaw } = state.voyager;
  const [x, y, z] = [about.x - at.x, about.y - at.y, about.z - at.z];
  const off = Math.atan2(-x, -z) - yaw + Math.PI;
  return { yaw: Math.atan2(Math.sin(off), Math.cos(off)), pitch: Math.min(1.1, Math.atan2(y, Math.hypot(x, z))) };
}
