import { describe, expect, it } from 'vitest';
import { SPEED } from '../src/sim/signal/reach';
import { v3 } from '../src/sim/world/space';
import { placeVoyager } from '../src/sim/world/body';
import { createWorld, newState, step, STEP } from '../src/sim/world/step';
import type { Story, WorldPlan, WorldState } from '../src/sim/world/types';
import type { Hands } from '../src/sim/world/voyager';

/** A bench: a long beam on the sea, a second beam linked to it, a third behind a break, a wall, and things in the water. */
function bench(): WorldPlan {
  return {
    id: 'bench',
    parts: [
      { id: 'beam', solids: [{ at: v3(0, 5, 0), size: v3(40, 10, 40) }] },
      { id: 'far', solids: [{ at: v3(2000, 5, 0), size: v3(40, 10, 40) }] },
      { id: 'cut', solids: [{ at: v3(-2000, 5, 0), size: v3(40, 10, 40) }] },
      { id: 'wall', solids: [{ at: v3(0, 50, -300), size: v3(400, 100, 4) }] },
      { id: 'buoy', solids: [] },
    ],
    links: [
      { a: 'beam', b: 'far', metres: 0 },
      { a: 'beam', b: 'cut', metres: 0, broken: true },
    ],
    lines: [],
    ears: [
      { id: 'far', part: 'far', at: v3(2000, 10, 0), job: 'organ', tone: 300, latchSeconds: 2, hold: 2500 },
      { id: 'cut', part: 'cut', at: v3(-2000, 10, 0), job: 'organ', tone: 300 },
      { id: 'hidden', part: 'buoy', at: v3(0, 10, -680), job: 'organ', tone: 400 },
      { id: 'open', part: 'buoy', at: v3(680, 10, 0), job: 'organ', tone: 500, hold: 300 },
      { id: 'wet', part: 'buoy', at: v3(0, 0, 1500), job: 'organ', wet: true, tone: 600 },
    ],
    places: [],
    seats: [],
    words: [],
    start: { at: v3(0, 11.5, 0), yaw: 0, mode: 'skim' },
    sun: v3(0, 1, 0),
  };
}

const quiet: Story<null> = { scene: () => null, step: () => undefined };
const hands = (signal: boolean, aim?: { x: number; y: number; z: number }): Hands => ({ steer: 0, throttle: 0, leap: false, signal, ...(aim ? { aim } : {}) });

const SPOT = { beam: v3(0, 11.5, 0), air: v3(0, 60, 0), water: v3(0, 1.5, 600), void: v3(0, 5000, 0) };

function setup(where: 'beam' | 'air' | 'water' | 'void') {
  const world = createWorld(bench(), quiet);
  const state = newState(world) as WorldState<null>;
  if (where === 'void') Object.assign(state.voyager, { mode: 'adrift', at: SPOT.void });
  else placeVoyager(state.voyager, SPOT[where], where === 'air' ? 'lift' : 'skim');
  return { world, state };
}

/** Holds the Voyager where the test put it: the signal is under test, not the flight. */
function pin(state: WorldState<null>, where: 'beam' | 'air' | 'water' | 'void') {
  const b = state.voyager.body;
  if (where === 'void') return Object.assign(state.voyager, { at: SPOT.void });
  Object.assign(b, { x: SPOT[where].x, y: SPOT[where].y, z: SPOT[where].z, vx: 0, vy: 0, vz: 0 });
}

/** Runs the bench, recording when each ear lit and when each answer was heard. */
function play(where: 'beam' | 'air' | 'water' | 'void', seconds: number, press: (t: number) => Hands) {
  const { world, state } = setup(where);
  const lit = new Map<string, number>();
  const answered = new Map<string, number>();
  const heard: string[] = [];
  while (state.time < seconds) {
    const t = state.time;
    pin(state, where);
    step(world, state, press(t), STEP);
    for (const e of state.events) if (e.kind === 'lit' && !lit.has(e.ear)) lit.set(e.ear, t);
    for (const s of state.heard) {
      heard.push(s.kind);
      if (s.kind === 'answer') for (const ear of world.plan.ears) if (ear.tone === s.pitch && !answered.has(ear.id)) answered.set(ear.id, t);
    }
  }
  return { state, lit, answered, heard };
}

const tap = (t: number) => hands(t < 0.05);

describe('the signal', () => {
  it('runs through structure at 5000 m/s and stops dead at a break', () => {
    const { lit, answered } = play('beam', 14, tap);
    expect(lit.get('far')).toBeCloseTo(2000 / SPEED.structure, 1);
    expect(lit.has('cut')).toBe(false);
    // Light is instant; the answer's sound comes back through the air.
    expect(answered.get('far')).toBeCloseTo(2000 / 5000 + 2000 / 340, 0);
  });

  it('travels the air at 340 m/s, only along a clear line', () => {
    const { lit, answered } = play('air', 10, tap);
    const d = Math.hypot(680, 50);
    expect(lit.get('open')).toBeCloseTo(d / 340, 1);
    expect(answered.get('open')).toBeCloseTo((2 * d) / 340, 0);
    expect(lit.has('hidden')).toBe(false);
  });

  it('travels the water at 1500 m/s to what stands in the sea', () => {
    const { lit } = play('water', 8, tap);
    expect(lit.get('wet')).toBeCloseTo(Math.hypot(900, 1.5) / 1500, 1);
    expect(lit.has('open')).toBe(false);
    expect(lit.has('far')).toBe(false);
  });

  it('carries nothing between worlds: no wave and no sound', () => {
    const { lit, heard } = play('void', 5, tap);
    expect(lit.size).toBe(0);
    expect(heard).toEqual([]);
  });

  it('a carrier drives the ear it is held into, and latches it', () => {
    const { state } = play('beam', 4, () => hands(true, v3(1, 0, 0)));
    expect(state.ears.get('far')!.latched).toBe(true);
    expect(state.ears.get('far')!.held).toBeGreaterThanOrEqual(2);
  });

  it('let go before the latch, a loaded organ slowly returns', () => {
    const { state } = play('beam', 5, (t) => hands(t < 1.5, v3(1, 0, 0)));
    const es = state.ears.get('far')!;
    expect(es.latched).toBe(false);
    expect(es.held).toBe(0);
  });

  it('in the air a carrier reaches no farther than 250 m', () => {
    const { state } = play('air', 4, () => hands(true, v3(1, 0, 0)));
    expect(state.ears.get('open')!.held).toBe(0);
  });

  it('leaping off the structure breaks the carrier', () => {
    const { world, state } = setup('beam');
    for (let t = 0; t < 1; t += STEP) step(world, state, hands(true, v3(1, 0, 0)), STEP);
    const before = state.ears.get('far')!.held;
    expect(before).toBeGreaterThan(0.5);
    for (let t = 0; t < 0.5; t += STEP) {
      Object.assign(state.voyager.body, { x: 0, y: 300, z: 0, vy: 0 });
      step(world, state, hands(true, v3(1, 0, 0)), STEP);
    }
    expect(state.ears.get('far')!.hearing).toBe(false);
    expect(state.ears.get('far')!.held).toBeLessThan(before);
  });
});
