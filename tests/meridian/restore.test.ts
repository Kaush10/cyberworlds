import { describe, expect, it } from 'vitest';
import { Pilot } from '../../src/worlds/meridian/pilot';
import { createMeridian, restoreMeridian, saveMeridian } from '../../src/worlds/meridian/world';
import { inOrder, play } from './played';

describe('World I, restored', () => {
  it('a save taken at the bays restores there, and the rest plays out from it', () => {
    const world = createMeridian();
    const state = restoreMeridian(world, { act: 'shards', beats: ['shards', 'descendants', 'drive-broke'], latches: [], journey: 0 }, 0);
    const pilot = new Pilot(world);
    pilot.jump('back to the landing');
    play(world, state, pilot, 600, (s) => s.story.act === 'bays' && pilot.name === 'set the key blade');
    expect(state.story.act).toBe('bays');
    const save = JSON.parse(JSON.stringify(saveMeridian(state, 0)));

    const again = createMeridian();
    const restored = restoreMeridian(again, save, 0);
    expect(restored.story.act).toBe('bays');
    expect([...restored.story.beats].sort()).toEqual([...state.story.beats].sort());
    const next = new Pilot(again);
    next.jump('to the west end');
    const acts = play(again, restored, next, 900);
    expect(restored.story.act).toBe('departed');
    expect(inOrder(acts)).toBe(true);
  }, 120_000);
});
