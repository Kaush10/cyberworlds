import { type Guide, lead, newGuide, type Next } from '../../sim/world/guide';
import { along as alongPath, type Path, pathOf } from '../../sim/world/path';
import { add, approach, clamp, cross, dist, dot, len, lerpV, norm, scale, smooth, sub, v3, type Vec3 } from '../../sim/world/space';
import { say, sound } from '../../sim/world/step';
import type { Shot, Story, WorldState } from '../../sim/world/types';
import type { Hands } from '../../sim/world/voyager';
import { BEAT, stroke } from './beat';
import { type HeliosPlan, housing, OPEN, RAM, slid } from './plan';
import { BALL } from './solids';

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
  /** How high the rams stand now, metres, and how fast they rose a step ago. */
  lift: number;
  rising: number;
  /** The most a ram carrying the Voyager has carried it up at, m/s, while it rose. */
  carried: number;
  /** Whether the Voyager was on a surface a step ago, and when it last left one at a leap. */
  grounded: boolean;
  /** The story's shot as it is seen, on its way to the one it wants. */
  shots?: [Shot, Shot];
  guide: Guide;
  /** Where along the seam its breath carries the Voyager, and how far to one side of its middle; when it last let go. */
  carry?: { s: number; off: Vec3 };
  dropped: number;
  /** Seconds the Voyager has stood on the north lip once the sun is out, and when the light took it, and from where. */
  stood: number;
  left?: { when: number; from: Vec3 };
}

/** Seconds a carrier held into the beat takes the keepers' feet, and how slowly the hammers then lose it. */
const LOSES = 4;
/** The slowest the hammers strike before they stop, as a share of the beat, and the point of a beat they then hang at. */
const LAST = 0.36;
const HUNG = 0.6;
/** Seconds after the last blow before the kilns begin to cool, and how long they take. */
const COOLS = { after: 5, over: 26 };
/** Seconds from the jaws' latch until the halves begin to part, and how long the pull takes. */
const PULL = { after: 3, over: 62 };
/** Seconds, once the sun stands free, until its light is day. */
const DAY = 14;

/** Seconds after the latch before a hand on the controls takes the eye back from the ending. */
const WATCHES = 5;

/** How hard a leap struck with the blow goes, within how long of it, seconds. */
const WITH = { up: 7, on: 6, within: 0.17 };
/** Fastest anything flies here, m/s, but what a ram throws. */
const FASTEST = 92;

const once = (state: WorldState<HeliosScene>, beat: string): boolean => !state.story.beats.has(beat) && !!state.story.beats.add(beat);
const frac = (b: number) => b - Math.floor(b);
const hours = (open: number, since: number): number =>
  open < 40 ? 0 : open < 250 ? smooth((open - 40) / 210) : open < OPEN ? 1 + smooth((open - 250) / (OPEN - 250)) : 2 + smooth(since / DAY);

/** Over the Voyager's shoulder, at something far greater than it. */
function toward(at: Vec3, what: Vec3, back: number, up: number, fov: number): Shot {
  const flat = norm(v3(what.x - at.x, 0, what.z - at.z));
  const position = add(at, add(scale(flat, -back), add(scale(cross(flat, v3(0, 1, 0)), back * 0.3), v3(0, up, 0))));
  return { position, gaze: norm(sub(what, position)), fov };
}
const looking = (cut: number, position: Vec3, at: Vec3, fov: number): Shot => ({ cut, position, gaze: norm(sub(at, position)), fov });

/** The views the ending is told in: the last blows, the claw at the ball, the first light on the landing, the sun, and day. */
const HAMMERS = looking(1, v3(1665, 928, 2565), v3(-560, -30, 900), 50);
const CLAW = looking(2, v3(980, 1160, 520), v3(380, 820, 0), 58);
const FIRST = looking(3, v3(-2350, 800, 1000), v3(0, 420, 1180), 52);
const SUN = looking(4, v3(0, 61, 1575), v3(0, 545, 0), 64);
const DAYLIGHT = looking(5, v3(-475, 917.5, -3000), v3(130, 345, 0), 60);

