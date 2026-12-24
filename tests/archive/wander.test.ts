import { expect, it } from 'vitest';
import { rng, v3 } from '../../src/sim/world/space';
import type { Hands } from '../../src/sim/world/voyager';
import { archiveState } from '../../src/worlds/archive/play';
import { longestStall } from '../meridian/wanderer';
import { archive, watch } from './watched';

it.each([7, 21])('a wanderer who plays wrongly for five minutes is never lost, stuck, or put through a wall (%i)', (seed) => {
  const world = archive();
  const state = archiveState(world);
  const random = rng(seed);
  let hands: Hands = { steer: 0, throttle: 0, leap: false, signal: false };
  let change = 0;
  const track: { t: number; x: number; y: number; z: number; pushing: boolean }[] = [];
  const told = watch(
    world,
    state,
    (s) => {
      if (s.time >= change) {
        change = s.time + 0.5 + random() * 3;
        hands = { steer: random() * 2 - 1, throttle: random() < 0.75 ? random() : -random(), leap: random() < 0.2, signal: random() < 0.3, aim: v3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1) };
      }
      // A leap is a press: let go after a moment so the next press counts.
      return { ...hands, leap: hands.leap && change - s.time > 0.3 };
    },
    (s) => {
      if (Math.round(s.time * 120) % 60 === 0) track.push({ t: s.time, ...s.voyager.at, pushing: hands.throttle > 0.3 });
      return s.time < 300;
    },
  );
  console.log(seed, told, `ended ${JSON.stringify(state.voyager.at)}`);
  expect(told.through).toEqual([]);
  expect(told.clear).toBeGreaterThan(0.3);
  expect(longestStall(track)).toBe(0);
});
