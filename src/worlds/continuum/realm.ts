import { type OpenRealm, see, turnOf } from '../../journey/realm';
import { WORLDS } from '../../journey/worlds';
import { QUALITY } from '../../render/hours';
import { Pipeline } from '../../render/pipeline';
import { capture } from '../../sim/world/save';
import { step } from '../../sim/world/step';
import { NO_HANDS } from '../../sim/world/voyager';
import { pose as form } from '../../voyager/pose';
import { beacon, relays } from '../relays';
import { ending } from './ending';
import { CONTINUUM_AIR } from './hours';
import { course, passage, PASSAGES, sanctuary, sanctuaryState } from './play';
import { ContinuumStage } from './stage';
import { BASIN } from './weir';

export const open: OpenRealm = async (renderer, fineness, saved) => {
  const pipeline = new Pipeline(renderer, { ...QUALITY[fineness], shaftSteps: 0, volume: 0.02, turns: true, reflection: 0.34 });
  const stage = await ContinuumStage.load(pipeline.shared, renderer, fineness === 'high');
  stage.prepare(ending(0).hour);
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
  pipeline.setWorld(CONTINUUM_AIR, stage.scenery);
  return {
    world, state, pipeline, sights: world.plan.ears.map((e) => e.at),
    get ready() { return stage.ready && pipeline.ready; },
    save: (seconds) => capture(state, seconds),
    draw({ camera, eye, pose, dt }) {
      const { time, scene, voyager: v } = state;
      see(camera, eye);
      lamps(state, camera.position);
      lights.forEach((light, i) => {
        light.group.visible = scene.run > 0;
        light.update(time, scene.run > PASSAGES[i]! ? 1 : 0, true);
      });
      const now = ending(scene.clock);
      const resting = scene.clock > 0 && scene.run === 0;
      const shell = resting ? form({ rest: 1 - now.open, water: now.open }) : scene.run ? form({ flight: 1 }) : pose;
      const turn = resting ? { heading: (129 - 225 * now.open) * Math.PI / 180, pitch: 0, bank: 0 } : turnOf(v.lie);
      stage.update({ ...now, time, camera, waterline: BASIN, voyager: { ...v.at, ...turn, pose: shell } });
      stage.voyager.light(renderer, pipeline.scene);
      pipeline.render(camera, time, dt, { x: v.at.x, z: v.at.z, heading: Math.atan2(v.lie.fwd.z, v.lie.fwd.x), onWater: false, halfLength: 2.5 });
    },
  };
};
