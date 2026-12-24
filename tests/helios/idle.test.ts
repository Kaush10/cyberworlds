import { expect, test } from 'vitest';
import { NO_HANDS } from '../../src/sim/world/voyager';
import { heliosState } from '../../src/worlds/helios/play';
import { helios, play } from './played';

test('a player who does nothing is carried down onto the pier, along it with the hammers, up the seam and set down among the keepers of the beat', () => {
  const world = helios();
  const state = heliosState(world);
  const lines = new Set<string>();
  const told = play(world, state, () => NO_HANDS, (s) => {
    if (s.voyager.run) lines.add(s.voyager.run.line);
    return !s.inside.has('walk') && s.time < 130;
  });
  expect(told.through).toEqual([]);
  expect(lines).toContain('pier');
  expect(state.inside.has('walk')).toBe(true);
  expect(state.time).toBeLessThan(115);
  // Left there, it stays: the walk is narrow, and over the light.
  play(world, state, () => NO_HANDS, (s) => s.time < 125);
  expect(state.voyager.mode).toBe('skim');
  expect(state.voyager.at.y).toBeGreaterThan(1000);
});
