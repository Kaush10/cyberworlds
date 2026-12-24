import { createWorld, newState, type World } from '../../sim/world/step';
import type { WorldState } from '../../sim/world/types';
import { type ArchivePlan, buildArchive } from './plan';
import { type ArchiveScene, archiveStory } from './story';
import type { ArchiveFiles } from './solids';

export type ArchiveWorld = World<ArchiveScene> & { plan: ArchivePlan };
export type ArchiveState = WorldState<ArchiveScene>;

export function createArchive(files: ArchiveFiles): ArchiveWorld {
  const plan = buildArchive(files);
  return createWorld(plan, archiveStory(plan)) as ArchiveWorld;
}

export function archiveState(world: ArchiveWorld): ArchiveState {
  const state = newState(world);
  // What the ending brings is not there yet.
  state.gone.add('arm-after').add('feet');
  return state;
}
