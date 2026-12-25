import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { followGoal } from '../src/sim/world/pilot';
import { capture } from '../src/sim/world/save';
import { step, STEP } from '../src/sim/world/step';
import { PLAYED } from './journey/worlds';
const id = process.env.WORLD!, every = Number(process.env.EVERY ?? 5), most = Number(process.env.MOST ?? 120);
it('trace', () => {
  const { world, begin, restore } = PLAYED[id]!();
  let state = begin();
  if (process.env.AT) { while (state.goal?.label !== process.env.AT) step(world, state, followGoal(world.plan, state), STEP); state = restore(capture(state, 1)); }
  let k = 0;
  const rows: string[] = [];
  while (state.time < most && state.story.act !== 'departed') {
    const h = followGoal(world.plan, state);
    step(world, state, h, STEP);
    if (k++ % Math.round(every / STEP) === 0) { const { at, vel, mode, touch } = state.voyager; rows.push([state.time.toFixed(0), state.story.act, state.goal?.id ?? '-', mode, touch.medium, `at ${at.x.toFixed(0)},${at.y.toFixed(0)},${at.z.toFixed(0)}`, `v ${Math.hypot(vel.x, vel.z).toFixed(0)}/${vel.y.toFixed(0)}`, state.goal ? `to ${Math.hypot(at.x - state.goal.at.x, at.y - state.goal.at.y, at.z - state.goal.at.z).toFixed(0)}` : '', state.shot ? 'shot' : '', h.rise ? 'R' : '', h.sink ? 'S' : ''].join(' ')); }
  }
  writeFileSync('tmp/look/trace-' + id + '.txt', rows.join('\n') + '\n');
});
