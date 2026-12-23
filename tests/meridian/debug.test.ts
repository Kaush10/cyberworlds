import { it } from 'vitest';

declare const process: { env: Record<string, string | undefined> };
import { step, STEP } from '../../src/sim/world/step';
import { Pilot } from '../../src/worlds/meridian/pilot';
import { createMeridian, meridianState, restoreMeridian } from '../../src/worlds/meridian/world';

/** A diagnostic, not a check: SECS=300 [FROM=beats] [PHASE=name] [EVERY=5] runs the pilot and prints where it goes. */
it.skipIf(!process.env.SECS)('debug pilot', () => {
  const world = createMeridian();
  const from = process.env.FROM;
  const state = from ? restoreMeridian(world, { act: 'foot', beats: from.split(','), latches: [], journey: 0 }, 0) : meridianState(world);
  const pilot = new Pilot(world);
  if (process.env.PHASE) pilot.jump(process.env.PHASE);
  let next = 0;
  const limit = Number(process.env.SECS ?? 300);
  while (state.time < limit && pilot.name !== 'done') {
    step(world, state, pilot.hands(state, STEP), STEP);
    if (state.time >= next) {
      next += Number(process.env.EVERY ?? 5);
      const v = state.voyager;
      console.log(`${state.time.toFixed(0)}s ${pilot.name} | ${v.mode} ${v.touch.medium}:${v.touch.part ?? ''} run=${v.run?.line ?? ''} at=(${v.at.x.toFixed(0)},${v.at.y.toFixed(1)},${v.at.z.toFixed(0)}) v=${Math.hypot(v.vel.x, v.vel.y, v.vel.z).toFixed(1)} act=${state.story.act} slats=${[720, 752, 784].map((r) => (((state.angles.get(`slat-${r}-c1200`) ?? 0) * 180) / Math.PI).toFixed(1)).join(",")}`);
    }
  }
  console.log(pilot.log.map((l) => `${l.at.toFixed(0)} ${l.phase}`).join('\n'));
  console.log([...state.said].join(' | '));
});
