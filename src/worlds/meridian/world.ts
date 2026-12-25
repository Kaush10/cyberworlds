import { newVoyager, placeVoyager, release } from '../../sim/world/body';
import { capture, type WorldSave } from '../../sim/world/save';
import { createWorld, newState, type World } from '../../sim/world/step';
import { v3 } from '../../sim/world/space';
import type { WorldState } from '../../sim/world/types';
import { buildMeridian, type MeridianPlan } from './plan';
import { afterRestart, meridianStory, TORN, type MeridianScene } from './story';

export type MeridianWorld = World<MeridianScene> & { plan: MeridianPlan };
export type MeridianState = WorldState<MeridianScene>;

export function createMeridian(): MeridianWorld {
  const plan = buildMeridian();
  return createWorld(plan, meridianStory(plan)) as MeridianWorld;
}

export const meridianState = (world: MeridianWorld): MeridianState => newState(world);

export const saveMeridian = (state: MeridianState, journey: number): WorldSave => capture(state, journey);

/**
 * Puts a fresh state where a save left off: the furthest beat decides the world and the place the Voyager wakes, with the
 * next thing to do before it. Anything half done is either done or not begun.
 */
export function restoreMeridian(world: MeridianWorld, save: WorldSave): MeridianState {
  const state = newState(world);
  const { plan } = world;
  const beats = new Set(save.beats);
  if (beats.has('departed')) {
    // The way back in from the sea, to the ring standing.
    afterRestart(plan, state);
    state.voyager = newVoyager(plan);
  } else if (beats.has('beam') || save.latches.includes('governor')) {
    afterRestart(plan, state);
    state.voyager.at = v3(560, 1500, 700);
    state.voyager.yaw = 0.42;
    release(state.voyager, 40);
  } else if (beats.has('drive-broke')) {
    for (const b of ['shards', 'drive-broke']) state.story.beats.add(b);
    state.story.act = 'crown';
    state.ears.get('drive')!.latched = true;
    state.gone.add(TORN);
    placeVoyager(state.voyager, v3(430, 1.65, -470), 0.35, 20);
  } else if (beats.has('shards')) {
    state.story.beats.add('shards');
    state.story.act = 'shards';
    placeVoyager(state.voyager, v3(640, 1.65, -640), 2.4, 20);
  }
  return state;
}
