import { bayPlans, LAMPS, onQuay, THINGS } from '../../sim/bay';
import { initPeople, LEAN, type PeopleState, stepPeople } from '../../sim/people';
import { initTended, stepTended, type Tended } from '../../sim/tend';
import { v3 } from '../../sim/world/space';
import { middleOf } from '../../sim/world/step';
import type { WorldState } from '../../sim/world/types';
import { TILT_AFTER, TILT_NOW } from './plan';
import { type MeridianScene, TORN } from './story';

/**
 * The thirty-one in the world's own time. They have no clock of the story's: what they see and hear is only what is
 * there. The Voyager's place and speed, its call when it reaches them, the torn blade while it falls, and the ring as it
 * stands up. Pure, as the story is.
 */
export interface Descendants {
  people: PeopleState;
  /** The lamps on the quay, that they put out and light as they pass. */
  tended: Tended;
}

const PLANS = bayPlans();
/** The crown, over the sea to the north. Once the drive has woken they all look to it. */
const CROWN = v3(0, 20, -1532);

/** As the Voyager first finds them, or after the ring has stood up. */
export const newDescendants = (risen = false): Descendants => ({ people: initPeople(PLANS, risen ? LEAN.attend : LEAN.rest), tended: initTended(LAMPS) });

export function stepDescendants({ people, tended }: Descendants, state: WorldState<MeridianScene>, dt: number): Descendants {
  const { scene: s, voyager: v, time } = state;
  const falling = state.free.get(TORN);
  const next = stepPeople(people, PLANS, {
    time,
    voyager: v.at,
    speed: Math.hypot(v.vel.x, v.vel.y, v.vel.z),
    call: state.call ? { at: state.call.at, since: state.call.born, held: false } : null,
    glass: falling ? middleOf(falling) : null,
    toward: state.story.act === 'crown' ? CROWN : null,
    act: 'quiet',
    rise: Math.min(1, Math.max(0, (s.tilt - TILT_NOW) / (TILT_AFTER - TILT_NOW))),
    ground: onQuay,
    posts: THINGS,
    eyes: state.shot ? [v.at, state.shot.position] : [v.at],
  }, dt);
  return { people: next, tended: next === people ? tended : stepTended(tended, LAMPS, next.beings, dt) };
}
