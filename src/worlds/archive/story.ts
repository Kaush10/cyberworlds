import type { Frame } from '../../sim/world/frame';
import { add, approach, clamp, cross, dist, dot, lerpV, norm, POSE0, scale, smooth, sub, v3, type Vec3 } from '../../sim/world/space';
import { say } from '../../sim/world/step';
import type { Goal } from '../../sim/world/guide';
import { eased, toward } from '../../sim/world/shot';
import type { Shot, Story, WorldState } from '../../sim/world/types';
import { bargeAtInto, type BargePose } from './barges';
import { type ArchivePlan, CITY, FLOOD, RED, RISEN } from './plan';
import { wallLine } from './solids';
import { nextStrike, SEA, seaAt } from './swell';

/** What happens at the Archive. Pure: it reads the step's events and writes the world's state. */
export interface ArchiveScene {
  /** Seconds on the clock the sea, the boats and the craft all keep. */
  clock: number;
  /** How high the red sea's face stands where the Voyager is out over it. */
  red: number;
  /** How fast the first pump's wheel turns, 0 still .. 1 drinking all the living can give, and how far round it is. */
  pump: number;
  wheel: number;
  /** How far the great lamp has turned from the wall to look at the Voyager, 0..1, and until when it goes on looking. */
  gaze: number;
  looks: number;
  /** The story's shot as it is seen, on its way to the one it wants. */
  shots?: [Shot, Shot];
  /** Signals that run out through the wall's cells: where each began, and when. */
  rings: { at: Vec3; born: number; gain: number }[];
  /** How far the ending has gone, 0..1, as the picture asks it. */
  after: number;
  /** Metres the city stands higher in the rules than it did: the flood's fall, once it has fallen. */
  risen: number;
  /** When the lamp took the Voyager into its light, and from where. */
  left?: { when: number; from: Vec3 };
}

/** Seconds from the first frame until the Voyager is over the crest, and just before that a great wave strikes the machine behind it. */
const CROSSES = 11;
const BURST = 2;
/** Seconds the lamp looks at whoever called it. */
const LOOKS = 8;
/** Seconds from the breaker's latch until the wall begins to go dark, and from there until the lamp stands over the sea. */
const FALLS = 2.2;
const ENDING = 26;
/** On the sea's own clock, the greatest group of waves the first hour has at the rib the fall leads to. */
const GREAT = 260;

/** Where the great lamp hangs now, seen from the wall's lip and the crest. */
const LAMP = v3(1167, 850, 622);
/** Over the roofs beside the first pump: its price is out there, not at the wheel. A cut, there and back: between the two hang houses. */
const PRICE = { cut: 1,  position: v3(960, 110, 420), gaze: norm(v3(-0.7, -0.26, 0.8)), fov: 68 };
/** Off over the roofs in the west, where the wall, the breach and what sits in it are one picture. */
const WHOLE = { position: v3(-1230, 455, 1900), gaze: norm(v3(1350, -70, -1570)), fov: 60 };
/** From over the breaker, past the Voyager at it, down the length of the wall to the west and the city under it. */
const HELD_AT = { position: v3(80, 650, -40), gaze: norm(v3(-1, -0.24, 0.84)), fov: 64 };
/** Over the Voyager on the crest, past the breaker, at the lamp where it ends and the sea under it. */
const SEAWARD = { position: v3(-14, 664, 46), gaze: norm(v3(464, 210, -500)), fov: 62 };
const lifted = (shot: Shot, by: number): Shot => ({ ...shot, position: add(shot.position, v3(0, by, 0)) });

/** What the story asks to be watched: the price of the pump, whoever looks back from the lamp, and the end. */
function watched(state: WorldState<ArchiveScene>): Shot | undefined {
  const s = state.scene;
  const { act, since } = state.story;
  if (act === 'visit') {
    if (state.ears.get('pump')!.hearing && s.pump > 0.12) return PRICE;
    if (state.ears.get('breaker')!.held > 0.8) return HELD_AT;
    return state.time - s.looks < LOOKS + 1.5 ? toward(state.voyager.at, LAMP, 26, 11, 46) : undefined;
  }
  if (s.after >= 1) return undefined;
  if (s.after > 0.7) return lifted(SEAWARD, s.risen);
  // Back from the breaker, as it falls, until the wall it held up is all in sight.
  // It goes up over the breaker's stacks before it goes along the wall.
  const away = smooth((since - 4.5) / 11);
  const arc = v3(0, 130 * smooth((since - 1.5) / 4.5) * (1 - away) + 160 * Math.sin(Math.PI * away), 0);
  return lifted({ position: add(lerpV(HELD_AT.position, WHOLE.position, away), arc), gaze: norm(lerpV(HELD_AT.gaze, WHOLE.gaze, smooth(away * 1.3))), fov: HELD_AT.fov + (WHOLE.fov - HELD_AT.fov) * away }, s.risen);
}

