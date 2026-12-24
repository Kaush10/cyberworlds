import { windAt, windPath } from '../../sim/world/airs';
import { type Guide, lead, newGuide, type Next } from '../../sim/world/guide';
import { eased, toward } from '../../sim/world/shot';
import { add, compose, cross, dist, lerpV, norm, type Pose, POSE0, scale, smooth, sub, v3, type Vec3 } from '../../sim/world/space';
import { say, sound } from '../../sim/world/step';
import type { Shot, Story, WorldState } from '../../sim/world/types';
import type { Hands } from '../../sim/world/voyager';
import { type Balance, fallen, GONE, jolted, level, leaned, swing, TOUCH, weigh } from './motion';
import { bareTop, HEART, LOT, STOP, townPart, type ZenithPlan } from './plan';
import { engine, LEVEL } from './shapes';

/**
 * What happens at the Zenith: the wind brings the Voyager in; a well is filled and the city leans to it; a town is let go
 * while the Voyager stands with the crowd; the wind takes it to the thread that holds nothing, and a call held into what
 * is there stops the engine that makes the cloud. The floor opens on every town they ever let go. Pure: it reads the
 * step's events and writes angles, the fall, the winds, the eye and the words.
 */
export interface ZenithScene {
  balance: Balance;
  /** Seconds since the mouth opened, under 0 before; undefined while the lot is not yet cast. */
  lot?: number;
  /** How far the cloud has opened, 0..1. */
  after: number;
  guide: Guide;
  /** The story's shot as it is seen, on its way to the one it wants. */
  shots?: [Shot, Shot];
  /** Whoever moved while something was shown has their own eye back, until the next. */
  looked?: 'lot' | 'after';
  /** When the thread took the Voyager. */
  left?: number;
}
export type ZenithState = WorldState<ZenithScene>;

/** Seconds from the Voyager's coming among the crowd to the opening of the mouth. */
const CAST = 9;
/** What was hanging is told of once it is this long under the cloud. */
const TOLD = TOUCH + 5;
/** Seconds from the stop's latch until the cloud begins to go, and until it is open. */
const HANGS = 1.5;
const OPENS = 20;
/** The cloud takes the falling town, not the rules for what drops into a sea: its middle is kept where they never look. */
const ALOFT = v3(0, 1e6, 0);
/** Metres from a well at which it is worth calling into. */
const BY = 460;

/** Before the mouth opens the eye goes to the edge, over the heads of the crowd; it leaves after the town and goes down with it to where the cloud takes it. */
const EDGE = { eye: engine(-990, -4297.55, 4137.6), look: engine(-963.62, -4201.09, 4121.1), pit: engine(100, -2069, 750) };
const DOWN = [EDGE.eye, engine(-960, -4080, 4230), engine(-640, -3900, 3700), engine(-900, -4150, 2350)] as const;
function falls(lot: number): Shot {
  const k = smooth((lot - 8) / 20), j = 1 - k, [a, b, c, d] = DOWN;
  const position = add(add(scale(a, j ** 3), scale(b, 3 * j * j * k)), add(scale(c, 3 * j * k * k), scale(d, k ** 3)));
  const to = lerpV(add(position, scale(sub(EDGE.look, EDGE.eye), 22)), EDGE.pit, smooth((lot - 9) / 14));
  return { position, gaze: norm(sub(to, position)), fov: 54 };
}
/** Far out behind the sixth thread: its stumps, the city past them, and all that the cloud lay on. */
const WHOLE: Shot = { position: engine(-3400, -10800, 5700), gaze: norm(sub(engine(200, 0, 1750), engine(-3400, -10800, 5700))), fov: 42 };
/** Over the Voyager, at the city and what falls from its heart. */
const across = (at: Vec3): Shot => toward(at, add(HEART, v3(0, 500, 0)), 32, 13, 54);

