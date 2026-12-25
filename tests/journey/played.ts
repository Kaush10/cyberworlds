import { expect, it } from 'vitest';
import { FRAMING } from '../../src/sim/tunings';
import { bodyWorld } from '../../src/sim/world/body';
import { WorldEye } from '../../src/sim/world/eye';
import { followGoal } from '../../src/sim/world/pilot';
import { capture, type WorldSave } from '../../src/sim/world/save';
import { step, STEP } from '../../src/sim/world/step';
import type { WorldState } from '../../src/sim/world/types';
import { PLAYED, type Played } from './worlds';

/** Longer than this from one thing to the next, and whoever does just what the screen says is lost, seconds. */
const LONGEST = 90;

/** Plays with nothing but the goal on the screen and the keys: what it was asked, each with a save made as it was asked. */
function follow({ world }: Played, state: WorldState<any>, eye?: WorldEye) {
  const body = bodyWorld(world.body);
  const blind: string[] = [];
  const orbit = eye && new WorldEye(state, FRAMING);
  const asked: { label: string; save: WorldSave }[] = [];
  const through: string[] = [];
  let since = 0, id = '';
  while (state.story.act !== 'departed' && since < LONGEST) {
    const { at: was, mode } = state.voyager;
    step(world, state, followGoal(world.plan, state), STEP);
    since += STEP;
    const hit = mode !== 'adrift' && state.voyager.mode !== 'adrift' ? world.frame.ray(was, state.voyager.at) : undefined;
    if (hit) through.push(`${state.time.toFixed(1)} s through ${hit.part}`);
    if (eye && orbit) {
      eye.step(state, body, { yaw: 0, pitch: 0 }, STEP);
      orbit.step(state, body, { yaw: 1.9 * STEP, pitch: 1.1 * STEP * Math.sin(state.time) }, STEP);
      for (const camera of [eye, orbit]) {
        const wall = world.frame.nearest(camera.view.position, 1);
        if (wall.t < 0.6) blind.push(`${state.time.toFixed(1)} s at ${wall.part}, ${wall.t.toFixed(2)} m`);
      }
    }
    if (!state.goal || state.goal.id === id) continue;
    id = state.goal.id;
    since = 0;
    if (state.goal.label !== asked.at(-1)?.label) asked.push({ label: state.goal.label, save: capture(state, 1) });
  }
  return { asked, through, blind };
}

/** One world, played by whoever does just what the screen says. Each has a file of its own, so that they run side by side. */
export function playsToItsEnd(id: string, labels: string[]): void {
  const played = PLAYED[id]!();

  it('is finished by whoever does just what the screen says, from its beginning and from a save made at each thing asked', () => {
    const state = played.begin();
    const { asked, through, blind } = follow(played, state, new WorldEye(state, FRAMING));
    expect(asked.map((a) => a.label)).toEqual(labels);
    expect(state.story.act).toBe('departed');
    expect(through).toEqual([]);
    expect(blind).toEqual([]);
    // Let go of, it comes back to the last thing asked.
    asked.push({ label: labels.at(-1)!, save: capture(state, 1) });
    for (const [i, { label, save }] of asked.entries()) {
      const again = played.restore(JSON.parse(JSON.stringify(save)));
      const told = follow(played, again);
      expect(told.asked.map((a) => a.label), `restored at "${label}"`).toEqual(labels.slice(Math.min(i, labels.length - 1)));
      expect(again.story.act, `restored at "${label}"`).toBe('departed');
      expect(told.through).toEqual([]);
    }
  }, 60_000);
}
