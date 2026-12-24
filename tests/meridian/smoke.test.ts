import { describe, expect, it } from 'vitest';
import { step, STEP } from '../../src/sim/world/step';
import { NO_HANDS } from '../../src/sim/world/voyager';
import { createMeridian, meridianState } from '../../src/worlds/meridian/world';

describe('meridian smoke', () => {
  it('builds, and with no hands on it the wind brings the Voyager in and sets it on the water', () => {
    const t0 = performance.now();
    const world = createMeridian();
    const state = meridianState(world);
    const t1 = performance.now();
    for (let i = 0; i < 120 * 60; i++) step(world, state, NO_HANDS, STEP);
    const t2 = performance.now();
    console.log('parts', world.plan.parts.length, 'ears', world.plan.ears.length, 'lines', world.plan.lines.length, 'build ms', (t1 - t0).toFixed(0), 'per sim second ms', ((t2 - t1) / 60).toFixed(1));
    console.log(state.voyager.mode, state.voyager.at, state.story.act, [...state.said]);
    expect(state.voyager.touch.medium).toBe('water');
    expect(state.story.act).toBe('shards');
  });
});
