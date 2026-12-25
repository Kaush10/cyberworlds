import { type Color, Color as Paint, Group, Mesh, type PerspectiveCamera, type Object3D, Sphere, Vector2, Vector3, Vector4 } from 'three';
import { flock } from '../../render/flock';
import { type AirSettings, airFor, type RGB } from '../../render/hours';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import type { Pipeline, Scenery } from '../../render/pipeline';
import { galleries } from './galleries';
import { shellSea } from '../../voyager/light';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';
import { ARCHIVE_AIR, PLACES, type Place } from './hours';
import { Kit, MIRRORED } from './kit';
import { lampBoxes, lanes, traffic } from './lights';
import { cloud3D, MATTERS, ROUND, surfaces } from './matter';
import { breaker } from './organs';
import { FLOOD, PUMP } from './plan';
import { type RedSea, redSea } from './sea';
import type { ArchiveFiles } from './solids';
import { spouts } from './spouts';
import { bursts } from './surge';
import { type Beam, beam, falls, steam } from './veils';
import { loadWorld, type Part, type WorldInfo } from './world';

/** All the picture needs to know of the world at one moment. */
export interface StageState {
  time: number;
  /** How far the ending has gone: 0 the storm, 1 the wall dark near the breach and the city lit. */
  after: number;
  /** Metres above the flood of the storm, wherever the water stands now. */
  /** What the visit moves: the pumps' wheels and how much the first drinks, the lamp's look at a body, the breaker, the rings in the wall. */
  organs?: Organs;
  voyager: { x: number; y: number; z: number; heading: number; pitch: number; bank: number; pose: VoyagerPose };
}

export interface Organs {
  pump: number;
  wheel: number;
  gaze: number;
  /** How far the breaker's blade has fallen, radians, and how long it has been held, 0..1. */
  blade: number;
  held: number;
  /** Each ring: where it began, how far it has come, how loud it still is. */
  rings: { x: number; y: number; z: number; reach: number; gain: number }[];
}
const STILL: Organs = { pump: 0, wheel: 0, gaze: 0, blade: 0, held: 0, rings: [] };

