import type { Goal } from '../../sim/world/guide';
import { add, approach, clamp, cross, dist, norm, scale, smooth, sub, v3, type Vec3 } from '../../sim/world/space';
import { say } from '../../sim/world/step';
import type { Shot, Story, WorldState } from '../../sim/world/types';
import { eased } from '../../sim/world/shot';
import { BEAT, stroke } from './beat';
import { type HeliosPlan, housing, OPEN, RAM, slid } from './plan';

/** What happens at Helios Forge. Pure: it reads the step's events and writes the world's state. */
export interface HeliosScene {
  /** Blows struck since the first frame, and how fast they come now: one a beat while the beat is kept. */
  beat: number;
  rate: number;
  /** How hot the forge still is: 1 while it works, 0 once its last kiln is cold. */
  work: number;
  /** Metres each half of the ball has been pulled from its place. */
  open: number;
  /** How far through the hours the light has gone: 0 eclipse, 1 first light, 2 the sun, 3 daylight. */
  light: number;
  /** When the last blow fell, and when the jaws took hold. */
  stopped?: number;
  /** The story's shot as it is seen, on its way to the one it wants. */
  shots?: [Shot, Shot];
  /** When the light took the Voyager, and from where. */
  left?: { when: number; from: Vec3 };
}

/** Seconds a carrier held into the beat takes the keepers' feet, and how slowly the hammers then lose it. */
const LOSES = 3;
/** The slowest the hammers strike before they stop, as a share of the beat, and the point of a beat they then hang at. */
const LAST = 0.36;
const HUNG = 0.6;
/** Seconds after the last blow before the kilns begin to cool, and how long they take. */
const COOLS = { after: 4, over: 14 };
/** Seconds from the jaws' latch until the halves begin to part, and how long the pull takes. */
const PULL = { after: 2, over: 32 };
/** Seconds, once the sun stands free, until its light is day. */
const DAY = 6;

const once = (state: WorldState<HeliosScene>, beat: string): boolean => !state.story.beats.has(beat) && !!state.story.beats.add(beat);
const frac = (b: number) => b - Math.floor(b);
const hours = (open: number, since: number): number =>
  open < 40 ? 0 : open < 250 ? smooth((open - 40) / 210) : open < OPEN ? 1 + smooth((open - 250) / (OPEN - 250)) : 2 + smooth(since / DAY);

const looking = (cut: number, position: Vec3, at: Vec3, fov: number): Shot => ({ cut, position, gaze: norm(sub(at, position)), fov });

/** The views the ending is told in: the last blows, the claw at the ball, the first light on the landing, the sun, and day. */
const HAMMERS = looking(1, v3(1665, 928, 2565), v3(-560, -30, 900), 50);
const CLAW = looking(2, v3(980, 1160, 520), v3(380, 820, 0), 58);
const FIRST = looking(3, v3(-2350, 800, 1000), v3(0, 420, 1180), 52);
const SUN = looking(4, v3(0, 61, 1575), v3(0, 545, 0), 64);
const DAYLIGHT = looking(5, v3(-475, 917.5, -3000), v3(130, 345, 0), 60);

/** What the story asks to be watched: the hammers as they stop, and the halves as they part. */
function watched(state: WorldState<HeliosScene>): Shot | undefined {
  const s = state.scene;
  const { act } = state.story;
  if (act === 'stopping' || (act === 'silence' && s.stopped !== undefined && state.time - s.stopped < COOLS.after + 2)) return HAMMERS;
  if (act !== 'after' || s.light >= 3) return undefined;
  if (s.light >= 2.15) return DAYLIGHT;
  if (s.light >= 1.15) return SUN;
  if (s.open > 30) return FIRST;
  return CLAW;
}

