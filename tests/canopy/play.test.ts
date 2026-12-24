import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { FEELS } from '../../src/sim/tunings';
import { bodyWorld } from '../../src/sim/world/body';
import { WorldEye } from '../../src/sim/world/eye';
import { capture } from '../../src/sim/world/save';
import { dist, v3 } from '../../src/sim/world/space';
import { NO_HANDS } from '../../src/sim/world/voyager';
import { STEP, step } from '../../src/sim/world/step';
import { readLand } from '../../src/worlds/canopy/land';
import { gardenPilot } from '../../src/worlds/canopy/pilot';
import { garden, gardenState } from '../../src/worlds/canopy/play';
import { lesserShape } from '../../src/worlds/canopy/solids';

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

test('the garden approach clears the trunks with room for both wings and the trailing camera', () => {
  const world = garden(land);
  const state = gardenState(world);
  const trunks = lesserShape(land);
  const { framing, tuning } = FEELS[1]!;
  const eye = new WorldEye(state, framing, tuning.cruise, tuning.run);
  const body = bodyWorld(world.body);
  let room = 200, high = 200, far = 0;
  for (let t = 0; t < 21; t += STEP) {
    step(world, state, NO_HANDS);
    eye.step(state, world.lines, body, { yaw: 0, pitch: 0 }, STEP);
    const { position } = eye.view;
    room = Math.min(room, trunks.near(position, v3()), trunks.near(state.voyager.at, v3()));
    high = Math.min(high, position.y);
    far = Math.max(far, dist(position, state.voyager.at));
  }
  expect(state.story.act).toBe('visit');
  expect(room).toBeGreaterThan(6);
  expect(high).toBeGreaterThan(0.8);
  expect(far).toBeLessThan(40);
});
