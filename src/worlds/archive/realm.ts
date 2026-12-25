import { type OpenRealm, type Realm, see, type Sight, turnOf } from '../../journey/realm';
import { airFor, QUALITY } from '../../render/hours';
import { type Lantern, lanterns } from '../../render/lanterns';
import { lowSun } from '../../render/low-sun';
import { Pipeline } from '../../render/pipeline';
import { hash2 } from '../../sim/math';
import type { Glance } from '../../sim/follow';
import type { Eye } from '../../sim/world/eye';
import { v3 } from '../../sim/world/space';
import { step, STEP } from '../../sim/world/step';
import { type Hands, NO_HANDS } from '../../sim/world/voyager';
import { beacon, givesWay } from '../relays';
import { ARCHIVE_AIR } from './hours';
import { type ArchiveState, archiveState, type ArchiveWorld, createArchive, restoreArchive, saveArchive } from './play';
import { FLOOD } from './plan';
import { wallLine } from './solids';
import { SEA } from './swell';
import { ArchiveStage, type Organs } from './stage';
import { Steady } from './steady';

const CALM = airFor(ARCHIVE_AIR, 'after', null);
/** The signal's true speed through iron and brick, slowed so an eye can follow it over the wall. */
const RINGS = 1400;

/** The names the wall had kept, let go: small paper lights that set out from its sea side, those by the breach first. */
const NAMES = Array.from({ length: 900 }, (_, i): Lantern => {
  const x = 2600 * (2 * hash2(i, 61) - 1) * hash2(i, 65);
  return [x, SEA + FLOOD + 44 + 60 * hash2(i, 62), wallLine(x) - 240 - 500 * hash2(i, 63), 12 + 16 * hash2(i, 64) ** 2, 0, Math.abs(x)];
});

/** World IV to be played, from its beginning or where a save left it. */
export const open: OpenRealm<Archive> = async (renderer, fineness, saved) => {
  // Nothing here throws a sun's shadow, so the passes that march it are kept at next to nothing.
  const pipeline = new Pipeline(renderer, { ...QUALITY[fineness], shaftSteps: 0, volume: 0.02, shadowMap: 16, turns: true, reflection: 0.35 });
  const stage = await ArchiveStage.load(pipeline.shared, fineness === 'medium');
  const world = createArchive(stage.files);
  const state = saved ? restoreArchive(world, saved) : archiveState(world);
  step(world, state, NO_HANDS, STEP);
  pipeline.setWorld(airFor(ARCHIVE_AIR, 'storm', null), stage.scenery);
  return new Archive(world, state, pipeline, stage);
};

export class Archive implements Realm {
  /** The lamp, and the machine's crest. */
  readonly sights = [{ x: 1167, y: 850, z: 622 }, { x: 0, y: 605, z: 0 }];
  private readonly pilot = beacon({ x: 0, y: 0, z: 0 }, 9, '#70fff2');
  private steady = new Steady();
  private lifted: number;
  private readonly letGo;
  private readonly sun;

  constructor(
    readonly world: ArchiveWorld,
    readonly state: ArchiveState,
    readonly pipeline: Pipeline,
    private readonly stage: ArchiveStage,
  ) {
    this.lifted = state.scene.risen;
    stage.scenery.group.add(this.pilot.group);
    this.sun = lowSun(pipeline, 1500);
    this.letGo = lanterns(pipeline, NAMES, { tint: '#ffc27a', far: 6500, sway: 5, goes: { by: v3(600, 210, -3200), speed: 14 } });
  }

  get ready() {
    return this.pipeline.ready;
  }

  /** The rules lift the city clear of its flood in one step. */
  get moved() {
    return this.state.scene.risen;
  }

  stepped(eye: Eye, _hands: Hands, _glance: Glance, dt: number): Eye {
    if (this.lifted !== this.moved) (this.lifted = this.moved), (this.steady = new Steady());
    this.pipeline.lift = this.stage.lift - this.state.scene.risen;
    this.steady.step(eye, this.world.frame, this.state.voyager, !!this.state.shot, dt);
    return eye;
  }

  private organs(): Organs {
    const { scene, angles, ears, time } = this.state;
    const { pump, wheel, gaze, rings, risen } = scene;
    return {
      pump, wheel, gaze,
      blade: angles.get('blade') ?? 0,
      held: Math.min(1, (ears.get('breaker')?.held ?? 0) / 8),
      rings: rings.map((r) => ({ ...r.at, y: r.at.y - risen, reach: (time - r.born) * RINGS, gain: time < r.born ? 0 : r.gain * Math.exp((r.born - time) / 1.4) })),
    };
  }

  draw({ camera, eye, pose, dt }: Sight): void {
    const { stage, pipeline } = this;
    const { voyager: v, scene } = this.state;
    const { at, lie } = v;
    pipeline.lift = stage.lift - scene.risen;
    // The picture keeps its water at zero and lifts the city; the rules lift it once. Both are read from the flood of the storm.
    see(camera, eye, pipeline.lift);
    stage.update({ time: scene.clock, after: scene.after, organs: this.organs(), voyager: { x: at.x, y: at.y - scene.risen, z: at.z, ...turnOf(lie), pose } }, camera);
    pipeline.lift = stage.lift - scene.risen;
    see(camera, eye, pipeline.lift);
    const target = this.state.goal;
    const { group } = this.pilot;
    group.visible = !!target;
    if (target) {
      const { x, y, z } = target.at;
      group.position.set(x, y - scene.risen, z);
      group.quaternion.copy(camera.quaternion);
      group.scale.setScalar((1 + Math.min(2, camera.position.distanceTo(group.position) / 870)) * Math.max(1e-3, givesWay(camera.position, group.position, 9)));
      this.pilot.update(scene.clock, 0, true);
    }
    this.letGo([10400 * Math.max(0, scene.after - 0.68)]);
    this.sun(stage.dawn);
    pipeline.turn(CALM.sky, stage.city, 1 - 0.7 * stage.city);
    stage.light(pipeline);
    pipeline.render(camera, scene.clock, dt, { x: at.x, z: at.z, heading: Math.atan2(lie.fwd.z, lie.fwd.x), onWater: v.body.touching === 'water', halfLength: 2.5 });
  }

  save(journey: number) {
    return saveArchive(this.state, journey);
  }
}
