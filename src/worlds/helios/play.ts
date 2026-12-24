import { capture, type WorldSave } from '../../sim/world/save';
import { v3 } from '../../sim/world/space';
import { createWorld, newState, type World } from '../../sim/world/step';
import type { WorldState } from '../../sim/world/types';
import { buildHelios, type HeliosPlan, housing, OPEN, RAM, slid } from './plan';
import type { HeliosFiles } from './solids';
import { type HeliosScene, heliosStory, opens } from './story';

export type HeliosWorld = World<HeliosScene> & { plan: HeliosPlan };
export type HeliosState = WorldState<HeliosScene>;

export function createHelios(files: HeliosFiles): HeliosWorld {
  const plan = buildHelios(files);
  return createWorld(plan, heliosStory(plan)) as HeliosWorld;
}

export function heliosState(world: HeliosWorld): HeliosState {
  const state = newState(world);
  // The housings' legs stand as the jaws have not yet pulled them.
  state.gone.add('legs-out');
  for (let i = 0; i < world.plan.anvils.length; i++) state.angles.set(`ram-${i}`, slid.y(RAM));
  state.lulled.add('sun').add('free').add('warm');
  return state;
}

export const saveHelios = (state: HeliosState, journey: number): WorldSave => capture(state, journey);

/**
 * Puts a fresh state where a save left off: its plates just opening over the south lip with the forge at work; or by the
 * beat walk in the silence; or, once the jaws have pulled, rising in the sun's light over the open bowl.
 */
export function restoreHelios(world: HeliosWorld, save: WorldSave): HeliosState {
  const state = heliosState(world);
  if (save.act === 'start') return state;
  for (const b of save.beats) if (b !== 'departed') state.story.beats.add(b);
  state.story.beats.add('opens');
  state.story.act = 'visit';
  const s = state.scene;
  let at = world.plan.wings;
  if (save.latches.includes('beat')) {
    state.story = { ...state.story, act: 'silence', since: 100 };
    state.ears.get('beat')!.latched = true;
    Object.assign(s, { beat: Math.floor(s.beat) + 0.6, rate: 0, work: 0, stopped: -100 });
    state.said.add('listen').add('silence').add('cold');
    state.lulled.add('draught').add('seam');
    at = v3(0, 1030, -200);
  }
  if (save.latches.includes('jaws')) {
    state.story = { ...state.story, act: 'after', since: 1000 };
    state.story.beats.add('free').add('chose');
    state.ears.get('jaws')!.latched = true;
    Object.assign(s, { open: OPEN, light: 3 });
    state.angles.set('ballW', slid.x(-OPEN)).set('ballE', slid.x(OPEN)).set('armW', slid.x(-housing(OPEN))).set('armE', slid.x(housing(OPEN)));
    state.gone = new Set(['gap', 'beat', 'legs']);
    state.lulled.delete('sun');
    for (const id of ['jaws', 'day', 'chose']) state.said.add(id);
    // In the sun's own updraft, which takes the Voyager up into its light.
    at = v3(-300, 1080, -500);
  }
  state.voyager.at = at;
  opens(state);
  return state;
}