/** The beat: struck on and on, until whoever keeps it is made to listen, and then the hammers lose it and hang. */
function beat(plan: HeliosPlan, state: WorldState<HeliosScene>, dt: number): void {
  const s = state.scene;
  const { act } = state.story;
  if (act === 'visit') {
    const held = state.ears.get('beat')?.held ?? 0;
    // The keepers falter while they listen, and the hammers with them.
    s.rate = approach(s.rate, 1 - 0.25 * clamp(held / LOSES, 0, 1), 3, dt);
    if (held > 1 && once(state, 'listening')) say(plan, state, 'listen');
  }
  if (act === 'stopping') {
    s.rate = Math.max(LAST * 0.9, (1 + state.story.since / LOSES) ** -1.4 * 0.75);
    const f = frac(s.beat + (s.rate * dt) / BEAT);
    if (s.rate <= LAST && f >= HUNG && frac(s.beat) < HUNG) {
      s.beat = Math.floor(s.beat) + HUNG;
      s.rate = 0;
      s.stopped = state.time;
      state.story = { ...state.story, act: 'silence', since: 0 };
      return;
    }
  }
  s.beat += (s.rate * dt) / BEAT;
}

/** The rams fall and rise with the beat, while there is steam to lift them. */
function rams(plan: HeliosPlan, state: WorldState<HeliosScene>): void {
  const s = state.scene;
  const lift = RAM * (s.work > 0.5 ? 1 - stroke(s.beat) : 1);
  for (let i = 0; i < plan.anvils.length; i++) state.angles.set(`ram-${i}`, slid.y(lift));
}

/** What the Voyager comes on and records as it goes. */
function notes(plan: HeliosPlan, state: WorldState<HeliosScene>): void {
  for (const e of state.events) {
    if (e.kind !== 'enter') continue;
    if (e.place === 'pier' && state.story.act === 'visit') say(plan, state, 'hammers');
    if (e.place === 'walk' && state.story.act === 'visit') say(plan, state, 'kept');
    if (e.place === 'tally') say(plan, state, 'tally');
  }
}

/** The forge's one story: the beat is stopped, the forge goes cold, the jaws take the steam and pull the ball apart. */
function story(plan: HeliosPlan, state: WorldState<HeliosScene>): void {
  const s = state.scene;
  const { act } = state.story;
  for (const e of state.events) {
    if (e.kind !== 'latched') continue;
    if (e.ear === 'beat' && act === 'visit') state.story = { ...state.story, act: 'stopping', since: 0 };
    if (e.ear === 'jaws' && act === 'silence') {
      state.story = { ...state.story, act: 'after', since: 0 };
      say(plan, state, 'jaws');
    }
  }
  if (s.stopped !== undefined) {
    const cold = state.time - s.stopped - COOLS.after;
    s.work = 1 - smooth(cold / COOLS.over);
    if (cold > -COOLS.after + 4.5) say(plan, state, 'silence');
    if (s.work < 0.4) say(plan, state, 'cold');
  }
  if (state.story.act !== 'after') return;
  const t = state.story.since;
  s.open = OPEN * smooth((t - PULL.after) / PULL.over);
  const free = t - PULL.after - PULL.over;
  s.light = hours(s.open, Math.max(0, free));
  state.angles.set('ballW', slid.x(-s.open));
  state.angles.set('ballE', slid.x(s.open));
  state.angles.set('armW', slid.x(-housing(s.open)));
  state.angles.set('armE', slid.x(housing(s.open)));
  if (s.open >= 60) state.gone.add('gap').add('beat');
  if (s.open >= OPEN / 2) state.gone.add('legs').delete('legs-out');
  if (s.light > 1.05) say(plan, state, 'day');
  if (s.light > 2.3) say(plan, state, 'lip');
  if (s.light >= 3 && once(state, 'chose')) say(plan, state, 'chose');
}

/** The one next thing: the keepers of the beat, then the jaws, and at the end the light over the open ball. */
function next(plan: HeliosPlan, state: WorldState<HeliosScene>): Goal | undefined {
  const { act, beats } = state.story;
  if (state.voyager.mode === 'adrift') return undefined;
  if (act === 'visit') return { id: 'beat', ear: 'beat', label: 'Quiet the hammers', at: plan.ears.find((e) => e.id === 'beat')!.at };
  if (act === 'silence') return state.scene.work < 0.6 ? { id: 'jaws', ear: 'jaws', label: 'Open the jaws from the rim', at: plan.ears.find((e) => e.id === 'jaws')!.at } : undefined;
  if (act === 'after') return beats.has('chose') ? { id: 'light', label: 'Fly up into the sunlight', at: UP_IN_IT } : undefined;
  return undefined;
}