/** One shot goes over into the next with a soft start and a soft end: two followers, each after the one before. */
function eased(s: HeliosScene, want: Shot, dt: number): Shot {
  const after = (a: Shot, b: Shot): Shot => {
    const k = 1 - Math.exp(-dt * 1.7);
    return { position: lerpV(a.position, b.position, k), gaze: norm(lerpV(a.gaze, b.gaze, k)), fov: a.fov + (b.fov - a.fov) * k };
  };
  const first = after(s.shots?.[0] ?? want, want);
  s.shots = [first, after(s.shots?.[1] ?? want, first)];
  return s.shots[1];
}

/** What the story asks to be watched: the way in, the hammers as they stop, and the halves as they part. */
function watched(state: WorldState<HeliosScene>, hands: Hands): Shot | undefined {
  const s = state.scene;
  const v = state.voyager;
  const { act, since, beats } = state.story;
  const moves = Math.abs(hands.steer) + Math.abs(hands.throttle) > 0.05 || !!hands.leap;
  if (act === 'start') return toward(v.at, BALL, 30, 9, 56);
  if (act === 'stopping' || (act === 'silence' && s.stopped !== undefined && state.time - s.stopped < COOLS.after + 2)) {
    if (beats.has('let-be')) return undefined;
    if (act === 'silence' && moves && state.time - s.stopped! > 3) return void beats.add('let-be');
    return HAMMERS;
  }
  if (act !== 'after' || beats.has('free')) return undefined;
  if (s.light >= 3 || (since > WATCHES && moves)) {
    beats.add('free');
    return undefined;
  }
  if (s.light >= 2.15) return DAYLIGHT;
  if (s.light >= 1.15) return SUN;
  if (s.open > 30) return FIRST;
  return CLAW;
}

/** Carries the Voyager in from the haze, closed, until its plates open over the south lip and the hands have it. */
const COMES = 75;
function flown(plan: HeliosPlan, state: WorldState<HeliosScene>, dt: number): boolean {
  const v = state.voyager;
  if (state.story.beats.has('opens')) return false;
  const to = sub(plan.wings, v.at);
  const left = len(to);
  if (left > 1) {
    v.mode = 'adrift';
    v.vel = scale(to, Math.min(COMES, left / dt) / left);
    v.at = add(v.at, scale(v.vel, dt));
    v.yaw = Math.atan2(-to.x, -to.z);
    return true;
  }
  state.story.beats.add('opens');
  opens(state);
  return false;
}

/** The Voyager's plates spread where it is, going the way it was carried, and the hands have it. */
export function opens({ voyager: v }: WorldState): void {
  const b = v.body;
  Object.assign(b, { x: v.at.x, y: v.at.y, z: v.at.z, vx: -Math.sin(v.yaw) * 30, vy: -3, vz: -Math.cos(v.yaw) * 30, yaw: v.yaw, mode: 'lift', touching: 'air', support: 0, air: 5 });
  b.glide.value = 1;
  v.mode = 'lift';
  v.since = 0;
}

