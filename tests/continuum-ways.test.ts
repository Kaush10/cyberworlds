import { expect, it } from 'vitest';
import { Way } from '../src/worlds/continuum/ways';

/** Ten metres east, then ten south, falling two. */
const way = new Way(new Float32Array([0, 5, 0, 10, 5, 0, 10, 3, 10]), new Float32Array([0, 10, 20]));
const on = (u: number, w: number) => {
  const p = { x: 0, y: 0, z: 0, yaw: 0 };
  way.on(u, w, p);
  return p;
};

it('puts a walker so many metres along, facing the way it goes', () => {
  expect(on(4, 0)).toMatchObject({ x: 4, y: 5, z: 0 });
  expect(on(4, 0).yaw).toBeCloseTo(0);
  expect(on(15, 0)).toMatchObject({ x: 10, y: 4, z: 5 });
  expect(on(15, 0).yaw).toBeCloseTo(-Math.PI / 2);
});

it('counts to the right of the way it goes', () => {
  expect(on(4, 2).z).toBeCloseTo(2);
  expect(on(15, 2).x).toBeCloseTo(8);
});

it('finds its place again after going back to the start', () => {
  on(19, 0);
  expect(on(1, 0).x).toBeCloseTo(1);
});