/** From how far away what stands near an eye is still worth drawing, metres. */
const NEAR_SEEN = 900;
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
  uCast: { value: Vector4 };
  uToward: { value: Color };
  uAway: { value: Color };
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
const CALM = airFor(ARCHIVE_AIR, 'after', null), AFTER = airOf(CALM);
/** Gulls: a few that ride the storm along the wall, and those that come back with the dawn, over the lamp and the crest. */
const GULLS = [
  { x: 420, z: -240, y: 640, round: 260, speed: 17, span: 5, count: 9 },
  { x: -500, z: 260, y: 560, round: 330, speed: 18, span: 5, count: 9 },
  { x: 420, z: -760, y: 900, round: 260, speed: 18, span: 7, count: 17, woken: true },
  { x: 60, z: -420, y: 760, round: 330, speed: 17, span: 6, count: 19, woken: true },
  { x: 900, z: -1500, y: 1000, round: 620, speed: 21, span: 9, count: 23, woken: true },
  { x: -240, z: 700, y: 640, round: 420, speed: 19, span: 7, count: 21, woken: true },
];
const PLAIN_AIR: RGB = [1, 1, 1];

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

  private constructor(
    private readonly group: Group,
    readonly voyager: Voyager,
    readonly info: WorldInfo,
    /** The packed shapes themselves, for the rules to stand on. */
    readonly files: ArchiveFiles,
    private readonly air: AirUniforms,
    private readonly own: Own,
    private readonly parts: { near: { object: Object3D; at: Vector3; r: number }[]; after: Object3D[]; before: Object3D[]; spouts: Object3D; breaker: ReturnType<typeof breaker> },
    private readonly beam: Beam,
    private readonly sea: RedSea,
    private readonly kit: Kit,
    private readonly gulls: ReturnType<typeof flock>,
  ) {
    // One canal and one flood: no basin, and nobody up on the wall can read the mirror in the water.
    this.scenery = { group, shell: [group], bounds: new Sphere(new Vector3(0, 400, 0), 7000), basin: [0, 1e9, 0, 26], mirrorBelow: MIRRORED, mirrors: (on) => kit.mirrored(on), rough: true };
  }

  static async load(shared: Shared, plain: boolean): Promise<ArchiveStage> {
    const [world, voyager] = await Promise.all([loadWorld(), Voyager.load(shared)]);
    const own: Own = {
      uLive: { value: 1 },
      uFront: { value: 0 },
      uAfter: { value: 0 },
      uPower: { value: 1 },
      uPumps: { value: 0 },
      uSwing: { value: 0 },
      uLift: { value: 0 },
      uSunk: { value: 0 },
      uWheels: { value: new Vector4() },
      uGuest: { value: new Vector3() },
      uDraw: { value: new Vector4(PUMP.at.x, PUMP.at.z, PUMP.draws, 0) },
      uRing: { value: [new Vector4(), new Vector4()] },
      uRung: { value: new Vector2() },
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
    // The shapes name their matter by number in their own list; the kit's come after them.
    const names = [...world.info.matter, ...MATTERS.filter((m) => !world.info.matter.includes(m))];
    const matter = surfaces(shared, own, names, world.info.atlas, world.light, plain);
    for (const b of world.boxes) {
      const mesh = new Mesh(b.geometry, b.group === 'lift' ? matter.lifts : matter.boxes);
      if (b.group === 'lift') mesh.frustumCulled = false;
      place(mesh, b);
    }
    for (const m of world.meshes) {
      const mesh = m.group.startsWith('veil:') ? falls(shared, own, m) : new Mesh(m.geometry, matter.mesh(m.place, m.group === 'arm' ? 'SWINGS' : m.group === 'near:pumps' ? 'WHEELS' : undefined));
      if (m.group === 'arm') mesh.frustumCulled = false;
      place(mesh, m);
    }
    for (const l of world.lamps) {
      const mesh = lampBoxes(shared, own, l);
      group.add(mesh);
      if (l.group === 'after') after.push(mesh);
    }
    const flown = lanes(world.info);
    const lamps = { uNearAt: { value: [] as Vector4[] }, uNearHue: { value: [] as Vector3[] } };
    // The people's thin limbs and the wall's split plates show both sides; a house never does.
    const kit = new Kit(world.kit, world.info, flown, names, (part, box) => matter.kit(part, box, lamps, { double: !part.name.startsWith('block'), lives: /^(person|craft|boat)/.test(part.name) }), shared.uPxPerRad as { value: number });
    lamps.uNearAt.value = kit.lampAt;
    lamps.uNearHue.value = kit.lampHue;
    const works = galleries(shared);
    group.add(kit.object, traffic(shared, flown), works.group, steam(shared, own, { ...world.info, cards: [...world.info.cards, ...works.vents] }));
    const jets = spouts(shared, own, world.info);
    const shaft = beam(shared, own, new Vector3(0.5, 0.36, 0.19));
    const sea = redSea(shared, own);
    const lever = breaker(shared, own);
    const gulls = flock({ ...shared, ...own }, GULLS, 'bird', `${AIR}${PATH}uniform vec3 uCity;`, 'airPath(vec3(0.5, 0.47, 0.45) * (uAmb * (0.8 + 0.5 * n.y) + uCity * 0.12), vP)');
    group.add(gulls.mesh, lever.object, jets, shaft.mesh, sea.mesh, bursts(shared, own, sea.uCalm));

    group.add(voyager.object, shellSea(shared));
    return new ArchiveStage(group, voyager, world.info, { info: world.info, bin: world.bin, kit: world.kit.info, places: world.kit.places }, shared as unknown as AirUniforms, own, { near, after, before, spouts: jets, breaker: lever }, shaft, sea, kit, gulls);
  }

  /** A 64-pixel face of the shell needs only the buildings the water can show. */
  light(pipeline: Pipeline) {
    this.kit.mirrored(true);
    this.voyager.light(pipeline.renderer, pipeline.scene);
    this.kit.mirrored(false);
  }

  /** Puts the picture at the state. The structure never moves here, so its shadow never needs drawing again. */
  update(state: StageState, camera: PerspectiveCamera): boolean {
    const eye = camera.position;
    const { own, parts, info } = this;
    const { time, after, voyager: v } = state;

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
    const { pump, wheel, gaze, blade, held, rings } = state.organs ?? STILL;
    if (gaze > 0.001) {
      const to = new Vector3(v.x, v.y, v.z).sub(from);
      along.lerp(to.clone().normalize(), gaze * gaze * (3 - 2 * gaze)).normalize();
      this.beam.aim(from, along, mix(1300, Math.max(to.length() * 1.5, 1300), gaze), mix(0.25, 0.07, gaze));
    } else this.beam.aim(from, along, mix(1300, 5200, swing), mix(0.25, 0.06, swing));
    own.uWheels.value.set(wheel, wheel * pumps, wheel * 1.1 * pumps, wheel * 0.94 * pumps);
    own.uDraw.value.w = 0.93 * pump * (1 - pumps);
    own.uRing.value.forEach((at, k) => at.set(rings[k]?.x ?? 0, rings[k]?.y ?? 0, rings[k]?.z ?? 0, rings[k]?.reach ?? 0));
    own.uRung.value.set(rings[0]?.gain ?? 0, rings[1]?.gain ?? 0);
    parts.breaker.blade.rotation.x = blade;
    parts.breaker.uHeld.value = held;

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
    // What warms the air goes over from the city to the dawn: the one fades before the other comes.
    const from_ = city < 0.5 ? ARCHIVE_AIR.haze.cast! : CALM.haze.cast!, warm = Math.abs(2 * city - 1);
    u.uCast.value.set(...from_.way!, from_.close);
    u.uToward.value.setRGB(...mix3(PLAIN_AIR, from_.toward, warm));
    u.uAway.value.setRGB(...mix3(PLAIN_AIR, from_.away, warm));
    u.uShelter.value.fromArray(shelter);

    const o = this.voyager.object;
    o.position.set(v.x, v.y, v.z);
    o.rotation.set(v.pitch, v.heading, v.bank, 'YXZ');
    this.voyager.apply(v.pose);
    for (const n of parts.near) n.object.visible = n.at.distanceTo(own3) - n.r < NEAR_SEEN;
    this.gulls.wake(city);
    this.sea.update(time, own3, city);
    own.uGuest.value.copy(o.position).setY(o.position.y + this.lift);
    this.kit.update(camera, own3, time, after);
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
  uWheels: { value: Vector4 };
  uGuest: { value: Vector3 };
  uDraw: { value: Vector4 };
  uRing: { value: Vector4[] };
  uRung: { value: Vector2 };
  uCity: { value: Color };
  uCloud: { value: unknown };
};
