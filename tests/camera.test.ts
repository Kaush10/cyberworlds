import { describe, expect, it } from 'vitest';
import { Game, STEP } from '../src/sim/game';
import { spring, stepSpring } from '../src/sim/math';
import { newHit } from '../src/sim/solids';
import { controls, openSea, Pilot } from './pilot';

const offset = (g: Game) => {
  const p = g.sample().view.position;
  const c = g.sample().craft;
  return { x: p.x - c.x, y: p.y - c.y, z: p.z - c.z };
};

describe('spring', () => {
  it('settles on its target without overshooting, however coarse the step', () => {
    for (const dt of [1 / 240, 1 / 30, 0.4]) {
      const s = spring(0);
      let peak = 0;
      for (let t = 0; t < 4; t += dt) {
        stepSpring(s, 1, 5, dt);
        peak = Math.max(peak, s.value);
      }
      expect(peak).toBeLessThanOrEqual(1 + 1e-9);
      expect(s.value).toBeCloseTo(1, 3);
    }
  });
});

describe('chase camera', () => {
  it('stays behind the craft and never jumps relative to it', () => {
    const pilot = new Pilot(new Game(openSea()));
    let last = offset(pilot.game);
    let jump = 0;
    const watch = (g: Game) => {
      const now = offset(g);
      jump = Math.max(jump, Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z));
      last = now;
    };
    pilot.fly(3, { throttle: 1 }, watch);
    pilot.fly(1.5, { throttle: 1, steer: 1 }, watch);
    pilot.fly(3, { throttle: 1, steer: -1, ascend: 1 }, watch);
    pilot.fly(4, { throttle: 1, dive: 1 }, watch);
    pilot.fly(3, { throttle: 1 }, watch);
    expect(jump / STEP).toBeLessThan(30);
    const c = pilot.game.craft;
    const behind = last.x * Math.sin(c.yaw) + last.z * Math.cos(c.yaw);
    expect(behind).toBeGreaterThan(8);
  });

  it('opens the lens and drops back as speed builds', () => {
    const pilot = new Pilot(new Game(openSea()));
    pilot.fly(2, {});
    const slow = pilot.game.sample().view.fov;
    pilot.fly(8, { throttle: 1, dive: 1 });
    expect(pilot.game.sample().view.fov).toBeGreaterThan(slow + 5);
  });

  it('keeps out of stone and water when the craft is pressed against a wall', () => {
    const structures = [
      {
        id: 'w', model: 'w', at: { x: 0, y: 0, z: 0, yaw: 0, scale: 1 }, wakes: 'always' as const,
        solids: [{ kind: 'box' as const, c: [0, 0, 14] as [number, number, number], h: [60, 60, 6] as [number, number, number], yaw: 0 }],
      },
    ];
    const pilot = new Pilot(new Game(openSea({ structures })));
    const hit = newHit();
    pilot.fly(5, { steer: 0.4, throttle: 0.2 }, (g) => {
      const p = g.sample().view.position;
      expect(p.y).toBeGreaterThan(0.8);
      expect(g.solids.nearest(p.x, p.y, p.z, 100, hit).distance).toBeGreaterThan(0.9);
    });
  });

  it('sweeps from the title orbit to the chase position without a cut', () => {
    const game = new Game(openSea());
    for (let i = 0; i < 240; i++) game.advance(STEP, controls());
    game.begin();
    let last = { ...game.sample().view.position };
    let step = 0;
    for (let i = 0; i < 600; i++) {
      game.advance(STEP, controls());
      const p = game.sample().view.position;
      step = Math.max(step, Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z));
      last = { ...p };
      expect(Math.hypot(p.x - game.craft.x, p.z - game.craft.z)).toBeGreaterThan(6);
    }
    expect(game.phase).toBe('playing');
    expect(step / STEP).toBeLessThan(14);
  });
});
