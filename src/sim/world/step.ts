import { earState, signalMemory, stepSignal, type SignalMemory } from '../signal/signal';
import { SOUND } from '../signal/reach';
import { Frame } from './frame';
import { newVoyager, stepBody, type BodyCtx } from './body';
import { add, apply, dist, POSE0, qAxis, qMul, scale, unapply, v3, type Vec3 } from './space';
import type { Line, RunLine, Story, WorldPlan, WorldState } from './types';
import type { Hands } from './voyager';

/** Past the world's edge, a push back toward its middle that grows the further out it goes: no wall, no way out. */
function edge(plan: WorldPlan, state: WorldState, dt: number): void {
  const b = plan.bound;
  const v = state.voyager;
  if (!b || v.mode === 'seed' || v.mode === 'seat') return;
  const dx = v.at.x - b.at.x;
  const dz = v.at.z - b.at.z;
  const d = Math.hypot(dx, dz);
  if (d <= b.radius) return;
  const push = Math.min(40, (d - b.radius) * 0.2) * dt;
  v.body.vx -= (dx / d) * push;
  v.body.vz -= (dz / d) * push;
}

/** The fixed clock every world runs on. */
export const HZ = 120;
export const STEP = 1 / HZ;
/** Seconds a line of the record stays on screen. */
export const WORDS_FOR = 6;

/** A world being played: its plan and story, and what is derived from them once. */
export interface World<S> {
  plan: WorldPlan;
  story: Story<S>;
  frame: Frame;
  lines: Map<string, RunLine>;
  signal: SignalMemory;
  body: BodyCtx;
}

export function createWorld<S>(plan: WorldPlan, story: Story<S>): World<S> {
  const frame = new Frame(plan);
  const lines = new Map(plan.lines.map((l) => [l.id, l]));
  return { plan, story, frame, lines, signal: signalMemory(), body: { plan, frame, lines } };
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
    broken: new Set(),
    waves: [],
    ears: new Map(plan.ears.map((e) => [e.id, earState()])),
    story: { act: 'start', since: 0, beats: new Set() },
    queue: [],
    said: new Set(),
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

/** Lets a part go: it falls from where it is now, turning slowly. */
export function loosen(state: WorldState, part: string, spin: Vec3 = v3(0.05, 0, 0.08)): void {
  const pose = state.poses.get(part) ?? POSE0;
  state.free.set(part, { part, pose, vel: v3(), spin });
}

export function step<S>(world: World<S>, state: WorldState<S>, hands: Hands, dt = STEP): WorldState<S> {
  const { plan, frame, story } = world;
  state.events = [];
  state.heard = [];
  state.poses = frame.poses(state.angles, state.free, state.poses);
  frame.refresh(state.poses, state.gone);

  stepBody(world.body, state as WorldState, hands, dt);
  edge(plan, state as WorldState, dt);
  blocked(world, state as WorldState);
  stepSignal(plan, frame, state as WorldState, world.signal, hands, story as Story<unknown>, dt);

  // Places.
  for (const place of plan.places) {
    const local = place.part ? unapply(state.poses.get(place.part) ?? POSE0, state.voyager.at) : state.voyager.at;
    const inside = Math.abs(local.x - place.at.x) <= place.half.x && Math.abs(local.y - place.at.y) <= place.half.y && Math.abs(local.z - place.at.z) <= place.half.z;
    if (inside && !state.inside.has(place.id)) state.inside.add(place.id), state.events.push({ kind: 'enter', place: place.id });
    else if (!inside && state.inside.has(place.id)) state.inside.delete(place.id), state.events.push({ kind: 'leave', place: place.id });
  }

  // Loose parts fall at their true speed until they meet the sea.
  for (const body of state.free.values()) {
    if (body.rest) continue;
    body.vel = add(body.vel, v3(0, -9.81 * dt, 0));
    const spin = Math.hypot(body.spin.x, body.spin.y, body.spin.z);
    const q = spin > 0 ? qMul(qAxis(body.spin, spin * dt), body.pose.q) : body.pose.q;
    body.pose = { p: add(body.pose.p, scale(body.vel, dt)), q };
    if (body.pose.p.y <= 0) {
      body.rest = true;
      state.events.push({ kind: 'splash', part: body.part });
    }
  }

  story.step(plan, state, hands, dt);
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

/** Something across the line it runs: the story's shove knocks it off into the air. */
function blocked<S>(world: World<S>, state: WorldState): void {
  const v = state.voyager;
  if (!v.run) return;
  const shove = world.story.blocks?.(world.plan, state as WorldState<S>, v.run.line, v.at);
  if (!shove) return;
  const b = v.body;
  Object.assign(b, { vx: shove.x, vy: shove.y, vz: shove.z, mode: 'lift', freed: 0 });
  b.x += shove.x * 0.2;
  b.z += shove.z * 0.2;
  b.engage.value = 0;
  v.mode = 'lift';
  delete v.run;
  delete v.ride;
}

/** Where a point of a part stands in the world now. */
export const worldAt = (state: WorldState, part: string, local: Vec3): Vec3 => apply(state.poses.get(part) ?? POSE0, local);