/** The beat: struck on and on, until whoever keeps it is made to listen, and then the hammers lose it and hang. */
function beat(plan: HeliosPlan, state: WorldState<HeliosScene>, dt: number): void {
  const s = state.scene;
  const { act } = state.story;
  if (act === 'start' || act === 'visit') {
    const held = state.ears.get('beat')?.held ?? 0;
    // The keepers falter while they listen, and the hammers with them.
    s.rate = approach(s.rate, 1 - 0.25 * clamp(held / LOSES, 0, 1), 3, dt);
    if (held > 2 && once(state, 'listening')) say(plan, state, 'listen');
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

/** The rams fall and rise with the beat, while there is steam to lift them; what stands on one rides it, and is thrown. */
function rams(plan: HeliosPlan, state: WorldState<HeliosScene>, dt: number): void {
  const s = state.scene;
  const lift = RAM * (s.work > 0.5 ? 1 - stroke(s.beat) : 1);
  const rising = (lift - s.lift) / dt;
  s.lift = lift;
  for (let i = 0; i < plan.anvils.length; i++) state.angles.set(`ram-${i}`, slid.y(lift));
  const v = state.voyager;
  const on = v.on?.part.startsWith('ram-') && v.mode === 'skim';
  if (on && rising > s.carried) s.carried = rising;
  // A ram slowing at the top of its lift goes on carrying nothing: what stood on it goes on up.
  if (on && s.carried > 8 && rising < s.carried - 15 * dt * 3) {
    const b = v.body;
    Object.assign(b, { vy: s.carried * 0.92, mode: 'lift', touching: 'air', support: 0 });
    b.glide.value = 1;
    v.mode = 'lift';
    v.since = 0;
    delete v.on;
    s.carried = 0;
  }
  if (!on) s.carried = 0;
  s.rising = rising;
}

/** A leap made as a blow lands goes with the whole forge: higher, and on. */
function leaps(state: WorldState<HeliosScene>, hands: Hands): void {
  const s = state.scene;
  const v = state.voyager;
  const grounded = v.mode === 'skim' || v.mode === 'run';
  if (s.grounded && !grounded && hands.leap && s.rate > 0.5 && v.touch.medium !== 'water') {
    const f = frac(s.beat);
    const near = Math.min(f, 1 - f) * BEAT;
    if (near < WITH.within) {
      const b = v.body;
      const speed = Math.hypot(b.vx, b.vz) || 1;
      Object.assign(b, { vy: b.vy + WITH.up, vx: b.vx + (b.vx / speed) * WITH.on, vz: b.vz + (b.vz / speed) * WITH.on });
      sound(state, 'with', v.at, 220, 0.6);
    }
  }
  s.grounded = grounded;
}

/** The seam as a way, and how fast its breath goes at each point of it. */
const seams = new WeakMap<HeliosPlan, { path: Path; speeds: number[] }>();
function seamOf(plan: HeliosPlan): { path: Path; speeds: number[] } {
  let known = seams.get(plan);
  if (!known) {
    const wind = plan.winds.find((w) => w.id === 'seam')!;
    seams.set(plan, (known = { path: pathOf(wind.points.map((p) => p.at)), speeds: wind.points.map((p) => p.speed) }));
  }
  return known;
}
const speedAt = ({ path, speeds }: { path: Path; speeds: number[] }, s: number): number => {
  let i = 0;
  while (i < speeds.length - 2 && path.lengths[i + 1]! < s) i++;
  const k = clamp((s - path.lengths[i]!) / (path.lengths[i + 1]! - path.lengths[i]! || 1), 0, 1);
  return speeds[i]! + (speeds[i + 1]! - speeds[i]!) * k;
};
/** How near its middle the seam takes a body, and how far to either side the hands may slide it, metres. */
const SEAM = { takes: 26, slides: 9, again: 3 };

/**
 * The forge's breath up the seam is too strong to glide in. What comes into it the way it blows is carried, as a run
 * carries: the hands slide it to either side, a leap lets go, and at the top it is set down on the walk.
 */
function seam(plan: HeliosPlan, state: WorldState<HeliosScene>, hands: Hands, dt: number): void {
  const s = state.scene;
  const v = state.voyager;
  const way = seamOf(plan);
  if (state.lulled.has('seam') || s.left) return void delete s.carry;
  if (!s.carry) {
    if (v.run || v.mode === 'adrift' || v.mode === 'skim' || v.mode === 'fold' || state.time - s.dropped < SEAM.again) return;
    const n = way.path.nearest(v.at);
    if (n.gap > SEAM.takes || n.s > way.path.total - 60 || dot(v.vel, n.dir) < 5) return;
    s.carry = { s: n.s, off: sub(v.at, n.point) };
  }
  const c = s.carry;
  const speed = speedAt(way, c.s);
  c.s += speed * dt;
  const { at, dir } = alongPath(way.path, c.s);
  const flat = Math.hypot(dir.x, dir.z);
  const side = flat > 0.2 ? norm(cross(dir, v3(0, 1, 0))) : v3(1, 0, 0);
  let off = add(scale(c.off, Math.exp(-0.7 * dt)), scale(side, hands.steer * 14 * dt));
  off = sub(off, scale(dir, dot(off, dir)));
  const far = len(off);
  c.off = far > SEAM.slides ? scale(off, SEAM.slides / far) : off;
  const b = v.body;
  const p = add(at, c.off);
  const vel = scale(dir, speed);
  v.at = p;
  v.vel = vel;
  if (flat > 0.2) v.yaw = Math.atan2(-dir.x, -dir.z);
  Object.assign(b, { x: p.x, y: p.y, z: p.z, vx: vel.x, vy: vel.y, vz: vel.z, yaw: v.yaw, mode: 'lift', touching: 'air', support: 0 });
  b.glide.value = 1;
  v.mode = 'lift';
  const top = c.s >= way.path.total;
  if (!top && !hands.leap) return;
  delete s.carry;
  s.dropped = state.time;
  if (top) {
    // Set down on the walk among those who keep the beat, along it, still.
    v.yaw = -Math.PI / 2;
    Object.assign(b, { vx: 0, vy: 0, vz: 0, yaw: v.yaw, mode: 'skim', touching: 'structure', support: 1 });
    v.vel = v3();
    v.mode = 'skim';
  } else b.vy += 6;
  v.since = 0;
}

/** Steam blows up between the frames only just after a blow, and the sun's own heat only once it is out. */
function airs(plan: HeliosPlan, state: WorldState<HeliosScene>): void {
  const s = state.scene;
  const f = frac(s.beat);
  const puffs = s.work > 0.5 && s.rate > 0 && f > 0.04 && f < 0.62;
  for (let i = 0; i < plan.anvils.length; i++) {
    if (puffs) state.lulled.delete(`steam-${i}`);
    else state.lulled.add(`steam-${i}`);
  }
  if (s.open > 300) state.lulled.delete('sun');
  else state.lulled.add('sun');
  if (state.story.act === 'silence') state.lulled.delete('free');
  else state.lulled.add('free');
  if (state.story.beats.has('chose')) state.lulled.delete('warm');
  else state.lulled.add('warm');
  // The draught down into the bowl and up its seam is the forge drawing breath: it stops when the forge is cold.
  for (const id of ['draught', 'seam']) {
    if (s.work > 0.3) state.lulled.delete(id);
    else state.lulled.add(id);
  }
}

/** Fastest anything flies but what a ram throws: a line draws a body in much faster for an instant, and must not let it keep that. */
function tame(state: WorldState<HeliosScene>): void {
  const { body, run } = state.voyager;
  const speed = Math.hypot(body.vx, body.vy, body.vz);
  if (run || speed <= FASTEST || (body.vy > 0 && Math.hypot(body.vx, body.vz) < FASTEST)) return;
  const k = FASTEST / speed;
  Object.assign(body, { vx: body.vx * k, vy: body.vy * k, vz: body.vz * k });
  state.voyager.vel = v3(body.vx, body.vy, body.vz);
}

/** What the Voyager comes on and records as it goes. */
function notes(plan: HeliosPlan, state: WorldState<HeliosScene>): void {
  const v = state.voyager;
  for (const e of state.events) {
    if (e.kind !== 'enter') continue;
    if (e.place === 'pier' && state.story.act === 'visit') say(plan, state, 'hammers');
    if (e.place === 'walk' && state.story.act === 'visit') say(plan, state, 'kept');
    if (e.place === 'tally') say(plan, state, 'tally');
  }
  if (v.run?.line === 'skin') say(plan, state, 'skin');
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

/** The one next thing: the keepers of the beat, then the jaws, and at the end the north lip, where the light goes out. */
function next(plan: HeliosPlan, state: WorldState<HeliosScene>): Next | undefined {
  const { act, beats } = state.story;
  if (state.voyager.mode === 'adrift' || state.shot) return undefined;
  if (act === 'visit') return { id: 'beat', ear: 'beat', at: plan.ears.find((e) => e.id === 'beat')!.at };
  if (act === 'silence') return state.scene.work < 0.6 ? { id: 'jaws', ear: 'jaws', at: jawsAt(plan, state) } : undefined;
  if (act === 'after') return beats.has('chose') ? { id: 'light', at: UP_IN_IT, plain: true } : undefined;
  return undefined;
}
const jawsAt = (plan: HeliosPlan, state: WorldState<HeliosScene>): Vec3 => add(plan.ears.find((e) => e.id === 'jaws')!.at, v3(housing(state.scene.open), 0, 0));

/** Up in the sun's light over the slot between the halves: there, or on the north lip with those who look, the light takes the Voyager. */
const UP_IN_IT = v3(0, 1350, -500);
const TAKES = { high: 1200, slot: 420, wide: 2100, near: 130, waits: 4, gone: 12 };
/** Toward the sun, as it stands over the north lip. */
const OUT = norm(v3(0, 0.375, -0.927));

/** The way out: whoever comes to the north lip once the sun is free goes out along its light, at a push or by itself. */
function leaves(plan: HeliosPlan, state: WorldState<HeliosScene>, hands: Hands, dt: number): void {
  const s = state.scene;
  const v = state.voyager;
  if (!s.left) {
    const over = v.at.y > TAKES.high && Math.abs(v.at.x) < TAKES.slot && Math.hypot(v.at.x, v.at.z) < TAKES.wide;
    const there = over || dist(v.at, plan.lip) < TAKES.near;
    if (!state.story.beats.has('chose') || !there) return void (s.stood = 0);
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
  // Up off the lip over the heads of those who look, and out toward the sun, faster and faster.
  const out = Math.max(0, t - 0.4);
  const gone = 5 * out * out + 12 * out;
  // Drawn in over the slot between the halves as it goes, so it leaves by the middle of the light.
  const over = v3(-s.left.from.x * smooth(t / 10), 20 * smooth(t / 3), 0);
  v.at = add(s.left.from, add(scale(OUT, gone), over));
  v.vel = scale(OUT, 10 * out + 12);
  v.yaw = Math.atan2(-OUT.x, -OUT.z);
  if (t > TAKES.gone && once(state, 'departed')) state.story = { ...state.story, act: 'departed', since: 0 };
}

/** Out ahead of the Voyager, looking back past it at the sun's whole bowl. */
function leaving(state: WorldState<HeliosScene>): Shot {
  const { at } = state.voyager;
  const t = state.time - state.scene.left!.when;
  const back = norm(v3(-OUT.x, 0, -OUT.z));
  const side = cross(back, v3(0, 1, 0));
  const position = add(at, add(scale(back, -28), add(scale(side, 10), v3(0, 6 + Math.min(t, 12) * 0.4, 0))));
  return { position, gaze: norm(add(back, add(scale(side, -0.3), v3(0, -0.2, 0)))), fov: 60 };
}

/** Seconds the first sight is held once the plates are open, at most. */
const HELD = 14;

export function heliosStory(plan: HeliosPlan): Story<HeliosScene> {
  return {
    scene: () => ({ beat: 0, rate: 1, work: 1, open: 0, light: 0, lift: RAM, rising: 0, carried: 0, grounded: false, guide: newGuide(), stood: 0, dropped: -9 }),
    deaf: (state, ear) => (ear === 'beat' ? state.story.act !== 'visit' : ear === 'jaws' ? state.story.act !== 'silence' || state.scene.work > 0.6 : false),
    step(_p, state, hands, dt) {
      const v = state.voyager;
      if (state.story.act === 'start') {
        if (state.time < 1) say(plan, state, 'instructions');
        const done = !flown(plan, state, dt) && (v.since > HELD || v.touch.medium !== 'air' || !!v.run);
        if (done) {
          state.story = { ...state.story, act: 'visit', since: 0 };
          say(plan, state, 'ball');
        }
      }
      beat(plan, state, dt);
      rams(plan, state, dt);
      leaps(state, hands);
      airs(plan, state);
      seam(plan, state, hands, dt);
      if (v.mode !== 'adrift' && !state.scene.carry) tame(state);
      notes(plan, state);
      story(plan, state);
      leaves(plan, state, hands, dt);
      const s = state.scene;
      const shot = s.left ? leaving(state) : watched(state, hands);
      if (shot?.cut) (state.shot = shot), delete s.shots;
      else if (shot && s.left) {
        // Eased about the Voyager, which goes out faster than any easing could follow.
        const eye = eased(s, { ...shot, position: sub(shot.position, v.at) }, dt);
        state.shot = { ...eye, position: add(eye.position, v.at) };
      } else if (shot) state.shot = eased(s, shot, dt);
      else {
        delete state.shot;
        delete s.shots;
      }
      lead(plan, state, s.guide, next(plan, state), dt);
    },
  };
}
