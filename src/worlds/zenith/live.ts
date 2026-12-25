import { placeVoyager, release } from '../../sim/world/body';
import { capture, type WorldSave } from '../../sim/world/save';
import { add, v3 } from '../../sim/world/space';
import { createWorld, newState, type World } from '../../sim/world/step';
import { bareTop, buildZenith, LOT, STOP, type ZenithPlan } from './plan';
import { type ZenithScene, type ZenithState, zenithStory } from './story';

export type ZenithWorld = World<ZenithScene> & { plan: ZenithPlan };

/** World III to be played. */
export function createZenith(): ZenithWorld {
  const plan = buildZenith();
  return { ...createWorld(plan, zenithStory(plan)), plan };
}
export const zenithState = (world: ZenithWorld): ZenithState => newState(world);
export const saveZenith = (state: ZenithState, journey: number): WorldSave => capture(state, journey);

/** Puts a fresh state where a save left off: on the way in; over the crowd, their town having fallen; or by the stop, with the floor open. */
export function restoreZenith(world: ZenithWorld, save: WorldSave): ZenithState {
  const state = newState(world), { beats } = state.story, { plan } = world;
  for (const b of save.beats) beats.add(b);
  if (!beats.has('lot')) return state;
  state.gone.add(LOT);
  beats.add('gone');
  state.story.act = save.act === 'departed' ? 'after' : save.act;
  const by = save.latches.includes(STOP) ? bareTop : plan.terraces.cost.at;
  if (save.latches.includes(STOP)) {
    state.story = { ...state.story, act: 'after', since: 1000 };
    state.ears.get(STOP)!.latched = true;
    state.scene.after = 1;
  }
  placeVoyager(state.voyager, add(by, v3(0, 120, 0)), Math.PI);
  release(state.voyager, 30);
  return state;
}
