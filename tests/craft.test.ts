import { describe, expect, it } from 'vitest';
import { HULL_RADIUS } from '../src/sim/craft';
import { glassMeridian } from '../src/realms/glass-meridian';
import { Game, STEP } from '../src/sim/game';
import { newHit, type Solid } from '../src/sim/solids';
import type { Structure } from '../src/realms/types';
import { controls, openSea, Pilot, speedOf } from './pilot';

const swell = {
  waves: [
    { heading: Math.PI / 2, length: 70, amplitude: 1.3, steepness: 0.6 },
    { heading: 0.4, length: 44, amplitude: 0.5, steepness: 0.5 },
  ],
  feltLength: 0,
  calm: 1,
  shelter: { x: 0, z: 0, inner: 0, outer: 1 },
};

const monument = (solids: Solid[]): Structure => ({
  id: 'm',
  model: 'm',
  at: { x: 0, y: 0, z: 0, yaw: 0, scale: 1 },
  solids,
  wakes: 'always',
});

describe('water skim', () => {
  it('reaches cruising speed in a few seconds and coasts to rest when released', () => {
    const pilot = new Pilot(new Game(openSea()));
    pilot.fly(4, { throttle: 1 });
    expect(speedOf(pilot.game)).toBeGreaterThan(30);
    expect(pilot.game.craft.z).toBeLessThan(-70);
    pilot.fly(14, {});
    expect(speedOf(pilot.game)).toBeLessThan(2);
  });

  it('carves through a right angle without scrubbing off its speed, banking into the turn', () => {
    const pilot = new Pilot(new Game(openSea()));
    pilot.fly(6, { throttle: 1 });
    const before = speedOf(pilot.game);
    pilot.fly(1.7, { throttle: 1, steer: 1 });
    const { yaw, roll, vx } = pilot.game.craft;
    expect(yaw).toBeLessThan(-1.2);
    expect(roll).toBeLessThan(-0.25);
    expect(vx).toBeGreaterThan(20);
    expect(speedOf(pilot.game)).toBeGreaterThan(before * 0.88);
  });

  it('rides the swell instead of ploughing through or hovering above it', () => {
    const pilot = new Pilot(new Game(openSea({ sea: swell })));
    let lowest = Infinity;
    let highest = -Infinity;
    pilot.fly(12, { throttle: 0.45 }, (g) => {
      lowest = Math.min(lowest, g.craft.height);
      highest = Math.max(highest, g.craft.height);
    });
    expect(lowest).toBeGreaterThan(-0.5);
    expect(highest).toBeLessThan(2.2);
  });

  it('leaps from crests at speed', () => {
    const pilot = new Pilot(new Game(openSea({ sea: { ...swell, waves: [{ heading: Math.PI / 2, length: 60, amplitude: 1.9, steepness: 0.6 }] } })));
    let highest = 0;
    pilot.fly(12, { throttle: 1, dive: 0 }, (g) => (highest = Math.max(highest, g.craft.height)));
    expect(highest).toBeGreaterThan(1.4);
  });
});

