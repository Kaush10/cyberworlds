import { Color } from 'three';
import { type OpenRealm, type Realm, see, type Sight, turnOf } from '../../journey/realm';
import { atHour, between, QUALITY } from '../../render/hours';
import { lowSun } from '../../render/low-sun';
import { Pipeline } from '../../render/pipeline';
import { smooth } from '../../sim/world/space';
import { step, STEP } from '../../sim/world/step';
import { NO_HANDS } from '../../sim/world/voyager';
import { FORGE_LIGHT, type ForgeLight, HELIOS_AIR } from './hours';
import { createHelios, type HeliosState, heliosState, type HeliosWorld, restoreHelios, saveHelios } from './play';
import { HELIOS } from './shape';
import { BALL } from './solids';
import { HeliosStage } from './stage';

/** The hours the ending goes through, in order: the story counts its light along them. */
const HOURS = ['eclipse', 'first-light', 'sun', 'daylight'] as const;
const AIRS = HOURS.map((h) => atHour(HELIOS_AIR, h));

/** World VI to be played, from its beginning or where a save left it. */
export const open: OpenRealm<Helios> = async (renderer, fineness, saved) => {
  const pipeline = new Pipeline(renderer, { ...QUALITY[fineness], turns: true, reflection: 0.29, volume: 0.2, wakeCells: 256, sea: { mirror: 9, shade: 3 } });
  const [stage, kit] = await Promise.all([HeliosStage.load(pipeline.shared), fetch(`${HELIOS}solids.json`).then((r) => r.json())]);
  const world = createHelios({ ...stage.files, kit });
  const state = saved ? restoreHelios(world, saved) : heliosState(world);
  step(world, state, NO_HANDS, STEP);
  return new Helios(world, state, pipeline, stage);
};

/** What runs out past the rim and the halves once the sun stands free and the air is clean. */
const STREAMS = new Color(1.5, 1.02, 0.52);

/** The forge's own light between two of its hours. */
function lightAt(k: number): ForgeLight {
  const i = Math.min(Math.floor(k), HOURS.length - 2);
  const t = Math.min(1, Math.max(0, k - i));
  const [a, b] = [FORGE_LIGHT[HOURS[i]!]!, FORGE_LIGHT[HOURS[i + 1]!]!];
  const mix = (x: number, y: number) => x + (y - x) * t;
  return {
    seam: mix(a.seam, b.seam), ring: mix(a.ring, b.ring), rake: mix(a.rake, b.rake), glow: mix(a.glow, b.glow), windows: mix(a.windows, b.windows), sun: mix(a.sun, b.sun), torn: mix(a.torn, b.torn),
    skyLit: [mix(a.skyLit[0], b.skyLit[0]), mix(a.skyLit[1], b.skyLit[1]), mix(a.skyLit[2], b.skyLit[2])],
  };
}

export class Helios implements Realm {
  /** The ball, and where the sun will stand once it is out. */
  readonly sights = [BALL, { x: 0, y: 1500, z: -1500 }];
  /** The light the picture was last set to, along the hours, and whether it was set up with the day's sky already. */
  private shown = -1;
  private day = false;
  private readonly streams: ReturnType<typeof lowSun>;
  private readonly streaming = new Color();
  private shadowOpen = NaN;
  private shadowTorn = NaN;

  constructor(
    readonly world: HeliosWorld,
    readonly state: HeliosState,
    readonly pipeline: Pipeline,
    private readonly stage: HeliosStage,
  ) {
    this.streams = lowSun(pipeline, 2600);
    this.light(state.scene.light);
  }

  get ready() {
    return this.pipeline.ready;
  }

  /** Sets the hour the ending has come to: the sheet, the forge's own light, and as the last hour comes, the day's own sky. */
  private light(k: number): boolean {
    if (this.shown >= 0 && Math.abs(k - this.shown) < 0.004 && !(k >= 3 && this.shown < 3)) return false;
    const i = Math.min(Math.floor(k), HOURS.length - 2);
    const air = between(AIRS[i]!, AIRS[i + 1]!, Math.min(1, k - i));
    const forgeLight = lightAt(k);
    this.stage.setHour(air, forgeLight);
    const first = this.shown < 0;
    if (first) {
      this.day = k >= 2.5;
      this.pipeline.setWorld(this.day ? AIRS[3]! : air, this.stage.scenery);
    } else if (this.day) this.pipeline.relight(air);
    else {
      // The pall's sky stays up, its gain where the sun's hour has it, and the day's is run in over it.
      // It is asked for as the jaws begin to move, so that it is there before it is seen.
      this.pipeline.relight(k > 2 ? { ...air, sky: AIRS[2]!.sky } : air);
      if (k > 0) this.pipeline.turn(AIRS[3]!.sky, Math.min(1, Math.max(0, k - 2)), 0);
    }
    const crossedDay = k >= 3 && this.shown < 3;
    this.shown = k;
    const torn = forgeLight.torn;
    const needShadow = first || crossedDay || Math.abs(torn - this.shadowTorn) >= 0.012 || ((torn === 0 || torn === 1) && torn !== this.shadowTorn);
    if (needShadow) {
      this.shadowTorn = torn;
      this.pipeline.reshadow();
    }
    return needShadow;
  }

  draw({ camera, eye, pose, dt }: Sight): void {
    const { stage, pipeline } = this;
    const { voyager: v, scene, time } = this.state;
    const lightReshadow = this.light(scene.light);
    see(camera, eye);
    const { at, lie } = v;
    // Shadow map spans 7400 m over 4096 texels (~1.81 m/texel); re-render only when jaws move ~1 texel or cross a threshold.
    const open = scene.open;
    const needShadow =
      lightReshadow ||
      Number.isNaN(this.shadowOpen) ||
      Math.abs(open - this.shadowOpen) >= 1.8 ||
      ((open === 0 || open >= 850) && open !== this.shadowOpen) ||
      (open >= 60) !== (this.shadowOpen >= 60);
    stage.update({ time, open, work: scene.work, beat: scene.beat, camera, voyager: { x: at.x, y: at.y, z: at.z, ...turnOf(lie), pose } }, needShadow);
    if (needShadow) {
      this.shadowOpen = open;
      pipeline.reshadow();
    }
    this.streams(this.streaming.copy(STREAMS).multiplyScalar(smooth(scene.light - 2)));
    stage.voyager.light(pipeline.renderer, pipeline.scene);
    pipeline.render(camera, time, dt, { x: at.x, z: at.z, heading: Math.atan2(lie.fwd.z, lie.fwd.x), onWater: v.body.touching === 'water', halfLength: 2.5 });
  }

  save(journey: number) {
    return saveHelios(this.state, journey);
  }
}
