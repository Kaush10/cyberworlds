import { expect, test } from 'vitest';
import { WORLDS } from '../src/journey/worlds';
import { newVoyager, placeVoyager } from '../src/sim/world/body';
import { Resonance } from '../src/sim/world/resonance';
import { step } from '../src/sim/world/step';
import { NO_HANDS } from '../src/sim/world/voyager';
import { createMeridian, meridianState } from '../src/worlds/meridian/world';

const world = createMeridian();
const { trail } = WORLDS[0]!;

test('a pulse at the seal finds its inscription without requiring a ring run or advancing the story', () => {
  const state = meridianState(world);
  const v = state.voyager;
  const run = new Resonance(trail);
  const advance = (signal: boolean) => {
    const from = v.at;
    step(world, state, { ...NO_HANDS, signal });
    return run.step(from, v, state.time);
  };
  advance(true);
  expect(run.memory).toBe(false);
  placeVoyager(v, { ...trail.stone, y: 1.65, z: trail.stone.z + 22 });
  advance(false);
  expect(run.near).toBe(true);
  expect(run.memory).toBe(false);
  expect(advance(true)).toBe(0);
  expect(run.memory).toBe(true);
  expect(advance(true)).toBeUndefined();
  expect(run.complete).toBe(false);
  expect(state.story.act).toBe('arrival');
  expect(state.story.beats.size).toBe(0);
});

test('a swept crossing must be inside the rim, going forward, in sequence and within reach of the previous boost', () => {
  const run = new Resonance(trail);
  const v = newVoyager(world.plan);
  function fly(i: number, time: number, dz = 20, altitude = 0) {
    const { x, y, z } = trail.rings[i]!;
    placeVoyager(v, { x, y: y + altitude, z: z - dz }, 'skim', 0);
    return run.step({ ...v.at, z: z + dz }, v, time);
  }
  fly(1, 1);
  fly(0, 2, -20);
  fly(0, 3, 20, trail.radius + 1);
  expect(run.count).toBe(0);
  expect(fly(0, 4)).toBe(1);
  fly(1, 17);
  expect(run.count).toBe(0);
  let speed = 0;
  for (let i = 0; i < trail.rings.length; i++) {
    expect(run.complete).toBe(false);
    expect(fly(i, 20 + 5 * i)).toBe(i + 1);
    expect(-v.body.vz).toBeGreaterThan(speed);
    speed = -v.body.vz;
  }
  expect(run.memory).toBe(false);
  expect(run.complete).toBe(true);
  expect(fly(0, 40)).toBe(1);
  expect(run.complete).toBe(true);
});
