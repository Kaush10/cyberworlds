import { expect, it } from 'vitest';
import { STEP } from '../../src/sim/world/step';
import { mountainState } from '../../src/worlds/mountain/live';
import { mountainPilot } from '../../src/worlds/mountain/pilot';
import { RISE } from '../../src/worlds/mountain/plan';
import { mountain, watch } from './watched';

it('the visit plays from the salt to the light through the slit with nothing but hands', () => {
  const world = mountain();
  const state = mountainState(world);
  const pilot = mountainPilot(world);
  const told = watch(world, state, (s) => pilot.hands(s, STEP), (s) => s.time < 900 && pilot.name !== 'done');
  console.log(pilot.log.map((l) => `${l.at.toFixed(0)} ${l.phase}`).join(' > '), told, state.voyager.at, state.voyager.mode);
  expect(pilot.name).toBe('done');
  expect([...state.said]).toEqual(['instructions', 'gap', 'slit', 'lent', 'people', 'sluice', 'up', 'dry', 'through', 'chose']);
  expect(state.scene.drop).toBeCloseTo(-RISE, 0);
  expect(told.through).toEqual([]);
  expect(told.clear).toBeGreaterThan(0.6);
  expect(told.kick).toBeLessThan(100);
});
