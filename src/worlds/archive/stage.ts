import { type Color, Color as Paint, DirectionalLight, Group, HemisphereLight, Mesh, type Object3D, Sphere, Vector3, type Vector4 } from 'three';
import { type AirSettings, airFor, type RGB } from '../../render/hours';
import type { Shared } from '../../render/matter';
import type { Scenery } from '../../render/pipeline';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';
import { boats, spouts } from './boats';
import { ARCHIVE_AIR, PLACES, type Place } from './hours';
import { lampBoxes, traffic } from './lights';
import { cloud3D, ROUND, surfaces } from './matter';
import { type People, people } from './people';
import { type RedSea, redSea } from './sea';
import { bursts } from './surge';
import { type Beam, beam, falls, steam } from './veils';
import { loadWorld, type Part, type WorldInfo } from './world';

/** All the picture needs to know of the world at one moment. */
export interface StageState {
  time: number;
  /** How far the ending has gone: 0 the storm, 1 the wall dark near the breach and the city lit. */
  after: number;
  /** Metres above the flood of the storm, wherever the water stands now. */
  voyager: { x: number; y: number; z: number; heading: number; pitch: number; bank: number; pose: VoyagerPose };
}

/** From how far away what stands near an eye is still worth drawing, metres. */
const NEAR_SEEN = 900;
/** What the Voyager's underside sees out at sea. */
const SEA_GREY = new Paint(0.7, 0.72, 0.85);
/** Metres the flood falls once the pumps run. */
const FLOOD = 26;
/** Metres each way of the breach that the wall gives up. */
const FRONT = 2350;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The uniforms of the shared air that change from place to place. */
interface AirUniforms {
  uB0: { value: Vector3 };
  uH0: { value: number };
  uGlow0: { value: Color };
  uB1: { value: Vector3 };
  uGlow1: { value: Color };
  uAmb: { value: Color };
  uShelter: { value: Vector4 };
}
/** What one place's air comes to, as plain numbers that can be blended. */
type Air = { low: RGB; high: RGB; k0: number; k1: number; height: number; ambient: RGB };
const airOf = (a: AirSettings): Air => ({ low: a.haze.glow ?? [0, 0, 0], high: a.veil?.glow ?? [0, 0, 0], k0: a.haze.extinction[0], k1: a.veil?.extinction[0] ?? 0, height: a.haze.height, ambient: a.ambient });
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const between = (a: Air, b: Air, t: number): Air => ({ low: mix3(a.low, b.low, t), high: mix3(a.high, b.high, t), k0: mix(a.k0, b.k0, t), k1: mix(a.k1, b.k1, t), height: mix(a.height, b.height, t), ambient: mix3(a.ambient, b.ambient, t) });

/** How far inside a place the eye is: 1 in its box, 0 once `soft` metres outside. */
function inside({ box }: Place, eye: Vector3): number {
  const [x, y, z] = ([0, 1, 2] as const).map((k) => Math.max(box.min[k] - eye.getComponent(k), eye.getComponent(k) - box.max[k], 0)) as [number, number, number];
  return 1 - smooth(0, 1, Math.hypot(x, y, z) / box.soft);
}

const STORM = airOf(ARCHIVE_AIR);
const AFTER = airOf(airFor(ARCHIVE_AIR, 'after', null));

/**
 * World IV as a picture: the wall, the machine in the breach, the city, its craft and its people. It reads the files the
 * design's own shapes were packed into, so a new export drops in unchanged. It decides nothing.
 */
export class ArchiveStage {
  readonly scenery: Scenery;
  /** Metres the whole picture stands above its own zero. The renderer keeps water at zero, so when the flood falls the world rises: add this to the eye. */
  lift = 0;
  /** How far the city's own light, its sky and its rain have gone from the storm to the calm after it. */
  city = 0;
  private last = -1;

