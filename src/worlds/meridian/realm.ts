import type { OpenRealm, Realm, Sight } from '../../journey/realm';
import { see, turnOf } from '../../journey/realm';
import { airFor, QUALITY } from '../../render/hours';
import { Pipeline } from '../../render/pipeline';
import type { Glance } from '../../sim/follow';
import type { Eye } from '../../sim/world/eye';
import { add, lerpV, norm, scale, smooth, v3, type Vec3 } from '../../sim/world/space';
import type { Hands } from '../../sim/world/voyager';
import { meridianFelt } from './feels';
import { LIT } from './coast-picture';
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
  return new Meridian(world, state, pipeline, stage, saved && saved.act !== 'arrival' ? 1 : 0);
};

/** Seconds from the held view to the chase, and how much sooner once the hands steer. */
const SWEEPS = 5.4;
const HURRIED = 2.4;
/** Down the sun's road on the water, and to the right of it. */
const ROAD = v3(-0.7, 0, -0.714);
const RIGHT = v3(0.714, 0, -0.7);
/** The held view looks this far up from level. */
const RAISED = 0.128;
/** Metres a second at which the lights kindle down the fairway, and how far along they already burn. */
const KINDLES = 620;
const BURNING = 60;

export class Meridian implements Realm {
  /** The crown, and the lit lamps' end of the rim. */
  readonly sights = [{ x: 0, y: 1285, z: -1532 }, { x: 1404, y: 48, z: 37 }];
  /** The governor's house and the deep come after the first view. */
  private within: Within | undefined;
  private readonly things: MeridianThings;
  private litBy;
  /** Seconds the picture has gone on while the rules waited. */
  private idled = 0;
  /** No threads of wind are drawn across the first sky. */
  private readonly windless;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    readonly world: MeridianWorld,
    readonly state: MeridianState,
    readonly pipeline: Pipeline,
    private readonly stage: MeridianStage,
    /** 0 the held view over the bay .. 1 the chase. */
    private approach: number,
  ) {
    this.windless = new Set(world.plan.winds?.map((w) => w.id));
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

  linger(dt: number): Eye | undefined {
    this.idled += dt;
    return this.approach ? undefined : this.held();
  }

  /** From behind and a little over the Voyager, with the sun, its road on the water and the wings all in one line. */
  private held(): Eye {
    const sway = this.still ? 0 : 1;
    const position = this.beside(26, 0.4 + 1.5 * sway * Math.sin(this.idled * 0.19), 2.6 + 0.6 * sway * Math.sin(this.idled * 0.27));
    return { position, look: add(position, add(ROAD, v3(0, RAISED, 0))), up: v3(0, 1, 0), fov: 50 };
  }

  /** So far behind the Voyager, to the right of it and above it. */
  private beside(back: number, right: number, over: number): Vec3 {
    return add(this.state.voyager.at, add(scale(ROAD, -back), add(scale(RIGHT, right), v3(0, over, 0))));
  }

  stepped(eye: Eye, hands: Hands, glance: Glance, dt: number): Eye {
    if (this.approach >= 1) return this.within?.look(this.state, eye, glance, dt) ?? eye;
    if (!dt) return this.held();
    // The Voyager is away first. The eye falls after it, down to the water, and comes up behind the wings.
    const turning = hands.steer || glance.yaw || glance.pitch;
    this.approach = this.still ? 1 : Math.min(1, this.approach + (dt * (turning ? HURRIED : 1)) / SWEEPS);
    const t = this.approach, u = 1 - t;
    const from = this.held();
    const position = add(
      add(scale(from.position, u ** 3), scale(this.beside(66, 5, -13), 3 * u * u * t)),
      add(scale(this.beside(46, 4, -15), 3 * u * t * t), scale(eye.position, t ** 3)),
    );
    position.y = Math.max(position.y, 5);
    // Unit sight lines are blended: what the held view looks at is kilometres away, the chase's only metres.
    const chase = smooth((t - 0.3) / 0.7);
    const toward = lerpV(norm(add(from.look, scale(from.position, -1))), norm(add(eye.look, scale(eye.position, -1))), chase);
    const bank = 0.11 * Math.sin(t * 2 * Math.PI) * u;
    return { position, look: add(position, toward), up: lerpV(add(v3(0, 1, 0), scale(RIGHT, bank)), eye.up, chase), fov: from.fov + (eye.fov - from.fov) * chase + 14 * Math.sin(Math.PI * t) ** 2 };
  }

  feels() {
    return meridianFelt(this.state);
  }

  draw({ camera, eye, aim, pose, dt }: Sight): void {
    const { state, stage, pipeline } = this;
    const p = picture(this.world, state);
    p.time += this.idled;
    if (this.approach < 1) p.lulled = this.windless;
    const { lie } = p.voyager;
    // It hangs on the air until it is let go.
    const hangs = this.still ? 0 : (1 - this.approach) ** 4;
    const at = add(p.voyager.at, v3(0, 0.4 * hangs * Math.sin(this.idled * 0.9), 0));
    const turn = turnOf(lie);
    turn.bank += 0.05 * hangs * Math.sin(this.idled * 0.62);
    // An organ that asks for a held call breathes, slowly, and brighter than one that was only touched.
    const breath = 0.5 - 0.5 * Math.cos(p.time * 1.9);
    const ears = p.ears
      .filter((e) => e.lit > 0.02 || e.hearing || e.latched || e.asks > 0)
      .map((e) => ({ at: [e.at.x, e.at.y, e.at.z] as const, ring: false, lit: Math.max(e.lit, e.hearing ? 1.6 : 0, e.latched ? 1 : 0, e.asks * (0.35 + 2 * breath)) }));
    const lean = (-p.tilt * 180) / Math.PI;
    const leaned = stage.update({ time: p.time, lean, voyager: { ...at, ...turn, pose }, ears, lamps: p.tended, curtain: p.curtain });
    // The evening comes in as the glass comes off it.
    if (leaned) {
      const now = airAtLean(lean);
      stage.setHour(now);
      pipeline.relight(now);
    }
    if (this.things.update(p, aim, dt) || leaned) pipeline.reshadow();
    stage.kindle(this.approach < 1 ? BURNING + this.approach * SWEEPS * KINDLES : LIT);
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
