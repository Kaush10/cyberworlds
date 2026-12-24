import { expect, it } from 'vitest';
import { placeVoyager } from '../../src/sim/world/body';
import { v3 } from '../../src/sim/world/space';
import { STEP } from '../../src/sim/world/step';
import { bayPoint, RIBS, ROUTE_RIB } from '../../src/worlds/meridian/bay';
import { Pilot } from '../../src/worlds/meridian/pilot';
import { createMeridian, meridianState, restoreMeridian, type MeridianState, type MeridianWorld } from '../../src/worlds/meridian/world';
import { offMiddle, RAYS, seen, watched } from './seen';
import { Stranger } from './stranger';

/** The way through World I in four stretches, each with where it begins, the pilot's phase there, and where it ends. */
interface Leg {
  from: (world: MeridianWorld) => MeridianState;
  phase?: string;
  until: (s: MeridianState) => boolean;
}
const saved = (act: string, beats: string[]) => (world: MeridianWorld) => restoreMeridian(world, { act, beats: ['shards', 'descendants', 'drive-broke', ...beats], latches: [], journey: 0 }, 0);

export const LEGS: Record<string, Leg> = {
  'from the open sea to the drive, and on the swell to the ribs': { from: meridianState, until: (s) => s.story.beats.has('drive-broke') && s.voyager.at.x > 1150 },
  'from the foot of the ribs over the tear to the street of glass': {
    from: (world) => {
      const s = saved('foot', [])(world);
      const at = bayPoint(RIBS[ROUTE_RIB]!, 80, 1.6);
      placeVoyager(s.voyager, v3(at.x - 30, at.y, at.z), 'skim', Math.PI);
      return s;
    },
    phase: 'back to the landing',
    until: (s) => s.story.beats.has('bays') && s.voyager.at.x < 900,
  },
  'from the still water up the stair of lakes to the seat': { from: saved('bays', ['wound']), phase: 'the still water', until: (s) => s.voyager.mode === 'seat' },
  'from the house to the last call and away': { from: saved('crown', ['wound', 'bays', 'crown']), phase: 'into the house', until: (s) => s.story.act === 'departed' },
};

/** Longest the player may be lost, seconds, and the longest a stretch may take someone who does not know the way. */
const LOST = 15;
const LONG = 260;
/** The least of a frame's rays that must meet something worth looking at, a third give or take one, and how often it is asked, seconds. */
const WORTH = RAYS / 3 - 1;
/** How far from the middle of the frame toward its upper or lower edge the Voyager may stand. */
const WITHIN = 0.8;
const EVERY = 0.5;

export function leg(name: string): void {
  const { from, phase, until } = LEGS[name]!;

  it(`${name}: whoever follows only light, motion and the Voyager's gaze finds the way, and is never lost for long`, () => {
    const world = createMeridian();
    const state = from(world);
    const stranger = new Stranger(world);
    const lost: string[] = [];
    watched(world, state, (s, eye) => stranger.play(s, eye), 0.5, () => {
      const g = state.scene.guide;
      if (g.lost > LOST) lost.push(`${state.time.toFixed(0)}s ${g.id} ${stranger.why}`);
      return until(state) || state.time > LONG || lost.length > 8;
    });
    expect(lost).toEqual([]);
    expect(until(state), `${stranger.why} at ${state.time.toFixed(0)}s`).toBe(true);
  });

  it(`${name}: the ring, the bay, the stars or the sun fill a third of every view, with the Voyager in it`, () => {
    const world = createMeridian();
    const state = from(world);
    const pilot = new Pilot(world);
    if (phase) pilot.jump(phase);
    const dull: string[] = [];
    // While the view swings from one sight to the next it may sweep over nothing; it may not stay there.
    let swept = false;
    const gone: string[] = [];
    watched(world, state, (s) => pilot.hands(s, STEP), EVERY, (eye) => {
      const { built, sun } = seen(world, state.scene.tilt, eye);
      // The eye needs a moment to settle where a stretch is entered in the middle.
      const bare = Math.round((built + sun) * RAYS) < WORTH && state.time > 3;
      if (bare && swept) dull.push(`${state.time.toFixed(0)}s ${pilot.name} ${(built + sun).toFixed(2)}`);
      swept = bare;
      // What the story shows for itself may leave the Voyager out.
      const out = state.shot || state.time <= 3 ? 0 : offMiddle(eye, state.voyager.at);
      if (out > WITHIN) gone.push(`${state.time.toFixed(0)}s ${pilot.name} ${out.toFixed(2)}`);
      return until(state) || state.time > LONG;
    });
    expect(until(state), pilot.name).toBe(true);
    expect(gone).toEqual([]);
    expect(dull).toEqual([]);
  });
}
