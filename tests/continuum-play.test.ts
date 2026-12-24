import { expect, test } from 'vitest';
import { WORLDS } from '../src/journey/worlds';
import { capture } from '../src/sim/world/save';
import { step, STEP } from '../src/sim/world/step';
import { continuumPilot } from '../src/worlds/continuum/pilot';
import { sanctuary, sanctuaryState } from '../src/worlds/continuum/play';
import { BASIN } from '../src/worlds/continuum/weir';

test('skim below the weir, call from the sanctuary and fly the seven lights', () => {
  const world = sanctuary(WORLDS.map((w) => w.memory));
  const pilot = continuumPilot(world);
  const state = sanctuaryState(world);
  let low = 0, bank = 0, height = 0;
  for (let t = 0; t < 220 && state.story.act !== 'departed'; t += STEP) {
    step(world, state, pilot.hands(state, STEP));
    if (state.story.act === 'visit' && state.voyager.touch.medium === 'water') low = Math.min(state.voyager.at.y, low);
    if (state.story.act === 'after') {
      bank = Math.max(bank, Math.abs(state.scene.across));
      height = Math.max(height, state.scene.lift);
    }
  }
  expect(low).toBeCloseTo(BASIN + 1.65, 1);
  expect(state.story.act, JSON.stringify([pilot.log, state.voyager.at])).toBe('departed');
  expect(bank).toBeGreaterThan(10);
  expect(height).toBeGreaterThan(100);
  expect(state.said.has('light6')).toBe(true);
  const back = sanctuaryState(world, capture(state, 250));
  expect(back.story.act).toBe('after');
  expect(back.scene.run).toBe(0);
});
