import { add, approach, clamp, cross, lerpV, norm, qAxis, scale, smooth, sub, v3, type Vec3 } from '../../sim/world/space';
import { say } from '../../sim/world/step';
import type { Shot, Story, WorldState } from '../../sim/world/types';
import { bargeAt } from './barges';
import { type ArchivePlan, CITY, FLOOD, RED, RISEN } from './plan';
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
  /** Signals that run out through the wall's cells: where each began, and when. */
  rings: { at: Vec3; born: number; gain: number }[];
  /** How far the ending has gone, 0..1, as the picture asks it. */
  after: number;
  /** Metres the city stands higher in the rules than it did: the flood's fall, once it has fallen. */
  risen: number;
}

/** Seconds from the first frame until idle hands are over the crest: a great wave has just struck the machine behind them. */
const CROSSES = 33.5;
const BURST = 2;
/** Seconds the lamp looks at whoever called it, and that it then leaves them be. */
const LOOKS = 8;
const LEAVES = 14;
/** Seconds from the breaker's latch until the wall begins to go dark, and from there until the lamp stands over the sea. */
const FALLS = 2.2;
const ENDING = 42;
/** On the sea's own clock, the greatest group of waves the first hour has at the rib the fall leads to. */
const GREAT = 260;

/**
 * The first sight, held from the sea to the far side of the crest: low over the swell behind the Voyager with the machine's
 * back ahead, then up over its shoulder as the back runs out, so the whole city opens under both of them.
 */
function comingIn(at: Vec3, vel: Vec3): Shot {
  const fwd = norm(v3(vel.x, 0, vel.z));
  const side = cross(fwd, v3(0, 1, 0));
  const over = smooth((at.z + 330) / 330);
  const mixed = (a: number, b: number) => a + (b - a) * over;
  const position = add(at, add(scale(fwd, mixed(-24, -30)), add(scale(side, mixed(8, 5)), v3(0, mixed(6.5, 17), 0))));
  const sea = norm(sub(v3(90, 560, 60), position));
  const city = norm(v3(-0.12, -0.24, 1));
  return { position, gaze: norm(lerpV(sea, city, over)), fov: mixed(48, 68) };
}
/** Metres past the crest at which the eye is the player's own, and the most seconds it is held after the plates open. */
const OPENED = 190;
const HELD = 19;

/** The red sea bears a body: its face goes up and down under it with the swell, eased over the short waves. */
function bear(state: WorldState<ArchiveScene>, dt: number): void {
  const { at, vel } = state.voyager;
  const s = state.scene;
  if (at.z > 320 || at.y < 380) return;
  const local = (x: number, z: number) => seaAt(x, Math.min(z, -290), s.clock, s.after);
  const [x, z] = [at.x + vel.x * 0.3, at.z + vel.z * 0.3];
  const want = clamp(Math.max(local(at.x, at.z), local(x, z)), SEA - 25, SEA + 60) + 0.6;
  s.red = Math.abs(want - s.red) > 60 ? want : approach(s.red, want, 3, dt);
  state.free.get(RED)!.pose = { p: v3(0, s.red + s.risen, 0), q: qAxis(v3(0, 1, 0), 0) };
}

/** Fastest anything flies here, m/s. A line draws a body in much faster than that for an instant; let go in that instant, it must not keep it. */
const FASTEST = 92;
function tame(state: WorldState): void {
  const { body, run } = state.voyager;
  const speed = Math.hypot(body.vx, body.vy, body.vz);
  if (run || speed <= FASTEST) return;
  const k = FASTEST / speed;
  Object.assign(body, { vx: body.vx * k, vy: body.vy * k, vz: body.vz * k });
  state.voyager.vel = v3(body.vx, body.vy, body.vz);
}

const once = (state: WorldState<ArchiveScene>, beat: string): boolean => !state.story.beats.has(beat) && !!state.story.beats.add(beat);

/** What each thing that listens does while it is held, and what it says of itself. */
function organs(plan: ArchivePlan, state: WorldState<ArchiveScene>, dt: number): void {
  const s = state.scene;
  const v = state.voyager;
  const heard = (id: string) => !!state.ears.get(id)?.hearing;
  if (v.mode !== 'seed' && v.at.z < 40 && state.time > 6 && once(state, 'wall')) say(plan, state, 'wall');
  // The pump turns only while it is held, on what the homes about it burn; let go, it runs down and they come back.
  const drinks = state.story.act === 'after' ? s.after > 0.3 : heard('pump');
  s.pump = approach(s.pump, drinks ? 1 : 0, drinks ? 0.55 : 0.4, dt);
  s.wheel += s.pump * 1.5 * dt;
  if (s.pump > 0.7 && state.story.act === 'visit' && once(state, 'pump')) say(plan, state, 'pump');
  // The lamp leaves the wall for whoever calls through the iron, looks, and goes back to it.
  if (heard('lamp') && state.time - s.looks > LOOKS + LEAVES && state.story.act === 'visit') s.looks = state.time;
  const looking = state.time - s.looks < LOOKS && state.story.act === 'visit';
  s.gaze = approach(s.gaze, looking ? 1 : 0, 1.1, dt);
  if (!looking && s.gaze > 0.5 && once(state, 'lamp')) say(plan, state, 'lamp');
  // A tap on anything that stands goes out through every cell, and a while later they play it back: they have kept it.
  for (const e of state.events) {
    if (e.kind !== 'signal' || e.carrier || e.medium !== 'structure') continue;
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
}

export function archiveStory(plan: ArchivePlan): Story<ArchiveScene> {
  const loose = (state: WorldState<ArchiveScene>, part: string, p: Vec3, yaw = 0) => {
    const pose = { p, q: qAxis(v3(0, 1, 0), yaw) };
    const known = state.free.get(part);
    if (known) known.pose = pose;
    else state.free.set(part, { part, pose, vel: v3(), spin: v3(), rest: true });
  };
  return {
    scene: () => ({ clock: nextStrike(plan.start.wings!.x, GREAT) - (CROSSES - BURST), red: SEA, pump: 0, wheel: 0, gaze: 0, looks: -LEAVES, rings: [], after: 0, risen: 0 }),
    step(_p, state, _hands, dt) {
      const s = state.scene;
      if (!state.free.has(RED)) loose(state, RED, v3(0, s.red, 0));
      s.clock += dt;
      bear(state, dt);
      const water = s.risen ? s.risen - FLOOD : 0;
      plan.fleet.forEach((b, i) => {
        const now = bargeAt(b, s.clock);
        loose(state, `barge-${i}`, v3(b.x, now.grown > 0.6 ? now.y + water : -60, now.z), now.yaw);
      });

      const v = state.voyager;
      if (state.story.act === 'start') {
        const done = v.mode !== 'seed' && (v.at.z > OPENED || v.since > HELD || v.vel.z < 5 || v.touch.medium === 'water');
        if (done) {
          state.story = { ...state.story, act: 'visit', since: 0 };
          delete state.shot;
        } else state.shot = comingIn(v.at, v.vel);
      }
      if (v.mode !== 'seed') tame(state);
      organs(plan, state, dt);
      ending(plan, state);
    },
  };
}
