import { placeVoyager } from '../../sim/world/body';
import { along } from '../../sim/world/lines';
import { capture, type WorldSave } from '../../sim/world/save';
import { POSE0, scale } from '../../sim/world/space';
import { createWorld, newState, type World } from '../../sim/world/step';
import { buildZenith, LOT, type ZenithPlan } from './plan';
import { type ZenithScene, type ZenithState, zenithStory } from './story';

export type ZenithWorld = World<ZenithScene> & { plan: ZenithPlan };

/** World III to be played. */
export function createZenith(): ZenithWorld {
  const plan = buildZenith();
  return { ...createWorld(plan, zenithStory(plan)), plan };
}
export const zenithState = (world: ZenithWorld): ZenithState => newState(world);
export const saveZenith = (state: ZenithState, journey: number): WorldSave => capture(state, journey);

/** Puts a fresh state where a save left off: what is done is done, and a town half fallen has fallen. */
export function restoreZenith(world: ZenithWorld, save: WorldSave): ZenithState {
  const state = newState(world);
  for (const b of save.beats) state.story.beats.add(b);
  state.story.act = save.act;
  if (state.story.beats.has('lot')) state.gone.add(LOT);
  if (state.story.beats.has('city')) wakeOnRun(world, state, world.plan.firstRun, 60);
  return state;
}

/** Sets the Voyager going along a run, so many metres down it. */
export function wakeOnRun(world: ZenithWorld, state: ZenithState, line: string, s: number): void {
  const { at, dir } = along(world.lines.get(line)!, POSE0, s);
  placeVoyager(state.voyager, at, 'skim', Math.atan2(-dir.x, -dir.z));
  Object.assign(state.voyager.body, { vx: dir.x * 30, vy: dir.y * 30, vz: dir.z * 30 });
  state.voyager.vel = scale(dir, 30);
}
