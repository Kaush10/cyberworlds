import { dist, dot, norm, sub, type Vec3 } from '../world/space';
import type { Frame } from '../world/frame';
import type { Hands } from '../world/voyager';
import type { Ear, EarState, Medium, PartId, Story, Wave, WorldPlan, WorldState } from '../world/types';
import { connected, earAt, holdRange, travel } from './reach';

/**
 * One button. A press sends a pulse through whatever the Voyager touches; held past a quarter second it becomes a carrier,
 * a steady tone that drives the one ear it is held into while it lasts. Ears light when the wave reaches them, and their
 * answer is heard when its sound gets back through the air.
 */

/** A carrier that stops lets a loaded organ fall back at this share of the rate it was driven. */
const RETURN = 0.5;
/** Within this angle of the aim an ear counts as the one held into. */
const AIM = 50 * (Math.PI / 180);

export interface SignalMemory {
  pressedAt: number;
  nextId: number;
  /** The ear the carrier is held into. */
  bound?: string | undefined;
  /** Parts reached from the part touched, cached per part and per break. */
  reach?: { part: PartId; key: string; map: Map<PartId, number> };
}

export const signalMemory = (): SignalMemory => ({ pressedAt: -1, nextId: 1 });

export function earState(): EarState {
  return { lit: -Infinity, held: 0, latched: false, hearing: false };
}

function reachFrom(plan: WorldPlan, state: WorldState, mem: SignalMemory, part: PartId | undefined): Map<PartId, number> | undefined {
  if (!part) return undefined;
  const key = `${[...state.broken].join(',')}|${state.gone.size}`;
  if (mem.reach && mem.reach.part === part && mem.reach.key === key) return mem.reach.map;
  const map = connected(plan, state, part);
  mem.reach = { part, key, map };
  return map;
}

function launch(plan: WorldPlan, frame: Frame, state: WorldState, mem: SignalMemory, carrier: boolean): Wave {
  const { touch } = state.voyager;
  const origin = { ...state.voyager.at };
  const reached = touch.medium === 'structure' ? reachFrom(plan, state, mem, touch.part) : undefined;
  const arrivals = new Map<string, number>();
  for (const ear of plan.ears) {
    const t = travel(frame, state, origin, touch.medium, reached, ear);
    if (t !== undefined) arrivals.set(ear.id, state.time + t);
  }
  const wave: Wave = { id: mem.nextId++, origin, medium: touch.medium, born: state.time, carrier, arrivals };
  if (touch.part) wave.part = touch.part;
  if (reached) wave.reached = reached;
  state.waves.push(wave);
  state.events.push({ kind: 'signal', carrier, medium: touch.medium });
  if (touch.medium !== 'void') state.travelling.push({ kind: carrier ? 'carrier' : 'pulse', at: origin, made: state.time });
  return wave;
}

/** How much nearer an ear counts that asks to be called. */
const ASKED = 0.25;

/** Which ear a carrier is held into: the best aimed within reach, or the nearest; one that asks for it before the rest. */
function choose(plan: WorldPlan, state: WorldState, wave: Wave, hands: Hands, story: Story<unknown> | undefined): Ear | undefined {
  const v = state.voyager;
  let best: Ear | undefined;
  let bestScore = Infinity;
  for (const ear of plan.ears) {
    if (!heardBy(state, wave, ear, story)) continue;
    const at = earAt(state, ear);
    const d = dist(v.at, at);
    if (d > holdRange(ear, wave.medium)) continue;
    let score = d;
    if (hands.aim) {
      const angle = Math.acos(Math.max(-1, Math.min(1, dot(norm(sub(at, v.at)), hands.aim))));
      score = angle < AIM ? angle * 1000 : 1e6 + d;
    }
    if (score < 1e6 && story?.asks?.(state, ear.id)) score *= ASKED;
    if (score < bestScore) (bestScore = score), (best = ear);
  }
  return best;
}

function heardBy(state: WorldState, wave: Wave, ear: Ear, story: Story<unknown> | undefined): boolean {
  const t = wave.arrivals.get(ear.id);
  if (t === undefined || t > state.time) return false;
  if (ear.seat && state.voyager.seat !== ear.seat) return false;
  return !story?.deaf?.(state, ear.id);
}

