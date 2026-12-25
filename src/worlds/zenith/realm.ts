import { type OpenRealm, type Realm, see, type Sight, turnOf } from '../../journey/realm';
import { airFor, QUALITY } from '../../render/hours';
import { type Lantern, lanterns } from '../../render/lanterns';
import { lowSun } from '../../render/low-sun';
import { Pipeline } from '../../render/pipeline';
import { hash2 } from '../../sim/math';
import { clamp, v3 } from '../../sim/world/space';
import { step, STEP } from '../../sim/world/step';
import { NO_HANDS } from '../../sim/world/voyager';
import { ZENITH_AIR } from './hours';
import { createZenith, restoreZenith, saveZenith, zenithState, type ZenithWorld } from './live';
import { bareTop, LOT, STOP } from './plan';
import { LEVEL } from './shapes';
import { ZenithStage } from './stage';
import type { ZenithState } from './story';

const DUSK = airFor(ZENITH_AIR, 'dusk', null);

/** World III to be played, from its beginning or where a save left it. */
export const open: OpenRealm<Zenith> = async (renderer, fineness, saved) => {
  // Nothing here throws a live shadow, so the passes that march it are kept at next to nothing.
  const pipeline = new Pipeline(renderer, { ...QUALITY[fineness], shaftSteps: 0, volume: 0.02, shadowMap: 16, turns: true, wakeCells: 64, reflection: 0.25, sea: { mirror: 7, shade: 0 } });
  const world = createZenith();
  const stage = await ZenithStage.load(renderer, pipeline.shared, { share: fineness === 'medium' ? 0.5 : 0.29, steps: fineness === 'medium' ? 40 : 56 }, world.plan.row);
  const state = saved ? restoreZenith(world, saved) : zenithState(world);
  step(world, state, NO_HANDS, STEP);
  pipeline.setWorld(airFor(ZENITH_AIR, 'sunset', null), stage.scenery);
  return new Zenith(world, state, pipeline, stage);
};

/** The lamps of the towns below, let up through the open cloud and past the city. */
const RISING = Array.from({ length: 700 }, (_, i): Lantern => {
  const away = 200 + 2300 * Math.sqrt(hash2(i, 31)), a = 7 * hash2(i, 32);
  return [away * Math.cos(a), LEVEL - 900, away * Math.sin(a), 26 + 44 * hash2(i, 33) ** 2, 0, away];
});

/** What a lamp gives while nobody calls, and seconds in which an answer fades. */
const RESTS = 0.12;
const FADES = 1.1;

export class Zenith implements Realm {
  readonly sights;
  private readonly kindle;
  private readonly sun;

  constructor(
    readonly world: ZenithWorld,
    readonly state: ZenithState,
    readonly pipeline: Pipeline,
    private readonly stage: ZenithStage,
  ) {
    this.sights = [world.plan.thread, bareTop];
    this.sun = lowSun(pipeline, 3200, stage.scenery.cover);
    this.kindle = lanterns(pipeline, RISING, { tint: '#ffb35c', far: 16000, sway: 14, goes: { by: v3(0, 4600, 0), speed: 38 } });
  }

  get ready() {
    return this.pipeline.ready;
  }

  /** How bright each lamp of the row at the stop is: one goes on for each second it works; when the engine stops they go out from the top. */
  private lit(): number[] {
    const { ears, scene, time } = this.state;
    const { held, latched, lit } = ears.get(STOP)!;
    const answered = 0.36 * Math.exp((lit - time) / FADES);
    return Array.from({ length: 8 }, (_, i) => (latched ? clamp(1.6 - scene.after * 22 + (7 - i) * 0.5, 0, 1.6) : RESTS + answered + 1.6 * clamp(held - i, 0, 1)));
  }

  draw({ camera, eye, pose, dt }: Sight): void {
    const { stage, pipeline } = this;
    const { voyager: v, scene, time, gone } = this.state;
    see(camera, eye);
    stage.update({ time, focus: this.state.goal?.at ?? eye.look, after: scene.after, lot: gone.has(LOT) ? 'gone' : (scene.lot ?? -99), lit: this.lit(), voyager: { ...v.at, ...turnOf(v.lie), pose } }, camera.position);
    this.sun(stage.fire);
    this.kindle([3000 * scene.after]);
    pipeline.turn(DUSK.sky, stage.dusk, 1);
    stage.voyager.light(pipeline.renderer, pipeline.scene);
    pipeline.render(camera, time, dt, { x: v.at.x, z: v.at.z, heading: Math.atan2(v.lie.fwd.z, v.lie.fwd.x), onWater: false, halfLength: 2.5 });
  }

  save(journey: number) {
    return saveZenith(this.state, journey);
  }
}
