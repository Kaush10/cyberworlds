import { type Guide, lead, newGuide, type Next } from '../../sim/world/guide';
import { add, approach, clamp, cross, dist, len, lerpV, norm, scale, smooth, sub, v3, type Vec3 } from '../../sim/world/space';
import { say, sound } from '../../sim/world/step';
import type { Shot, Story, WorldState } from '../../sim/world/types';
import type { Hands } from '../../sim/world/voyager';
import { LANE, lifted, MOUNTAIN, type MountainPlan, RISE } from './plan';
import { FLOOR } from './rock';

/** What happens at the Crystalline Conduit. Pure: it reads the step's events and writes the world's state. */
export interface MountainScene {
  /** Metres the mountain stands under where it stood when the Voyager came: under 0, it has gone up. */
  drop: number;
  /** How far it has come down by itself since then. */
  creep: number;
  /** How far round the people have walked the drums, radians, and how hard they walk now, 0..1. */
  turn: number;
  pull: number;
  /** How much of each water still comes down under the lip, 0 dry .. 1. */
  flow: number[];
  /** How far the ending has gone, 0..1. */
  after: number;
  /** Lamps lifted to see who tapped: where, and when. */
  answers: { at: Vec3; born: number }[];
  guide: Guide;
  shots?: [Shot, Shot];
  /** Seconds the Voyager has waited in the light, and when the light took it, and from where. */
  stood: number;
  left?: { when: number; from: Vec3 };
}

/** Metres a minute the mountain comes down by itself, and the most it does in one visit. */
const CREEPS = 1;
const MOST = 5;
/** Metres a second the drums lift it while the crown is held, and it settles when let go. */
const LIFTS = 1.1;
const SETTLES = 0.45;
/** Seconds from the latch until it stands at its height. */
const RISES = 42;
/** Fastest the Voyager is carried in, m/s, and slowest at the end of it. */
const COMES = 78;

const once = (state: WorldState<MountainScene>, beat: string): boolean => !state.story.beats.has(beat) && !!state.story.beats.add(beat);

/** Low over the salt beside the Voyager as it is carried in, the mountain ahead; nearer, up, so the lamps under it show. */
function comingIn(plan: MountainPlan, at: Vec3, vel: Vec3): Shot {
  const fwd = norm(v3(vel.x, 0, vel.z));
  const side = cross(fwd, v3(0, 1, 0));
  const near = smooth(1 - dist(at, plan.comes.to) / 2400);
  const position = add(at, add(scale(fwd, -22 + 6 * near), add(scale(side, 7), v3(0, 3.5 + 9 * near, 0))));
  const toward = v3(-700, 240 + 120 * near, 0);
  return { position, gaze: norm(sub(toward, position)), fov: 54 + 6 * near };
}

/** Carries the Voyager in over the salt, low and fast, slowing at the end; then the hands have it, on the water. Whether it is still on its way. */
function carried(plan: MountainPlan, state: WorldState<MountainScene>, dt: number): boolean {
  const v = state.voyager;
  if (state.story.beats.has('landed')) return false;
  const to = sub(plan.comes.to, v.at);
  const left = len(to);
  if (left > 1.5) {
    const pace = Math.min(COMES, 22 + left * 0.12);
    v.mode = 'adrift';
    v.vel = scale(to, Math.min(pace, left / dt) / left);
    v.at = add(v.at, scale(v.vel, dt));
    v.yaw = Math.atan2(-to.x, -to.z);
    return true;
  }
  state.story.beats.add('landed');
  const b = v.body;
  Object.assign(b, { x: v.at.x, y: 0.4, z: v.at.z, vx: v.vel.x, vy: 0, vz: v.vel.z, yaw: v.yaw, mode: 'skim', touching: 'water', support: 1 });
  v.mode = 'skim';
  v.since = 0;
  return false;
}

