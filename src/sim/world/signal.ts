import { apply, dist, POSE0, type Vec3 } from './space';
import type { Ear, EarState, Story, WorldPlan, WorldState } from './types';
import type { Hands } from './voyager';

/**
 * One key. A press sends a soft ring out from the Voyager. What the journey asks for next answers it from a good way off,
 * and then does its work by itself: there is nothing to hold, and nowhere to stand still.
 */

/** Metres from which an organ answers, unless it says otherwise. */
export const REACH = 150;
/** Seconds between two presses that count: however fast the key is struck, the world hears it no faster. */
export const RESTS = 0.6;

export const earState = (): EarState => ({ lit: -Infinity, held: 0, latched: false, hearing: false });
export const earAt = (state: Pick<WorldState, 'poses'>, ear: Ear): Vec3 => apply(state.poses.get(ear.part) ?? POSE0, ear.at);

const indexes = new WeakMap<WorldPlan, Map<string, Ear>>();
export function earIndex(plan: WorldPlan): Map<string, Ear> {
  let m = indexes.get(plan);
  if (!m) indexes.set(plan, (m = new Map(plan.ears.map((e) => [e.id, e]))));
  return m;
}

/** The organ that would answer a press now. */
export function answers(plan: WorldPlan, state: WorldState): Ear | undefined {
  const ear = state.goal?.ear === undefined ? undefined : earIndex(plan).get(state.goal.ear);
  return ear && state.voyager.mode !== 'adrift' && dist(state.voyager.at, earAt(state, ear)) <= (ear.reach ?? REACH) ? ear : undefined;
}

export function stepSignal(plan: WorldPlan, state: WorldState, hands: Hands, story: Story<unknown>, dt: number): void {
  const { voyager: v, time } = state;
  const { signal } = v;
  signal.pulse = hands.signal && !signal.last && time - (state.call?.born ?? -RESTS) >= RESTS;
  signal.last = hands.signal;
  if (signal.pulse) {
    state.call = { at: { ...v.at }, born: time };
    const ear = answers(plan, state);
    state.events.push({ kind: 'signal' });
    if (ear && !signal.ear) {
      signal.ear = ear.id;
      state.ears.get(ear.id)!.lit = time;
      state.events.push({ kind: 'answer', ear: ear.id });
    }
  }

  // What has answered works on until it is done, wherever the Voyager goes.
  for (const es of state.ears.values()) es.hearing = false;
  const ear = signal.ear === undefined ? undefined : earIndex(plan).get(signal.ear)!;
  if (ear) {
    const es = state.ears.get(ear.id)!;
    if (es.latched || state.gone.has(ear.part) || story.deaf?.(state, ear.id)) delete signal.ear;
    else {
      es.hearing = true;
      es.lit = time;
      es.held += dt;
      state.events.push({ kind: 'heard', ear: ear.id });
      if (ear.latchSeconds !== undefined && es.held >= ear.latchSeconds) {
        es.latched = true;
        state.events.push({ kind: 'latched', ear: ear.id });
      }
    }
  }
  v.slit = signal.pulse || ear ? 1 : Math.max(0.35, v.slit - dt * 1.2);
}
