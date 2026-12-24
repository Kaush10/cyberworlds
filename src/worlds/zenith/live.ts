import { placeVoyager } from '../../sim/world/body';
import { along } from '../../sim/world/lines';
import { capture, type WorldSave } from '../../sim/world/save';
import { add, POSE0, scale, v3 } from '../../sim/world/space';
import { createWorld, newState, type World } from '../../sim/world/step';
import { buildZenith, LOT, STOP, type ZenithPlan } from './plan';
import { type ZenithScene, type ZenithState, zenithStory } from './story';

export type ZenithWorld = World<ZenithScene> & { plan: ZenithPlan };

/** World III to be played. */
export function createZenith(): ZenithWorld {
  const plan = buildZenith();
  return { ...createWorld(plan, zenithStory(plan)), plan };
}
export const zenithState = (world: ZenithWorld): ZenithState => newState(world);
export const saveZenith = (state: ZenithState, journey: number): WorldSave => capture(state, journey);

/** Puts a fresh state where a save left off: on the first run; with the crowd, a town half fallen having fallen; or before the stop, with the floor open. */
export function restoreZenith(world: ZenithWorld, save: WorldSave): ZenithState {
  const state = newState(world), { beats } = state.story, { plan } = world;
  for (const b of save.beats) beats.add(b);
  if (beats.has('lot')) state.gone.add(LOT), beats.add('gone');
  if (!beats.has('city')) return state;
  state.story.act = save.act === 'departed' ? 'after' : save.act;
  if (save.latches.includes(STOP)) {
    state.story = { ...state.story, act: 'after', since: 1000 };
    state.ears.get(STOP)!.latched = true;
    Object.assign(state.scene, { after: 1, looked: 'after' });
    const { points } = world.lines.get('stump')!;
    placeVoyager(state.voyager, points[points.length - 1]!, 'skim', Math.PI / 2);
  } else if (beats.has('gone')) placeVoyager(state.voyager, add(plan.terraces.cost.at, v3(0, 2, 0)), 'skim', Math.PI);
  else wakeOnRun(world, state, plan.firstRun, 60);
  return state;
}

/** Sets the Voyager going along a run, so many metres down it. */
export function wakeOnRun(world: ZenithWorld, state: ZenithState, line: string, s: number): void {
  const { at, dir } = along(world.lines.get(line)!, POSE0, s);
  placeVoyager(state.voyager, at, 'skim', Math.atan2(-dir.x, -dir.z));
  Object.assign(state.voyager.body, { vx: dir.x * 30, vy: dir.y * 30, vz: dir.z * 30 });
  state.voyager.vel = scale(dir, 30);
}