/** The mountain as the drums and the creep have it: the rules lift it by turning it about its far line. */
function moves(plan: MountainPlan, state: WorldState<MountainScene>, dt: number): void {
  const s = state.scene;
  const { act, since } = state.story;
  const held = !!state.ears.get('crown')?.hearing;
  if (act === 'visit') {
    s.creep = Math.min(MOST, s.creep + (CREEPS / 60) * dt);
    s.drop = held ? Math.max(-RISE, s.drop - LIFTS * dt) : Math.min(s.creep, s.drop + SETTLES * dt);
  } else if (act === 'after') s.drop = s.creep - (s.creep + RISE) * smooth(since / RISES);
  s.after = act === 'after' ? clamp(since / RISES, 0, 1) : act === 'departed' ? 1 : 0;
  state.angles.set(MOUNTAIN, lifted(-s.drop));
  // The people walk the drums as hard as they are asked to; they always walk them a little.
  const asked = held || (act === 'after' && s.after < 1) ? 1 : state.ears.get('sluice')?.hearing ? 0.5 : 0.08;
  s.pull = approach(s.pull, asked, 1.2, dt);
  s.turn += s.pull * 0.25 * dt;
  // What the drums drink comes from the falls: as it rises they thin, all seven, and the one at the sluice goes first.
  const given = clamp((s.creep - s.drop) / (RISE * 0.7), 0, 0.92);
  s.flow = s.flow.map((f, i) => approach(f, i === 6 && state.ears.get('sluice')?.hearing ? 0 : 1 - given, 0.6, dt));
  if (s.creep - s.drop > 6 && once(state, 'up')) say(plan, state, 'up');
  if (s.creep > 1 && state.inside.has('slit') && once(state, 'lent')) say(plan, state, 'lent');
  if (s.flow[6]! < 0.25 && act === 'visit' && once(state, 'sluice')) say(plan, state, 'sluice');
  if (s.after > 0.45 && once(state, 'dry')) say(plan, state, 'dry');
  if (s.after >= 1 && once(state, 'through')) (say(plan, state, 'through'), say(plan, state, 'chose'));
}

/** A tap on the stone under the roof: the people about it lift their lamps to see who it was. */
function answer(plan: MountainPlan, state: WorldState<MountainScene>): void {
  const s = state.scene;
  for (const e of state.events) {
    if (e.kind !== 'signal' || e.carrier || e.medium !== 'structure' || !state.inside.has('slit')) continue;
    s.answers = [...s.answers.filter((a) => state.time - a.born < 12), { at: { ...state.voyager.at }, born: state.time }];
    sound(state, 'answer', state.voyager.at, 311, 0.6);
    if (once(state, 'people')) say(plan, state, 'people');
  }
}

/** Seconds after the latch before a hand on the controls takes the eye back, and the views the rise is watched from. */
const WATCHES = 6;
/** In under the roof by the crown, looking west down the slit to where the light comes in. */
const WEST = { position: v3(-1060, FLOOR + 22, 60), gaze: norm(v3(-1, 0.04, -0.05)), fov: 62 };
/** Out on the salt to the south-west, low: the whole mountain, the gap under it, and the falls going thin. */
const WHOLE = { cut: 1, position: v3(-1650, 26, 4300), gaze: norm(v3(1250, 300, -4300)), fov: 52 };

/** One shot goes over into the next with a soft start and a soft end. */
function eased(s: MountainScene, want: Shot, dt: number): Shot {
  const after = (a: Shot, b: Shot): Shot => {
    const k = 1 - Math.exp(-dt * 1.6);
    return { position: lerpV(a.position, b.position, k), gaze: norm(lerpV(a.gaze, b.gaze, k)), fov: a.fov + (b.fov - a.fov) * k };
  };
  const first = after(s.shots?.[0] ?? want, want);
  s.shots = [first, after(s.shots?.[1] ?? want, first)];
  return s.shots[1];
}

function watched(state: WorldState<MountainScene>, hands: Hands): Shot | undefined {
  const { act, since, beats } = state.story;
  const moving = Math.abs(hands.steer) + Math.abs(hands.throttle) > 0.05 || !!hands.leap;
  if (act === 'visit') return (state.ears.get('crown')?.held ?? 0) > 1.2 ? WEST : undefined;
  if (act !== 'after' || beats.has('free') || state.scene.after >= 1 || (since > WATCHES && moving)) {
    if (act === 'after') beats.add('free');
    return undefined;
  }
  return since < 9 ? WEST : WHOLE;
}

/** How near the light's line it takes hold, seconds it waits for the hands before it takes the Voyager itself, and until it is gone. */
const TAKES = { near: 90, waits: 6, gone: 16 };
/** The nearest point of the light's line through the slit. */
const onLane = (at: Vec3): Vec3 => v3(clamp(at.x, -2000, 2100), LANE.y, LANE.z);

