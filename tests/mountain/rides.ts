import { expect, it } from 'vitest';
import { lineLength, nearestOnLine } from '../../src/sim/world/lines';
import { POSE0 } from '../../src/sim/world/space';
import { NO_HANDS, type Hands } from '../../src/sim/world/voyager';
import { mountain, on, watch } from './watched';

const world = mountain();
const HANDS: Record<string, (t: number) => Hands> = {
  still: () => ({ ...NO_HANDS, throttle: 1 }),
  swinging: (t) => ({ ...NO_HANDS, throttle: 1, steer: Math.sin(t * 3.3) > 0 ? 1 : -1 }),
};

/** How many files the rides are shared out over: each takes a while, and they can be flown side by side. */
const PARTS = 3;
const RIDES = Object.entries(HANDS).flatMap(([name, hands]) => world.plan.lines.map((line) => ({ name, hands, line })));

/** Every line with every pair of hands, the share of one of the files. */
export function rides(part: number): void {
  for (const { name, hands, line } of RIDES.filter((_, i) => i % PARTS === part))
    it(`${line.id}, ${name} hands: carries a body from end to end both ways, through nothing`, () => {
      const total = lineLength(line);
      for (const sense of [1, -1] as const) {
        const state = on(world, line.id, sense > 0 ? 25 : total - 25, sense);
        let far = 0;
        let taken = false;
        const told = watch(world, state, (s) => hands(s.time), (s) => {
          const { run, at } = s.voyager;
          if (run?.line === line.id) {
            taken = true;
            const { s: along } = nearestOnLine(line, POSE0, at);
            far = Math.max(far, (sense > 0 ? along : total - along) / total);
            return s.time < 120;
          }
          return !taken && s.time < 5;
        });
        console.log(`${line.id} ${sense > 0 ? 'on' : 'back'} ${name}: ${state.time.toFixed(1)} s, to ${far.toFixed(2)}, clear ${told.clear.toFixed(1)} (${told.at}), turn ${told.turn.toFixed(0)}, kick ${told.kick.toFixed(0)} (${told.kicked})`);
        expect(far).toBeGreaterThan(0.96);
        expect(told.through).toEqual([]);
        expect(told.clear).toBeGreaterThan(1.2);
        expect(told.turn).toBeLessThan(230);
        expect(told.kick).toBeLessThan(100);
      }
    });
}
