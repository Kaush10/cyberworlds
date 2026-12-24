import { step, STEP } from '../../src/sim/world/step';
import type { Hands, VoyagerState } from '../../src/sim/world/voyager';
import type { Pilot } from '../../src/worlds/meridian/pilot';
import { ACTS } from '../../src/worlds/meridian/story';
import type { MeridianState, MeridianWorld } from '../../src/worlds/meridian/world';

/** Lower than the sea lets a body go, when it is not down among the dead. */
export const under = ({ mode, at }: VoyagerState): boolean => mode !== 'dive' && at.y < -15;

/** Plays with the pilot's hands only, watching the rules a play must keep, until it leaves or runs out of time. */
export function play(world: MeridianWorld, state: MeridianState, pilot: Pilot, limit: number, until = (s: MeridianState) => s.story.act === 'departed', watch?: (hands: Hands) => void) {
  const acts: string[] = [state.story.act];
  while (state.time < limit && !until(state)) {
    const hands = pilot.hands(state, STEP);
    step(world, state, hands, STEP);
    watch?.(hands);
    const v = state.voyager;
    if (!Number.isFinite(v.at.x + v.at.y + v.at.z)) throw new Error(`lost at ${state.time.toFixed(1)}s in ${pilot.name}`);
    if (under(v)) throw new Error(`under the world at ${state.time.toFixed(1)}s in ${pilot.name}`);
    if (acts[acts.length - 1] !== state.story.act) acts.push(state.story.act);
  }
  return acts;
}

export const inOrder = (acts: string[]) => acts.every((a, i) => i === 0 || ACTS.indexOf(a as never) >= ACTS.indexOf(acts[i - 1] as never));