/** What the story asks to be watched: the town let go, whoever holds the stop, and what lay under the cloud. */
function watched(state: ZenithState, hands: Hands): Shot | undefined {
  const { scene: s, story, voyager: { at } } = state;
  const moves = Math.abs(hands.steer) + Math.abs(hands.throttle) > 0.05 || !!hands.leap;
  if (story.act === 'after') {
    const t = story.since;
    if (s.looked === 'after' || t > 31 || (t > 5 && moves)) return void (s.looked = 'after');
    // Back until all of it is in sight; and home to the Voyager, once it is open.
    const away = smooth((t - 2) / 11) * (1 - smooth((t - 22) / 8)), near = across(at);
    return { position: lerpV(near.position, WHOLE.position, away), gaze: norm(lerpV(near.gaze, WHOLE.gaze, away)), fov: near.fov + (WHOLE.fov - near.fov) * away };
  }
  if ((state.ears.get(STOP)?.held ?? 0) > 0.8) return across(at);
  const { lot } = s;
  if (lot === undefined || lot < -3 || s.looked) return undefined;
  if (lot > TOLD + 7 || (lot > 3 && moves)) return void (s.looked = 'lot');
  // Then the one thing here that holds nothing.
  return lot > TOLD ? toward(at, bareTop, 30, 6, 50) : falls(lot);
}

/** The one next thing, or the nearest of the wind that goes there. */
export function next(of: ZenithPlan, state: ZenithState): Next | undefined {
  const { scene: s, story: { act, beats }, voyager: { at } } = state;
  if (state.shot || !beats.has('city') || windAt(of.winds, at, state.lulled)) return undefined;
  const wind = (id: string): Next => ({ id, at: windPath(of.winds.find((w) => w.id === id)!).nearest(at).point });
  const low = at.y < LEVEL + 2400;
  if (act === 'after') return s.after < 1 ? undefined : wind(low ? 'lifts' : 'back');
  if (beats.has('gone')) return low ? wind('lifts') : { id: STOP, ear: STOP, at: of.ears.find((e) => e.id === STOP)!.at };
  if (s.lot !== undefined) return undefined;
  const well = beats.has('leaned') ? undefined : of.ears.find((e) => e.job === 'water' && dist(e.at, at) < BY);
  if (well) return { id: well.id, ear: well.id, at: well.at };
  return low ? wind('up') : { id: 'terrace', at: of.terraces.cost.at };
}

/** How near the thread it takes hold; how fast it goes up at first, m/s, how much faster each second, and at most; how far off the steel. */
const TAKES = { near: 210, at: 24, gains: 9, most: 320, off: 46, gone: 12 };
/** The way out: round the thread and up it, with the light that climbs it. */
function leaves(of: ZenithPlan, state: ZenithState, dt: number): void {
  const { scene: s, voyager: v } = state;
  if (s.left === undefined) {
    if (s.after < 1 || dist(v.at, of.thread) > TAKES.near) return;
    s.left = state.time;
    v.mode = 'adrift';
    delete v.on;
    delete v.run;
    delete v.ride;
  }
  const t = state.time - s.left;
  const out = norm(v3(v.at.x, 0, v.at.z)), round = cross(v3(0, 1, 0), out);
  const want = add(add(scale(round, 15), scale(out, (TAKES.off - Math.hypot(v.at.x, v.at.z)) * 0.7)), v3(0, Math.min(TAKES.at + TAKES.gains * t, TAKES.most), 0));
  const k = 1 - Math.exp(-dt * 1.6);
  v.vel = lerpV(v.vel, want, k);
  v.at = add(v.at, scale(v.vel, dt));
  v.lie = { fwd: norm(lerpV(v.lie.fwd, norm(v.vel), k)), up: norm(lerpV(v.lie.up, out, k)) };
  v.yaw = Math.atan2(-v.lie.fwd.x, -v.lie.fwd.z);
  if (t > TAKES.gone && state.story.act !== 'departed') state.story = { ...state.story, act: 'departed', since: 0 };
}
/** Over it as it climbs, looking down past it along the thread at the city and at everything under that. */
function leaving({ voyager: { at } }: ZenithState): Shot {
  const out = norm(v3(at.x, 0, at.z)), position = add(at, add(scale(out, 15), v3(0, 23, 0)));
  return { position, gaze: norm(add(scale(out, -0.5), v3(0, -1, 0))), fov: 64 };
}