export function stepSignal(plan: WorldPlan, frame: Frame, state: WorldState, mem: SignalMemory, hands: Hands, story: Story<unknown> | undefined, dt: number): void {
  const now = state.time;
  const v = state.voyager;
  let carrier = state.waves.find((w) => w.carrier && w.ended === undefined);

  // The body's signal: a pulse is a wave front; a carrier keeps the wave going while it lasts.
  const sig = v.signal;
  if (sig.pulse) {
    mem.pressedAt = now;
    if (carrier) carrier.ended = now;
    carrier = undefined;
    mem.bound = undefined;
    launch(plan, frame, state, mem, false);
  }
  if (sig.carrier && !carrier) {
    const last = state.waves[state.waves.length - 1];
    if (last && last.born === mem.pressedAt && last.medium === sig.carrier && !last.carrier && last.medium !== 'void') {
      last.carrier = true;
      carrier = last;
      state.travelling.push({ kind: 'carrier', at: { ...v.at }, made: now });
    } else if (sig.carrier !== 'void') carrier = launch(plan, frame, state, mem, true);
  } else if (!sig.carrier && carrier) {
    carrier.ended = now;
    carrier = undefined;
    mem.bound = undefined;
  }

  // Through structure, a carrier lasts only while the part touched still joins the one it began on.
  if (carrier && carrier.medium === 'structure' && (v.touch.medium !== 'structure' || !reachFrom(plan, state, mem, v.touch.part)?.has(carrier.part!))) {
    carrier.ended = now;
    carrier = undefined;
    mem.bound = undefined;
  }

  // Wave fronts arrive: ears light, and their answers set off home.
  const earById = earIndex(plan);
  for (const wave of state.waves) {
    for (const [id, t] of wave.arrivals) {
      if (t > now || t <= now - dt - 1e-9) continue;
      const ear = earById.get(id)!;
      const es = state.ears.get(id)!;
      es.lit = t;
      state.events.push({ kind: 'lit', ear: id, wave: wave.id });
      if (!wave.carrier || t === wave.born) state.events.push({ kind: 'tap', ear: id });
      if (ear.tone) state.travelling.push({ kind: 'answer', at: earAt(state, ear), made: t, pitch: ear.tone });
    }
  }

  // The carrier drives the one ear it is held into.
  for (const es of state.ears.values()) es.hearing = false;
  if (carrier) {
    let bound = mem.bound ? earById.get(mem.bound) : undefined;
    if (bound) {
      const ok = heardBy(state, carrier, bound, story) && dist(v.at, earAt(state, bound)) <= holdRange(bound, carrier.medium) * 1.5;
      if (!ok) bound = undefined;
    }
    bound ??= choose(plan, state, carrier, hands, story);
    mem.bound = bound?.id;
    if (bound) {
      const es = state.ears.get(bound.id)!;
      es.hearing = true;
      es.lit = now;
      es.held += dt;
      state.events.push({ kind: 'heard', ear: bound.id, held: es.held });
      if (bound.latchSeconds !== undefined && !es.latched && es.held >= bound.latchSeconds) {
        es.latched = true;
        state.events.push({ kind: 'latched', ear: bound.id });
      }
    }
  }
  for (const es of state.ears.values()) if (!es.hearing && !es.latched && es.held > 0) es.held = Math.max(0, es.held - dt * RETURN);

  // Forget waves that have finished arriving.
  state.waves = state.waves.filter((w) => (w.carrier && w.ended === undefined) || now - (w.ended ?? w.born) < 20);
  v.slit = carrier ? 1 : Math.max(0.35, v.slit - dt * 1.5);
}

const indexes = new WeakMap<WorldPlan, Map<string, Ear>>();
export function earIndex(plan: WorldPlan): Map<string, Ear> {
  let m = indexes.get(plan);
  if (!m) indexes.set(plan, (m = new Map(plan.ears.map((e) => [e.id, e]))));
  return m;
}

export type { Medium, Vec3 };