  private constructor(
    private readonly group: Group,
    readonly voyager: Voyager,
    readonly info: WorldInfo,
    private readonly air: AirUniforms,
    private readonly own: Own,
    private readonly parts: { near: { object: Object3D; at: Vector3; r: number }[]; after: Object3D[]; before: Object3D[]; spouts: Object3D },
    private readonly beam: Beam,
    private readonly sea: RedSea,
    private readonly people: People,
    private readonly light: { sun: DirectionalLight; sky: HemisphereLight },
  ) {
    // One canal and one flood: no basin, and nobody up on the wall can read the mirror in the water.
    this.scenery = { group, bounds: new Sphere(new Vector3(0, 400, 0), 7000), basin: [0, 1e9, 0, 26], mirrorBelow: 130 };
  }

  static async load(shared: Shared): Promise<ArchiveStage> {
    const [world, voyager] = await Promise.all([loadWorld(), Voyager.load()]);
    const own: Own = {
      uLive: { value: 1 },
      uFront: { value: 0 },
      uAfter: { value: 0 },
      uPower: { value: 1 },
      uPumps: { value: 0 },
      uSwing: { value: 0 },
      uLift: { value: 0 },
      uSunk: { value: 0 },
      uCity: { value: new Paint(0.5, 0.21, 0.07) },
      uCloud: { value: cloud3D() },
    };
    const group = new Group();
    const near: { object: Object3D; at: Vector3; r: number }[] = [];
    const after: Object3D[] = [];
    const before: Object3D[] = [];
    const place = (object: Object3D, part: Pick<Part, 'group' | 'at' | 'r'>) => {
      group.add(object);
      if (part.group.startsWith('near:')) near.push({ object, at: new Vector3(...part.at), r: part.r });
      if (part.group === 'after') after.push(object);
      if (part.group.startsWith('veil:')) before.push(object);
    };
    const matter = surfaces(shared, own, world.info.matter, world.info.atlas, world.light);
    for (const b of world.boxes) {
      if (b.group.startsWith('kit:')) continue;
      const mesh = new Mesh(b.geometry, b.group === 'lift' ? matter.lifts : matter.boxes);
      if (b.group === 'lift') mesh.frustumCulled = false;
      place(mesh, b);
    }
    for (const m of world.meshes) {
      if (m.group.startsWith('kit:')) continue;
      const mesh = m.group.startsWith('veil:') ? falls(shared, own, m) : new Mesh(m.geometry, matter.mesh(m.place, m.group === 'arm'));
      if (m.group === 'arm') mesh.frustumCulled = false;
      place(mesh, m);
    }
    for (const l of world.lamps) {
      if (l.group.startsWith('kit:')) continue;
      const mesh = lampBoxes(shared, l);
      group.add(mesh);
      if (l.group === 'after') after.push(mesh);
    }
    group.add(...traffic(shared, own.uCity, world.info), steam(shared, own, world.info), boats(shared, own, world));
    const jets = spouts(shared, own, world.info);
    const shaft = beam(shared, own, new Vector3(0.8, 0.544, 0.256));
    const sea = redSea(shared, own);
    const folk = people(shared, own, world.info);
    group.add(jets, shaft.mesh, sea.mesh, bursts(shared, own, sea.uCalm), folk.object);

    voyager.detail = 'near';
    const sun = new DirectionalLight(new Paint(0.86, 0.9, 1).multiplyScalar(2.6));
    const sky = new HemisphereLight();
    group.add(voyager.object, sun, sun.target, sky);
    return new ArchiveStage(group, voyager, world.info, shared as unknown as AirUniforms, own, { near, after, before, spouts: jets }, shaft, sea, folk, { sun, sky });
  }