/**
 * Sets a part of the world where the story has it now, whatever the rules for what falls would do with it. They ask only
 * how high its middle is over the sea: it is given one far above.
 */
const ALOFT = v3(0, 1e6, 0);
const ZERO_V = v3();
const BARGE_POSE: BargePose = { z: 0, y: 0, yaw: 0, grown: 0 };
function hold(state: WorldState<ArchiveScene>, part: string, x: number, y: number, z: number, yaw = 0): void {
  const half = yaw * 0.5;
  const pose = { p: { x, y, z }, q: { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) } };
  const known = state.free.get(part);
  if (known) {
    known.pose = pose;
    known.vel = ZERO_V;
  } else state.free.set(part, { part, pose, vel: ZERO_V, spin: ZERO_V, middle: ALOFT, half: ZERO_V, lies: POSE0.q });
}

/** The red sea bears a body: its face goes up and down under it with the swell, eased over the short waves. */
function bear(state: WorldState<ArchiveScene>, dt: number, frame: Frame): void {
  const { at, vel } = state.voyager;
  const s = state.scene;
  if (at.z > 320 || at.y < 380) return;
  const local = (x: number, z: number) => seaAt(x, Math.min(z, -290), s.clock, s.after);
  const [x, z] = [at.x + vel.x * 0.3, at.z + vel.z * 0.3];
  const want = clamp(Math.max(local(at.x, at.z), local(x, z)), SEA - 25, SEA + 60) + 0.6;
  s.red = Math.abs(want - s.red) > 60 ? want : approach(s.red, want, 3, dt);
  // Under the overhang the swell breaks against stone. Leave room for the hull.
  if (state.voyager.on?.part === RED) {
    const roof = frame.ray(at, add(at, v3(0, 4, 0)), part => part !== CITY);
    if (roof) s.red = Math.min(s.red, roof.point.y - s.risen - 2.8);
  }
  hold(state, RED, 0, s.red + s.risen, 0);
}

const once = (state: WorldState<ArchiveScene>, beat: string): boolean => !state.story.beats.has(beat) && !!state.story.beats.add(beat);

/** What each thing that listens does while it is held, and what it says of itself. */
function organs(plan: ArchivePlan, state: WorldState<ArchiveScene>, dt: number): void {
  const s = state.scene;
  const v = state.voyager;
  const heard = (id: string) => !!state.ears.get(id)?.hearing;
  if (v.mode !== 'adrift' && v.at.z < 40 && state.time > 6 && once(state, 'wall')) say(plan, state, 'wall');
  // The pump turns while it is asked to, on what the homes about it burn; then it runs down and they come back.
  const drinks = state.story.act === 'after' ? s.after > 0.3 : heard('pump');
  s.pump = approach(s.pump, drinks ? 1 : 0, drinks ? 0.55 : 0.4, dt);
  s.wheel += s.pump * 1.5 * dt;
  if (state.ears.get('pump')!.latched && once(state, 'pump')) say(plan, state, 'pump');
  // The lamp leaves the wall for whoever calls to it, looks, and goes back to it.
  if (state.events.some((e) => e.kind === 'latched' && e.ear === 'lamp')) s.looks = state.time;
  const looking = state.time - s.looks < LOOKS && state.story.act === 'visit';
  s.gaze = approach(s.gaze, looking ? 1 : 0, 1.1, dt);
  if (!looking && s.gaze > 0.5 && once(state, 'lamp')) say(plan, state, 'lamp');
  // A call goes out through every cell of the wall near it, and a while later they play it back: they have kept it.
  for (const e of state.events) {
    if (e.kind !== 'signal' || Math.abs(v.at.z - wallLine(v.at.x)) > 260) continue;
    s.rings = [{ at: { ...v.at }, born: state.time, gain: 2.2 }, { at: { ...v.at }, born: state.time + 3, gain: 1.1 }];
    if (once(state, 'cells')) say(plan, state, 'cells');
  }
}

/** The wall gives up one stretch of its power, by the player's own hold on the breaker, and the rest follows by itself. */
function ending(plan: ArchivePlan, state: WorldState<ArchiveScene>): void {
  const s = state.scene;
  if (state.events.some((e) => e.kind === 'latched' && e.ear === 'breaker')) {
    state.story = { ...state.story, act: 'after', since: 0 };
    // The rules lift the city clear of its flood in one step, under everyone's feet; the picture lets the water down slowly.
    state.angles.set(CITY, RISEN);
    s.risen = FLOOD;
    if (!state.voyager.on) state.voyager.at = { ...state.voyager.at, y: (state.voyager.body.y += FLOOD) };
  }
  if (state.story.act !== 'after') return;
  const t = state.story.since;
  // The blade goes over its centre and falls open.
  state.angles.set('blade', Math.min(1.75, 0.55 * t * t * (0.4 + t)));
  s.after = clamp((t - FALLS) / ENDING, 0, 1);
  if (s.after > 0.3) state.gone.delete('feet');
  if (s.after > 0.6) state.gone.add('arm');
  if (s.after >= 1) state.gone.delete('arm-after');
  if (s.after > 0.75 && once(state, 'after')) (say(plan, state, 'after'), say(plan, state, 'chose'));
  if (s.after >= 1 && state.voyager.at.z < -450 && once(state, 'names')) say(plan, state, 'names');
}

