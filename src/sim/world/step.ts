import { asksToMove } from '../voyager';
import { Frame } from './frame';
import { newVoyager, stepBody, type BodyCtx } from './body';
import { earState, stepSignal } from './signal';
import { add, apply, approach, dist, POSE0, qAxis, qEuler, qMul, qRot, scale, sub, unapply, v3, type Vec3 } from './space';
import type { FreeBody, Line, Story, WorldPlan, WorldState } from './types';
import type { Hands } from './voyager';

/** Past the world's edge, a push back toward its middle that grows the further out it goes: no wall, no way out. */
function edge(plan: WorldPlan, state: WorldState, dt: number): void {
  const b = plan.bound;
  const v = state.voyager;
  if (!b || v.mode === 'adrift') return;
  const dx = v.at.x - b.at.x;
  const dz = v.at.z - b.at.z;
  const d = Math.hypot(dx, dz);
  if (d <= b.radius) return;
  const push = Math.min(40, (d - b.radius) * 0.2) * dt;
  v.body.vx -= (dx / d) * push;
  v.body.vz -= (dz / d) * push;
}

/** Over a world with no ground, the air bears it up from the lowest it may go. */
function bearUp({ floor }: WorldPlan, { voyager: { body, mode } }: WorldState, dt: number): void {
  if (floor === undefined || body.y >= floor || mode === 'adrift') return;
  body.vy = approach(body.vy, Math.min((floor - body.y) * 0.6, 60), 4, dt);
}

/** The fixed clock every world runs on. */
export const HZ = 120;
export const STEP = 1 / HZ;
/** The speed of sound, m/s: what happens far off is heard after it is seen. */
export const SOUND = 340;
/** Seconds a line of the record stays on screen. */
export const WORDS_FOR = 6;

/** A world being played: its plan and story, and what is derived from them once. */
export interface World<S> {
  plan: WorldPlan;
  story: Story<S>;
  frame: Frame;
  body: BodyCtx;
}

export function createWorld<S>(plan: WorldPlan, story: Story<S>): World<S> {
  const frame = new Frame(plan);
  return { plan, story, frame, body: { plan, frame } };
}

export function newState<S>(world: World<S>): WorldState<S> {
  const { plan } = world;
  const state: WorldState<S> = {
    time: 0,
    voyager: newVoyager(plan),
    angles: new Map(plan.parts.filter((p) => p.angle !== undefined).map((p) => [p.id, p.angle!])),
    gone: new Set(),
    free: new Map(),
    poses: new Map(),
    ears: new Map(plan.ears.map((e) => [e.id, earState()])),
    story: { act: 'start', since: 0, beats: new Set() },
    queue: [],
    said: new Set(),
    swells: [],
    travelling: [],
    heard: [],
    inside: new Set(),
    events: [],
    scene: world.story.scene(plan),
  };
  state.poses = world.frame.poses(state.angles, state.free);
  return state;
}

/** Queues a line of the record, once per visit. */
export function say(plan: WorldPlan, state: WorldState, id: string): void {
  if (state.said.has(id)) return;
  const line = plan.words.find((w) => w.id === id);
  if (!line) throw new Error(`no line ${id}`);
  state.said.add(id);
  state.queue.push(line);
}

/** A noise made somewhere now; the Voyager hears it when it has crossed the air. */
export function sound(state: WorldState, kind: string, at: Vec3, pitch?: number, gain?: number): void {
  const s: WorldState['travelling'][number] = { kind, at: { ...at }, made: state.time };
  if (pitch !== undefined) s.pitch = pitch;
  if (gain !== undefined) s.gain = gain;
  state.travelling.push(s);
}

