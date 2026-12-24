import type { PerspectiveCamera } from 'three';
import { type OpenRealm, type Realm, see, type Sight, turnOf, type Voice } from '../../journey/realm';
import { atHour, between, QUALITY } from '../../render/hours';
import { Pipeline } from '../../render/pipeline';
import { step, STEP } from '../../sim/world/step';
import { NO_HANDS } from '../../sim/world/voyager';
import { BEAT } from './beat';
import { FORGE_LIGHT, type ForgeLight, HELIOS_AIR } from './hours';
import { createHelios, type HeliosState, heliosState, type HeliosWorld, restoreHelios, saveHelios } from './play';
import { HELIOS } from './shape';
import { BALL } from './solids';
import { beatHeard } from './sound';
import { HeliosStage } from './stage';

/** The hours the ending goes through, in order: the story counts its light along them. */
const HOURS = ['eclipse', 'first-light', 'sun', 'daylight'] as const;
const AIRS = HOURS.map((h) => atHour(HELIOS_AIR, h));

/** World VI to be played, from its beginning or where a save left it. */
export const open: OpenRealm<Helios> = async (renderer, fineness, saved) => {
  const pipeline = new Pipeline(renderer, { ...QUALITY[fineness], turns: true });
  const [stage, kit] = await Promise.all([HeliosStage.load(pipeline.shared), fetch(`${HELIOS}solids.json`).then((r) => r.json())]);
  const world = createHelios({ ...stage.files, kit });
  const state = saved ? restoreHelios(world, saved) : heliosState(world);
  step(world, state, NO_HANDS, STEP);
  return new Helios(world, state, pipeline, stage);
};

/** The forge's own light between two of its hours. */
function lightAt(k: number): ForgeLight {
  const i = Math.min(Math.floor(k), HOURS.length - 2);
  const t = Math.min(1, Math.max(0, k - i));
  const [a, b] = [FORGE_LIGHT[HOURS[i]!]!, FORGE_LIGHT[HOURS[i + 1]!]!];
  const mix = (x: number, y: number) => x + (y - x) * t;
  return {
    seam: mix(a.seam, b.seam), ring: mix(a.ring, b.ring), rake: mix(a.rake, b.rake), glow: mix(a.glow, b.glow), windows: mix(a.windows, b.windows), sun: t < 0.5 ? a.sun : b.sun, torn: mix(a.torn, b.torn),
    skyLit: [mix(a.skyLit[0], b.skyLit[0]), mix(a.skyLit[1], b.skyLit[1]), mix(a.skyLit[2], b.skyLit[2])],
  };
}

export class Helios implements Realm {
  /** The ball, and where the sun will stand once it is out. */
  readonly sights = [BALL, { x: 0, y: 1500, z: -1500 }];
  /** The light the picture was last set to, along the hours, and whether it was set up with the day's sky already. */
  private shown = -1;
  private day = false;

  constructor(
    readonly world: HeliosWorld,
    readonly state: HeliosState,
    readonly pipeline: Pipeline,
    private readonly stage: HeliosStage,
  ) {
    this.light(state.scene.light);
  }

  get ready() {
    return this.pipeline.ready;
  }

  /** Sets the hour the ending has come to: the sheet, the forge's own light, and as the last hour comes, the day's own sky. */
  private light(k: number) {
    if (this.shown >= 0 && Math.abs(k - this.shown) < 0.004 && !(k >= 3 && this.shown < 3)) return;
    const i = Math.min(Math.floor(k), HOURS.length - 2);
    const air = between(AIRS[i]!, AIRS[i + 1]!, Math.min(1, k - i));
    this.stage.setHour(air, lightAt(k));
    if (this.shown < 0) {
      this.day = k >= 2.5;
      this.pipeline.setWorld(this.day ? AIRS[3]! : air, this.stage.scenery);
    } else if (this.day) this.pipeline.relight(air);
    else {
      // The pall's sky stays up, its gain where the sun's hour has it, and the day's is run in over it.
      this.pipeline.relight(k > 2 ? { ...air, sky: AIRS[2]!.sky } : air);
      if (k > 2) this.pipeline.turn(AIRS[3]!.sky, Math.min(1, k - 2), 0);
    }
    this.pipeline.reshadow();
    this.shown = k;
  }

  draw({ camera, eye, pose, dt }: Sight): void {
    const { stage, pipeline } = this;
    const { voyager: v, scene, time } = this.state;
    this.light(scene.light);
    see(camera, eye);
    const { at, lie } = v;
    const moved = stage.update({ time, open: scene.open, work: scene.work, beat: scene.beat, camera, voyager: { x: at.x, y: at.y, z: at.z, ...turnOf(lie), pose } });
    if (moved) pipeline.reshadow();
    stage.voyager.light(pipeline.renderer, pipeline.scene);
    pipeline.render(camera, time, dt, { x: at.x, z: at.z, heading: Math.atan2(lie.fwd.z, lie.fwd.x), onWater: v.body.touching === 'water', halfLength: 2.5 });
  }

  save(journey: number) {
    return saveHelios(this.state, journey);
  }

  /** The hammers, all eleven at once, kept to the story's own count of the beat, and the fire under them, cooling with the forge. */
  voice(ctx: BaseAudioContext, out: AudioNode): Voice {
    const forge = new GainNode(ctx, { gain: 1 });
    forge.connect(out);
    const heard = beatHeard(ctx, forge, this.world.plan.info);
    let last = this.state.scene.beat * BEAT;
    return {
      frame: (camera: PerspectiveCamera) => {
        const { beat, work } = this.state.scene;
        const now = beat * BEAT;
        if (now > last) heard(last, now - last, ctx.currentTime + 0.05, camera);
        last = now;
        forge.gain.setTargetAtTime(Math.max(0, work), ctx.currentTime, 0.4);
      },
      stop: () => forge.disconnect(),
    };
  }
}