/** The one next thing: the first pump, the lamp from anywhere, the breaker, and at the end the lamp over the sea. */
function next(plan: ArchivePlan, state: WorldState<ArchiveScene>): Goal | undefined {
  const { act, beats } = state.story;
  if (state.voyager.mode === 'adrift') return undefined;
  if (act === 'after') return state.scene.after >= 1 ? { id: 'out', label: 'Fly to the lamp over the sea', at: overSea(plan, state) } : undefined;
  if (act !== 'visit') return undefined;
  const [id, label] = !beats.has('pump') ? ['pump', 'Start the flood pump'] as const : !beats.has('lamp') ? ['lamp', 'Call to the great lamp'] as const : ['breaker', 'Pull the breaker'] as const;
  return { id, label, ear: id, at: plan.ears.find((e) => e.id === id)!.at };
}

/** Where the lamp hangs once it watches the sea. */
const overSea = ({ info }: ArchivePlan, state: WorldState<ArchiveScene>): Vec3 => {
  const [x, y, z] = info.lamp.after.at;
  return v3(x, y + state.scene.risen, z);
};
/** How near the lamp its light takes hold, and seconds until it is gone. */
const TAKES = { near: 110, gone: 12 };

/** The way out: whoever comes to the lamp over the sea is taken along its light. */
function leaves(plan: ArchivePlan, state: WorldState<ArchiveScene>): void {
  const s = state.scene;
  const v = state.voyager;
  const lamp = overSea(plan, state);
  if (!s.left) {
    if (s.after < 1 || dist(v.at, lamp) > TAKES.near) return;
    s.left = { when: state.time, from: { ...v.at } };
  }
  const t = state.time - s.left.when;
  v.mode = 'adrift';
  delete v.on;
  const [x, y, z] = plan.info.lamp.after.to;
  const way = norm(v3(x, y, z));
  // Off the arm over the lamp's head, down into its light, and out along it, faster and faster, over the red sea.
  const out = Math.max(0, t - 0.4);
  const gone = 5 * out * out;
  const off = sub(s.left.from, lamp);
  const along = dot(off, way);
  const over = scale(sub(off, scale(way, along)), 1 - smooth((along + gone - 25) / 200));
  v.at = add(lamp, add(scale(way, along + gone), over));
  v.vel = scale(way, 10 * out);
  v.yaw = Math.atan2(-way.x, -way.z);
  if (t > TAKES.gone && once(state, 'departed')) state.story = { ...state.story, act: 'departed', since: 0 };
}

/** Out ahead of the Voyager, looking back past it at the lamp that lights it, and the machine and the wall under that. */
function leaving(state: WorldState<ArchiveScene>): Shot {
  const { at, vel } = state.voyager;
  const t = state.time - state.scene.left!.when;
  const back = norm(v3(-vel.x, 0, -vel.z));
  const side = cross(back, v3(0, 1, 0));
  const position = add(at, add(scale(back, -26), add(scale(side, 9), v3(0, 5 + Math.min(t, 12) * 0.4, 0))));
  return { position, gaze: norm(add(back, add(scale(side, -0.3), v3(0, -0.12, 0)))), fov: 58 };
}

export function archiveStory(plan: ArchivePlan): Story<ArchiveScene> {
  const bargeKeys = plan.fleet.map((_, i) => `barge-${i}`);
  return {
    scene: () => ({ clock: nextStrike(-108, GREAT) - (CROSSES - BURST), red: SEA, pump: 0, wheel: 0, gaze: 0, looks: -99, rings: [], after: 0, risen: 0 }),
    step(_p, state, _hands, dt, frame) {
      const s = state.scene;
      if (!state.free.has(RED)) hold(state, RED, 0, s.red, 0);
      s.clock += dt;
      bear(state, dt, frame);
      const water = s.risen ? s.risen - FLOOD : 0;
      const fleet = plan.fleet;
      for (let i = 0; i < fleet.length; i++) {
        const b = fleet[i]!;
        bargeAtInto(b, s.clock, BARGE_POSE);
        hold(state, bargeKeys[i]!, b.x, BARGE_POSE.grown > 0.6 ? BARGE_POSE.y + water : -60, BARGE_POSE.z, BARGE_POSE.yaw);
      }

      if (state.story.act === 'start') state.story = { ...state.story, act: 'visit', since: 0 };
      organs(plan, state, dt);
      ending(plan, state);
      leaves(plan, state);
      const shot = s.left ? leaving(state) : watched(state);
      if (shot?.cut) (state.shot = shot), delete s.shots;
      else if (shot) state.shot = eased(s, shot, dt);
      else delete state.shot, delete s.shots;
      state.goal = next(plan, state);
    },
  };
}
