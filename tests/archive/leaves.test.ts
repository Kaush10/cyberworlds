import { expect, it } from 'vitest';
import { v3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import { NO_HANDS } from '../../src/sim/world/voyager';
import { FLOOD } from '../../src/worlds/archive/plan';
import { type ArchiveState, restoreArchive, saveArchive } from '../../src/worlds/archive/play';
import { archive, on, watch } from './watched';

const world = archive();
const run = (state: ArchiveState, seconds: number, hands = NO_HANDS) => {
  for (let t = 0; t < seconds; t += STEP) step(world, state, hands, STEP);
};

it('comes back to where a save left it: over the crest, with the city as it was', () => {
  const before = restoreArchive(world, { act: 'visit', beats: ['opens', 'wall', 'pump'], latches: [], journey: 0 });
  run(before, 3);
  expect(before.story.act).toBe('visit');
  expect(before.voyager.at.y).toBeGreaterThan(590);

  const save = { act: 'after', beats: ['opens', 'wall', 'pump', 'lamp', 'after', 'chose'], latches: ['breaker'], journey: 9 };
  const after = restoreArchive(world, save);
  run(after, 3);
  expect(after.scene.after).toBe(1);
  expect(after.scene.risen).toBe(FLOOD);
  expect(after.voyager.at.y).toBeGreaterThan(590 + FLOOD);
  expect(saveArchive(after, 9)).toEqual({ ...save, beats: [...save.beats, 'free'].sort() });
});

it('leaves by the lamp over the sea, along its light', () => {
  const state = restoreArchive(world, { act: 'after', beats: ['opens', 'wall'], latches: ['breaker'], journey: 0 });
  const up = on(world, 'arm-after', world.lines.get('arm-after')!.points.length * 6, 1);
  Object.assign(state.voyager, up.voyager);
  state.voyager.body.y += FLOOD;
  state.voyager.at = { ...state.voyager.at, y: state.voyager.at.y + FLOOD };
  const told = watch(world, state, () => ({ ...NO_HANDS, throttle: 1 }), (s) => s.time < 90 && s.story.act !== 'departed');
  expect(state.story.act).toBe('departed');
  // Out over the red sea, away from the city, and still going however long the next world takes.
  const { z } = state.voyager.at;
  run(state, 20);
  expect(state.voyager.at.z).toBeLessThan(z - 1000);
  expect(state.voyager.mode).toBe('adrift');
  expect(told.through).toEqual([]);
  expect(state.voyager.vel).not.toEqual(v3());
});
