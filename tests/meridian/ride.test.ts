import { describe, expect, it } from 'vitest';
import { placeVoyager } from '../../src/sim/world/body';
import { lineLength } from '../../src/sim/world/lines';
import { step, STEP } from '../../src/sim/world/step';
import { NO_HANDS, type Hands } from '../../src/sim/world/voyager';
import { bayPoint, RIB_NOTES, RIBS, ROUTE_RIB, uOfX } from '../../src/worlds/meridian/bay';
import { createMeridian, restoreMeridian, saveMeridian, type MeridianState, type MeridianWorld } from '../../src/worlds/meridian/world';

/** The Voyager on the water before rib i, facing it, in a world where the player already stands in the harbour. */
function before(world: MeridianWorld, i: number): MeridianState {
  const state = restoreMeridian(world, { act: 'foot', beats: ['shards', 'descendants', 'drive-broke'], latches: [], journey: 0 }, 0);
  const u = RIBS[i]!;
  const from = bayPoint(u, 120, 1.5);
  const foot = bayPoint(u, 0, 1.5);
  placeVoyager(state.voyager, from, 'skim', Math.atan2(from.x - foot.x, from.z - foot.z));
  return state;
}

const HANDS: Record<string, (t: number, rand: () => number) => Hands> = {
  still: () => ({ ...NO_HANDS, throttle: 1 }),
  swinging: (t) => ({ ...NO_HANDS, throttle: 1, steer: Math.sin(t * 3.3) > 0 ? 1 : -1 }),
  'hard over': () => ({ ...NO_HANDS, throttle: 1, steer: 1 }),
  mashing: (_t, rand) => ({ ...NO_HANDS, throttle: rand() * 2 - 1, steer: rand() * 2 - 1, signal: rand() > 0.5 }),
};

interface Told { to: number; time: number; top: number; clear: number; left: string; swung: number }

/** Drives up a rib with the given hands until the line lets go, and tells how it went. */
function ride(world: MeridianWorld, i: number, hands: (t: number, rand: () => number) => Hands): Told {
  const state = before(world, i);
  const line = world.lines.get(`rib-${i}`)!;
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const told: Told = { to: 0, time: 0, top: 0, clear: 99, left: '', swung: 0 };
  let held: Hands = NO_HANDS;
  let on = false;
  for (let k = 0; k < (on ? 40 : 12) / STEP; k++) {
    const r = state.voyager.ride;
    // Until it is on the rib it only drives at it; then the hands do as they like, changing ten times a second.
    if (k % 12 === 0) held = r ? hands(told.time, rand) : { ...NO_HANDS, throttle: 1 };
    step(world, state, held, STEP);
    const now = state.voyager.ride;
    if (now?.line === line.id) {
      on = true;
      told.to = Math.max(told.to, now.s / lineLength(line));
      told.time += STEP;
      told.top = Math.max(told.top, Math.hypot(state.voyager.vel.x, state.voyager.vel.y, state.voyager.vel.z));
      told.swung = Math.max(told.swung, Math.abs(now.swing));
      if (now.s > 30) told.clear = Math.min(told.clear, world.frame.nearest(state.voyager.at, 20).t);
    } else if (on) {
      told.left = `${state.voyager.mode} at ${told.to.toFixed(2)}`;
      break;
    }
  }
  return told;
}

