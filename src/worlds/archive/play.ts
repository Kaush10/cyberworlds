import { release } from '../../sim/world/body';
import { capture, type WorldSave } from '../../sim/world/save';
import { add, v3 } from '../../sim/world/space';
import { createWorld, newState, type World } from '../../sim/world/step';
import type { WorldState } from '../../sim/world/types';
import { type ArchivePlan, buildArchive, CITY, FLOOD, RISEN } from './plan';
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

export const saveArchive = (state: ArchiveState, journey: number): WorldSave => capture(state, journey);

/** Over the crest of the machine, where the city first shows. */
const CREST = v3(-108, 641, -330);

/** Puts a fresh state where a save left off: over the crest, and the city under it as it was or as the ending left it. */
export function restoreArchive(world: ArchiveWorld, save: WorldSave): ArchiveState {
  const state = archiveState(world);
  if (save.act === 'start') return state;
  for (const b of save.beats) if (b !== 'departed') state.story.beats.add(b);
  state.story.act = 'visit';
  if (save.latches.includes('breaker')) {
    state.story = { ...state.story, act: 'after', since: 1000 };
    state.ears.get('breaker')!.latched = true;
    state.scene.after = 1;
    state.scene.risen = FLOOD;
    state.angles.set(CITY, RISEN);
    state.gone = new Set(['arm']);
  }
  if (save.beats.includes('pump')) state.voyager.at = add(CREST, v3(0, state.scene.risen, 0));
  release(state.voyager, 40);
  return state;
}
