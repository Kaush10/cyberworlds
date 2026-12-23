import { describe, expect, it } from 'vitest';
import { createScheduler } from '../src/audio/scheduler';

describe('createScheduler', () => {
  it('generates bars as they come within reach and releases notes in time order, never early', () => {
    const scheduler = createScheduler(0.3);
    const bars: number[] = [];
    const played: [number, number][] = [];
    scheduler.start(1, 2, (bar, time) => {
      bars.push(bar);
      for (const offset of [1.5, 0, 0.5]) scheduler.at(time + offset, (t) => played.push([t, now]));
    });
    let now = 0;
    for (; now < 6; now += 0.05) scheduler.pump(now);

    expect(bars).toEqual([0, 1, 2]);
    const times = played.map(([t]) => t);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times.length).toBe(8);
    for (const [t, at] of played) expect(t - at).toBeLessThanOrEqual(0.3 + 1e-9);
  });

  it('skips missed bars after a stall instead of flooding the past', () => {
    const scheduler = createScheduler(0.3);
    const bars: number[] = [];
    scheduler.start(0, 1, (bar) => bars.push(bar));
    scheduler.pump(0);
    scheduler.pump(10.5);
    scheduler.pump(10.75);
    expect(bars).toEqual([0, 11]);
  });

  it('quantises to the next beat of the running grid', () => {
    const scheduler = createScheduler(0.3);
    scheduler.start(1, 4, () => {});
    expect(scheduler.nextBeat(2.2, 4)).toBe(3);
    expect(scheduler.nextBeat(3, 4)).toBe(3);
  });
});
