import { handsAtRest, speedOf } from '../voyager';
import { answers } from './signal';
import { clamp, wrap } from './space';
import type { WorldPlan, WorldState } from './types';
import type { Hands } from './voyager';

/** Over this many metres to go it flies; it comes down to a goal the nearer it is. */
const OVER = { far: 420, clear: 70, near: 40 };

/**
 * A player who has never been here: it knows the goal the screen names and what the keys do, and nothing else. It turns to
 * the goal, flies at it, goes over what is in its way, or under when over did not do, and speaks when it is close enough
 * to be answered.
 */
export function followGoal(plan: WorldPlan, state: WorldState): Hands {
  const { voyager: v, goal, time } = state;
  const hands = handsAtRest();
  if (!goal) return hands;
  // Once a second at most, as a thumb does it.
  if (answers(plan, state) && !v.signal.ear) return { ...hands, signal: time % 1 < 0.5 };
  const dx = goal.at.x - v.at.x, dz = goal.at.z - v.at.z, away = Math.hypot(dx, dz);
  const off = wrap(Math.atan2(-dx, -dz) - v.yaw);
  const want = goal.at.y + (away > OVER.far ? OVER.clear : 0);
  const { tries } = v.body;
  const stuck = tries % 2 === 1 || (away > OVER.near && v.since > 1 && speedOf(v.body) < 6 && Math.abs(off) < 0.4 && time > 3);
  return {
    ...hands,
    steer: clamp(-off * 2, -1, 1),
    throttle: Math.abs(off) > 1.2 ? 0 : away < OVER.near ? 0.3 : 1,
    rise: stuck || v.at.y < want - 8,
    sink: !stuck && (tries > 0 || (v.at.y > want + 12 && away < Math.max(OVER.far, (v.at.y - want) * 2))),
  };
}
