import { describe, expect, it } from 'vitest';
import { newShell, stepShell } from '../../src/sim/shell';
import { earAt } from '../../src/sim/signal/reach';
import { placeVoyager } from '../../src/sim/world/body';
import { v3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import { type Hands, NO_HANDS } from '../../src/sim/world/voyager';
import type { Moment } from '../../src/voyager/life';
import { Feels } from '../../src/journey/feels';
import { meridianFelt } from '../../src/worlds/meridian/feels';
import { Pilot } from '../../src/worlds/meridian/pilot';
import { createMeridian, meridianState, restoreMeridian } from '../../src/worlds/meridian/world';
import { play } from './played';

/** Every line a first visit can say; the two return lines belong to a later visit. */
const FIRST_VISIT = ['instructions', 'first-sight', 'shards', 'descendants', 'hulls', 'slat-falls', 'lakes', 'bays', 'seat', 'twenty-three', 'beam', 'view-back', 'departing'];

describe('World I, played', () => {
  it('a pilot plays from the first second to departure with inputs alone', () => {
    const world = createMeridian();
    const state = meridianState(world);
    const pilot = new Pilot(world);
    const shell = newShell();
    const feels = new Feels(world, () => meridianFelt(state));
    const felt = new Map<Moment, string[]>();
    let last: Moment | null = null;
    const acts = play(world, state, pilot, 1300, undefined, (hands) => {
      stepShell(shell, state.voyager.body, hands.steer, [], 0, STEP);
      feels.step(state, hands, shell.pose.mood, STEP);
      const { moment } = feels;
      if (moment && moment !== last) felt.set(moment, [...(felt.get(moment) ?? []), `${state.time.toFixed(0)} ${pilot.name}`]);
      if (moment && moment !== 'brace') expect(Math.abs(hands.steer) <= 0.1 && Math.abs(hands.throttle) <= 0.1 && !hands.leap, `${moment} while the hands ask, ${pilot.name}`).toBe(true);
      last = moment;
    });
    console.log([...felt].map(([m, when]) => `${m}: ${when.join(', ')}`).join('\n'));
    const said = [...state.said];
    console.log(`departed at ${state.time.toFixed(0)}s`, acts.join(' > '));
    console.log(pilot.log.map((l) => `${l.at.toFixed(0)} ${l.phase}`).join(' | '));
    expect(state.story.act).toBe('departed');
    expect(acts).toEqual(['start', 'arrival', 'shards', 'foot', 'bays', 'crown', 'restart', 'after', 'departed']);
    expect(FIRST_VISIT.filter((w) => !said.includes(w))).toEqual([]);
    expect(said.indexOf('twenty-three')).toBeLessThan(said.indexOf('beam'));
    expect(state.scene.lampsLit).toBe(23);
    // It looks at the drive that answers, fears the blade it tore loose, and is glad.
    const at = (m: Moment) => (felt.get(m) ?? []).join(', ');
    expect(at('look')).toContain('hold the drive');
    expect(at('afraid')).toMatch(/hold the drive|the swell/);
    expect(at('glad')).toContain('the restart');
  });

  it('gathers itself for a leap at once, and looks at an organ that answers only when the hands are still', () => {
    const world = createMeridian();
    const state = restoreMeridian(world, { act: 'shards', beats: ['shards'], latches: [], journey: 0 }, 0);
    const feels = new Feels(world, () => meridianFelt(state));
    const goes = (seconds: number, hands: Partial<Hands>) => {
      const seen = new Set<Moment | null>();
      for (let t = 0; t < seconds; t += STEP) {
        step(world, state, { ...NO_HANDS, ...hands }, STEP);
        feels.step(state, { ...NO_HANDS, ...hands }, 'calm', STEP);
        seen.add(feels.moment);
      }
      return seen;
    };
    const ramp = earAt(state, world.plan.ears.find((e) => e.id === 'ramp')!);
    placeVoyager(state.voyager, v3(ramp.x + 30, 1.6, ramp.z + 20), 'skim', 0);
    goes(1, {});
    goes(0.1, { signal: true });
    expect(goes(1.5, {})).toContain('look');
    expect(goes(0.5, { throttle: 1 })).toEqual(new Set([null]));
    expect(goes(0.1, { leap: true })).toContain('brace');
  });
});
