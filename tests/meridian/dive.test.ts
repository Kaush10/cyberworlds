import { describe, expect, it } from 'vitest';
import { placeVoyager } from '../../src/sim/world/body';
import { dist, v3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import { NO_HANDS } from '../../src/sim/world/voyager';
import { bayPoint, uOfX } from '../../src/worlds/meridian/bay';
import { DIVES_FROM, hungLines, LAST } from '../../src/worlds/meridian/dive';
import { createMeridian, restoreMeridian, type MeridianState } from '../../src/worlds/meridian/world';

const world = createMeridian();
/** On the wing off the quay, folded there: the way a player goes down. */
function dived(from = DIVES_FROM): MeridianState {
  const state = restoreMeridian(world, { act: 'foot', beats: ['shards', 'descendants', 'drive-broke'], latches: [], journey: 0 }, 0);
  placeVoyager(state.voyager, from, 'lift', 0);
  state.voyager.body.last.leap = false;
  step(world, state, { ...NO_HANDS, leap: true }, STEP);
  for (let t = 0; t < 6 && state.voyager.mode !== 'dive'; t += STEP) step(world, state, NO_HANDS, STEP);
  return state;
}

describe('the deep', () => {
  it('takes a Voyager folded off any part of the quay, and left alone it goes close by the dead and out along them', () => {
    const shells = hungLines().flatMap((l) => l.shells.map((s) => v3(l.x, -s.depth, l.z)));
    for (const x of [520, 655, 930, 1180, 1340]) {
      const state = dived(bayPoint(uOfX(x), 70, 22));
      expect(state.voyager.mode).toBe('dive');
      let nearest = 1e9;
      let when = 0;
      const seen: string[] = [];
      for (let t = 0; t < 25; t += STEP) {
        step(world, state, NO_HANDS, STEP);
        const near = Math.min(...(Math.round(t / STEP) % 12 === 0 ? shells.map((s) => dist(s, state.voyager.at)) : [1e9]));
        if (near < nearest) [nearest, when] = [near, t];
        if (Math.round(t / STEP) % 240 === 0) seen.push(`${t.toFixed(0)}s ${state.voyager.dive?.way} ${[state.voyager.at.x, state.voyager.at.y, state.voyager.at.z].map(Math.round)}`);
      }
      const { at } = state.voyager;
      expect(nearest, seen.join(' | ')).toBeLessThan(10);
      expect(nearest).toBeGreaterThan(1.8);
      expect(when, seen.join(' | ')).toBeLessThan(18);
      expect(at.y, seen.join(' | ')).toBeLessThan(-125);
      expect(Math.abs(at.z - 110), seen.join(' | ')).toBeLessThan(25);
    }
  });

  it('comes back up off the quay with its petals spread, from among the lines and from the last lamp', () => {
    for (const from of [undefined, v3(LAST.x + 12, -600, LAST.z)]) {
      const state = dived();
      for (let t = 0; t < 22; t += STEP) step(world, state, NO_HANDS, STEP);
      if (from) state.voyager.at = { ...from };
      step(world, state, { ...NO_HANDS, leap: true }, STEP);
      const seen: string[] = [];
      let t = 0;
      for (; t < 70 && state.voyager.mode === 'dive'; t += STEP) {
        step(world, state, NO_HANDS, STEP);
        if (Math.round(t / STEP) % 240 === 0) seen.push(`${t.toFixed(0)}s ${state.voyager.dive?.way} ${[state.voyager.at.x, state.voyager.at.y, state.voyager.at.z].map(Math.round)}`);
      }
      expect(state.voyager.mode, seen.join(' | ')).toBe('lift');
      expect(state.voyager.at.z, seen.join(' | ')).toBeLessThan(-170);
      if (!from) expect(t).toBeLessThan(24);
      // And it flies on.
      for (let k = 0; k < 2; k += STEP) step(world, state, NO_HANDS, STEP);
      expect(state.voyager.at.y).toBeGreaterThan(0);
    }
  });

  it('goes down to the one lamp at the end of the first line', () => {
    const state = dived();
    const lamp = v3(LAST.x, LAST.top - LAST.step * (LAST.count - 1), LAST.z);
    let nearest = 1e9;
    for (let t = 0; t < 75; t += STEP) {
      const { at } = state.voyager;
      const { yaw } = state.voyager;
      const want = Math.atan2(-(lamp.x - at.x), -(lamp.z - at.z)) - yaw;
      const loose = state.voyager.dive?.way === 'loose';
      step(world, state, { ...NO_HANDS, throttle: loose ? -1 : 0, steer: loose ? -Math.sin(want) : 0 }, STEP);
      nearest = Math.min(nearest, dist(state.voyager.at, lamp));
    }
    expect(nearest).toBeLessThan(25);
  });
});
