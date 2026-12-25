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
  uSunDir: { value: Vector3 };
  uSunCol: { value: Color };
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

/** How far inside a place the eye is: 1 in its box, 0 once `soft` metres outside. */
function inside({ box }: Place, eye: Vector3): number {
  const x = Math.max(box.min[0] - eye.x, eye.x - box.max[0], 0);
  const y = Math.max(box.min[1] - eye.y, eye.y - box.max[1], 0);
  const z = Math.max(box.min[2] - eye.z, eye.z - box.max[2], 0);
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
  /** What the new sun gives: nothing until the cloud has broken. */
  readonly dawn = new Paint(0, 0, 0);
  private readonly tmpFrom = new Vector3();
  private readonly tmpAlong = new Vector3();
  private readonly tmpTo = new Vector3();
  private readonly tmpOwn = new Vector3();

  private constructor(
    private readonly group: Group,
    shell: Object3D[],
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
    this.scenery = { group, shell, bounds: new Sphere(new Vector3(0, 400, 0), 7000), basin: [0, 1e9, 0, 26], mirrorBelow: MIRRORED, mirrors: (on) => { kit.mirrored(on); voyager.mirrored(on); }, rough: true };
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
    const shell: Object3D[] = [];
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
      if (!b.group.startsWith('near:')) shell.push(mesh);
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

    const sSea = shellSea(shared);
    shell.push(shaft.mesh, sea.mesh, sSea);
    group.add(voyager.object, sSea);
    return new ArchiveStage(group, shell, voyager, world.info, { info: world.info, bin: world.bin, kit: world.kit.info, places: world.kit.places }, shared as unknown as AirUniforms, own, { near, after, before, spouts: jets, breaker: lever }, shaft, sea, kit, gulls);
  }

  /** The macro structures and sea carry the 64-pixel shell reflection without redrawing the fine kit. */
  light(pipeline: Pipeline) {
    this.voyager.light(pipeline.renderer, pipeline.scene);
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
    const swingArc = Math.hypot(at[0] - then.at[0], at[1] - then.at[1], at[2] - then.at[2]) * Math.sin(Math.PI * swing);
    const from = this.tmpFrom.set(mix(at[0], then.at[0], swing) + ROUND[0] * swingArc, mix(at[1], then.at[1], swing) + ROUND[1] * swingArc, mix(at[2], then.at[2], swing) + ROUND[2] * swingArc);
    const along = this.tmpAlong.set(mix(to[0], then.to[0], swing), mix(to[1], then.to[1], swing), mix(to[2], then.to[2], swing)).normalize();
    const { pump, wheel, gaze, blade, held, rings } = state.organs ?? STILL;
    if (gaze > 0.001) {
      const toV = this.tmpTo.set(v.x - from.x, v.y - from.y, v.z - from.z);
      const dist = toV.length();
      if (dist > 0) toV.divideScalar(dist);
      along.lerp(toV, gaze * gaze * (3 - 2 * gaze)).normalize();
      this.beam.aim(from, along, mix(1300, Math.max(dist * 1.5, 1300), gaze), mix(0.25, 0.07, gaze));
    } else this.beam.aim(from, along, mix(1300, 5200, swing), mix(0.25, 0.06, swing));
    own.uWheels.value.set(wheel, wheel * pumps, wheel * 1.1 * pumps, wheel * 0.94 * pumps);
    own.uDraw.value.w = 0.93 * pump * (1 - pumps);
    for (let k = 0; k < own.uRing.value.length; k++) {
      const r = rings[k];
      own.uRing.value[k]!.set(r?.x ?? 0, r?.y ?? 0, r?.z ?? 0, r?.reach ?? 0);
    }
    own.uRung.value.set(rings[0]?.gain ?? 0, rings[1]?.gain ?? 0);
    parts.breaker.blade.rotation.x = blade;
    parts.breaker.uHeld.value = held;

    const own3 = this.tmpOwn.set(eye.x, eye.y - this.lift, eye.z);
    let low0 = mix(STORM.low[0], AFTER.low[0], city), low1 = mix(STORM.low[1], AFTER.low[1], city), low2 = mix(STORM.low[2], AFTER.low[2], city);
    let high0 = mix(STORM.high[0], AFTER.high[0], city), high1 = mix(STORM.high[1], AFTER.high[1], city), high2 = mix(STORM.high[2], AFTER.high[2], city);
    let k0 = mix(STORM.k0, AFTER.k0, city), k1 = mix(STORM.k1, AFTER.k1, city), height = mix(STORM.height, AFTER.height, city);
    const amb0 = mix(STORM.ambient[0], AFTER.ambient[0], city), amb1 = mix(STORM.ambient[1], AFTER.ambient[1], city), amb2 = mix(STORM.ambient[2], AFTER.ambient[2], city);
    let sh0 = 0, sh1 = 0, sh2 = 0, sh3 = 0;
    for (let i = 0; i < PLACES.length; i++) {
      const p = PLACES[i]!;
      const w = inside(p, own3) * (1 - 0.6 * city);
      if (w <= 0) continue;
      if (p.low) { low0 = mix(low0, p.low[0], w); low1 = mix(low1, p.low[1], w); low2 = mix(low2, p.low[2], w); }
      if (p.high) { high0 = mix(high0, p.high[0], w); high1 = mix(high1, p.high[1], w); high2 = mix(high2, p.high[2], w); }
      k0 = mix(k0, p.k0, w);
      k1 = mix(k1, p.k1, w);
      height = mix(height, p.height, w);
      sh0 = p.shelter[0]; sh1 = p.shelter[1]; sh2 = p.shelter[2]; sh3 = mix(sh3, p.shelter[3], w);
    }
    const u = this.air;
    u.uB0.value.setScalar(k0);
    u.uB1.value.setScalar(k1);
    u.uH0.value = height;
    u.uGlow0.value.setRGB(low0, low1, low2);
    u.uGlow1.value.setRGB(high0, high1, high2);
    u.uAmb.value.setRGB(amb0, amb1, amb2);
    // What warms the air goes over from the city to the dawn: the one fades before the other comes.
    const from_ = city < 0.5 ? ARCHIVE_AIR.haze.cast! : CALM.haze.cast!, warm = Math.abs(2 * city - 1);
    u.uCast.value.set(from_.way![0], from_.way![1], from_.way![2], from_.close);
    u.uToward.value.setRGB(mix(PLAIN_AIR[0], from_.toward[0], warm), mix(PLAIN_AIR[1], from_.toward[1], warm), mix(PLAIN_AIR[2], from_.toward[2], warm));
    u.uAway.value.setRGB(mix(PLAIN_AIR[0], from_.away[0], warm), mix(PLAIN_AIR[1], from_.away[1], warm), mix(PLAIN_AIR[2], from_.away[2], warm));
    u.uShelter.value.set(sh0, sh1, sh2, sh3);
    // The moon goes with the storm, and the sun comes up out of the sea.
    const { sun } = city < 0.5 ? ARCHIVE_AIR : CALM, up = city < 0.5 ? sun.elevation : sun.elevation * smooth(0.5, 1, after);
    u.uSunDir.value.set(Math.cos(up) * Math.cos(sun.azimuth), Math.sin(up), Math.cos(up) * Math.sin(sun.azimuth));
    u.uSunCol.value.setRGB(...sun.color).multiplyScalar(warm);
    if (city < 0.5) this.dawn.setRGB(0, 0, 0);
    else this.dawn.copy(u.uSunCol.value);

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
