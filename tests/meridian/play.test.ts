import { describe, expect, it } from 'vitest';
import { Pilot } from '../../src/worlds/meridian/pilot';
import { createMeridian, meridianState } from '../../src/worlds/meridian/world';
import { play } from './played';

/** Every line a first visit can say; the two return lines belong to a later visit. */
const FIRST_VISIT = ['instructions', 'first-sight', 'shards', 'descendants', 'hulls', 'slat-falls', 'lit-lamps', 'keeper', 'bays', 'seat', 'twenty-three', 'beam', 'view-back', 'departing'];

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
    expect(acts).toEqual(['start', 'arrival', 'shards', 'foot', 'bays', 'crown', 'restart', 'after', 'departed']);
    expect(FIRST_VISIT.filter((w) => !said.includes(w))).toEqual([]);
    expect(said.indexOf('twenty-three')).toBeLessThan(said.indexOf('beam'));
    expect(state.scene.lampsLit).toBe(23);
  }, 120_000);
});
