import type { Vec3 } from '../../sim/world/space';
import { apply, dist, POSE0 } from '../../sim/world/space';
import type { Hands } from '../../sim/world/voyager';
import type { Mood } from '../../sim/shell';
import { momentOf, type Moment, type Toward } from '../../voyager/life';
import { QUAY } from './bay';
import { TOLD } from './story';
import type { MeridianState, MeridianWorld } from './world';

/** Seconds the hands must have asked for nothing before the Voyager shows more of itself than how it moves. */
const QUIET = 0.5;
/** How long it looks at an organ that answered, and is glad once the ring stands. */
const LOOKS = 3.2;
const GLAD = 9;
/** How near an organ, a falling blade and a body that lies still must be to touch it, metres. */
const NEAR = { ear: 220, blade: 1100, still: 45 };

/**
 * What World I gives the Voyager to feel. One thing at a time, each set off by something the player has just seen, and
 * none of it while the hands ask for something else: then it only gathers itself for a leap.
 */
export class Feels {
  moment: Moment | null = null;
  /** What it is about, where it is about a thing. */
  about: Vec3 | undefined;
  private quiet = 0;
  private answered: { at: Vec3; when: number } | undefined;

  constructor(private readonly world: MeridianWorld) {}

  /** After each step of the world, with the hands that drove it and the mood its shell is in. */
  step(state: MeridianState, hands: Hands, mood: Mood, dt: number): void {
    const { voyager: v, time } = state;
    // Calling to an organ is no other errand: it looks at what it calls to.
    const asked = Math.abs(hands.steer) > 0.1 || Math.abs(hands.throttle) > 0.1 || hands.leap;
    this.quiet = asked ? 0 : this.quiet + dt;
    let nearest = NEAR.ear;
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
    const [moment, about] = this.felt(state, mood);
    this.moment = moment;
    this.about = about;
  }

  private felt(state: MeridianState, mood: Mood): [Moment | null, Vec3?] {
    const { voyager: v, time, scene: s } = state;
    if (v.body.dip > 0) return ['brace'];
    if (this.quiet < QUIET || v.mode === 'adrift') return [null];
    // The blade the drive tore loose, until the sea has it.
    if (s.watching && s.fell && dist(s.fell, v.at) < NEAR.blade) return ['afraid', s.fell];
    if (s.restart !== undefined && !s.returned) {
      const since = 8 + time - s.restart - TOLD;
      if (since > 0 && since < GLAD && s.sent === undefined) return ['glad'];
    }
    // Among the dead, and by the people who lie looking up and do not stir.
    if (v.dive?.way === 'loose') return ['mourn'];
    const still = s.descendants.people.beings.find((b) => b.lie > 0.6 && Math.hypot(b.x - v.at.x, b.z - v.at.z, v.at.y - QUAY) < NEAR.still);
    if (still) return ['mourn', { x: still.x, y: QUAY, z: still.z }];
    if (state.heed) return ['look', state.heed.at];
    if (this.answered && time - this.answered.when < LOOKS) return ['look', this.answered.at];
    // What its shell feels by itself: a wall too near, and rest.
    return mood === 'afraid' || mood === 'resting' ? [momentOf({ mood, dip: 0 })] : [null];
  }
}

/** Which way a thing lies from the Voyager as its moments want it: 0 straight behind, positive to starboard. */
export function towardIt(state: MeridianState, about: Vec3): Toward {
  const { at, yaw } = state.voyager;
  const [x, y, z] = [about.x - at.x, about.y - at.y, about.z - at.z];
  const off = Math.atan2(-x, -z) - yaw + Math.PI;
  return { yaw: Math.atan2(Math.sin(off), Math.cos(off)), pitch: Math.min(1.1, Math.atan2(y, Math.hypot(x, z))) };
}
