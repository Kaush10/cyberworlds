import { describe, expect, it } from 'vitest';
import { ACTS } from '../../src/worlds/meridian/story';
import { longestStall, wander } from './wanderer';

describe('World I, played wrongly inside the ring', () => {
  it('a wanderer woken on the station plays ten minutes without being lost, stuck, or out of order', () => {
    const { state, acts, track, far } = wander(1931, 10, ['shards', 'descendants', 'drive-broke', 'bays']);
    console.log(`from the station: ${acts.join(' > ')}, furthest ${far.toFixed(0)} m, said ${[...state.said].join(', ')}`);
    expect(acts.every((a, i) => i === 0 || ACTS.indexOf(a as never) >= ACTS.indexOf(acts[i - 1] as never))).toBe(true);
    expect(far).toBeLessThan(5200);
    expect(longestStall(track)).toBe(0);
  }, 120_000);
});