  /** Puts the picture at the state. The structure never moves here, so its shadow never needs drawing again. */
  update(state: StageState, eye: Vector3): boolean {
    const { own, parts, info } = this;
    const { time, after, voyager: v } = state;
    const dt = this.last < 0 ? 0 : Math.min(Math.max(time - this.last, 0), 0.1);
    this.last = time;

    // The ending, in the order it is seen: the wall goes dark, the pumps turn and the flood falls, the city lights, the lamp swings out.
    const dark = smooth(0, 0.35, after), pumps = smooth(0.25, 0.6, after), city = smooth(0.4, 0.8, after), swing = smooth(0.62, 1, after);
    this.lift = FLOOD * pumps;
    this.city = city;
    this.group.position.y = this.lift;
    own.uLift.value = this.lift;
    own.uSunk.value = this.lift;
    own.uFront.value = dark * FRONT;
    own.uAfter.value = city;
    own.uLive.value = 1 + 1.3 * city;
    own.uPower.value = 1 - pumps;
    own.uPumps.value = pumps;
    own.uSwing.value = swing;
    own.uCity.value.setRGB(0.5, 0.21, 0.07).multiplyScalar(1 + 0.8 * city);
    for (const o of parts.after) o.visible = pumps > 0;
    for (const o of parts.before) o.visible = pumps < 1;
    parts.spouts.visible = pumps > 0;
    const { at, to, after: then } = info.lamp;
    const from = new Vector3(...mix3(at, then.at, swing)).addScaledVector(new Vector3(...ROUND), new Vector3(...at).distanceTo(new Vector3(...then.at)) * Math.sin(Math.PI * swing)), along = new Vector3(...mix3(to, then.to, swing)).normalize();
    this.beam.aim(from, along, mix(1300, 5200, swing), mix(0.25, 0.06, swing));

    const own3 = eye.clone();
    own3.y -= this.lift;
    let air = between(STORM, AFTER, city);
    const shelter = [0, 0, 0, 0];
    for (const p of PLACES) {
      const w = inside(p, own3) * (1 - 0.6 * city);
      if (w <= 0) continue;
      air = between(air, { ...air, low: p.low ?? air.low, high: p.high ?? air.high, k0: p.k0, k1: p.k1, height: p.height }, w);
      p.shelter.forEach((s, k) => (shelter[k] = mix(shelter[k]!, s, k < 3 ? 1 : w)));
    }
    const u = this.air;
    u.uB0.value.setScalar(air.k0);
    u.uB1.value.setScalar(air.k1);
    u.uH0.value = air.height;
    u.uGlow0.value.setRGB(...air.low);
    u.uGlow1.value.setRGB(...air.high);
    u.uAmb.value.setRGB(...air.ambient);
    u.uShelter.value.fromArray(shelter);

    const o = this.voyager.object;
    o.position.set(v.x, v.y, v.z);
    o.rotation.set(v.pitch, v.heading, v.bank, 'YXZ');
    this.voyager.apply(v.pose);
    this.light.sun.target.position.copy(o.position);
    this.light.sun.position.copy(o.position).add(new Vector3(-60, 62, -50));
    // The Voyager is the one thing lit live by three's own lights: from the hour's sky and the city below it.
    this.light.sky.color.setRGB(...air.ambient).multiplyScalar(5);
    const sea = smooth(-300, -900, o.position.z);
    this.light.sky.groundColor.copy(own.uCity.value).multiplyScalar(3).lerp(SEA_GREY, sea);
    this.light.sun.intensity = 1 + 1.6 * sea;
    for (const n of parts.near) n.object.visible = n.at.distanceTo(own3) - n.r < NEAR_SEEN;
    this.sea.update(time, own3, city);
    this.people.update(dt, time, own3, o.position, after);
    return false;
  }
}

type Own = {
  uLive: { value: number };
  uFront: { value: number };
  uAfter: { value: number };
  uPower: { value: number };
  uPumps: { value: number };
  uSwing: { value: number };
  uLift: { value: number };
  uSunk: { value: number };
  uCity: { value: Color };
  uCloud: { value: unknown };
};
