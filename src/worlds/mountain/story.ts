import type { Goal } from '../../sim/world/guide';
import { add, approach, clamp, dist, lerpV, norm, scale, smooth, v3, type Vec3 } from '../../sim/world/space';
import { eased } from '../../sim/world/shot';
import { say, sound } from '../../sim/world/step';
import type { Shot, Story, WorldState } from '../../sim/world/types';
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
  shots?: [Shot, Shot];
  /** When the light took the Voyager, and from where. */
  left?: { when: number; from: Vec3 };
}

/** Metres a minute the mountain comes down by itself, and the most it does in one visit. */
const CREEPS = 1;
const MOST = 5;
/** Metres a second the drums lift it while the crown is held, and it settles when let go. */
const LIFTS = 1.1;
const SETTLES = 0.45;
/** Seconds from the latch until it stands at its height. */
const RISES = 26;
const once = (state: WorldState<MountainScene>, beat: string): boolean => !state.story.beats.has(beat) && !!state.story.beats.add(beat);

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
  if (state.ears.get('sluice')!.latched && once(state, 'sluice')) say(plan, state, 'sluice');
  if (s.after > 0.45 && once(state, 'dry')) say(plan, state, 'dry');
  if (s.after >= 1 && once(state, 'through')) (say(plan, state, 'through'), say(plan, state, 'chose'));
}

/** A call under the roof: the people about it lift their lamps to see who it was. */
function answer(plan: MountainPlan, state: WorldState<MountainScene>): void {
  const s = state.scene;
  for (const e of state.events) {
    if (e.kind !== 'signal' || !state.inside.has('slit')) continue;
    s.answers = [...s.answers.filter((a) => state.time - a.born < 12), { at: { ...state.voyager.at }, born: state.time }];
    sound(state, 'answer', state.voyager.at, 311, 0.6);
    if (once(state, 'people')) say(plan, state, 'people');
  }
}

/** The views the rise is watched from. */
/** In under the roof by the crown, looking west down the slit to where the light comes in. */
const WEST = { position: v3(-1060, FLOOR + 22, 60), gaze: norm(v3(-1, 0.04, -0.05)), fov: 62 };
/** Out over the salt on the dark side, level with the cut and closing on it: the day opens under the mountain from end to end. */
const DARK = norm(v3(0.88, 0, -0.47));
const opens = (t: number): Shot => ({ cut: 1, position: add(v3(-50, FLOOR + 16, 0), scale(DARK, 3700 - 500 * t)), gaze: norm(v3(-DARK.x, 0.07 - 0.03 * t, -DARK.z)), fov: 56 });

function watched({ story: { act, since }, scene, ears }: WorldState<MountainScene>): Shot | undefined {
  if (act === 'visit') return ears.get('crown')!.held > 1.2 ? WEST : undefined;
  if (act !== 'after' || scene.after >= 1) return undefined;
  return since < 9 ? WEST : opens(smooth((since - 9) / (RISES - 9)));
}

/** How near the light's line it takes hold, and seconds until it is gone. */
const TAKES = { near: 90, gone: 16 };
/** The nearest point of the light's line through the slit. */
const onLane = (at: Vec3): Vec3 => v3(clamp(at.x, -2000, 2100), LANE.y, LANE.z);

/** The way out: whoever comes into the light running through the open slit is taken along it, east, and out over the salt. */
function leaves(state: WorldState<MountainScene>): void {
  const s = state.scene;
  const v = state.voyager;
  if (!s.left) {
    if (s.after < 1 || dist(v.at, onLane(v.at)) > TAKES.near) return;
    s.left = { when: state.time, from: { ...v.at } };
  }
  const t = state.time - s.left.when;
  v.mode = 'adrift';
  delete v.on;
  // Into the light, then along it, faster and faster to 120 m/s, under the roof and out of the east mouth, and low over
  // the salt for as long as the next world takes.
  const gone = t < 15 ? 4 * t * t : 900 + 120 * (t - 15);
  const x = s.left.from.x + gone;
  const into = smooth(t / 3);
  const out = smooth((x - 2300) / 1500);
  const y = lerpV(s.left.from, v3(0, LANE.y, LANE.z), into).y * (1 - out) + 40 * out;
  const z = s.left.from.z + (LANE.z - s.left.from.z) * into;
  v.vel = v3(Math.min(8 * t, 120), 0, 0);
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
function next(plan: MountainPlan, state: WorldState<MountainScene>): Goal | undefined {
  const { act, beats } = state.story;
  if (state.voyager.mode === 'adrift') return undefined;
  if (act === 'after') return state.scene.after >= 1 ? { id: 'out', label: 'Fly into the light under the mountain', at: onLane(state.voyager.at) } : undefined;
  if (act !== 'visit') return undefined;
  const [id, label] = beats.has('sluice') ? ['crown', 'Turn the great drum'] as const : ['sluice', 'Open the sluice'] as const;
  return { id, label, ear: id, at: plan.ears.find((e) => e.id === id)!.at };
}

export function mountainStory(plan: MountainPlan): Story<MountainScene> {
  return {
    scene: () => ({ drop: 0, creep: 0, turn: 0, pull: 0.08, flow: plan.rock.info.falls.map(() => 1), after: 0, answers: [] }),
    deaf: (state) => state.story.act !== 'visit',
    step(_p, state, _hands, dt) {
      const s = state.scene;
      if (state.story.act === 'start') {
        state.story = { ...state.story, act: 'visit', since: 0 };
        say(plan, state, 'instructions');
        say(plan, state, 'gap');
      }
      if (state.inside.has('slit') && once(state, 'under')) say(plan, state, 'slit');
      if (state.events.some((e) => e.kind === 'latched' && e.ear === 'crown')) state.story = { ...state.story, act: 'after', since: 0 };
      moves(plan, state, dt);
      answer(plan, state);
      leaves(state);
      const shot = s.left ? leaving(state) : watched(state);
      if (shot?.cut !== undefined && shot.cut !== state.shot?.cut) (state.shot = shot), delete s.shots;
      else if (shot) state.shot = shot.cut !== undefined ? shot : eased(s, shot, dt);
      else delete state.shot, delete s.shots;
      state.goal = next(plan, state);
    },
  };
}
