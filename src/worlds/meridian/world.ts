import { capture, type WorldSave } from '../../sim/world/save';
import { createWorld, newState, type World } from '../../sim/world/step';
import { apply, v3 } from '../../sim/world/space';
import type { WorldState } from '../../sim/world/types';
import { buildMeridian, STATION_TOP, type SlatInfo } from './plan';
import { afterRestart, meridianStory, returnTo, TORN, type MeridianScene } from './story';

export type MeridianPlan = ReturnType<typeof buildMeridian>;
export type MeridianWorld = World<MeridianScene> & { plan: MeridianPlan };
export type MeridianState = WorldState<MeridianScene>;

export function createMeridian(): MeridianWorld {
  const plan = buildMeridian();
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
  const place = (x: number, y: number, z: number, mode: 'ground' | 'skim', part?: string) => {
    v.at = v3(x, y, z);
    v.mode = mode;
    v.vel = v3();
    if (part) v.on = { part, local: v3(x, y, z) };
    v.touch = mode === 'skim' ? { medium: 'water' } : { medium: 'structure', part: part! };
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
    place(70, 2001.6, -20, 'ground', 'ring');
  } else if (beats.has('seat') || beats.has('crown')) place(70, 2001.6, -20, 'ground', 'ring');
  else if (beats.has('wound') || beats.has('bays')) place(1370, STATION_TOP + 1.5, -20, 'ground', 'ring');
  else if (beats.has('foot-top')) place(1430, 111.5, -100, 'ground', 'foot-e');
  else if (beats.has('descendants') || beats.has('drive-broke')) place(1420, 3.5, -141, 'ground', 'foot-e');
  else if (beats.has('shards')) place(600, 0.6, -330, 'skim');
  if (beats.has('drive-broke')) {
    state.scene.driveLocked = true;
    state.gone.add(TORN);
  }
  // Places on the ring are written in its own space; put the Voyager where that point stands now.
  state.poses = world.frame.poses(state.angles, state.free, state.poses);
  const pose = v.on && state.poses.get(v.on.part);
  if (v.on && pose) v.at = apply(pose, v.on.local);
  for (const id of save.latches) {
    const ear = state.ears.get(id);
    if (ear) ear.latched = true;
  }
  return state;
}