/** The way out: whoever comes into the light running through the open slit is taken along it, east, and out over the salt. */
function leaves(state: WorldState<MountainScene>, hands: Hands, dt: number): void {
  const s = state.scene;
  const v = state.voyager;
  if (!s.left) {
    if (s.after < 1 || dist(v.at, onLane(v.at)) > TAKES.near) return void (s.stood = 0);
    s.stood += dt;
    const goes = !v.run && s.stood > 1 && (hands.leap || hands.throttle > 0.1);
    if (!goes && s.stood < TAKES.waits) return;
    s.left = { when: state.time, from: { ...v.at } };
  }
  const t = state.time - s.left.when;
  v.mode = 'adrift';
  delete v.on;
  delete v.run;
  delete v.ride;
  // Into the light, then along it, faster and faster, under the roof and out of the east mouth, and low over the salt.
  const gone = 4 * t * t;
  const x = s.left.from.x + gone;
  const into = smooth(t / 3);
  const out = smooth((x - 2300) / 1500);
  const y = lerpV(s.left.from, v3(0, LANE.y, LANE.z), into).y * (1 - out) + 40 * out;
  const z = s.left.from.z + (LANE.z - s.left.from.z) * into;
  v.vel = v3(8 * t, 0, 0);
  v.at = v3(x, y, z);
  v.yaw = -Math.PI / 2;
  if (t > TAKES.gone && once(state, 'departed')) state.story = { ...state.story, act: 'departed', since: 0 };
}

/** Out ahead of the Voyager, looking back past it down the lit slit, and the mountain over that. */
function leaving(state: WorldState<MountainScene>): Shot {
  const { at } = state.voyager;
  const t = state.time - state.scene.left!.when;
  const position = add(at, v3(26 + Math.min(t, 10), 4 + Math.min(t, 16) * 0.5, 9));
  return { position, gaze: norm(v3(-1, -0.06 + Math.min(t, 16) * 0.012, -0.28)), fov: 60 };
}

/** The one next thing: the sluice, then the crown, and at the end the light. */
function next(plan: MountainPlan, state: WorldState<MountainScene>): Next | undefined {
  const { act, beats } = state.story;
  if (state.voyager.mode === 'adrift' || state.shot) return undefined;
  if (act === 'after') return beats.has('free') && state.scene.after >= 1 ? { id: 'out', at: onLane(state.voyager.at) } : undefined;
  if (act !== 'visit') return undefined;
  const id = beats.has('sluice') ? 'crown' : 'sluice';
  return { id, ear: id, at: plan.ears.find((e) => e.id === id)!.at };
}

export function mountainStory(plan: MountainPlan): Story<MountainScene> {
  return {
    scene: () => ({ drop: 0, creep: 0, turn: 0, pull: 0.08, flow: plan.rock.info.falls.map(() => 1), after: 0, answers: [], guide: newGuide(), stood: 0 }),
    deaf: (state) => state.story.act !== 'visit',
    step(_p, state, hands, dt) {
      const v = state.voyager;
      const s = state.scene;
      if (state.time > 1.5 && once(state, 'woke')) say(plan, state, 'instructions');
      if (state.story.act === 'start') {
        if (state.time > 22 && once(state, 'seen')) say(plan, state, 'gap');
        if (carried(plan, state, dt)) state.shot = comingIn(plan, v.at, v.vel);
        else {
          state.story = { ...state.story, act: 'visit', since: 0 };
          delete state.shot;
        }
      }
      if (state.inside.has('slit') && once(state, 'under')) say(plan, state, 'slit');
      if (state.events.some((e) => e.kind === 'latched' && e.ear === 'crown')) state.story = { ...state.story, act: 'after', since: 0 };
      moves(plan, state, dt);
      answer(plan, state);
      leaves(state, hands, dt);
      if (state.story.act !== 'start') {
        const shot = s.left ? leaving(state) : watched(state, hands);
        if (shot?.cut !== undefined && shot.cut !== state.shot?.cut) (state.shot = shot), delete s.shots;
        else if (shot) state.shot = shot.cut !== undefined ? shot : eased(s, shot, dt);
        else {
          delete state.shot;
          delete s.shots;
        }
      }
      lead(plan, state, s.guide, next(plan, state), dt);
    },
  };
}
