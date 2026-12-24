import { describe, expect, it } from 'vitest';
import { ANSWERS, ENDING, ending } from '../src/worlds/continuum/ending';

describe('the ending', () => {
  it('begins in the dark half, with nobody looking up', () => {
    const e = ending(0);
    expect(e.six).toEqual([0, 0, 0, 0, 0, 0]);
    expect(e.since).toBeLessThan(0);
    expect(e.open).toBe(0);
  });

  it('lets the six answer one after another', () => {
    ANSWERS.forEach((at, i) => {
      const lit = ending(at + 0.8).six.map((v) => v > 0);
      expect(lit).toEqual(ANSWERS.map((_, k) => k <= i));
    });
  });

  it('gives the crowd time to see the first light before the second comes', () => {
    expect(ANSWERS[1] - ANSWERS[0]).toBeGreaterThan(10);
    expect(ending(ANSWERS[1]).since).toBeGreaterThan(10);
  });

  it('ends with all six bright, the sky on its way to day and the Voyager open', () => {
    const e = ending(ENDING);
    expect(Math.min(...e.six)).toBeGreaterThanOrEqual(1);
    expect(e.hour).toEqual({ from: 'before', to: 'after', mix: 1 });
    expect(e.open).toBe(1);
  });
});
