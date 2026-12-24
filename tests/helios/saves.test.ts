import { expect, test } from 'vitest';
import { step, STEP } from '../../src/sim/world/step';
import { NO_HANDS } from '../../src/sim/world/voyager';
import { heliosState, restoreHelios, saveHelios } from '../../src/worlds/helios/play';
import { helios, play } from './played';

test('a save from the start begins again from the haze', () => {
  const world = helios();
  const state = restoreHelios(world, saveHelios(heliosState(world), 0));
  step(world, state, NO_HANDS, STEP);
  expect(state.story.act).toBe('start');
  expect(state.voyager.mode).toBe('adrift');
});

test('a save made in the silence comes back to a cold forge, with the jaws to be set to work', () => {
  const world = helios();
  const state = restoreHelios(world, { act: 'silence', beats: ['opens', 'listening'], latches: ['beat'], journey: 60 });
  step(world, state, NO_HANDS, STEP);
  expect(state.story.act).toBe('silence');
  expect(state.scene.rate).toBe(0);
  expect(state.scene.work).toBe(0);
  expect(state.lulled.has('free')).toBe(false);
  expect(state.voyager.mode).not.toBe('adrift');
});

test('a save made after the jaws comes back in daylight, and the light takes whoever does nothing', () => {
  const world = helios();
  const state = restoreHelios(world, { act: 'departed', beats: ['chose', 'departed', 'free', 'opens'], latches: ['beat', 'jaws'], journey: 300 });
  expect(state.story.act).toBe('after');
  expect(state.scene.open).toBe(850);
  expect(state.gone.has('gap')).toBe(true);
  const told = play(world, state, () => NO_HANDS, (s) => s.story.act !== 'departed' && s.time < 60);
  expect(told.through).toEqual([]);
  expect(state.story.act).toBe('departed');
});
