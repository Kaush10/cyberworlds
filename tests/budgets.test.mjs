import { expect, it } from 'vitest';
import { slowScenes, measure } from '../scripts/budgets.mjs';

it('keeps a single hitch in the mean without failing steady 60 Hz on a coarse clock', () => {
  const frames = Array.from({ length: 64 }, (_, i) => [17, 17, 16][i % 3]);
  frames[20] = 120;
  const arrival = measure(frames);
  expect(arrival.cadence).toBeCloseTo(1000 / 60);
  expect(arrival.mean).toBeGreaterThan(18);
  expect(slowScenes({ arrival }, false)).toEqual([]);
});

it('fails a slow scene even between two fast ones, including in the 4K sweep', () => {
  const fast = measure(Array(64).fill(16.7));
  const motion = measure(Array.from({ length: 64 }, (_, i) => i % 2 ? 100 : 150));
  const scenes = { arrival: fast, motion, awakened: fast };
  expect(slowScenes(scenes, false)).toEqual(['motion']);
  expect(slowScenes(scenes, true)).toEqual(['motion']);
});

it('catches repeated stalls that the median misses', () => {
  const awakened = measure(Array.from({ length: 64 }, (_, i) => i % 8 ? 16.7 : 120));
  expect(slowScenes({ awakened }, false)).toEqual(['awakened']);
});
