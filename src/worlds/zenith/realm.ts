import { type OpenRealm, type Realm, see, type Sight, turnOf } from '../../journey/realm';
import { airFor, QUALITY } from '../../render/hours';
import { Pipeline } from '../../render/pipeline';
import { clamp } from '../../sim/world/space';
import { step, STEP } from '../../sim/world/step';
import { NO_HANDS } from '../../sim/world/voyager';
import type { Lit } from './city';
import { ZENITH_AIR } from './hours';
import { createZenith, restoreZenith, saveZenith, zenithState, type ZenithWorld } from './live';
import { leaned } from './motion';
import { bareTop, LOT, STOP } from './plan';
import { ZenithStage } from './stage';
import { next, type ZenithState } from './story';

const DUSK = airFor(ZENITH_AIR, 'dusk', null);

/** World III to be played, from its beginning or where a save left it. */
export const open: OpenRealm<Zenith> = async (renderer, fineness, saved) => {
  // Nothing here throws a live shadow, so the passes that march it are kept at next to nothing.
  const pipeline = new Pipeline(renderer, { ...QUALITY[fineness], shaftSteps: 0, volume: 0.02, shadowMap: 16, turns: true, wakeCells: 64, reflection: 0.25, sea: { mirror: 7, shade: 2 } });
  const world = createZenith();
  const stage = await ZenithStage.load(renderer, pipeline.shared, { share: fineness === 'medium' ? 0.5 : 0.29, steps: fineness === 'medium' ? 40 : 56 }, world.plan.listening);
  const state = saved ? restoreZenith(world, saved) : zenithState(world);
  step(world, state, NO_HANDS, STEP);
  pipeline.setWorld(airFor(ZENITH_AIR, 'sunset', null), stage.scenery);
  return new Zenith(world, state, pipeline, stage);
};

/** What a lamp gives while nobody calls, and seconds in which an answer fades. */
const RESTS = 0.12;
const FADES = 1.1;

export class Zenith implements Realm {
  readonly sights;

  constructor(
    readonly world: ZenithWorld,
    readonly state: ZenithState,
    readonly pipeline: Pipeline,
    private readonly stage: ZenithStage,
  ) {
    this.sights = [world.plan.thread, bareTop];
  }

  get ready() {
    return this.pipeline.ready;
  }

  private lit(): Lit {
    const { ears, scene, time } = this.state;
    const answers = (id: string) => 0.9 * Math.exp((ears.get(id)!.lit - time) / FADES);
    const { held, latched } = ears.get(STOP)!;
    return {
      wells: scene.balance.water.map((w, i) => RESTS + answers(`well-${i}`) + 1.6 * w),
      // One goes on for each second it is held; when the engine stops they go out from the top.
      row: Array.from({ length: 8 }, (_, i) => (latched ? clamp(1.6 - scene.after * 22 + (7 - i) * 0.5, 0, 1.6) : RESTS + answers(STOP) * 0.4 + 1.6 * clamp(held - i, 0, 1))),
    };
  }

  draw({ camera, eye, pose, dt }: Sight): void {
    const { stage, pipeline } = this;
    const { voyager: v, scene, time, gone } = this.state;
    see(camera, eye);
    stage.update({ time, focus: next(this.world.plan, this.state)?.at ?? eye.look, after: scene.after, lot: gone.has(LOT) ? 'gone' : (scene.lot ?? -99), leans: leaned(scene.balance), lit: this.lit(), voyager: { ...v.at, ...turnOf(v.lie), pose } }, camera.position);
    pipeline.turn(DUSK.sky, stage.dusk, 1);
    stage.voyager.light(pipeline.renderer, pipeline.scene);
    pipeline.render(camera, time, dt, { x: v.at.x, z: v.at.z, heading: Math.atan2(v.lie.fwd.z, v.lie.fwd.x), onWater: false, halfLength: 2.5 });
  }

  save(journey: number) {
    return saveZenith(this.state, journey);
  }
}
