import { placeVoyager } from '../../sim/world/body';
import { capture, type WorldSave } from '../../sim/world/save';
import { createWorld, newState, type World } from '../../sim/world/step';
import type { WorldState } from '../../sim/world/types';
import { buildMountain, lifted, MOUNTAIN, type MountainPlan, RISE } from './plan';
import type { Rock } from './rock';
import { type MountainScene, mountainStory } from './story';

export type MountainWorld = World<MountainScene> & { plan: MountainPlan };
export type MountainState = WorldState<MountainScene>;

export function createMountain(rock: Rock): MountainWorld {
  const plan = buildMountain(rock);
  return createWorld(plan, mountainStory(plan)) as MountainWorld;
}

export const mountainState = (world: MountainWorld): MountainState => newState(world);

export const saveMountain = (state: MountainState, journey: number): WorldSave => capture(state, journey);

/** Puts a fresh state where a save left off: on the salt by the west lip, the mountain where it stood or where the drums left it. */
export function restoreMountain(world: MountainWorld, save: WorldSave): MountainState {
  const state = mountainState(world);
  if (save.act === 'start') return state;
  for (const b of save.beats) if (b !== 'departed') state.story.beats.add(b);
  state.story = { ...state.story, act: 'visit', since: 0 };
  state.story.beats.add('landed');
  if (save.latches.includes('crown')) {
    state.story = { ...state.story, act: 'after', since: 1000 };
    state.story.beats.add('free');
    state.ears.get('crown')!.latched = true;
    const s = state.scene;
    Object.assign(s, { drop: -RISE, after: 1, pull: 0.08, flow: s.flow.map(() => 0.08) });
    state.angles.set(MOUNTAIN, lifted(RISE));
  }
  const { to, from } = world.plan.comes;
  placeVoyager(state.voyager, { ...to, y: 0.4 }, 'skim', Math.atan2(-(to.x - from.x), -(to.z - from.z)));
  return state;
}
