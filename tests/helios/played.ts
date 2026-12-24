import { step, STEP } from '../../src/sim/world/step';
import type { Hands } from '../../src/sim/world/voyager';
import { createHelios, type HeliosState, type HeliosWorld } from '../../src/worlds/helios/play';
import { heliosFiles } from './files';

export const helios = (): HeliosWorld => createHelios(heliosFiles);

export interface Played {
  /** Every act the story went through, and when it came to it. */
  acts: { act: string; at: number }[];
  /** Places the Voyager went from one side of something solid to the other. */
  through: string[];
  said: string[];
}

/** Plays while `more` says so, keeping what the story did and anything no play may ever do. */
export function play(world: HeliosWorld, state: HeliosState, hands: (state: HeliosState) => Hands, more: (state: HeliosState) => boolean): Played {
  const told: Played = { acts: [{ act: state.story.act, at: state.time }], through: [], said: [] };
  while (more(state)) {
    const was = state.voyager.at;
    step(world, state, hands(state), STEP);
    const v = state.voyager;
    const here = `${state.time.toFixed(1)} s, ${v.run?.line ?? v.mode} at ${[v.at.x, v.at.y, v.at.z].map(Math.round).join()}`;
    if (!Number.isFinite(v.at.x + v.at.y + v.at.z) || v.at.y < -15) throw new Error(`lost: ${here}`);
    if (state.story.act !== told.acts.at(-1)!.act) told.acts.push({ act: state.story.act, at: state.time });
    if (state.words && told.said.at(-1) !== state.words.line.id) told.said.push(state.words.line.id);
    // While the story carries the Voyager out it goes where it is taken.
    if (v.mode === 'adrift') continue;
    const hit = world.frame.ray(was, v.at);
    if (hit && told.through.length < 5) told.through.push(`${here} through ${hit.part}`);
  }
  return told;
}
