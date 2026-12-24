import { createWorld, newState, type World } from '../../sim/world/step';
import type { WorldState } from '../../sim/world/types';
import { type ArchivePlan, buildArchive } from './plan';
import { type ArchiveScene, archiveStory } from './story';
import type { WorldInfo } from './world';

export type ArchiveWorld = World<ArchiveScene> & { plan: ArchivePlan };
export type ArchiveState = WorldState<ArchiveScene>;

export function createArchive(info: WorldInfo, bin: ArrayBuffer): ArchiveWorld {
  const plan = buildArchive(info, bin);
  return createWorld(plan, archiveStory(plan)) as ArchiveWorld;
}

export function archiveState(world: ArchiveWorld): ArchiveState {
  const state = newState(world);
  // What the ending brings is not there yet.
  state.gone.add('arm-after').add('feet');
  return state;
}
