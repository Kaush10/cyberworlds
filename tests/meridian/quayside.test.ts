import { describe, expect, it } from 'vitest';
import { Frame } from '../../src/sim/world/frame';
import { v3 } from '../../src/sim/world/space';
import { STANDING } from '../../src/worlds/meridian/harbour';
import { buildMeridian } from '../../src/worlds/meridian/plan';

describe('what stands on the quay', () => {
  const frame = new Frame(buildMeridian());
  frame.refresh(frame.poses(new Map(), new Map()), new Set());

  it('a spur can be driven up from behind its door: its back climbs from over the door toward the wall, as it is drawn', () => {
    const spurs = STANDING.filter((s) => s.is === 'spur' && s.size[0] > 14);
    expect(spurs.length).toBe(16);
    const off: string[] = [];
    for (const { at, yaw = 0, size, climbs = 0 } of spurs)
      for (const t of [-0.25, 0, 0.1]) {
        // a point 2 m over where the slope should be, t of its depth behind its middle
        const top = at[1] + size[1] - climbs * (0.5 - t);
        const p = v3(at[0] + Math.sin(yaw) * size[2] * t, top + 2, at[2] + Math.cos(yaw) * size[2] * t);
        const gap = frame.nearest(p, 30).t;
        if (Math.abs(gap - 2 * Math.cos(Math.atan2(climbs, size[2]))) > 0.15) off.push(`${at[0]} at ${t}: ${gap.toFixed(2)}`);
      }
    expect(off).toEqual([]);
  });
});
