import { describe, expect, it } from 'vitest';
import { Frame } from '../../src/sim/world/frame';
import { along, lineLength } from '../../src/sim/world/lines';
import { dot, POSE0 } from '../../src/sim/world/space';
import { RIBS, ROUTE_RIB, ribHeight, bayPoint } from '../../src/worlds/meridian/bay';
import { buildMeridian } from '../../src/worlds/meridian/plan';

describe('the bay of ribs', () => {
  const plan = buildMeridian();
  const frame = new Frame(plan);
  frame.refresh(frame.poses(new Map(), new Map()), new Set());

  it('has fifteen ribs, as tall as the glass lets them be', () => {
    console.log(RIBS.map((u) => `${bayPoint(u, 0, 0).x.toFixed(0)}:${ribHeight(u).toFixed(0)}`).join(' '));
    expect(RIBS.length).toBe(15);
    expect(ribHeight(RIBS[7]!)).toBeGreaterThan(140);
    expect(ribHeight(RIBS[ROUTE_RIB]!)).toBeGreaterThan(200);
  });

  it('every rib can be run: its line stands clear of stone all the way and bends no tighter than a body can follow', () => {
    const worst: string[] = [];
    for (const line of plan.lines.filter((l) => l.id.startsWith('rib-'))) {
      const total = lineLength(line);
      let least = Infinity;
      let leastAt = 0;
      let tightest = Infinity;
      let prev = along(line, POSE0, 0).dir;
      for (let s = 2; s < total; s += 2) {
        const { at, dir } = along(line, POSE0, s);
        const gap = frame.nearest(at, 30).t;
        if (s > 30 && s < total - 14 && gap < least) {
          least = gap;
          leastAt = s;
        }
        const turn = Math.acos(Math.min(1, dot(prev, dir)));
        if (turn > 1e-4) tightest = Math.min(tightest, 2 / turn);
        prev = dir;
      }
      console.log(`${line.id}: ${total.toFixed(0)} m, clear ${least.toFixed(1)} m at ${leastAt}, tightest bend radius ${tightest.toFixed(1)} m`);
      if (least < 2 || tightest < 5) worst.push(line.id);
    }
    expect(worst).toEqual([]);
  });

  it('above the bay, the street, the mullion and the rim hand on to each other clear of stone, with no bend a run cannot hold', () => {
    const poses = frame.poses(new Map(), new Map());
    frame.refresh(poses, new Set());
    for (const id of ['street', 'm900', 'rim']) {
      const line = plan.lines.find((l) => l.id === id)!;
      const pose = poses.get(line.part) ?? POSE0;
      let prev = along(line, pose, 0).dir;
      for (let s = 3; s < lineLength(line); s += 3) {
        const { at, dir } = along(line, pose, s);
        expect(frame.nearest(at, 30).t, `${id} clear at ${s}`).toBeGreaterThan(1.5);
        expect(3 / Math.max(Math.acos(Math.min(1, dot(prev, dir))), 1e-4), `${id} bend at ${s}`).toBeGreaterThan(7);
        prev = dir;
      }
    }
  });
});