/** Up in the sun's light over the slot between the halves, where the light takes the Voyager: how near, and how long until it is gone. */
const UP_IN_IT = v3(0, 1350, -500);
const TAKES = { near: 220, gone: 12 };
/** Toward the sun, as it stands over the north lip. */
const OUT = norm(v3(0, 0.375, -0.927));

/** The way out: whoever comes up into the light once the sun is free goes out along it. */
function leaves(state: WorldState<HeliosScene>): void {
  const s = state.scene;
  const v = state.voyager;
  if (!s.left) {
    if (!state.story.beats.has('chose') || dist(v.at, UP_IN_IT) > TAKES.near) return;
    s.left = { when: state.time, from: { ...v.at } };
  }
  const t = state.time - s.left.when;
  v.mode = 'adrift';
  delete v.on;
  // Out toward the sun, faster and faster.
  const out = Math.max(0, t - 0.4);
  const gone = 5 * out * out + 12 * out;
  // Drawn in over the slot between the halves as it goes, so it leaves by the middle of the light.
  const over = v3(-s.left.from.x * smooth(t / 10), 20 * smooth(t / 3), 0);
  v.at = add(s.left.from, add(scale(OUT, gone), over));
  v.vel = scale(OUT, 10 * out + 12);
  v.yaw = Math.atan2(-OUT.x, -OUT.z);
  if (t > TAKES.gone && once(state, 'departed')) state.story = { ...state.story, act: 'departed', since: 0 };
}

/** Seconds of the way out in which the bowl is looked back on, before the eye turns with the Voyager to the sun. */
const BACK = 4.2;

/** Out ahead of the Voyager, looking back past it at the sun's whole bowl; then behind it, and the sun it has let out before it. */
function leaving(state: WorldState<HeliosScene>): Shot {
  const { at } = state.voyager;
  const t = state.time - state.scene.left!.when;
  if (t > BACK) {
    const on = smooth((t - BACK) / (TAKES.gone - BACK));
    return { cut: 6, position: add(at, v3(8 - 6.5 * on, 2 - 8.5 * on, 21 + 5 * on)), gaze: norm(v3(-0.1 + 0.08 * on, 0.05 + 0.19 * on, -1)), fov: 58 };
  }
  const back = norm(v3(-OUT.x, 0, -OUT.z));
  const side = cross(back, v3(0, 1, 0));
  const position = add(at, add(scale(back, -28), add(scale(side, 10), v3(0, 6 + Math.min(t, 12) * 0.4, 0))));
  return { position, gaze: norm(add(back, add(scale(side, -0.3), v3(0, -0.2, 0)))), fov: 60 };
}

export function heliosStory(plan: HeliosPlan): Story<HeliosScene> {
  return {
    scene: () => ({ beat: 0, rate: 1, work: 1, open: 0, light: 0 }),
    deaf: (state, ear) => (ear === 'beat' ? state.story.act !== 'visit' : ear === 'jaws' ? state.story.act !== 'silence' || state.scene.work > 0.6 : false),
    step(_p, state, _hands, dt) {
      const v = state.voyager;
      if (state.story.act === 'start') {
        state.story = { ...state.story, act: 'visit', since: 0 };
        say(plan, state, 'instructions');
        say(plan, state, 'ball');
      }
      beat(plan, state, dt);
      rams(plan, state);
      notes(plan, state);
      story(plan, state);
      const was = v.at;
      leaves(state);
      const s = state.scene;
      const shot = s.left ? leaving(state) : watched(state);
      if (shot?.cut) (state.shot = shot), delete s.shots;
      // The way out goes faster than any easing could follow: its shot goes along with the Voyager.
      else if (shot) state.shot = eased(s, shot, dt, s.left ? sub(v.at, was) : undefined);
      else {
        delete state.shot;
        delete s.shots;
      }
      state.goal = next(plan, state);
    },
  };
}