describe('riding the ribs', () => {
  for (const [name, hands] of Object.entries(HANDS))
    it(`${name} hands: every rib carries you to the end of its beam, clear of the stone, and nothing but a leap lets go`, () => {
      const world = createMeridian();
      const bad: string[] = [];
      for (let i = 0; i < RIBS.length; i++) {
        const t = ride(world, i, hands);
        const line = `rib-${i}: ${t.time.toFixed(1)} s, top ${t.top.toFixed(0)} m/s, clear ${t.clear.toFixed(1)} m, swung ${t.swung.toFixed(2)}, ${t.left}`;
        console.log(line);
        if (t.to < 0.97 || t.clear < 1.2) bad.push(line);
      }
      expect(bad).toEqual([]);
    });

  it('a leap from any height throws it clear of the stone, and it flies', () => {
    const world = createMeridian();
    for (const share of [0.25, 0.4, 0.5, 0.6, 0.8]) {
      const state = before(world, 9);
      const line = world.lines.get('rib-9')!;
      let leapt = -1;
      for (let k = 0; k < 40 / STEP && (leapt < 0 || state.time - leapt < 3); k++) {
        const r = state.voyager.ride;
        const leap = leapt < 0 && !!r && r.s > share * lineLength(line);
        step(world, state, { ...NO_HANDS, throttle: 1, leap }, STEP);
        if (leap) leapt = state.time;
        if (leapt > 0 && state.time - leapt > 0.1 && state.time - leapt < 0.7) expect(state.voyager.mode, `leapt at ${share}`).toBe('lift');
        if (leapt > 0 && state.time - leapt > 0.5 && state.time - leapt < 0.6) expect(world.frame.nearest(state.voyager.at, 30).t, `leapt at ${share}`).toBeGreaterThan(3.5);
      }
      expect(leapt).toBeGreaterThan(0);
    }
  });

  it('driving fast along the quay past the feet of the ribs, none of them takes hold', () => {
    const world = createMeridian();
    const state = before(world, 0);
    placeVoyager(state.voyager, bayPoint(uOfX(560), 12.5, 3.7), 'skim', -Math.PI / 2);
    let taken = '';
    for (let k = 0; k < 14 / STEP; k++) {
      const u = uOfX(Math.min(1380, state.voyager.at.x));
      const ahead = bayPoint(u + 30, 12.5, 0);  // the way people walk, clear of the doors
      const want = Math.atan2(-(ahead.x - state.voyager.at.x), -(ahead.z - state.voyager.at.z));
      const off = Math.atan2(Math.sin(want - state.voyager.yaw), Math.cos(want - state.voyager.yaw));
      step(world, state, { ...NO_HANDS, throttle: 1, steer: Math.max(-1, Math.min(1, -off * 2)) }, STEP);
      if (state.voyager.ride) taken = state.voyager.ride.line;
    }
    expect(state.voyager.at.x).toBeGreaterThan(700);
    expect(taken).toBe('');
  });

  it('the route: up its rib, out through the tear, round over the open sky, and to a stand on still water', () => {
    const world = createMeridian();
    const state = before(world, ROUTE_RIB);
    let high = 0;
    for (let k = 0; k < 40 / STEP && !(state.story.act === 'bays' && Math.hypot(state.voyager.vel.x, state.voyager.vel.z) < 0.5); k++) {
      step(world, state, { ...NO_HANDS, throttle: state.voyager.run ? 1 : state.time < 12 ? 1 : 0, steer: state.voyager.ride ? Math.sin(state.time * 3.3) : 0 }, STEP);
      high = Math.max(high, state.voyager.at.y);
    }
    console.log(`stood at ${state.time.toFixed(1)} s, highest ${high.toFixed(0)} m`);
    expect(state.story.act).toBe('bays');
    expect(state.voyager.touch.part).toBe('landing');
  });

  it('each rib rings its own note as it is ridden over, once a ride, and is woken for good', () => {
    const world = createMeridian();
    const state = before(world, 9);
    const heard: number[] = [];
    for (let k = 0; k < 20 / STEP; k++) {
      step(world, state, { ...NO_HANDS, throttle: 1 }, STEP);
      for (const s of state.heard) if (s.kind === 'rib') heard.push(s.pitch!);
    }
    expect(heard).toEqual([RIB_NOTES[9]]);
    expect(new Set(RIB_NOTES).size).toBe(RIBS.length);
    expect(saveMeridian(state, 0).beats).toContain('rib-9');
  });
});
