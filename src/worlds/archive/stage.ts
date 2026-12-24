import { Color, DirectionalLight, Group, HemisphereLight, Mesh, type Object3D, Sphere, Vector3 } from 'three';
import type { AirSettings } from '../../render/hours';
import type { Shared } from '../../render/matter';
import type { Scenery } from '../../render/pipeline';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';
import { lampBoxes, traffic } from './lights';
import { cloud3D, surfaces } from './matter';
import { type Beam, beam, falls, steam } from './veils';
import { loadWorld, type WorldInfo } from './world';

/** All the picture needs to know of the world at one moment. */
export interface StageState {
  time: number;
  /** How far the ending has gone: 0 the storm, 1 the wall dark near the breach and the city lit. */
  after: number;
  voyager: { x: number; y: number; z: number; heading: number; pitch: number; bank: number; pose: VoyagerPose };
}

/** From how far away what stands near an eye is still worth drawing, metres. */
const NEAR_SEEN = 900;

/**
 * World IV as a picture: the wall, the machine in the breach, the city, its craft and its people. It reads the files the
 * design's own shapes were packed into, so a new export drops in unchanged. It decides nothing.
 */
export class ArchiveStage {
  readonly scenery: Scenery;

  private constructor(
    group: Group,
    readonly voyager: Voyager,
    readonly info: WorldInfo,
    private readonly own: { uLive: { value: number }; uFront: { value: number }; uAfter: { value: number }; uPower: { value: number }; uCity: { value: Color } },
    private readonly near: { object: Object3D; at: Vector3; r: number }[],
    private readonly beam: Beam,
    private readonly light: { sun: DirectionalLight; sky: HemisphereLight },
  ) {
    // One canal and one flood: no basin, and nobody up on the wall can read the mirror in the water.
    this.scenery = { group, bounds: new Sphere(new Vector3(), 1), basin: [0, 1e9, 0, 26], mirrorBelow: 130 };
  }

  static async load(shared: Shared): Promise<ArchiveStage> {
    const [world, voyager] = await Promise.all([loadWorld(), Voyager.load()]);
    const own = {
      uLive: { value: 1 },
      uFront: { value: 0 },
      uAfter: { value: 0 },
      uPower: { value: 1 },
      uCity: { value: new Color(0.5, 0.21, 0.07) },
      uCloud: { value: cloud3D() },
    };
    const group = new Group();
    const near: { object: Object3D; at: Vector3; r: number }[] = [];
    const place = (object: Object3D, part: { group: string; at: readonly [number, number, number]; r: number }) => {
      group.add(object);
      if (part.group.startsWith('near:')) near.push({ object, at: new Vector3(...part.at), r: part.r });
    };
    const matter = surfaces(shared, own, world.info.matter, world.info.atlas, world.light);
    for (const b of world.boxes) if (!b.group.startsWith('kit:')) place(new Mesh(b.geometry, matter.boxes), b);
    for (const m of world.meshes) {
      if (m.group.startsWith('kit:')) continue;
      place(m.group.startsWith('veil:') ? falls(shared, own, m) : new Mesh(m.geometry, matter.mesh(m.place)), m);
    }
    for (const l of world.lamps) if (!l.group.startsWith('kit:')) group.add(lampBoxes(shared, l));
    group.add(...traffic(shared, own.uCity, world.info), steam(shared, own, world.info));
    const lamp = world.info.lamp;
    const shaft = beam(shared, own, new Vector3(0.8, 0.544, 0.256));
    shaft.aim(new Vector3(...lamp.at), new Vector3(...lamp.to).normalize(), 1300, 0.25);
    group.add(shaft.mesh);

    voyager.detail = 'near';
    const sun = new DirectionalLight();
    const sky = new HemisphereLight();
    group.add(voyager.object, sun, sun.target, sky);
    return new ArchiveStage(group, voyager, world.info, own, near, shaft, { sun, sky });
  }

  /** Lights the Voyager, the one thing lit live by three's own lights, from the hour's sky and the city below it. */
  setHour(air: AirSettings) {
    this.light.sun.color.setRGB(0.55, 0.72, 1).multiplyScalar(1.4);
    this.light.sky.color.setRGB(...air.ambient).multiplyScalar(5);
    this.light.sky.groundColor.copy(this.own.uCity.value).multiplyScalar(1.6);
  }

  /** Puts the picture at the state. The structure never moves here, so its shadow never needs drawing again. */
  update(state: StageState, eye: Vector3): boolean {
    const v = state.voyager;
    const o = this.voyager.object;
    o.position.set(v.x, v.y, v.z);
    o.rotation.set(v.pitch, v.heading, v.bank, 'YXZ');
    this.voyager.apply(v.pose);
    this.light.sun.target.position.copy(o.position);
    this.light.sun.position.copy(o.position).add(new Vector3(-60, 62, -50));
    for (const n of this.near) n.object.visible = n.at.distanceTo(eye) - n.r < NEAR_SEEN;
    this.own.uAfter.value = state.after;
    this.own.uPower.value = 1 - state.after;
    return false;
  }
}
