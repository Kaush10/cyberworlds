import { placeVoyager } from '../../sim/world/body';
import { capture, type WorldSave } from '../../sim/world/save';
import { createWorld, newState, type World } from '../../sim/world/step';
import { apply, v3 } from '../../sim/world/space';
import type { WorldState } from '../../sim/world/types';
import { bayPoint, LANDING_X, QUAY, uOfX } from './bay';
import type { Standing } from './harbour';
import { LANDING } from './house';
import { buildMeridian, LANDING_LAKE, overLake, type SlatInfo } from './plan';
import { afterRestart, meridianStory, returnTo, TORN, type MeridianScene } from './story';

export type MeridianPlan = ReturnType<typeof buildMeridian>;
export type MeridianWorld = World<MeridianScene> & { plan: MeridianPlan };
export type MeridianState = WorldState<MeridianScene>;

/** World I, with what stands on its quay as `harbour.json` lists it. */
export function createMeridian(standing: readonly Standing[] = []): MeridianWorld {
  const plan = buildMeridian(standing);
  return createWorld(plan, meridianStory(plan)) as MeridianWorld;
}

export const meridianState = (world: MeridianWorld): MeridianState => newState(world);

/** Seconds in a journey year, for the return: one real year of play is far too long, so a crossing counts as months. */
export const YEAR = 365 * 24 * 3600;

export const saveMeridian = (state: MeridianState, journey: number): WorldSave => capture(state, journey);

/**
 * Puts a fresh state where a save left off: the furthest beat decides the world and the place the Voyager wakes.
 * Only the act, beats and latches are kept, so anything half done is either done or not begun.
 */
export function restoreMeridian(world: MeridianWorld, save: WorldSave, journeyNow: number): MeridianState {
  const state = newState(world);
  const plan = world.plan as MeridianPlan & { slats: SlatInfo[] };
  const beats = new Set(save.beats);
  const v = state.voyager;
  const place = (x: number, y: number, z: number, part?: string) => {
    state.poses = world.frame.poses(state.angles, state.free, state.poses);
    const local = v3(x, y, z);
    const at = part ? apply(state.poses.get(part)!, local) : local;
    placeVoyager(v, at, 'skim');
  };
  if (beats.has('departed')) {
    returnTo(plan, state, Math.floor(Math.max(0, journeyNow - save.journey) / YEAR));
    return state;
  }
  for (const b of beats) state.story.beats.add(b);
  state.story.act = save.act;
  if (beats.has('beam') || save.latches.includes('governor')) {
    afterRestart(plan, state);
    state.story.act = 'after';
    state.poses = world.frame.poses(state.angles, state.free, state.poses);
    place(LANDING.x, LANDING.y, LANDING.z, 'governor');
  } else if (beats.has('seat') || beats.has('crown')) place(LANDING.x, LANDING.y, LANDING.z, 'governor');
  else if (beats.has('wound') || beats.has('bays')) {
    const at = overLake(LANDING_LAKE, 1370, 7);
    place(at.x, at.y, at.z, 'ring');
  } else if (beats.has('descendants') || beats.has('drive-broke')) {
    const at = bayPoint(uOfX(LANDING_X) + 18, 30, QUAY + 1.5);
    place(at.x, at.y, at.z);
  } else if (beats.has('shards')) place(270, 1.5, -500);
  if (beats.has('drive-broke')) {
    state.scene.driveLocked = true;
    state.gone.add(TORN);
  }
  for (const id of save.latches) {
    const ear = state.ears.get(id);
    if (ear) ear.latched = true;
  }
  return state;
}
