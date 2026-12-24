import type { Frame } from '../../sim/world/frame';
import { add, approach, clamp, cross, dist, dot, len, lerpV, norm, POSE0, qAxis, scale, smooth, sub, v3, type Vec3 } from '../../sim/world/space';
import { say } from '../../sim/world/step';
import { type Guide, lead, newGuide, type Next } from '../../sim/world/guide';
import { eased, toward } from '../../sim/world/shot';
import type { Shot, Story, WorldState } from '../../sim/world/types';
import type { Hands } from '../../sim/world/voyager';
import { bargeAt } from './barges';
import { type ArchivePlan, BREAKER, CITY, FLOOD, RED, RISEN } from './plan';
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
  /** When a body first stood on top of the wall. */
  top: number;
  /** The story's shot as it is seen, on its way to the one it wants. */
  shots?: [Shot, Shot];
  /** Signals that run out through the wall's cells: where each began, and when. */
  rings: { at: Vec3; born: number; gain: number }[];
  /** How far the ending has gone, 0..1, as the picture asks it. */
  after: number;
  /** Metres the city stands higher in the rules than it did: the flood's fall, once it has fallen. */
  risen: number;
  guide: Guide;
  /** Seconds the Voyager has been by the lamp over the sea. */
  stood: number;
  /** When the lamp took the Voyager into its light, and from where. */
  left?: { when: number; from: Vec3; deck?: Vec3 };
}

/** Seconds from the first frame until idle hands are over the crest: a great wave has just struck the machine behind them. */
const CROSSES = 33.5;
const BURST = 2;
/** Seconds the lamp looks at whoever called it, and that it then leaves them be. */
const LOOKS = 8;
const LEAVES = 14;
/** Seconds the eye stays on the city for whoever has climbed the wall, unless they move. */
const STANDS = 7;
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

/** Where the great lamp hangs now, seen from the wall's lip and the crest. */
const LAMP = v3(1167, 850, 622);
/** Seconds after the latch before a hand on the controls takes the eye back from the ending. */
const WATCHES = 5;
/** The eye on the lip of the wall, over the whole drop: whoever stands on the walk behind it sees only the sea. */
const LIP = v3(1160, 1226, 80);
/** Over the roofs beside the first pump: its price is out there, not at the wheel. A cut, there and back: between the two hang houses. */
const PRICE = { cut: 1,  position: v3(960, 110, 420), gaze: norm(v3(-0.7, -0.26, 0.8)), fov: 68 };
/** Off over the roofs in the west, where the wall, the breach and what sits in it are one picture. */
const WHOLE = { position: v3(-1230, 455, 1900), gaze: norm(v3(1350, -70, -1570)), fov: 60 };
/** From over the breaker, past the Voyager at it, down the length of the wall to the west and the city under it. */
const HELD_AT = { position: v3(80, 650, -40), gaze: norm(v3(-1, -0.24, 0.84)), fov: 64 };
/** Over the Voyager on the crest, past the breaker, at the lamp where it ends and the sea under it. */
const SEAWARD = { position: v3(-14, 664, 46), gaze: norm(v3(464, 210, -500)), fov: 62 };
const lifted = (shot: Shot, by: number): Shot => ({ ...shot, position: add(shot.position, v3(0, by, 0)) });

