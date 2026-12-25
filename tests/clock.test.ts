import { expect, it } from 'vitest';
import { Clock } from '../src/journey/clock';

const play = (gaps: number[]) => {
  const clock = new Clock();
  return gaps.map((ms) => clock.step(ms / 1000) * 1000);
};
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

it('plays an even step when the browser calls long, short, long, short', () => {
  const steps = play(Array.from({ length: 300 }, (_, i) => (i % 2 ? 26 : 7.33))).slice(100);
  expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(2.5);
});

it('keeps real time, and settles on the pace of any screen', () => {
  for (const hz of [30, 60, 144]) {
    const gaps = Array.from({ length: 600 }, () => 1000 / hz);
    const steps = play(gaps);
    expect(Math.abs(sum(steps) - sum(gaps)), `${hz} Hz`).toBeLessThan(40);
    expect(steps.at(-1), `${hz} Hz`).toBeCloseTo(1000 / hz, 1);
  }
});

it('does not run on after the page has slept', () => {
  const steps = play([16.7, 16.7, 5000, 16.7, 16.7]);
  expect(steps[2]).toBe(100);
  expect(steps[3]).toBeLessThan(18);
});
