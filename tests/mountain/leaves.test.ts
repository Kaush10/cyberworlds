import { expect, it } from 'vitest';
import { step, STEP } from '../../src/sim/world/step';
import { NO_HANDS } from '../../src/sim/world/voyager';
import { type MountainState, restoreMountain, saveMountain } from '../../src/worlds/mountain/live';
import { LANE, RISE } from '../../src/worlds/mountain/plan';
import { mountain, watch } from './watched';

const world = mountain();
const run = (state: MountainState, seconds: number) => {
  for (let t = 0; t < seconds; t += STEP) step(world, state, NO_HANDS, STEP);
};

it('comes back to where a save left it: on the salt by the first climb, the mountain where it stood or lifted', () => {
  const before = restoreMountain(world, { act: 'visit', beats: ['woke', 'seen', 'landed', 'under', 'sluice'], latches: [], journey: 0 });
  run(before, 3);
  expect(before.story.act).toBe('visit');
  expect(before.scene.drop).toBeGreaterThanOrEqual(0);
  expect(before.voyager.at.y).toBeLessThan(5);

  const save = { act: 'after', beats: ['woke', 'seen', 'landed', 'under', 'sluice', 'up', 'dry', 'through', 'chose'], latches: ['crown'], journey: 4 };
  const after = restoreMountain(world, save);
  run(after, 3);
  expect(after.story.act).toBe('after');
  expect(after.scene.drop).toBe(-RISE);
  expect(after.scene.after).toBe(1);
  expect(saveMountain(after, 4)).toEqual({ ...save, beats: [...save.beats, 'free'].sort() });
});

it('leaves along the light, out of the east mouth and on over the salt', () => {
  const state = restoreMountain(world, { act: 'after', beats: ['landed'], latches: ['crown'], journey: 0 });
  Object.assign(state.voyager.body, { x: -1200, y: LANE.y, z: LANE.z, vx: 0, vy: 0, vz: 0 });
  state.voyager.at = { x: -1200, y: LANE.y, z: LANE.z };
  const told = watch(world, state, () => NO_HANDS, (s) => s.time < 60 && s.story.act !== 'departed');
  expect(state.story.act).toBe('departed');
  expect(state.voyager.at.x).toBeGreaterThan(-1200);
  const { x } = state.voyager.at;
  run(state, 20);
  // On east at its full pace, however long the next world takes.
  expect(state.voyager.at.x).toBeGreaterThan(x + 2000);
  expect(state.voyager.mode).toBe('adrift');
  expect(told.through).toEqual([]);
});
