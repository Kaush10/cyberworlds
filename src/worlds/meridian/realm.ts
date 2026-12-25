import { Color, Vector3 } from 'three';
import type { OpenRealm, Realm, Sight } from '../../journey/realm';
import { see, turnOf } from '../../journey/realm';
import { airFor, QUALITY } from '../../render/hours';
import { lowSun } from '../../render/low-sun';
import { Pipeline } from '../../render/pipeline';
import type { Glance } from '../../sim/follow';
import type { Eye } from '../../sim/world/eye';
import { add, lerpV, norm, qAxis, qRot, scale, smooth, v3, type Vec3 } from '../../sim/world/space';
import type { Hands } from '../../sim/world/voyager';
import { beam } from './beam';
import { chart } from './chart';
import { meridianFelt } from './feels';
import { LIT } from './coast-picture';
import { airAtLean, MERIDIAN_AIR } from './hours';
import { CROWN_LAMP } from './house';
import { picture } from './picture';
import { TILT_AFTER } from './plan';
import { MeridianStage } from './stage';
import { BEAM_DIR } from './story';
import { MeridianThings } from './things';
import { createMeridian, meridianState, type MeridianState, type MeridianWorld, restoreMeridian, saveMeridian } from './world';

/** World I to be played, from its beginning or where a save left it. */
export const open: OpenRealm<Meridian> = async (renderer, fineness, saved) => {
  const world = createMeridian();
  const state = saved ? restoreMeridian(world, saved) : meridianState(world);
  const pipeline = new Pipeline(renderer, { ...QUALITY[fineness], turns: true, reflection: 0.35, anisotropy: 4, volume: 0.2, sea: { mirror: 7, shade: 2 } });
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
/** The evening's light where it streams past the rim and between the blades, once the ring has let it in. */
const STREAMS = new Color(0.95, 0.53, 0.23);

export class Meridian implements Realm {
  /** The crown, and the lit lamps' end of the rim. */
  readonly sights = [{ x: 0, y: 1285, z: -1532 }, { x: 1404, y: 48, z: 37 }];
  private readonly things: MeridianThings;
  private readonly chart;
  private readonly beam;
  private readonly sun;
  private readonly streaming = new Color();
  /** Seconds the picture has gone on while the rules waited. */
  private idled = 0;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    readonly world: MeridianWorld,
    readonly state: MeridianState,
    readonly pipeline: Pipeline,
    private readonly stage: MeridianStage,
    /** 0 the held view over the bay .. 1 the chase. */
    private approach: number,
  ) {
    this.things = new MeridianThings(stage, pipeline.shared, world.plan);
    this.chart = chart(pipeline);
    // The light goes out once the ring has come to rest, so its lamp stands where that left it.
    const { x, y, z } = qRot(qAxis(v3(1, 0, 0), TILT_AFTER), CROWN_LAMP);
    this.beam = beam(pipeline, new Vector3(x, y, z), new Vector3(BEAM_DIR.x, BEAM_DIR.y, BEAM_DIR.z));
    this.sun = lowSun(pipeline, 5200);
    const air = airFor(MERIDIAN_AIR, MERIDIAN_AIR.hour, null);
    stage.setHour(air);
    pipeline.setWorld(air, stage.scenery);
  }

  get ready() {
    return this.pipeline.ready;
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
    if (this.approach >= 1) return eye;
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

  /** The gulls of the bay come in with the first flight, and again once the ring is whole. */
  joined() {
    return ['arrival', 'after'].includes(this.state.story.act) ? Infinity : 0;
  }

  feels() {
    return meridianFelt(this.state);
  }

  draw({ camera, eye, pose, dt }: Sight): void {
    const { state, stage, pipeline } = this;
    const p = picture(this.world, state);
    p.time += this.idled;
    const { lie } = p.voyager;
    // It hangs on the air until it is let go.
    const hangs = this.still ? 0 : (1 - this.approach) ** 4;
    const at = add(p.voyager.at, v3(0, 0.4 * hangs * Math.sin(this.idled * 0.9), 0));
    const turn = turnOf(lie);
    turn.bank += 0.05 * hangs * Math.sin(this.idled * 0.62);
    const ears = p.ears.map((e) => ({ at: [e.at.x, e.at.y, e.at.z] as const, ring: false, lit: e.lit }));
    const lean = (-p.tilt * 180) / Math.PI;
    const leaned = stage.update({ time: p.time, lean, voyager: { ...at, ...turn, pose }, ears, lamps: p.tended, curtain: p.curtain });
    // The evening comes in as the glass comes off it.
    if (leaned) {
      const now = airAtLean(lean);
      stage.setHour(now);
      pipeline.relight(now);
    }
    if (this.things.update(p) || leaned) pipeline.reshadow();
    stage.kindle(this.approach < 1 ? BURNING + this.approach * SWEEPS * KINDLES : LIT);
    pipeline.setSwell(p.swell);
    const { act, since } = state.story;
    const sent = act === 'after' ? since : act === 'departed' ? Infinity : 0;
    this.chart(sent);
    this.beam(sent);
    this.sun(this.streaming.copy(STREAMS).multiplyScalar(smooth((48 - lean) / 30)));
    see(camera, eye);
    stage.seenFrom(camera, p.people);
    // The shell takes its light from what is drawn round it.
    pipeline.timers.begin('shell');
    stage.voyager.light(pipeline.renderer, pipeline.scene, 1);
    pipeline.timers.end();
    pipeline.render(camera, p.time, dt, { x: at.x, z: at.z, heading: Math.atan2(lie.fwd.z, lie.fwd.x), onWater: p.voyager.touching === 'water', halfLength: 2.5 });
  }

  save(journey: number) {
    return saveMeridian(this.state, journey);
  }
}
