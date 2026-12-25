import type { OpenRealm, Realm, Sight } from '../../journey/realm';
import { see, turnOf } from '../../journey/realm';
import { airFor, QUALITY } from '../../render/hours';
import { Pipeline } from '../../render/pipeline';
import type { Glance } from '../../sim/follow';
import type { Eye } from '../../sim/world/eye';
import { add, lerpV, norm, smooth, sub, v3 } from '../../sim/world/space';
import type { Hands } from '../../sim/world/voyager';
import { meridianFelt } from './feels';
import { airAtLean, MERIDIAN_AIR } from './hours';
import { picture } from './picture';
import { MeridianStage } from './stage';
import { MeridianThings } from './things';
import { Score } from './score';
import { Within } from './within';
import { createMeridian, meridianState, type MeridianState, type MeridianWorld, restoreMeridian, saveMeridian } from './world';

/** World I to be played, from its beginning or where a save left it. */
export const open: OpenRealm<Meridian> = async (renderer, fineness, saved) => {
  const world = createMeridian();
  const state = saved ? restoreMeridian(world, saved, saved.journey) : meridianState(world);
  const pipeline = new Pipeline(renderer, { ...QUALITY[fineness], turns: true, reflection: 0.42 });
  pipeline.shared.uSunPath!.value = 1;
  const stage = await MeridianStage.load(pipeline.shared);
  const sweep = (!saved || saved.act === 'arrival') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  return new Meridian(world, state, pipeline, stage, sweep ? 0 : 1);
};

export class Meridian implements Realm {
  /** The crown, and the lit lamps' end of the rim. */
  readonly sights = [{ x: 0, y: 1285, z: -1532 }, { x: 1404, y: 48, z: 37 }];
  /** The governor's house and the deep come after the first view. */
  private within: Within | undefined;
  private readonly things: MeridianThings;
  private litBy;

  constructor(
    readonly world: MeridianWorld,
    readonly state: MeridianState,
    readonly pipeline: Pipeline,
    private readonly stage: MeridianStage,
    private approach: number,
  ) {
    this.things = new MeridianThings(stage, pipeline.shared, world.plan);
    const air = airFor(MERIDIAN_AIR, MERIDIAN_AIR.hour, null);
    stage.setHour(air);
    pipeline.setWorld(air, stage.scenery);
    this.litBy = pipeline.scene;
    void Within.load(stage, pipeline.shared).then((w) => (this.within = w));
  }

  get ready() {
    return this.pipeline.ready;
  }

  /** Everything, the rooms too: for a script that takes one picture and must not miss them. */
  get whole() {
    return !!this.within;
  }

  stepped(eye: Eye, hands: Hands, glance: Glance, dt: number): Eye {
    if (this.approach >= 1) return this.within?.look(this.state, eye, glance, dt) ?? eye;
    // Fly down the western parapet, then level with the wings. Blend unit sight lines:
    // the crown is kilometres away, the chase target only metres from the eye.
    const turning = hands.steer || hands.leap || hands.signal || glance.yaw || glance.pitch;
    this.approach = Math.min(1, this.approach + dt / (turning ? 1.05 : hands.throttle ? 4.6 : 6.4));
    const t = this.approach;
    const chase = smooth(t);
    const from = add(this.state.voyager.at, v3(-175 + 276 * t, 105 - 98 * t, 370 - 304 * t));
    const position = lerpV(from, eye.position, chase);
    const landmark = norm(sub(v3(640, 305, -560), position));
    const look = add(position, lerpV(landmark, norm(sub(eye.look, eye.position)), chase));
    const bank = 0.072 * Math.sin(t * 2 * Math.PI) * (1 - chase);
    return { position, look, up: lerpV(v3(bank, 1, -bank), eye.up, chase), fov: 55 + 6 * Math.sin(chase * Math.PI) + (eye.fov - 55) * chase };
  }

  feels() {
    return meridianFelt(this.state);
  }

  draw({ camera, eye, aim, pose, dt }: Sight): void {
    const { state, stage, pipeline } = this;
    const p = picture(this.world, state);
    const { at, lie } = p.voyager;
    // An organ that asks for a held call breathes, slowly, and brighter than one that was only touched.
    const breath = 0.5 - 0.5 * Math.cos(p.time * 1.9);
    const ears = p.ears
      .filter((e) => e.lit > 0.02 || e.hearing || e.latched || e.asks > 0)
      .map((e) => ({ at: [e.at.x, e.at.y, e.at.z] as const, ring: false, lit: Math.max(e.lit, e.hearing ? 1.6 : 0, e.latched ? 1 : 0, e.asks * (0.35 + 2 * breath)) }));
    const lean = (-p.tilt * 180) / Math.PI;
    const leaned = stage.update({ time: p.time, lean, voyager: { ...at, ...turnOf(lie), pose }, ears, lamps: p.tended, curtain: p.curtain });
    // The evening comes in as the glass comes off it.
    if (leaned) {
      const now = airAtLean(lean);
      stage.setHour(now);
      pipeline.relight(now);
    }
    if (this.things.update(p, aim, dt) || leaned) pipeline.reshadow();
    pipeline.setSwell(p.swell);
    see(camera, eye);
    const place = this.within?.around(camera, state, p, aim);
    if (!place) stage.seenFrom(camera, p.people);
    // The shell takes its light from what is drawn round it, all of it anew when it passes from one place to another.
    const scene = place ? pipeline.sceneOf(place) : pipeline.scene;
    pipeline.timers.begin('shell');
    stage.voyager.light(pipeline.renderer, scene, scene === this.litBy ? 1 : 6);
    pipeline.timers.end();
    this.litBy = scene;
    if (place) pipeline.renderPlace(place, camera, p.time);
    else pipeline.render(camera, p.time, dt, { x: at.x, z: at.z, heading: Math.atan2(lie.fwd.z, lie.fwd.x), onWater: p.voyager.touching === 'water', halfLength: 2.5 });
  }

  save(journey: number) {
    return saveMeridian(this.state, journey);
  }

  voice(context: BaseAudioContext, out: AudioNode) {
    return new Score(this.state, context, out);
  }
}