export function zenithStory(of: ZenithPlan): Story<ZenithScene> {
  const ways = of.wells.map((w) => w.way), L = 1400;
  return {
    scene: () => ({ balance: level(), after: 0, guide: newGuide() }),
    // What is kept at the sixth thread keeps quiet until one has seen what they do.
    deaf: (state, ear) => ear === STOP && !state.story.beats.has('gone'),
    step(plan, state, hands, dt) {
      const { scene: s } = state, { beats } = state.story;
      const once = (beat: string): boolean => !beats.has(beat) && !!beats.add(beat);
      const goes = (act: string) => (state.story = { ...state.story, act, since: 0 });
      if (once('woke')) say(plan, state, 'instructions');
      if (state.voyager.at.y > LEVEL + 1600 && once('over')) goes('over'), say(plan, state, 'floor');
      for (const e of state.events) {
        if (e.kind === 'latched' && e.ear === STOP) goes('after'), sound(state, 'clunk', state.voyager.at, 46, 1.4), sound(state, 'engine', HEART, 58, 12);
        if (e.kind !== 'enter') continue;
        if (e.place === 'city' && once('city')) goes('city'), say(plan, state, 'five');
        if (e.place === 'terrace' && once('lot')) (s.lot = -CAST), say(plan, state, 'lot');
        if (e.place === 'sixth' && beats.has('gone') && once('sixth')) say(plan, state, 'sixth');
      }
      const { act, since } = state.story;
      if (act === 'after' || act === 'departed') s.after = Math.min(1, Math.max(s.after, act === 'after' ? (since - HANGS) / OPENS : 1));
      if (s.after > 0.6 && once('below')) say(plan, state, 'below'), say(plan, state, 'chose');

      // Which winds blow.
      const { lulled } = state, blows = (id: string, on: boolean) => (on ? lulled.delete(id) : lulled.add(id));
      const open = s.after >= 1, gone = beats.has('gone');
      blows('in', !open);
      blows('up', !open);
      blows('over', gone && act !== 'after' && !open);
      blows('lifts', gone);
      blows('back', open);

      // The balance: water runs to the well a carrier is held into.
      const filling = of.ears.findIndex((e) => e.job === 'water' && state.ears.get(e.id)!.hearing);
      weigh(s.balance, ways, filling < 0 ? undefined : filling, dt);
      const off = Math.hypot(s.balance.east, s.balance.south);
      if (off > 0.006 && once('leaned')) say(plan, state, 'leans'), sound(state, 'groan', of.wells[0]!.at, 41, 3);
      // A thousandth of a degree moves nothing a millimetre near the eye, and lets a level city rest.
      state.angles.set('bead', off < 2e-5 ? 0 : s.balance.south);
      state.angles.set('city', off < 2e-5 ? 0 : s.balance.east);

      const jolt = s.lot === undefined ? 0 : jolted(s.lot);
      for (const t of of.held) state.angles.set(townPart(t.n), swing(t.n, t.L, state.time, jolt));
      state.angles.set(LOT, swing(of.held.length, L, state.time, 0));
      if (s.lot !== undefined && s.lot <= GONE) {
        const before = s.lot;
        s.lot += dt;
        if (before < 0 && s.lot >= 0) sound(state, 'lot', of.lotMouth);
        if (s.lot >= 0) state.free.set(LOT, { part: LOT, pose: compose(leaned(s.balance), lotFall(of, s.lot)), vel: v3(), spin: v3(), middle: ALOFT, half: v3(), lies: POSE0.q });
        if (s.lot > TOLD && once('gone')) goes('after the lot'), say(plan, state, 'gone');
        if (s.lot > GONE) state.gone.add(LOT), state.free.delete(LOT);
      }

      leaves(of, state, dt);
      const shot = s.left === undefined ? watched(state, hands) : leaving(state);
      if (shot) state.shot = eased(s, shot, dt, s.left === undefined ? undefined : scale(state.voyager.vel, dt));
      else delete state.shot, delete s.shots;
      lead(plan, state, s.guide, next(of, state), dt);
    },
  };
}

/** How the falling town's space is turned from how it hung, so many seconds into its fall. */
export function lotFall(of: Pick<ZenithPlan, 'lotMouth' | 'lotLeans'>, seconds: number): Pose {
  const m = of.lotMouth, at = fallen({ p: m, q: POSE0.q }, of.lotLeans, seconds);
  return compose(at, { p: v3(-m.x, -m.y, -m.z), q: POSE0.q });
}
