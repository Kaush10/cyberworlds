import { expect, test } from 'vitest';
import { heliosState } from '../../src/worlds/helios/play';
import { heliosPilot } from '../../src/worlds/helios/pilot';
import { helios, play } from './played';

test('a player who knows the way plays World VI from the haze to the light that carries it out', () => {
  const world = helios();
  const state = heliosState(world);
  const pilot = heliosPilot(world);
  const told = play(world, state, (s) => pilot.hands(s, 1 / 120), (s) => s.story.act !== 'departed' && s.time < 600);

  expect(told.acts.map((a) => a.act)).toEqual(['start', 'visit', 'stopping', 'silence', 'after', 'departed']);
  expect(pilot.name).toBe('out along the light');
  expect(told.through).toEqual([]);
  // The forge is still, then cold; the halves stand out at their full pull, and it is day.
  expect(state.scene.rate).toBe(0);
  expect(state.scene.work).toBe(0);
  expect(state.scene.open).toBe(850);
  expect(state.scene.light).toBe(3);
  expect(state.gone.has('gap') && state.gone.has('beat')).toBe(true);
  // The record opens and closes as every world's does, and says nothing twice.
  expect(told.said[0]).toBe('instructions');
  expect(told.said.at(-1)).toBe('chose');
  expect(new Set(told.said).size).toBe(told.said.length);
  for (const line of world.plan.words) expect(line.text.split(' ').length).toBeLessThanOrEqual(14);
  // The beat stops two minutes in, the jaws take the steam three, and the Voyager is gone before six.
  const at = (act: string) => told.acts.find((a) => a.act === act)!.at;
  expect(at('stopping')).toBeLessThan(130);
  expect(at('after')).toBeLessThan(200);
  expect(at('departed')).toBeLessThan(360);
});
