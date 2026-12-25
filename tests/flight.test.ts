import { describe, expect, it } from 'vitest';
import { TUNING } from '../src/sim/tunings';
import { type Hands, handsAtRest, newVoyager, stepVoyager, type VoyagerEvent, type World } from '../src/sim/voyager';
import { uplift } from '../src/sim/world/thermal';
import type { Thermal, WorldState } from '../src/sim/world/types';

const DT = 1 / 120;
/** Open water with nothing standing in it. */
const SEA: World = { floor: () => 0, solid: (_x, _y, _z, out) => Object.assign(out, { distance: 1e3, nx: 0, ny: 1, nz: 0 }) };

function fly(world: World, height: number, seconds: number, hands: Partial<Hands>) {
  const v = Object.assign(newVoyager(0, 0, 0), { y: height, mode: 'lift' as const, touching: 'air' as const, support: 0, air: 5, room: 1 });
  const events: VoyagerEvent[] = [];
  let fastest = 0;
  for (let t = 0; t < seconds; t += DT) {
    stepVoyager(v, { ...handsAtRest(), ...hands }, world, TUNING, DT, (e) => events.push(e));
    fastest = Math.max(fastest, Math.hypot(v.vx, v.vz));
  }
  return { v, events, fastest };
}

const column: Thermal = { at: { x: 0, y: 0, z: 0 }, radius: 100, high: 400, rises: 15, ear: 'seed' };
const state = (latched: boolean, time: number) => ({ time, ears: new Map([['seed', { latched, lit: 0 }]]) }) as unknown as WorldState;

describe('the way it flies', () => {
  it('is carried up by warm air with no hand on it, and hangs where there is none', () => {
    expect(fly(SEA, 60, 8, {}).v.y).toBeCloseTo(60, 0);
    expect(fly({ ...SEA, uplift: (_x, y) => (y < 200 ? 12 : 0) }, 60, 8, {}).v.y).toBeGreaterThan(130);
  });

  it('turns the height it falls into pace', () => {
    const level = fly(SEA, 500, 8, { throttle: 1 });
    const dive = fly(SEA, 500, 8, { throttle: 1, sink: true });
    expect(dive.fastest).toBeGreaterThan(level.fastest + 8);
  });

  it('says it came down on water, and how hard', () => {
    const touch = fly(SEA, 40, 6, { throttle: 1, sink: true }).events.find((e) => e.kind === 'touch')!;
    expect(touch.medium).toBe('water');
    expect(touch.amount).toBeGreaterThan(0.5);
  });
});

describe('a column of warm air', () => {
  it('stands up only once its organ has done its work', () => {
    expect(uplift([column], state(false, 20), 0, 200, 0)).toBe(0);
    expect(uplift([column], state(true, 3), 0, 200, 0)).toBeGreaterThan(0);
    expect(uplift([column], state(true, 20), 0, 200, 0)).toBe(15);
  });

  it('lets go at its rim and its head', () => {
    const at = (x: number, y: number) => uplift([column], state(true, 20), x, y, 0);
    expect(at(101, 200)).toBe(0);
    expect(at(0, 401)).toBe(0);
    expect(at(70, 200)).toBeLessThan(at(20, 200));
  });
});
