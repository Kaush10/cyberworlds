import { bayPlans, gapAt, LAMPS, onBay, onQuay, THINGS } from '../../sim/bay';
import { type BeingPlan, initPeople, LEAN, type PeopleState, stepPeople } from '../../sim/people';
import { initTended, stepTended, type Tended } from '../../sim/tend';
import { v3, type Vec3 } from '../../sim/world/space';
import { middleOf } from '../../sim/world/step';
import type { WorldState } from '../../sim/world/types';
import { bayPoint, RIBS, ROUTE_RIB } from './bay';
import { TILT_AFTER, TILT_NOW } from './plan';
import type { MeridianScene } from './story';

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
/** The foot of the one rib that leads up. They know which it is. */
const RIB_FOOT = bayPoint(RIBS[ROUTE_RIB]!, 0, 20);
/** Once the ring stands, two that used to meet lie side by side in the empty gap by the landing, looking up at it. */
const LYING = PLANS.flatMap((p) => (p.day.some((t) => t.kind === 'meet') ? [p.id] : [])).slice(-4, -2);
const RETURNED: BeingPlan[] = PLANS.map((p) => {
  const i = LYING.indexOf(p.id);
  if (i < 0) return p;
  const u = gapAt(12) + 4 + i * 5;
  return { ...p, start: onBay(u, 12 + i), heading: Math.PI / 2 - u / 1000 + i * 0.3, day: [{ kind: 'lie', seconds: 1e9 }] };
});

/** As the Voyager first finds them; `risen` after the ring has stood up; `returned` when it comes back, years later. */
export function newDescendants(when: 'found' | 'risen' | 'returned' = 'found'): Descendants {
  const people = when === 'returned' ? initPeople(RETURNED) : initPeople(PLANS, when === 'risen' ? LEAN.attend : LEAN.rest);
  if (when === 'returned') for (const b of people.beings) if (LYING.includes(b.id)) Object.assign(b, { lie: 1, act: 'lying', lift: [1, 1, 1], tilt: LEAN.seat.tilt, want: LEAN.seat.tilt, goal: LEAN.seat.tilt, base: LEAN.seat.base, wantBase: LEAN.seat.base });
  return { people, tended: initTended(LAMPS) };
}

/** Whether they have turned their backs on what came, and gone down: most of them, for a few never do. */
export const haveTurned = ({ people }: Descendants): boolean => people.beings.filter((b) => b.mood === 'away' && b.base < 0.1).length > 0.6 * people.beings.length;

/** How near the Voyager they must be, how slow it, and how long they are worth the look once they turn away. */
const MET = { within: 60, pace: 14, turning: 22 };
/** Where those are that attend to the Voyager while it lingers by them, and how much they ask to be looked at. */
export function meeting({ people }: Descendants, v: WorldState['voyager']): { at: Vec3; pull: number } | undefined {
  const pull = 1 - Math.hypot(v.vel.x, v.vel.y, v.vel.z) / MET.pace;
  const those = pull > 0 ? people.beings.filter((b) => (b.mood === 'noticed' || (b.mood === 'away' && people.time - b.moodSince < MET.turning)) && Math.hypot(b.x - v.at.x, b.z - v.at.z) < MET.within) : [];
  if (!those.length) return undefined;
  const middle = (of: (b: (typeof those)[number]) => number) => those.reduce((sum, b) => sum + of(b), 0) / those.length;
  return { at: v3(middle((b) => b.x), 4, middle((b) => b.z)), pull };
}

export function stepDescendants({ people, tended }: Descendants, state: WorldState<MeridianScene>, dt: number): Descendants {
  const { scene: s, voyager: v, time } = state;
  const falling = s.watching ? state.free.get(s.watching) : undefined;
  const wave = state.waves.at(-1);
  // After the swell they show the way up, until the Voyager has gone it.
  const shows = s.driveLocked && s.restart === undefined && !state.story.beats.has('wound');
  const next = stepPeople(people, s.returned ? RETURNED : PLANS, {
    time,
    voyager: v.at,
    speed: Math.hypot(v.vel.x, v.vel.y, v.vel.z),
    call: wave && wave.medium !== 'void' ? { at: wave.carrier ? v.at : wave.origin, since: wave.born, held: wave.carrier && wave.ended === undefined } : null,
    glass: falling ? middleOf(falling) : null,
    toward: shows ? RIB_FOOT : null,
    act: 'quiet',
    rise: s.returned ? 0 : Math.min(1, Math.max(0, (s.tilt - TILT_NOW) / (TILT_AFTER - TILT_NOW))),
    ground: onQuay,
    posts: THINGS,
    eyes: state.shot ? [v.at, state.shot.position] : [v.at],
  }, dt);
  return { people: next, tended: next === people ? tended : stepTended(tended, LAMPS, next.beings, dt) };
}
