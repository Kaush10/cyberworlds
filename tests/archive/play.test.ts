import { expect, it } from 'vitest';
import { STEP } from '../../src/sim/world/step';
import { FLOOD } from '../../src/worlds/archive/plan';
import { archivePilot } from '../../src/worlds/archive/pilot';
import { archiveState } from '../../src/worlds/archive/play';
import { strikes } from '../../src/worlds/archive/swell';
import { archive, watch } from './watched';

it('the visit plays from the red sea to the lamp over it with nothing but hands', () => {
  const world = archive();
  const state = archiveState(world);
  const pilot = archivePilot();
  let crossed: { sinceStrike: number } | undefined;
  const told = watch(world, state, (s) => pilot.hands(s, STEP), (s) => {
    // Whole as each crest strikes the back: a great wave goes up under the player as the city opens.
    if (!crossed && s.voyager.at.z > -20) crossed = { sinceStrike: (strikes(-94, s.scene.clock) % 1) * 14.54 };
    return s.time < 420 && pilot.name !== 'done';
  });
  console.log(pilot.log.map((l) => `${l.at.toFixed(0)} ${l.phase}`).join(' > '), told, crossed);
  expect(pilot.name).toBe('done');
  expect([...state.said]).toEqual(['wall', 'pump', 'cells', 'lamp', 'after', 'chose', 'cross']);
  expect(state.story.act).toBe('departed');
  expect(state.scene.after).toBe(1);
  expect(state.scene.risen).toBe(FLOOD);
  expect(crossed!.sinceStrike).toBeGreaterThan(0.5);
  expect(crossed!.sinceStrike).toBeLessThan(5);
  expect(told.through).toEqual([]);
  expect(told.clear).toBeGreaterThan(0.6);
  expect(told.kick).toBeLessThan(100);
});
