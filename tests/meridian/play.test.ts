import { describe, expect, it } from 'vitest';
import { step, STEP } from '../../src/sim/world/step';
import { Pilot } from '../../src/worlds/meridian/pilot';
import { ACTS } from '../../src/worlds/meridian/story';
import { createMeridian, meridianState, restoreMeridian, saveMeridian, type MeridianState, type MeridianWorld } from '../../src/worlds/meridian/world';

/** Every line a first visit can say; the two return lines belong to a later visit. */
const FIRST_VISIT = ['instructions', 'first-sight', 'shards', 'descendants', 'hulls', 'slat-falls', 'lit-lamps', 'keeper', 'bays', 'seat', 'twenty-three', 'beam', 'view-back', 'departing'];

/** Plays with the pilot's hands only, watching the rules a play must keep, until it leaves or runs out of time. */
function play(world: MeridianWorld, state: MeridianState, pilot: Pilot, limit: number, until = (s: MeridianState) => s.story.act === 'departed') {
  const acts: string[] = [state.story.act];
  while (state.time < limit && !until(state)) {
    step(world, state, pilot.hands(state, STEP), STEP);
    const v = state.voyager;
    if (!Number.isFinite(v.at.x + v.at.y + v.at.z)) throw new Error(`lost at ${state.time.toFixed(1)}s in ${pilot.name}`);
    if (v.at.y < -15) throw new Error(`under the world at ${state.time.toFixed(1)}s in ${pilot.name}`);
    if (acts[acts.length - 1] !== state.story.act) acts.push(state.story.act);
  }
  return acts;
}

const inOrder = (acts: string[]) => acts.every((a, i) => i === 0 || ACTS.indexOf(a as never) >= ACTS.indexOf(acts[i - 1] as never));

describe('World I, played', () => {
  it('a pilot plays from the first second to departure with inputs alone', () => {
    const world = createMeridian();
    const state = meridianState(world);
    const pilot = new Pilot(world);
    const acts = play(world, state, pilot, 1300);
    const said = [...state.said];
    console.log(`departed at ${state.time.toFixed(0)}s`, acts.join(' > '));
    console.log(pilot.log.map((l) => `${l.at.toFixed(0)} ${l.phase}`).join(' | '));
    expect(state.story.act).toBe('departed');
    expect(inOrder(acts)).toBe(true);
    expect(FIRST_VISIT.filter((w) => !said.includes(w))).toEqual([]);
    expect(said.indexOf('twenty-three')).toBeLessThan(said.indexOf('beam'));
    expect(state.scene.lampsLit).toBe(23);
  }, 120_000);

  it('a save taken at the bays restores there, and the rest plays out from it', () => {
    const world = createMeridian();
    const state = restoreMeridian(world, { act: 'shards', beats: ['shards', 'descendants', 'drive-broke'], latches: [], journey: 0 }, 0);
    const pilot = new Pilot(world);
    pilot.jump('back to the shards');
    play(world, state, pilot, 600, (s) => s.story.act === 'bays' && pilot.name.startsWith('set row'));
    expect(state.story.act).toBe('bays');
    const save = JSON.parse(JSON.stringify(saveMeridian(state, 0)));

    const again = createMeridian();
    const restored = restoreMeridian(again, save, 0);
    expect(restored.story.act).toBe('bays');
    expect([...restored.story.beats].sort()).toEqual([...state.story.beats].sort());
    const next = new Pilot(again);
    next.jump('set row 720');
    const acts = play(again, restored, next, 900);
    expect(restored.story.act).toBe('departed');
    expect(inOrder(acts)).toBe(true);
  }, 120_000);
});
