import { rng, v3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import type { Hands } from '../../src/sim/world/voyager';
import { under } from './played';
import { createMeridian, meridianState, restoreMeridian } from '../../src/worlds/meridian/world';

/**
 * A wanderer plays wrongly for ten minutes: it holds whatever it fancies for a few seconds at a time, leaps at random,
 * holds the signal at nothing in particular. It must never be lost, fall out of the world, stall, or put the story out
 * of order.
 */
export function wander(seed: number, minutes: number, from?: string[]) {
  const world = createMeridian();
  const state = from ? restoreMeridian(world, { act: 'bays', beats: from, latches: [], journey: 0 }, 0) : meridianState(world);
  const random = rng(seed);
  let hands: Hands = { steer: 0, throttle: 0, leap: false, signal: false };
  let change = 0;
  const acts = [state.story.act];
  const track: { t: number; x: number; y: number; z: number; pushing: boolean }[] = [];
  const far = { most: 0 };
  while (state.time < minutes * 60) {
    if (state.time >= change) {
      change = state.time + 0.5 + random() * 3;
      const aim = v3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1);
      hands = { steer: random() * 2 - 1, throttle: random() < 0.75 ? random() : -random(), leap: random() < 0.2, signal: random() < 0.3, aim };
    }
    // A leap is a press: let go after a moment so the next press counts.
    const now = { ...hands, leap: hands.leap && change - state.time > 0.3 };
    step(world, state, now, STEP);
    const v = state.voyager;
    if (!Number.isFinite(v.at.x + v.at.y + v.at.z)) throw new Error(`seed ${seed}: lost at ${state.time.toFixed(1)}s`);
    if (under(v)) throw new Error(`seed ${seed}: under the world at ${state.time.toFixed(1)}s (${v.at.x.toFixed(0)}, ${v.at.z.toFixed(0)})`);
    far.most = Math.max(far.most, Math.hypot(v.at.x, v.at.z + 300));
    if (acts[acts.length - 1] !== state.story.act) acts.push(state.story.act);
    if (Math.round(state.time * 120) % 60 === 0) track.push({ t: state.time, x: v.at.x, y: v.at.y, z: v.at.z, pushing: now.throttle > 0.3 });
  }
  return { state, acts, track, far: far.most };
}

/** Over any 40 s in which it mostly pushed forward, it went somewhere: no corner holds it. */
export function longestStall(track: { t: number; x: number; y: number; z: number; pushing: boolean }[]): number {
  let worst = 0;
  for (let i = 0; i < track.length; i++) {
    let j = i;
    while (j < track.length && track[j]!.t - track[i]!.t < 40) j++;
    if (j >= track.length) break;
    const span = track.slice(i, j);
    if (span.filter((p) => p.pushing).length < span.length * 0.6) continue;
    const moved = Math.max(...span.map((p) => Math.hypot(p.x - track[i]!.x, p.y - track[i]!.y, p.z - track[i]!.z)));
    if (moved < 4) worst = Math.max(worst, track[j]!.t - track[i]!.t);
  }
  return worst;
}