describe('sky soar', () => {
  it('lifts off the water, spreads its wings and climbs', () => {
    const pilot = new Pilot(new Game(openSea()));
    pilot.fly(3, { throttle: 1 });
    expect(pilot.game.craft.unfurl).toBeLessThan(0.05);
    pilot.fly(3, { throttle: 1, ascend: 1 });
    expect(pilot.game.craft.y).toBeGreaterThan(20);
    expect(pilot.game.craft.unfurl).toBeGreaterThan(0.95);
    expect(pilot.events.filter((e) => e.kind === 'launch')).toHaveLength(1);
  });

  it('cannot out-climb the reach of its foil, but warm air carries it far higher', () => {
    const still = new Pilot(new Game(openSea()));
    still.fly(40, { throttle: 1, ascend: 1 });
    expect(still.game.craft.y).toBeLessThan(95);

    const warm = new Pilot(
      new Game(openSea({ thermals: [{ id: 't', x: 0, z: 0, radius: 1e5, top: 260, lift: 27, opens: 'always' }] })),
    );
    warm.fly(16, { throttle: 0.2, ascend: 1 });
    expect(warm.game.craft.y).toBeGreaterThan(215);
    expect(warm.game.craft.y).toBeLessThan(275);
  });

  it('dives back to the water in one clean kiss: no bounce, no snap, no lost speed', () => {
    const pilot = new Pilot(new Game(openSea()));
    pilot.fly(6, { throttle: 1, ascend: 1 });
    const entrySpeed = speedOf(pilot.game);
    let touched = false;
    let settled = Infinity;
    let rebound = 0;
    let lowest = Infinity;
    let hardest = 0;
    let vy = pilot.game.craft.vy;
    pilot.fly(8, { throttle: 1, dive: 1 }, (g) => {
      hardest = Math.max(hardest, Math.abs(g.craft.vy - vy) / STEP);
      vy = g.craft.vy;
      lowest = Math.min(lowest, g.craft.height);
      if (touched) rebound = Math.max(rebound, g.craft.height - settled);
      touched ||= g.craft.skim > 0.5;
      if (touched) settled = Math.min(settled, g.craft.height);
    });
    expect(pilot.events.filter((e) => e.kind === 'splash')).toHaveLength(1);
    expect(touched).toBe(true);
    expect(rebound).toBeLessThan(0.2);
    expect(lowest).toBeGreaterThan(-0.4);
    expect(hardest).toBeLessThan(75);
    expect(speedOf(pilot.game)).toBeGreaterThan(entrySpeed * 0.95);
  });
});

describe('stone', () => {
  const column: Solid = { kind: 'capsule', a: [0, -20, -120], b: [0, 80, -120], r: 12 };

  it('slides around a column struck head on, never passing through it', () => {
    const game = new Game(openSea({ structures: [monument([column])] }));
    const pilot = new Pilot(game);
    const hit = newHit();
    let deepest = Infinity;
    pilot.fly(9, { throttle: 1 }, (g) => {
      deepest = Math.min(deepest, g.solids.nearest(g.craft.x, g.craft.y, g.craft.z, 50, hit).distance);
    });
    expect(deepest).toBeGreaterThan(HULL_RADIUS - 0.45);
    expect(game.craft.z).toBeLessThan(-140);
    expect(speedOf(game)).toBeGreaterThan(20);
  });

  it('keeps its pace along a wall it only grazes', () => {
    const wall: Solid = { kind: 'box', c: [16, 0, -300], h: [4, 40, 260], yaw: 0 };
    const pilot = new Pilot(new Game(openSea({ structures: [monument([wall])], spawn: { x: 0, z: 0, yaw: -0.1 } })));
    pilot.fly(8, { throttle: 1 });
    expect(speedOf(pilot.game)).toBeGreaterThan(30);
    expect(pilot.game.craft.x).toBeLessThan(12.5);
  });

  it('meets the steps of a relay as a wall, not a ramp that throws it into the bowl above', () => {
    let hardest = 0;
    for (const { at } of [glassMeridian.relays[0]!, glassMeridian.relays[2]!]) {
      for (let k = 0; k < 24; k++) {
        const yaw = (k / 12) * Math.PI;
        const aside = ((k % 7) - 3) * 3;
        const game = new Game({
          ...glassMeridian,
          spawn: { x: at.x + Math.sin(yaw) * 34 + Math.cos(yaw) * aside, z: at.z + Math.cos(yaw) * 34 - Math.sin(yaw) * aside, yaw },
        });
        Object.assign(game.craft, { y: at.y + 1.1, vx: -Math.sin(yaw) * 40, vz: -Math.cos(yaw) * 40 });
        game.phase = 'playing';
        let climb = 0;
        new Pilot(game).fly(2, { throttle: 1 }, ({ craft }) => {
          hardest = Math.max(hardest, Math.abs(craft.vy - climb));
          climb = craft.vy;
        });
      }
    }
    expect(hardest).toBeLessThan(9);
  });
});

