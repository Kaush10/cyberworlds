import { type OpenRealm, see, turnOf } from '../../journey/realm';
import { QUALITY } from '../../render/hours';
import { type Lantern, lanterns } from '../../render/lanterns';
import { Pipeline } from '../../render/pipeline';
import { hash2, smoothstep } from '../../sim/math';
import { capture } from '../../sim/world/save';
import { v3, type Vec3 } from '../../sim/world/space';
import { step } from '../../sim/world/step';
import { NO_HANDS } from '../../sim/world/voyager';
import { beacon, givesWay, relays } from '../relays';
import { CANOPY_AIR } from './hours';
import { garden, gardenState, GATE, OPEN } from './play';
import { CanopyStage } from './stage';

/** Fireflies asleep about each seed: most of them low over the water, some up among the trunks. */
const FIREFLIES = 520;
const fireflies = (seeds: readonly Vec3[]) => seeds.flatMap(({ x, z }, k) => Array.from({ length: FIREFLIES }, (_, i): Lantern => {
  const own = (n: number) => hash2(i * 7 + n, k + 40);
  const away = 14 + 460 * own(1) ** 0.9, a = own(2) * 7;
  return [x + Math.cos(a) * away, 1.5 + (5 + away * 0.24) * own(3) ** 3, z + Math.sin(a) * away, 0.5 + 0.7 * own(4), k, away];
}));

export const open: OpenRealm = async (renderer, fineness, saved) => {
  const pipeline = new Pipeline(renderer, { ...QUALITY[fineness], shaftSteps: 0, shadowMap: 16, turns: true, reflection: 0.31, anisotropy: 4, sea: { mirror: 7, shade: 0 } });
  const stage = await CanopyStage.load(pipeline.shared);
  const world = garden(stage.land);
  const state = gardenState(world, saved);
  step(world, state, NO_HANDS);
  const light = relays(stage.scenery.group, world.plan.ears, '#ffda83');
  const gate = beacon(GATE, 26, '#ffe7a2');
  gate.group.rotation.y = 0.29;
  stage.scenery.group.add(gate.group);
  const kindle = lanterns(pipeline, fireflies(world.plan.ears.map((e) => e.at)), { tint: '#ffd257', far: 420, sway: 2 });
  pipeline.setWorld(CANOPY_AIR, stage.scenery);
  return {
    world, state, pipeline, sights: [v3(...stage.land.info.star.at), ...world.plan.ears.map((e) => e.at)],
    get ready() { return pipeline.ready; },
    save: (seconds) => capture(state, seconds),
    draw({ camera, eye, pose, dt }) {
      const { time, scene, voyager: v } = state;
      see(camera, eye);
      light(state, camera.position);
      // Each seed lights the wood round it, from itself outward.
      const since = world.plan.ears.map((e) => (state.ears.get(e.id)!.latched ? time - state.ears.get(e.id)!.lit : 0));
      kindle(since.map((t) => t * 60));
      const size = scene.open / OPEN * givesWay(camera.position, gate.group.position, 26);
      gate.group.visible = size > 0;
      gate.group.scale.setScalar(size);
      gate.update(time, 1, true);
      stage.update({ time, open: scene.open, stirred: since.reduce((sum, t) => sum + smoothstep(0, 7, t) / since.length, 0), voyager: { ...v.at, ...turnOf(v.lie), pose } }, camera);
      stage.voyager.light(renderer, pipeline.scene);
      pipeline.render(camera, time, dt, { x: v.at.x, z: v.at.z, heading: Math.atan2(v.lie.fwd.z, v.lie.fwd.x), onWater: v.body.touching === 'water', halfLength: 2.5 });
    },
  };
};
