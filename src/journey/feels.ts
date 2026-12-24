import type { Mood } from '../sim/shell';
import { apply, dist, POSE0, type Vec3 } from '../sim/world/space';
import type { World } from '../sim/world/step';
import type { WorldState } from '../sim/world/types';
import type { Hands } from '../sim/world/voyager';
import { momentOf, type Moment, type Toward } from '../voyager/life';

/** A moment to show, and what it is about, where it is about a thing. */
export type Felt = readonly [Moment | null, Vec3?];

/** Seconds the hands must have asked for nothing before the Voyager shows more of itself than how it moves. */
const QUIET = 0.5;
/** How long it looks at an organ that answered, and how near that must be, metres. */
const LOOKS = 3.2;
const NEAR = 220;

/**
 * What the Voyager feels in any world. One thing at a time, each set off by something the player has just seen, and none
 * of it while the hands ask for something else: then it only gathers itself for a leap. What a world has of its own to
 * feel (`own`) comes before all the rest.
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
    const { voyager: v, time } = state;
    // Calling to an organ is no other errand: it looks at what it calls to.
    const asked = Math.abs(hands.steer) > 0.1 || Math.abs(hands.throttle) > 0.1 || hands.leap;
    this.quiet = asked ? 0 : this.quiet + dt;
    let nearest = NEAR;
    for (const e of state.events) {
      if (e.kind !== 'tap') continue;
      const ear = this.world.plan.ears.find((x) => x.id === e.ear)!;
      const at = apply(state.poses.get(ear.part) ?? POSE0, ear.at);
      const far = dist(at, v.at);
      if (far < nearest) {
        nearest = far;
        this.answered = { at, when: time };
      }
    }
    [this.moment, this.about] = this.felt(state, mood);
  }

  private felt(state: WorldState, mood: Mood): Felt {
    const { voyager: v, time } = state;
    if (v.body.dip > 0) return ['brace'];
    if (this.quiet < QUIET || v.mode === 'adrift') return [null];
    const own = this.own?.();
    if (own) return own;
    if (state.heed) return ['look', state.heed.at];
    if (this.answered && time - this.answered.when < LOOKS) return ['look', this.answered.at];
    // What its shell feels by itself: a wall too near, and rest.
    return mood === 'afraid' || mood === 'resting' ? [momentOf({ mood, dip: 0 })] : [null];
  }
}

/** Which way a thing lies from the Voyager as its moments want it: 0 straight behind, positive to starboard. */
export function towardIt(state: WorldState, about: Vec3): Toward {
  const { at, yaw } = state.voyager;
  const [x, y, z] = [about.x - at.x, about.y - at.y, about.z - at.z];
  const off = Math.atan2(-x, -z) - yaw + Math.PI;
  return { yaw: Math.atan2(Math.sin(off), Math.cos(off)), pitch: Math.min(1.1, Math.atan2(y, Math.hypot(x, z))) };
}