describe('under an overhang', () => {
  it('turns a floating hull aside at the sleeping astrolabe, never down through the water', () => {
    let deepest = Infinity;
    for (let k = 0; k < 24; k++) {
      const bearing = (k / 24) * Math.PI * 2;
      const yaw = bearing * 1.7 + 0.5;
      const at = { x: Math.cos(bearing) * 109 + Math.sin(yaw) * 45, y: 0, z: Math.sin(bearing) * 109 + Math.cos(yaw) * 45, yaw };
      const pilot = new Pilot(new Game(glassMeridian, { progress: { relays: [], crossed: false }, craft: at }));
      Object.assign(pilot.game.craft, { vx: -Math.sin(yaw) * 60, vz: -Math.cos(yaw) * 60 });
      pilot.fly(3, { throttle: 1 }, ({ craft, sea, time }) => (deepest = Math.min(deepest, craft.y - sea.height(craft.x, craft.z, time))));
    }
    expect(deepest).toBeGreaterThan(-1);
  });
});

describe('the shore', () => {
  /** A long beach straight ahead, dry from a hundred metres out and flat at the top. */
  const beach = (_x: number, z: number): number => Math.min((-100 - z) * 0.05, 6);

  it('runs a hull aground, then slips it back down the beach until it floats', () => {
    const pilot = new Pilot(new Game(openSea({ ground: beach })));
    pilot.fly(4.5, { throttle: 1 });
    const { craft } = pilot.game;
    expect(beach(craft.x, craft.z)).toBeGreaterThan(0.5);
    pilot.fly(14, {});
    expect(beach(craft.x, craft.z)).toBeLessThan(0.2);
    expect(speedOf(pilot.game)).toBeLessThan(2);
  });

  it('lets a pilot who holds the throttle drive on across the land', () => {
    const pilot = new Pilot(new Game(openSea({ ground: beach })));
    pilot.fly(20, { throttle: 1 });
    expect(pilot.game.craft.z).toBeLessThan(-300);
  });
});

describe('the edge of the world', () => {
  it('turns the craft home with wind rather than a wall', () => {
    const pilot = new Pilot(new Game(openSea({ bounds: { soft: 300, hard: 520 } })));
    let furthest = 0;
    let jolt = 0;
    let last = 0;
    pilot.fly(40, { throttle: 1 }, (g) => {
      furthest = Math.max(furthest, Math.hypot(g.craft.x, g.craft.z));
      jolt = Math.max(jolt, Math.abs(speedOf(g) - last) / STEP);
      last = speedOf(g);
    });
    expect(furthest).toBeLessThan(560);
    expect(jolt).toBeLessThan(60);
  });
});

describe('fixed clock', () => {
  it('gives the same flight at any refresh rate', () => {
    const fly = (hz: number) => {
      const game = new Game(openSea({ sea: swell }));
      game.phase = 'playing';
      for (let i = 0; i < hz * 5; i++) game.advance(1 / hz, controls({ throttle: 1, steer: 0.3, ascend: i > hz * 3 ? 1 : 0 }));
      return game;
    };
    const slow = fly(60);
    const fast = fly(120);
    expect(slow.craft.x).toBeCloseTo(fast.craft.x, 0);
    expect(slow.craft.z).toBeCloseTo(fast.craft.z, 0);
    expect(Math.abs(slow.time - fast.time)).toBeLessThan(2 * STEP);
  });

  it('absorbs a long stall instead of leaping ahead', () => {
    const game = new Game(openSea());
    game.phase = 'playing';
    game.advance(30, controls({ throttle: 1 }));
    expect(game.time).toBeLessThan(0.11);
  });
});