/** What the story asks to be watched: the city from the lip of the wall, whoever looks back from the lamp, and the end. */
function watched(state: WorldState<ArchiveScene>, hands: Hands): Shot | undefined {
  const s = state.scene;
  const { at, mode } = state.voyager;
  const { act, since, beats } = state.story;
  const moves = Math.abs(hands.steer) + Math.abs(hands.throttle) > 0.05 || !!hands.leap;
  if (act === 'visit') {
    if (state.ears.get('pump')?.hearing && s.pump > 0.12) return PRICE;
    const high = at.y > 1190 && at.z < 70;
    if (high && mode === 'skim' && once(state, 'top')) s.top = state.time;
    if ((state.ears.get('breaker')?.held ?? 0) > 0.8) return HELD_AT;
    if (state.time - s.looks < LOOKS + 1.5) return high ? { position: LIP, gaze: norm(sub(LAMP, LIP)), fov: 42 } : toward(at, LAMP, 26, 11, 46);
    if (moves) s.top = -LEAVES;
    return state.time - s.top < STANDS ? { position: LIP, gaze: norm(v3(-0.62, -0.42, 0.9)), fov: 68 } : undefined;
  }
  if (beats.has('free') || s.after >= 1 || (since > WATCHES && moves)) {
    beats.add('free');
    return undefined;
  }
  if (s.after > 0.7) return lifted(SEAWARD, s.risen);
  // Back from the breaker, as it falls, until the wall it held up is all in sight.
  const away = smooth((since - 2) / 12);
  const arc = v3(0, 160 * Math.sin(Math.PI * away), 0);
  return lifted({ position: add(lerpV(HELD_AT.position, WHOLE.position, away), arc), gaze: norm(lerpV(HELD_AT.gaze, WHOLE.gaze, smooth(away * 1.3))), fov: HELD_AT.fov + (WHOLE.fov - HELD_AT.fov) * away }, s.risen);
}

/**
 * Sets a part of the world where the story has it now, whatever the rules for what falls would do with it. They ask only
 * how high its middle is over the sea: it is given one far above.
 */
const ALOFT = v3(0, 1e6, 0);
function hold(state: WorldState<ArchiveScene>, part: string, p: Vec3, yaw = 0): void {
  const pose = { p, q: qAxis(v3(0, 1, 0), yaw) };
  const known = state.free.get(part);
  if (known) Object.assign(known, { pose, vel: v3() });
  else state.free.set(part, { part, pose, vel: v3(), spin: v3(), middle: ALOFT, half: v3(), lies: POSE0.q });
}

/** The way in from the red sea, closed, m/s. */
const COMES = 75;
/** Carries the Voyager in along a straight slant, until its plates open and the hands have it. Whether it is still on its way. */
function flown(plan: ArchivePlan, state: WorldState<ArchiveScene>, dt: number): boolean {
  const v = state.voyager;
  if (state.story.beats.has('opens')) return false;
  const to = sub(plan.wings, v.at);
  const left = len(to);
  if (left > 1) {
    v.mode = 'adrift';
    v.vel = scale(to, COMES / left);
    v.at = add(v.at, scale(v.vel, dt));
    v.yaw = Math.atan2(-to.x, -to.z);
    return true;
  }
  state.story.beats.add('opens');
  opens(state);
  return false;
}

