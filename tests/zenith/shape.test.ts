import { describe, expect, it } from 'vitest';
import { add, dist, dot, len, norm, scale, sub, v3 } from '../../src/sim/world/space';
import { createZenith, zenithState } from '../../src/worlds/zenith/live';
import { lotFall } from '../../src/worlds/zenith/story';

const world = createZenith();
const { plan, frame } = world;
frame.refresh(zenithState(world).poses, new Set());

describe('what is solid in World III', () => {
  it('has a run down the back of every hanging town, laid close on the stone, sweeping over the ledge at its neck, and never into it', () => {
    expect(plan.lines.filter((l) => l.id.startsWith('fall'))).toHaveLength(27);
    const wrong: string[] = [];
    const necks = [...plan.held.map((t) => ({ at: t.mouth, size: t.size })), { at: plan.lotMouth, size: 1 }];
    for (const line of plan.lines) {
      if (!line.up) continue;
      let sharp = 0, low = Infinity, high = 0;
      line.points.forEach((p, i) => {
        const d = frame.nearest(p, 30).t;
        low = Math.min(low, d);
        // Under its mouth a town stands out in a ledge, and what comes down the mouth crosses the corner in the air.
        if (!necks.some((n) => dist(n.at, p) < 210 * n.size + 20)) high = Math.max(high, d);
        else expect(d, line.id).toBeLessThan(15);
        const a = line.points[i - 1], b = line.points[i + 1];
        if (a && b) sharp = Math.max(sharp, Math.acos(Math.min(1, dot(norm(sub(p, a)), norm(sub(b, p))))));
      });
      if (low < 1.2 || high > 7 || sharp > 0.45) wrong.push(`${line.id}: ${low.toFixed(1)}..${high.toFixed(1)} m, ${sharp.toFixed(2)} rad`);
    }
    expect(wrong).toEqual([]);
  });

  it('knows a town from the open hollows between its ribs', () => {
    const t = plan.held[16]!, side = norm(v3(-t.out.z, 0, t.out.x)), n = v3();
    const shape = plan.parts.find((p) => p.id === 'town-16')!.shapes![0]!;
    const mid = add(t.mouth, add(v3(0, -130 - 560, 0), scale(t.out, 340)));
    const off: number[] = [];
    // Round the town at its widest the skin comes and goes by tens of metres.
    for (let a = 0; a < 6.28; a += 0.02) {
      const way = add(scale(t.out, Math.cos(a)), scale(side, Math.sin(a)));
      let r = 420;
      while (r > 0 && shape.near(add(mid, scale(way, r)), n) > 0.5) r -= 1;
      off.push(r);
      expect(len(n)).toBeCloseTo(1, 3);
    }
    expect(Math.max(...off.map((r, i) => Math.abs(r - off[(i + 1) % off.length]!)))).toBeGreaterThan(8);
    expect(Math.min(...off)).toBeGreaterThan(80);
  });

  it('starts the fall of the lot from where the town hung, and leans it over', () => {
    expect(dist(lotFall(plan, 0).p, v3())).toBeLessThan(1e-6);
    const later = lotFall(plan, 8.33).q;
    expect((2 * Math.acos(Math.abs(later.w)) * 180) / Math.PI).toBeGreaterThan(20);
  });
});
