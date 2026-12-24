import { compose, type Pose, POSE0, v3 } from '../../sim/world/space';
import { say, sound } from '../../sim/world/step';
import type { Story, WorldState } from '../../sim/world/types';
import { type Balance, fallen, GONE, jolted, level, leaned, swing, TOUCH, weigh } from './motion';
import { LOT, townPart, type ZenithPlan } from './plan';
import { LEVEL } from './shapes';

/**
 * What happens at the Zenith so far: the wind brings the Voyager in, a town is let go while it stands with the crowd, and
 * the city leans to whatever well is filled. Pure: it reads the step's events and writes angles, the fall and the words.
 */
export interface ZenithScene {
  balance: Balance;
  /** Seconds since the mouth opened, under 0 before; undefined while the lot is not yet cast. */
  lot?: number;
  /** How far the cloud has opened, 0..1: the ending's, not yet the player's to bring about. */
  after: number;
}
export type ZenithState = WorldState<ZenithScene>;

/** Seconds from the Voyager's coming among the crowd to the opening of the mouth. */
const CAST = 9;
/** What was hanging is told of once it is this long under the cloud. */
const TOLD = TOUCH + 5;

export function zenithStory(of: ZenithPlan): Story<ZenithScene> {
  const ways = of.wells.map((w) => w.way), L = 1400;
  return {
    scene: () => ({ balance: level(), after: 0 }),
    step(plan, state, _hands, dt) {
      const { scene: s, story } = state;
      const once = (beat: string): boolean => !story.beats.has(beat) && !!story.beats.add(beat);
      if (once('woke')) say(plan, state, 'instructions');
      if (state.voyager.at.y > LEVEL + 90 && once('over')) (story.act = 'over'), say(plan, state, 'floor');
      for (const e of state.events) {
        if (e.kind !== 'enter') continue;
        if (e.place === 'city' && once('city')) (story.act = 'city'), say(plan, state, 'five');
        if (e.place === 'terrace' && once('lot')) (s.lot = -CAST), say(plan, state, 'lot');
      }

      // The balance: water runs to the well a carrier is held into.
      const filling = of.ears.findIndex((e) => state.ears.get(e.id)!.hearing);
      weigh(s.balance, ways, filling < 0 ? undefined : filling, dt);
      if (Math.hypot(s.balance.east, s.balance.south) > 0.008 && once('leaned')) say(plan, state, 'leans');
      // A thousandth of a degree moves nothing a millimetre near the eye, and lets a level city rest.
      const still = Math.hypot(s.balance.east, s.balance.south) < 2e-5;
      state.angles.set('bead', still ? 0 : s.balance.south);
      state.angles.set('city', still ? 0 : s.balance.east);

      const jolt = s.lot === undefined ? 0 : jolted(s.lot);
      for (const t of of.held) state.angles.set(townPart(t.n), swing(t.n, t.L, state.time, jolt));
      state.angles.set(LOT, swing(of.held.length, L, state.time, 0));
      if (s.lot === undefined || state.gone.has(LOT)) return;
      const before = s.lot;
      s.lot += dt;
      if (s.lot < 0) return;
      if (before < 0) sound(state, 'lot', of.lotMouth);
      state.free.set(LOT, { part: LOT, pose: compose(leaned(s.balance), lotFall(of, s.lot)), vel: v3(), spin: v3(), middle: v3(), half: v3(), lies: POSE0.q });
      if (s.lot > TOLD && once('gone')) (story.act = 'after the lot'), say(plan, state, 'gone');
      if (s.lot > GONE) state.gone.add(LOT), state.free.delete(LOT);
    },
  };
}

/** How the falling town's space is turned from how it hung, so many seconds into its fall. */
export function lotFall(of: Pick<ZenithPlan, 'lotMouth' | 'lotLeans'>, seconds: number): Pose {
  const m = of.lotMouth, at = fallen({ p: m, q: POSE0.q }, of.lotLeans, seconds);
  return compose(at, { p: v3(-m.x, -m.y, -m.z), q: POSE0.q });
}
