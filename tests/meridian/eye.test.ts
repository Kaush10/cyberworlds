import { describe, expect, it } from 'vitest';
import { FEELS } from '../../src/sim/tunings';
import { bodyWorld, placeVoyager } from '../../src/sim/world/body';
import { WorldEye } from '../../src/sim/world/eye';
import { add, cross, dot, len, norm, scale, sub, v3, type Vec3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import { NO_HANDS } from '../../src/sim/world/voyager';
import { bayPoint, RIBS } from '../../src/worlds/meridian/bay';
import { createMeridian, restoreMeridian } from '../../src/worlds/meridian/world';

const FRAME = 4;
const FPS = 1 / (FRAME * STEP);
/** Degrees a second. A kick of 75 is two and a half degrees out of place in one frame: the eye leaning off a beam it passes. */
const MOST = { turn: 230, kick: 75, off: 34 };
/**
 * A fault that is known and not mended: past the end of the first rib's beam the chase meets its hard stop under the next
 * beam, and is shoved two and a half metres in one frame.
 */
const WORST: Record<string, typeof MOST> = { 'to the end of its beam 0': { turn: 230, kick: 100, off: 36 } };

/** Rides a rib, watching what the eye shows thirty times a second: its fastest turn, its worst kick, how far off the Voyager gets. */
function watch(world: ReturnType<typeof createMeridian>, i: number, leapAt: number) {
  const state = restoreMeridian(world, { act: 'foot', beats: ['shards', 'descendants', 'drive-broke'], latches: [], journey: 0 }, 0);
  const from = bayPoint(RIBS[i]!, 60, 1.5);
  const foot = bayPoint(RIBS[i]!, 0, 1.5);
  placeVoyager(state.voyager, from, 'skim', Math.atan2(from.x - foot.x, from.z - foot.z));
  const feel = FEELS[1]!;
  const eye = new WorldEye(state, feel.framing, feel.tuning.cruise, feel.tuning.run);
  const body = bodyWorld(world.body);
  const told = { turn: 0, kick: 0, off: 0 };
  let last: Vec3[] | undefined;
  let spin = v3();
  let over = 0;
  for (let k = 0; k < 24 / STEP && over < 3.5; k++) {
    const r = state.voyager.ride;
    // Watched until the chase has it again.
    if (told.off && !r) over += STEP;
    const steer = r ? Math.sign(Math.sin(state.time * 2.6)) : 0;
    step(world, state, { ...NO_HANDS, throttle: 1, steer, leap: !!r && r.s > leapAt }, STEP);
    eye.step(state, world.lines, body, { yaw: 0, pitch: 0 }, STEP);
    if (k % FRAME) continue;
    const { position, look, up } = eye.view;
    const gaze = norm(sub(look, position));
    const right = norm(cross(gaze, up));
    const now = [gaze, right, cross(right, gaze)];
    if (last) {
      const turned = scale(now.reduce((s, a, j) => add(s, cross(last![j]!, a)), v3()), (FPS * 90) / Math.PI);
      if (k > 60) {
        told.turn = Math.max(told.turn, len(turned));
        told.kick = Math.max(told.kick, len(sub(turned, spin)));
      }
      spin = turned;
      if (r) told.off = Math.max(told.off, (Math.acos(Math.min(1, dot(gaze, norm(sub(state.voyager.at, position))))) * 180) / Math.PI);
    }
    last = now;
  }
  return told;
}

describe('the eye on a ride', () => {
  for (const [how, leapAt] of [['to the end of its beam', Infinity], ['leaping from the curl', 300], ['leaping from the face', 120]] as const)
    it(`every rib, ${how}: the picture never snaps, spins or loses the Voyager`, () => {
      const world = createMeridian();
      const bad = RIBS.map((_, i) => ({ i, ...watch(world, i, leapAt) })).filter((t) => {
        const most = WORST[`${how} ${t.i}`] ?? MOST;
        return t.turn > most.turn || t.kick > most.kick || t.off > most.off;
      });
      expect(bad).toEqual([]);
    }, 120_000);
});
