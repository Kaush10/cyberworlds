import { describe, expect, it } from 'vitest';
import { LEAN } from '../../src/sim/people';
import { placeVoyager } from '../../src/sim/world/body';
import type { Vec3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import { type Hands, NO_HANDS } from '../../src/sim/world/voyager';
import { bayPoint, LANDING_X, RIBS, ROUTE_RIB, uOfX } from '../../src/worlds/meridian/bay';
import { newDescendants } from '../../src/worlds/meridian/descendants';
import { createMeridian, type MeridianState, restoreMeridian } from '../../src/worlds/meridian/world';

const world = createMeridian();
const U = uOfX(LANDING_X);
/** Off the landing, `out` metres from the foot of the bay, facing it. */
function off(out: number, beats = ['shards']): MeridianState {
  const state = restoreMeridian(world, { act: 'shards', beats, latches: [], journey: 0 }, 0);
  const [from, to] = [bayPoint(U, out, 1.5), bayPoint(U, 60, 1.5)];
  placeVoyager(state.voyager, from, 'skim', Math.atan2(from.x - to.x, from.z - to.z));
  return state;
}
const beings = (state: MeridianState) => state.scene.descendants.people.beings;
function go(state: MeridianState, seconds: number, hands: (s: MeridianState) => Partial<Hands> = () => ({}), each?: () => void) {
  for (let i = 0; i < seconds / STEP; i++) {
    step(world, state, { ...NO_HANDS, ...hands(state) }, STEP);
    each?.();
  }
}
const flat = (a: { x: number; z: number }, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
const speed = (s: MeridianState) => Math.hypot(s.voyager.vel.x, s.voyager.vel.z);
/** Comes in under its own way and stops off the landing's edge. */
const visit = (s: MeridianState): Partial<Hands> => (flat(bayPoint(U, 78, 0), s.voyager.at) > 24 && speed(s) < 13 ? { throttle: 0.6 } : {});

describe('the thirty-one, in the world as it is played', () => {
  it('are left alone until the Voyager comes; then they stand up for it, all at once, and then turn away and go down', () => {
    const state = off(230);
    go(state, 2);
    expect(beings(state)).toHaveLength(31);
    expect(beings(state).every((b) => b.mood === 'free')).toBe(true);
    let tall = 0;
    go(state, 26, visit, () => (tall = Math.max(tall, beings(state).filter((b) => b.mood === 'noticed' && b.tilt > 1).length)));
    expect(tall).toBeGreaterThan(20);
    go(state, 14, visit);
    const down = beings(state).filter((b) => b.mood === 'away' && b.base < 0.1);
    expect(down.length).toBeGreaterThan(20);
    expect(beings(state).every((b) => b.glow < 0.2)).toBe(true);
    // Only now is there anything to say.
    expect(state.said.has('descendants')).toBe(true);
  });

  it('a call brings those who turned away up again, as it reaches each of them, and their lamps answer it', () => {
    const state = off(230);
    go(state, 45, visit);
    const near = beings(state).filter((b) => flat(b, state.voyager.at) < 60 && b.mood === 'away' && b.lamp > 0);
    expect(near.length).toBeGreaterThan(2);
    const heard = new Map<number, number>();
    const from = state.time;
    go(state, 0.1, () => ({ signal: true }));
    go(state, 6, undefined, () => { for (const b of beings(state)) if (b.mood === 'noticed' && !heard.has(b.id)) heard.set(b.id, state.time - from); });
    for (const b of near) expect(heard.get(b.id), `${b.id}`).toBeCloseTo(flat(b, state.voyager.at) / 340, 0);
    go(state, 2);
    for (const b of beings(state).filter((o) => near.some((n) => n.id === o.id))) expect(b.tilt, `${b.id}`).toBeGreaterThan(0.9);
  });

  it('once the blade has fallen they all lean to the foot of the one rib that leads up, lamps high', () => {
    const state = off(230, ['shards', 'descendants', 'drive-broke']);
    go(state, 30);
    const foot = bayPoint(RIBS[ROUTE_RIB]!, 0, 0);
    for (const b of beings(state)) {
      const turn = Math.atan2(foot.z - b.z, foot.x - b.x) - b.heading;
      expect(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))), `${b.id} faces it`).toBeLessThan(0.1);
      expect(b.tilt, `${b.id} leans`).toBeGreaterThan(LEAN.greet.tilt - 0.2);
    }
  });

  it('stand up with the ring as it rises, and two lie looking up when the Voyager comes back', () => {
    const state = off(230);
    state.scene.restart = state.time;
    go(state, 20);
    expect(beings(state).filter((b) => b.tilt > 0.9).length).toBeLessThan(10);
    go(state, 94);
    expect(beings(state).every((b) => b.tilt > 1.2)).toBe(true);
    state.scene.descendants = newDescendants('returned');
    state.scene.returned = true;
    go(state, 5);
    expect(beings(state).filter((b) => b.lie === 1)).toHaveLength(2);
  });

  it('are what there is to look at while they attend to the Voyager, and the way on is shown again after', () => {
    const state = off(230);
    let met = 0;
    go(state, 26, visit, () => {
      if (speed(state) > 1 || !beings(state).some((b) => b.mood === 'noticed' && flat(b, state.voyager.at) < 40)) return;
      met++;
      expect(flat(state.heed!.at, bayPoint(U, 45, 0))).toBeLessThan(35);
    });
    expect(met).toBeGreaterThan(100);
    go(state, 40);
    expect(state.heed && flat(state.heed.at, bayPoint(U, 45, 0))).toBeGreaterThan(35);
  });
});
