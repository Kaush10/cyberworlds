import { type OpenRealm, see, turnOf } from '../../journey/realm';
import { WORLDS } from '../../journey/worlds';
import { kindled, swell } from '../../render/constellation';
import { flock } from '../../render/flock';
import { atHour, between, QUALITY } from '../../render/hours';
import { type Lantern, lanterns } from '../../render/lanterns';
import { Pipeline } from '../../render/pipeline';
import { hash2, smoothstep } from '../../sim/math';
import { capture } from '../../sim/world/save';
import { v3 } from '../../sim/world/space';
import { step } from '../../sim/world/step';
import { NO_HANDS } from '../../sim/world/voyager';
import { pose as form } from '../../voyager/pose';
import { beacon, relays } from '../relays';
import { REALM } from './air';
import { ending } from './ending';
import { arc } from './cloud';
import { CONTINUUM_AIR } from './hours';
import { course, passage, PASSAGES, sanctuary, sanctuaryState } from './play';
import { ContinuumStage } from './stage';
import { BASIN } from './weir';

const MORNING = atHour(CONTINUUM_AIR, 'morning');
/** Metres flown between which the sun comes up: the way home bends east in time to meet it. */
const DAWNS = [3400, 8000] as const;
/** What the people send up along the way home, some to either side and all from under it. */
const RISING = Array.from({ length: 460 }, (_, i): Lantern => {
  const along = 260 + 10400 * hash2(i, 71), side = hash2(i, 72) < 0.5 ? -1 : 1;
  const at = passage(along, side * (75 + 950 * hash2(i, 73) ** 1.7), -390);
  return [at.x, at.y, at.z, 8 + 11 * hash2(i, 74), 0, along];
});
/** Lamps along both rims of the broken arc, and across the gap in it, from its near foot to its far one. */
const RIMS = Array.from({ length: 520 }, (_, i): Lantern => {
  const t = 0.004 + 0.992 * (i >> 1) / 259, p = arc(t), q = arc(t + 1e-3);
  const [x, y, z] = [0, 1, 2].map((k) => q[k]! - p[k]!) as [number, number, number], l = Math.hypot(x, y, z);
  // Out from its middle line to the side: level, square to the way it runs.
  const side = [x * z, y * z, z * z - l * l].map((v) => v / l ** 2), out = ((i & 1) * 2 - 1) * (105 + 2100 * Math.exp(-t / 0.045) + 800 * Math.exp(-t / 0.15)) / Math.hypot(...side);
  return [p[0] + side[0]! * out, p[1] + side[1]! * out - 60, p[2] + side[2]! * out, 210 + 90 * hash2(i, 75), 0, 52000 * t];
});
/** Metres a second at which they are lit. */
const RUNS = 5600;
/** Birds, once there is a day to fly in. */
const BIRDS = ([[5350, 210, 50], [6300, -230, 20], [7200, 260, 70], [8100, -190, 30], [9000, 240, 60], [9900, -260, 40]] as const).map(([along, across, up], i) => {
  const { x, y, z } = passage(along, across, up);
  return { x, z, y, round: 150 + 30 * (i % 3), speed: 14, span: 6, count: 17 + 2 * (i % 4), woken: true };
});

export const open: OpenRealm = async (renderer, fineness, saved) => {
  const pipeline = new Pipeline(renderer, { ...QUALITY[fineness], shaftSteps: 0, volume: 0.02, turns: true, reflection: 0.34 });
  const stage = await ContinuumStage.load(pipeline.shared, renderer, fineness === 'high');
  stage.prepare(ending(0).hour);
  stage.prepare({ from: 'after', to: 'morning', mix: 0 });
  const world = sanctuary(WORLDS.map((w) => w.memory));
  const state = sanctuaryState(world, saved);
  step(world, state, NO_HANDS);
  const lamps = relays(stage.scenery.group, world.plan.ears, '#ffb46c');
  const lights = PASSAGES.map((m, i) => {
    const light = beacon(passage(m), 136, WORLDS[i]!.hues[0]);
    light.group.rotation.y = Math.PI / 2 - course(m);
    stage.scenery.group.add(light.group);
    return light;
  });
  const birds = flock(stage.light, BIRDS, 'bird', `${REALM}varying vec3 vP;`, 'airBetween(vec3(0.5, 0.45, 0.42) * (skyLit(n) + uSunCol * (0.03 + 0.12 * abs(dot(n, uSunDir)))), cameraPosition, vP)');
  stage.scenery.group.add(birds.mesh);
  const mend = lanterns(pipeline, RIMS, { tint: '#ffc67a', far: 60000, sway: 0 });
  const kindle = lanterns(pipeline, RISING, { tint: '#ffb065', far: 7000, sway: 3, goes: { by: v3(0, 760, 0), speed: 13 } });
  let day = 0;
  pipeline.setWorld(CONTINUUM_AIR, stage.scenery);
  return {
    world, state, pipeline, sights: world.plan.ears.map((e) => e.at),
    get ready() { return stage.ready && pipeline.ready; },
    save: (seconds) => capture(state, seconds),
    // Out of each light one that has its colour comes along.
    joined: () => PASSAGES.filter((m) => state.scene.run >= m).length,
    draw({ camera, eye, pose, dt }) {
      const { time, scene, voyager: v } = state;
      see(camera, eye);
      lamps(state, camera.position);
      lights.forEach((light, i) => {
        light.group.visible = scene.run > 0;
        light.update(time, scene.run > PASSAGES[i]! ? 1 : 0, true);
      });
      const now = ending(scene.clock);
      // Seconds since the seventh light, at the pace it goes by itself.
      const last = (scene.run - PASSAGES[6]!) / 110;
      if (scene.run > 0) {
        const risen = smoothstep(...DAWNS, scene.run);
        if (risen !== day) pipeline.relight(between(CONTINUUM_AIR, MORNING, (day = risen)));
        now.hour = { from: 'after', to: 'morning', mix: day };
        birds.wake(day);
        kindle([scene.run + 2400]);
        now.six = now.six.map((_, i) => 1 + 1.1 * day + swell(time, i));
        mend([last * RUNS]);
      }
      const resting = scene.clock > 0 && scene.run === 0;
      stage.scenery.wakes = scene.run === 0;
      const shell = resting ? form({ rest: 1 - now.open, water: now.open }) : scene.run ? form({ flight: 1 }) : pose;
      const turn = resting ? { heading: (129 - 225 * now.open) * Math.PI / 180, pitch: 0, bank: 0 } : turnOf(v.lie);
      stage.update({ ...now, seventh: kindled(last - 1.2) * (1 + swell(last, 0)), time, camera, waterline: BASIN, voyager: { ...v.at, ...turn, pose: shell } });
      stage.voyager.light(renderer, pipeline.scene);
      pipeline.render(camera, time, dt, { x: v.at.x, z: v.at.z, heading: Math.atan2(v.lie.fwd.z, v.lie.fwd.x), onWater: v.body.touching === 'water' && !resting && scene.run === 0, halfLength: 2.5 });
    },
  };
};
