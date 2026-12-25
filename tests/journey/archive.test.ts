import { expect, it } from 'vitest';
import { followGoal } from '../../src/sim/world/pilot';
import { step, STEP } from '../../src/sim/world/step';
import { type Hands, NO_HANDS } from '../../src/sim/world/voyager';
import { playsToItsEnd } from './played';
import { PLAYED } from './worlds';

playsToItsEnd('archive', ['Start the flood pump', 'Call to the great lamp', 'Pull the breaker', 'Fly to the lamp over the sea']);

it('shows whoever pulled the breaker what it did, though their hands are still full, and gives the eye back when they push', () => {
  const { world, begin } = PLAYED.archive!();
  const state = begin();
  const go = (seconds: number, hands: Hands) => {
    for (let t = 0; t < seconds; t += STEP) step(world, state, hands, STEP);
  };
  while (state.story.act !== 'after' && state.time < 200) step(world, state, followGoal(world.plan, state), STEP);
  expect(state.story.act).toBe('after');
  go(0.8, { ...NO_HANDS, throttle: 1, signal: true });
  go(3, NO_HANDS);
  expect(state.shot).toBeDefined();
  go(0.2, { ...NO_HANDS, throttle: 1 });
  expect(state.shot).toBeUndefined();
});