/** Lets a part go: it falls from where it is now, turning slowly about its own middle. */
export function loosen(plan: WorldPlan, state: WorldState, part: string, spin: Vec3 = v3(0.05, 0, 0.08), vel: Vec3 = v3()): void {
  const pose = state.poses.get(part) ?? POSE0;
  const solids = plan.parts.find((p) => p.id === part)?.solids ?? [];
  const middle = scale(solids.reduce((sum, s) => add(sum, s.at), v3()), 1 / Math.max(solids.length, 1));
  const [first] = solids;
  state.free.set(part, { part, pose, vel, spin, middle, half: scale(first?.size ?? v3(), 0.5), lies: first?.rot ? qEuler(first.rot) : POSE0.q });
}
/** How far under its middle a falling body reaches now. */
export function hangs({ pose, half, lies }: FreeBody): number {
  const q = qMul(pose.q, lies);
  return Math.abs(qRot(q, v3(half.x, 0, 0)).y) + Math.abs(qRot(q, v3(0, half.y, 0)).y) + Math.abs(qRot(q, v3(0, 0, half.z)).y);
}
/** How fast what has struck the sea goes under, m/s, and how firmly the sea takes its speed, 1/s. */
const SINKS = { at: 26, drag: 3 };
/** Seconds the hands have to let go of what they were doing once a new act shows something. */
const OFFERED = 1.2;
/** Where a falling body's middle is now. */
export const middleOf = (body: FreeBody): Vec3 => apply(body.pose, body.middle);

export function step<S>(world: World<S>, state: WorldState<S>, hands: Hands, dt = STEP): WorldState<S> {
  const { plan, frame, story } = world;
  state.events = [];
  state.heard = [];
  state.poses = frame.poses(state.angles, state.free, state.poses);
  frame.refresh(state.poses, state.gone, state.voyager.at);

  stepBody(world.body, state as WorldState, hands, dt);
  edge(plan, state as WorldState, dt);
  bearUp(plan, state as WorldState, dt);
  stepSignal(plan, state as WorldState, hands, story as Story<unknown>, dt);

  // Places.
  for (const place of plan.places) {
    const local = place.part ? unapply(state.poses.get(place.part) ?? POSE0, state.voyager.at) : state.voyager.at;
    const inside = Math.abs(local.x - place.at.x) <= place.half.x && Math.abs(local.y - place.at.y) <= place.half.y && Math.abs(local.z - place.at.z) <= place.half.z;
    if (inside && !state.inside.has(place.id)) state.inside.add(place.id), state.events.push({ kind: 'enter', place: place.id });
    else if (!inside && state.inside.has(place.id)) state.inside.delete(place.id), state.events.push({ kind: 'leave', place: place.id });
  }

  // Loose parts fall at their true speed until they strike the sea, and go under it.
  for (const body of [...state.free.values()]) {
    body.vel = body.sinks ? add(body.vel, scale(sub(v3(0, -SINKS.at, 0), body.vel), SINKS.drag * dt)) : add(body.vel, v3(0, -9.81 * dt, 0));
    const spin = body.sinks ? 0 : Math.hypot(body.spin.x, body.spin.y, body.spin.z);
    const q = spin > 0 ? qMul(qAxis(body.spin, spin * dt), body.pose.q) : body.pose.q;
    const at = add(middleOf(body), scale(body.vel, dt));
    body.pose = { p: sub(at, qRot(q, body.middle)), q };
    const reach = hangs(body);
    const water = plan.waterline ?? 0;
    if (!body.sinks && at.y <= water + reach) {
      body.sinks = true;
      state.events.push({ kind: 'splash', part: body.part });
    }
    if (at.y < water - reach) {
      state.gone.add(body.part);
      state.free.delete(body.part);
    }
  }

  story.step(plan, state, hands, dt, frame);
  // A story may ask to be watched, never insist: any push of the hands gives the eye back, unless it carries the Voyager.
  // What a new act shows is offered afresh, whatever the hands were still doing as it came.
  if (!state.shot || state.story.since < OFFERED) state.looked = false;
  else if (state.voyager.mode !== 'adrift') {
    state.looked ||= asksToMove(hands);
    if (state.looked) delete state.shot;
  }
  state.poses = frame.poses(state.angles, state.free, state.poses);

  // The record: one line at a time.
  if (state.words && state.time - state.words.at >= WORDS_FOR) delete state.words;
  if (!state.words && state.queue.length) state.words = { line: state.queue.shift() as Line, at: state.time };

  // Sounds cross the air.
  const me = state.voyager.at;
  state.travelling = state.travelling.filter((s) => {
    if ((state.time - s.made) * SOUND >= dist(s.at, me) - 1) {
      state.heard.push(s);
      return false;
    }
    return state.time - s.made < 30;
  });

  state.story.since += dt;
  state.time += dt;
  return state;
}

/** Where a point of a part stands in the world now. */
export const worldAt = (state: WorldState, part: string, local: Vec3): Vec3 => apply(state.poses.get(part) ?? POSE0, local);
