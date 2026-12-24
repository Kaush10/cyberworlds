import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { capture } from '../../src/sim/world/save';
import { STEP, step } from '../../src/sim/world/step';
import { readLand } from '../../src/worlds/canopy/land';
import { gardenPilot } from '../../src/worlds/canopy/pilot';
import { garden, gardenState } from '../../src/worlds/canopy/play';

const land = readLand(JSON.parse(readFileSync('public/canopy/land.json', 'utf8')), gunzipSync(readFileSync('public/canopy/land.bin.gz')));

test('a return to the first seed leads through the other two, the open roof and the gate', () => {
  const world = garden(land);
  let state = gardenState(world);
  let pilot = gardenPilot(world);
  let back = false;
  for (let t = 0; t < 190 && state.story.act !== 'departed'; t += STEP) {
    step(world, state, pilot.hands(state, STEP));
    if (!back && state.ears.get('root')!.latched) {
      state = gardenState(world, capture(state, t));
      pilot = gardenPilot(world);
      back = true;
    }
  }
  expect(state.story.act, JSON.stringify([pilot.log, state.voyager.at])).toBe('departed');
  expect(state.gone.has('woven')).toBe(true);
  expect(capture(state, 0).latches).toEqual(['fruit', 'leaf', 'root']);
});