/** The Voyager's plates spread where it is, on its way over the crest, and the hands have it. */
export function opens({ voyager: v }: WorldState): void {
  const b = v.body;
  Object.assign(b, { x: v.at.x, y: v.at.y, z: v.at.z, vx: -Math.sin(v.yaw) * 24, vy: -4, vz: -Math.cos(v.yaw) * 24, yaw: v.yaw, mode: 'lift', touching: 'air', support: 0, air: 5 });
  b.glide.value = 1;
  v.mode = 'lift';
  v.since = 0;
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
  hold(state, RED, v3(0, s.red + s.risen, 0));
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
  if (v.mode !== 'adrift' && v.at.z < 40 && state.time > 6 && once(state, 'wall')) say(plan, state, 'wall');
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

/** The one next thing: the first pump, the lamp from anywhere, the breaker, and at the end the lamp over the sea. */
export function next(plan: ArchivePlan, state: WorldState<ArchiveScene>): Next | undefined {
  const { act, beats } = state.story;
  if (state.voyager.mode === 'adrift' || state.shot) return undefined;
  if (act === 'after') return beats.has('free') && state.scene.after >= 1 ? { id: 'out', at: overSea(plan, state) } : undefined;
  if (act !== 'visit') return undefined;
  const id = beats.has('pump') ? (beats.has('lamp') ? 'breaker' : 'lamp') : 'pump';
  return { id, ear: id, at: plan.ears.find((e) => e.id === id)!.at };
}

/** Where the lamp hangs once it watches the sea. */
const overSea = ({ info }: ArchivePlan, state: WorldState<ArchiveScene>): Vec3 => {
  const [x, y, z] = info.lamp.after.at;
  return v3(x, y + state.scene.risen, z);
};
/** How near the lamp its light takes hold, seconds it holds the Voyager before it takes it by itself, and until it is gone. */
const TAKES = { near: 95, waits: 6, gone: 12 };

/** The way out: whoever stands by the lamp over the sea is taken along its light, at a push of the hands or in the end by itself. */
function leaves(plan: ArchivePlan, state: WorldState<ArchiveScene>, hands: Hands, dt: number): void {
  const s = state.scene;
  const v = state.voyager;
  const lamp = overSea(plan, state);
  if (!s.left) {
    if (s.after < 1) return;
    if (dist(v.at, lamp) <= TAKES.near) {
      s.stood += dt;
      const goes = !v.run && s.stood > 1 && (hands.leap || hands.throttle > 0.1);
      if (!goes && s.stood < TAKES.waits) return;
      s.left = { when: state.time, from: { ...v.at } };
    } else {
      s.stood = 0;
      if (dist(v.at, add(BREAKER.at, v3(0, s.risen, 0))) > 55) return;
      say(plan, state, 'cross');
      if (!hands.signal || v.body.signal.held < 2) return;
      s.left = { when: state.time + 12, from: add(lamp, v3(-46, 42, -35)), deck: { ...v.at } };
    }
  }
  const t = state.time - s.left.when;
  v.mode = 'adrift';
  delete v.on;
  delete v.run;
  delete v.ride;
  // An answering call at the breaker lifts the Voyager clear of the deck and out to the lamp.
  if (s.left.deck && t < 0) {
    const u = smooth((t + 12) / 12);
    const at = lerpV(s.left.deck, s.left.from, u);
    at.y += 135 * Math.sin(Math.PI * u);
    v.vel = scale(sub(at, v.at), 1 / dt);
    v.at = at;
    return;
  }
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
  if (state.scene.left!.deck && t < 0) {
    const position = add(at, v3(-22, 9, 26));
    return { position, gaze: norm(v3(22, -5, -26)), fov: 62 };
  }
  const back = norm(v3(-vel.x, 0, -vel.z));
  const side = cross(back, v3(0, 1, 0));
  const position = add(at, add(scale(back, -26), add(scale(side, 9), v3(0, 5 + Math.min(t, 12) * 0.4, 0))));
  return { position, gaze: norm(add(back, add(scale(side, -0.3), v3(0, -0.12, 0)))), fov: 58 };
}

export function archiveStory(plan: ArchivePlan): Story<ArchiveScene> {
  return {
    scene: () => ({ clock: nextStrike(plan.wings.x, GREAT) - (CROSSES - BURST), red: SEA, pump: 0, wheel: 0, gaze: 0, looks: -LEAVES, top: -LEAVES, rings: [], after: 0, risen: 0, guide: newGuide(), stood: 0 }),
    step(_p, state, hands, dt, frame) {
      const s = state.scene;
      if (!state.free.has(RED)) hold(state, RED, v3(0, s.red, 0));
      s.clock += dt;
      bear(state, dt, frame);
      const water = s.risen ? s.risen - FLOOD : 0;
      plan.fleet.forEach((b, i) => {
        const now = bargeAt(b, s.clock);
        hold(state, `barge-${i}`, v3(b.x, now.grown > 0.6 ? now.y + water : -60, now.z), now.yaw);
      });

      const v = state.voyager;
      if (state.story.act === 'start') {
        const done = !flown(plan, state, dt) && (v.at.z > OPENED || v.since > HELD || v.vel.z < 5 || v.touch.medium === 'water');
        if (done) {
          state.story = { ...state.story, act: 'visit', since: 0 };
          delete state.shot;
        } else state.shot = comingIn(v.at, v.vel);
      }
      if (v.mode !== 'adrift') tame(state);
      organs(plan, state, dt);
      ending(plan, state);
      leaves(plan, state, hands, dt);
      if (state.story.act !== 'start') {
        const shot = s.left ? leaving(state) : watched(state, hands);
        if (shot?.cut) (state.shot = shot), delete s.shots;
        else if (shot) state.shot = eased(s, shot, dt);
        else {
          delete state.shot;
          delete s.shots;
        }
      }
      lead(plan, state, s.guide, next(plan, state), dt);
    },
  };
}
