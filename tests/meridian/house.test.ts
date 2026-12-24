import { describe, expect, it } from 'vitest';
import { DEG } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import { bobAt, PLUMB, poolAt } from '../../src/worlds/meridian/house';
import { Pilot } from '../../src/worlds/meridian/pilot';
import { createMeridian, restoreMeridian } from '../../src/worlds/meridian/world';

describe('the governor’s house', () => {
  it('is entered over its still water, and the seat is reached from there', () => {
    const world = createMeridian();
    const state = restoreMeridian(world, { act: 'bays', beats: ['shards', 'descendants', 'drive-broke', 'wound'], latches: [], journey: 0 }, 0);
    const pilot = new Pilot(world);
    pilot.jump('to the west end');
    let still = 0;
    const seen: string[] = [];
    while (state.time < 200 && state.voyager.mode !== 'seat') {
      step(world, state, pilot.hands(state, STEP), STEP);
      const v = state.voyager;
      if (state.inside.has('house')) still += STEP;
      const line = `${pilot.name} ${v.mode} ${v.run?.line ?? ''} ${v.touch.part ?? v.touch.medium}`;
      if (!seen[seen.length - 1]?.endsWith(line)) seen.push(`${state.time.toFixed(1)} ${[v.at.x, v.at.y, v.at.z].map(Math.round)} ${line}`);
    }
    if (state.voyager.mode !== 'seat') console.log(seen.slice(-40).join('\n'));
    expect(state.voyager.mode).toBe('seat');
    expect(still).toBeGreaterThan(3);
  });

  it('the plumb line swings home as the ring stands up, and the rain runs out over the floor', () => {
    const off = (lean: number) => Math.hypot(bobAt(-lean * DEG).x - PLUMB.top.x, bobAt(-lean * DEG).z - PLUMB.top.z);
    expect([50, 40, 25, 10].map((l) => +off(l).toFixed(1))).toEqual([23.7, 19.9, 13.1, 5.4]);
    expect(poolAt(-10 * DEG).floor).toBeGreaterThan(2 * poolAt(-50 * DEG).floor);
  });
});
