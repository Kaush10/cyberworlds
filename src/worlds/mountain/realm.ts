import { type OpenRealm, type Realm, see, type Sight, turnOf } from '../../journey/realm';
import { between, QUALITY } from '../../render/hours';
import { Pipeline } from '../../render/pipeline';
import { v3 } from '../../sim/world/space';
import { step, STEP } from '../../sim/world/step';
import { NO_HANDS } from '../../sim/world/voyager';
import { MOUNTAIN_AIR } from './hours';
import { createMountain, type MountainState, type MountainWorld, mountainState, restoreMountain, saveMountain } from './live';
import { loadRock } from './rock';
import { MountainStage } from './stage';

// Only after the gap reopens does the lake take on the colour of the light beneath it.
const DAWN = {
  ...MOUNTAIN_AIR,
  sky: { ...MOUNTAIN_AIR.sky, gain: 1.08, tint: [1.36, 0.91, 0.7] as const },
  haze: { ...MOUNTAIN_AIR.haze, glow: [0.095, 0.044, 0.022] as const },
  grade: { ...MOUNTAIN_AIR.grade, bloom: 0.1, exposure: 1.42 },
};

/** World V to be played, from its beginning or where a save left it. */
export const open: OpenRealm<Mountain> = async (renderer, fineness, saved) => {
  // Nothing here throws a live shadow, and the haze is thin and even: the passes that march them are kept at next to nothing.
  const pipeline = new Pipeline(renderer, { ...QUALITY[fineness], shaftSteps: 0, volume: 0.02, shadowMap: 16, turns: true, reflection: 0.35, surface: 3 });
  const rock = await loadRock();
  const world = createMountain(rock);
  const stage = await MountainStage.load(pipeline.shared, rock);
  const state = saved ? restoreMountain(world, saved) : mountainState(world);
  step(world, state, NO_HANDS, STEP);
  pipeline.setWorld(MOUNTAIN_AIR, stage.scenery);
  return new Mountain(world, state, pipeline, stage);
};

export class Mountain implements Realm {
  readonly sights;
  private dawn = 0;

  constructor(
    readonly world: MountainWorld,
    readonly state: MountainState,
    readonly pipeline: Pipeline,
    private readonly stage: MountainStage,
  ) {
    const [px, py, top] = world.plan.rock.info.peak;
    const crown = world.plan.ears.find((e) => e.id === 'crown')!.at;
    this.sights = [v3(px, top, -py), v3(crown.x, crown.y + 40, crown.z)];
  }

  get ready() {
    return this.pipeline.ready;
  }

  draw({ camera, eye, pose, dt }: Sight): void {
    const { stage, pipeline } = this;
    const { voyager: v, scene, time } = this.state;
    see(camera, eye);
    if (scene.after !== this.dawn) {
      this.dawn = scene.after;
      pipeline.relight(between(MOUNTAIN_AIR, DAWN, this.dawn));
    }
    stage.update({ time, ...scene, voyager: { ...v.at, ...turnOf(v.lie), pose } }, camera);
    stage.voyager.light(pipeline.renderer, pipeline.scene);
    pipeline.render(camera, time, dt, { x: v.at.x, z: v.at.z, heading: Math.atan2(v.lie.fwd.z, v.lie.fwd.x), onWater: v.body.touching === 'water', halfLength: 2.5 });
  }

  save(journey: number) {
    return saveMountain(this.state, journey);
  }
}
