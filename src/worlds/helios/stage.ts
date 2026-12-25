import { Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshDepthMaterial, type Object3D, Quaternion, Sphere, SphereGeometry, Vector2, Vector3, Vector4, type IUniform, type ShaderMaterial, type WebGLRenderer, type Camera } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flock } from '../../render/flock';
import { type AirSettings, sunVector } from '../../render/hours';
import { type Shared, stoneMaterial } from '../../render/matter';
import { AIR } from '../../render/optics';
import { CASTS, type Scenery } from '../../render/pipeline';
import { ranges } from '../../render/ranges';
import { onlyForShell, shellSea } from '../../voyager/light';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';
import { brace, stroke } from './beat';
import { cascades, spray } from './cascades';
import { City } from './city';
import { firesForShell, flares, lamps, ringOfLight, sparks, steam, wash, sunItself } from './glow';
import { FORGE_LIGHT, type ForgeLight } from './hours';
import { Copies, Gaze, Kit, looker, nearness, PLACED, unseenBy } from './kit';
import { type Forge, forgeMaterial, forgeShadow, matter, NEAR_LAMPS } from './matter';
import { Crowd, PEOPLE_FILES } from './people';
import { boxInstances, type SetName, Shape } from './shape';

/** All the picture needs to know of the world at one moment. */
export interface StageState {
  time: number;
  /** Metres each half of the ball has been pulled from its place: 0 in the eclipse, 850 when the jaws have finished. */
  open: number;
  /** 1 while the hammers work, 0 when they have stopped. */
  work: number;
  /** Beats since the world began. It stands still from the moment the hammers stop. */
  beat: number;
  /** What the picture is seen through: the ring faces it, and its eye opens to the dark it stands in. */
  camera: Camera;
  voyager: { x: number; y: number; z: number; heading: number; pitch: number; bank: number; pose: VoyagerPose };
}

const BALL = new Vector3(0, 820, 0);
/** Sets that stand near one scene, and from how far they are worth drawing, metres. */
const LOCAL: Partial<Record<SetName, number>> = { landing: 2600, skin: 500, tally: 1500, rim: 1600, rest: 700, beat: 2600, hammers: 9000 };
const FALLS = [0.25, 0.5, 1, 2, 4, 8, 16];
/** Lamps the eye does not narrow for: too far up, or too few. */
const DIM: ReadonlySet<SetName> = new Set<SetName>(['hammers', 'rest', 'rim']);
const JAW = 1150;
/** What a light gives beside its watts: the billet that burns there is long and white hot, and throws as much again. */
const GLOW = 1.7;
/** Metres a ram falls. */
const RAM = 46;
const WHITE = new Color(1, 1, 1);

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const casts = <T extends Object3D>(o: T): T => {
  o.layers.enable(CASTS);
  return o;
};
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Storks: none in the smoke; they come over the lip with the sun, across its face and round the open halves. */
const STORKS = [
  { x: 40, z: 420, y: 500, round: 210, speed: 14, span: 9, count: 15 },
  { x: -320, z: -900, y: 1040, round: 380, speed: 16, span: 11, count: 21 },
  { x: 430, z: -1500, y: 1150, round: 330, speed: 17, span: 11, count: 19 },
  { x: 60, z: -2350, y: 1010, round: 260, speed: 15, span: 9, count: 17 },
  { x: -900, z: 400, y: 1300, round: 640, speed: 19, span: 14, count: 25 },
].map((way) => ({ ...way, woken: true }));

/** A box of one matter: size, then place. */
function box(mat: string, s: [number, number, number], at: [number, number, number], uv = false): BufferGeometry {
  const g = new BoxGeometry(...s).translate(...at).toNonIndexed();
  if (uv) {
    const [p, n, u] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('uv')];
    for (let i = 0; i < u.count; i++) u.setXY(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i), Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i));
  } else g.deleteAttribute('uv');
  g.setAttribute('aInfo', new BufferAttribute(new Uint8Array(g.getAttribute('position').count * 2).map((_, i) => (i % 2 ? 128 : matter(mat))), 2));
  return g;
}

/** A gang's load in metres on its two runners, pulled toward -x: a billet still glowing. */
function sled(): BufferGeometry {
  return mergeGeometries([
    ...[-1, 1].map((z) => box('iron', [6.4, 0.7, 0.5], [0, 0.35, z], true)),
    ...[-1.9, 1.9].map((x) => box('rib', [0.6, 0.4, 2.8], [x, 0.85, 0], true)),
    box('hot', [4.8, 1.4, 1.5], [0, 1.75, 0], true),
  ]);
}

/** A wagon in metres on its rail: a lit coach, or a flat with a billet on it. */
function wagon(hot: boolean): BufferGeometry {
  return mergeGeometries(hot ? [box('iron', [17, 2.5, 5.5], [0, 1.25, 0]), box('hot', [13, 2.6, 3.2], [0, 3.5, 0])] : [box('city', [17, 6.5, 5.5], [0, 3.25, 0]), box('lamp', [14, 0.7, 5.8], [0, 4.6, 0])]);
}

/**
 * World VI as a picture. It reads the shape the design scripts exported and the kit of files beside it, and decides
 * nothing: `update` puts the forge at the beat, the halves where the jaws have pulled them, and the Voyager.
 */
export class HeliosStage {
  readonly scenery: Scenery;
  /** How far the eye has opened to where it stands. */
  private pupil = 1;
  private readonly moving = new Map<SetName, Object3D[]>();
  private readonly gaze = new Gaze();
  private readonly scores = new Float32Array(NEAR_LAMPS);
  private readonly direction = new Vector3();
  private readonly placed = new Map<string, Copies>();
  /** How far each piece of the kit reaches from its origin, and from how far off it is still worth drawing, metres. */
  private readonly sizes = new Map<string, { ball: number; reach: number }>();
  private city!: City;
  private crowd!: Crowd;
  private sleds!: Copies;
  private readonly marks = new Map<'hammers' | 'ram', Copies>();
  private readonly near: { object: Object3D; at: Vector3; reach: number }[] = [];
  private readonly pall = new BufferGeometry();
  private readonly cranes: InstancedBufferGeometry;
  private open = NaN;
  private air: AirSettings | null = null;
  private light: ForgeLight = FORGE_LIGHT.eclipse!;
  private readonly tmpQ0 = new Quaternion();
  private readonly tmpQ1 = new Quaternion();
  private readonly tmpM = new Matrix4();
  private readonly tmpV0 = new Vector3();
  private readonly tmpV1 = new Vector3();
  private readonly tmpV2 = new Vector3();
  private readonly tmpV3 = new Vector3();
  private readonly tmpV4 = new Vector3();
  private readonly deckPier = new Vector3();
  private readonly deckLanding = new Vector3();
  private readonly deckLip = new Vector3();
  private readonly deckBox = new Box3();
  private readonly deckOut = { y: 0, over: new Box3(), near: 60 };

  private constructor(
    private readonly shape: Shape,
    private readonly shared: Shared,
    private readonly forge: Forge,
    group: Group,
    readonly voyager: Voyager,
    private readonly ties: InstancedBufferGeometry,
    private readonly storks: ReturnType<typeof flock>,
  ) {
    const n = shape.info.cables.length * 4;
    const parts = ['steel', 'iron', 'plate', 'hot'].map(matter);
    this.cranes = boxInstances(new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 4), new Uint8Array(n * 2).map((_, i) => i % 2 ? 117 : parts[(i / 2) % 4]!));
    const sectors = 256;
    this.pall.setAttribute('position', new BufferAttribute(new Float32Array(sectors * 6), 3));
    this.pall.setIndex(Array.from({ length: sectors }, (_, i) => [2 * i, 2 * ((i + 1) % sectors), 2 * ((i + 1) % sectors) + 1, 2 * i, 2 * ((i + 1) % sectors) + 1, 2 * i + 1]).flat());
    const cover = new Mesh(this.pall, new MeshDepthMaterial({ side: DoubleSide }));
    cover.customDepthMaterial = cover.material;
    cover.layers.set(CASTS);
    cover.frustumCulled = false;
    const sky = [ringOfLight(shared, forge), sunItself(shared, forge)];
    group.add(cover, ...sky);
    this.scenery = { group, shell: sky, bounds: new Sphere(new Vector3(0, 500, 0), 3700), basin: [0, 1500, 0, 30], opens: () => this.pupil, mirrors: (on) => voyager.mirrored(on) };
    // The shell's 64-pixel sky needs the eclipse, even when all six faces are drawn together.
    const iron = new MeshBasicMaterial({ color: 0x17171b, side: DoubleSide });
    for (const side of [-1, 1]) {
      const half = new SphereGeometry(600, 20, 16, side * Math.PI / 2, Math.PI, 0, Math.PI * 0.7);
      half.translate(0, BALL.y, 0);
      this.put(side < 0 ? 'ballW' : 'ballE', onlyForShell(new Mesh(half, iron)), false);
    }
  }

  get info() {
    return this.shape.info;
  }

  /** The world's numbers and their buffer, as the rules read them too. */
  get files() {
    return { info: this.shape.info, bin: this.shape.bin };
  }

  static async load(shared: Shared): Promise<HeliosStage> {
    const reading = Shape.load();
    const parts = reading.then((s) => Kit.load([...new Set([...s.info.parts.map((p) => p.part), 'jaw_leg', ...City.files(s.info.houses.kinds), ...PEOPLE_FILES])]));
    const [shape, voyager, kit] = await Promise.all([reading, Voyager.load(shared), parts]);
    const forge: Forge = {
      uBeat: { value: 0 },
      uWork: { value: 1 },
      uWetY: { value: -1e4 },
      uBall: { value: BALL.clone() },
      uGapHalf: { value: new Vector2(75, 600) },
      uRake: { value: new Vector3() },
      uRakeK: { value: 0 },
      uShore: { value: new Vector4() },
      uSeamK: { value: 0 },
      uRingK: { value: 0 },
      uSkyLit: { value: new Color() },
      uSunWay: { value: new Vector3(0, 0, -1) },
      uWindows: { value: 1 },
      uFireCount: { value: 0 },
      uFireAt: { value: Array.from({ length: NEAR_LAMPS }, () => new Vector4()) },
      uFireCol: { value: Array.from({ length: NEAR_LAMPS }, () => new Color()) },
      uRingShow: { value: 1 },
      uSunShow: { value: 0 },
      uWhite: { value: 0 },
      uDay: { value: 0 },
    };
    const group = new Group();
    const boxes = forgeMaterial(shared, forge, 'BOX');
    const meshed = forgeMaterial(shared, forge, 'MESHED', DoubleSide);
    const shades = { boxes: forgeShadow(shared, forge, 'BOX'), meshed: forgeShadow(shared, forge, 'MESHED') };
    const drawn = (g: BufferGeometry, material: ShaderMaterial, shade: ShaderMaterial) => {
      const m = new Mesh(g, material);
      m.customDepthMaterial = shade;
      return m;
    };
    const ties = tieInstances(shape);
    const storks = flock(shared, STORKS, 'bird', `${AIR}varying vec3 vP;`, 'hazeTo(vec3(0.72, 0.7, 0.66) * (uAmb + uSunCol * 0.3 * abs(dot(n, uSunDir))), cameraPosition, vP)');
    group.add(unseenBy(storks.mesh, shared, 'water', 'floor'));
    const stage = new HeliosStage(shape, shared, forge, group, voyager, ties, storks);
    const sets = new Set<SetName>([...shape.info.sets.map((s) => s.set), ...shape.info.meshes.map((m) => m.set), ...shape.info.rings.map((r) => r.set)]);
    for (const set of sets) {
      for (const { geometry, falls } of shape.boxes(set)) stage.put(set, thinned(drawn(geometry, boxes, shades.boxes), falls, shared));
      for (const geometry of shape.meshes(set)) stage.put(set, drawn(geometry, meshed, shades.meshed));
    }
    // The wall and the spoil have a shader of their own: added to the one for everything else, they made all of it slow.
    const outside = forgeMaterial(shared, forge, 'OUTSIDE', DoubleSide);
    for (const geometry of shape.outside()) stage.put('bowl', drawn(geometry, outside, shades.meshed));
    // The burnt hills that shut the forge in.
    const hills = new Mesh(ranges([{ far: 8300, high: 1500, seed: 4.2, pass: 0.05 }, { far: 12500, high: 3000, seed: 0.7, pass: 0.1 }]), stoneMaterial(shared, { albedo: [0.075, 0.062, 0.055], hills: { folds: 1500, snow: 1250 } }));
    hills.name = 'burnt hills';
    group.add(unseenBy(hills, shared, 'water', 'floor'));
    const loads = drawn(stage.cranes, boxes, shades.boxes);
    loads.frustumCulled = false;
    group.add(unseenBy(loads, shared, 'floor'));
    const tied = casts(drawn(ties, boxes, shades.boxes));
    tied.frustumCulled = false;
    group.add(unseenBy(tied, shared, 'floor'));
    for (const l of shape.info.lamps) stage.put(l.set, unseenBy(lamps(shared, forge, shape.floats(l.at), shape.floats(l.look)), shared, 'floor'), false);
    const part = forgeMaterial(shared, forge, 'PART', DoubleSide);
    const partShade = forgeShadow(shared, forge, 'PART');
    stage.city = new City(group, shape, kit, shared, part, forgeMaterial(shared, forge, 'DISTRICT'), partShade);
    stage.crowd = new Crowd(group, kit, shared, forge, shape.info);
    stage.buildTrains();
    stage.sleds = new Copies(sled(), part, shape.info.sleds.length, PLACED);
    group.add(unseenBy(stage.sleds.mesh, shared, 'water'));
    // Each hammer wears its own mark, so all that stand still are one mesh and all that ride the rams another.
    const marks = shape.info.parts.filter((p) => p.part.startsWith(MARK));
    for (const [set, c] of (['hammers', 'ram'] as const).map((s) => [s, new Copies(mergeGeometries(marks.filter((p) => p.set === s).map((p) => kit.part(p.part).clone().applyMatrix4(new Matrix4().makeRotationY(p.yaw).setPosition(...p.at)))), part, 1)] as const)) {
      stage.marks.set(set, c);
      group.add(unseenBy(c.mesh, shared, 'water', 'floor'));
    }
    const names = [...shape.info.parts.map((p) => p.part).filter((p) => !p.startsWith(MARK)), ...shape.info.struts.map(() => 'jaw_leg')];
    for (const name of new Set(names)) {
      const c = new Copies(kit.part(name), part, names.filter((n) => n === name).length, PLACED, partShade);
      c.mesh.name = name;
      stage.placed.set(name, c);
      const { center, radius } = kit.part(name).boundingSphere!;
      stage.sizes.set(name, { ball: center.length() + radius, reach: radius * 160 });
      if (radius < 75) unseenBy(c.mesh, shared, 'water', 'floor');
      else unseenBy(c.mesh, shared, 'floor');
      group.add(radius >= 75 ? casts(c.mesh) : c.mesh);
    }
    group.add(flares(shared, forge, shape.info.hammers), sparks(shared, forge, shape.info.hammers), wash(shared, forge, shape.info.hammers), steam(shared, forge, [...shape.info.steam, ...spray]), cascades(shared, forge));
    voyager.detail = 'near';
    group.add(voyager.object, shellSea(shared), firesForShell(shared, forge));
    return stage;
  }

  private put(set: SetName, o: Object3D, throws = true) {
    if (throws) casts(o);
    o.name = set;
    this.scenery.group.add(o);
    const list = this.moving.get(set) ?? [];
    list.push(o);
    this.moving.set(set, list);
    const reach = LOCAL[set];
    const ball = (o as Mesh).geometry.boundingSphere;
    if (reach && ball) this.near.push({ object: o, at: ball.center, reach: reach + ball.radius });
  }

  private buildTrains() {
    const material = forgeMaterial(this.shared, this.forge, 'TRAIN');
    const { trains, shuttles } = this.shape.info;
    for (const hot of [false, true]) {
      const at: number[] = [];
      const car: number[] = [];
      for (const t of trains.filter((t) => t.hot === hot)) for (let i = 0; i < t.cars; i++) at.push(t.a, t.r, t.z), car.push(i, t.way, 1);
      for (const t of shuttles.filter((t) => t.hot === hot)) for (let i = 0; i < t.cars; i++) at.push(t.x, t.z, -t.y), car.push(i, 1, 0);
      const g = new InstancedBufferGeometry();
      for (const [name, a] of Object.entries(wagon(hot).attributes)) g.setAttribute(name, a);
      g.setAttribute('iAt', new InstancedBufferAttribute(new Float32Array(at), 3));
      g.setAttribute('iCar', new InstancedBufferAttribute(new Float32Array(car), 3));
      g.instanceCount = at.length / 3;
      const m = new Mesh(g, material);
      m.frustumCulled = false;
      // The lamps along the rails stand for them in the water.
      unseenBy(m, this.shared, 'water', 'floor');
      this.scenery.group.add(m);
    }
  }

  /** Takes an hour's air. */
  setHour(air: AirSettings, light: ForgeLight) {
    this.air = air;
    this.light = light;
    const f = this.forge as Record<string, IUniform>;
    (f.uSunWay!.value as Vector3).set(...sunVector(air.sun));
    (f.uSkyLit!.value as Color).setRGB(...light.skyLit);
    f.uSeamK!.value = light.seam;
    f.uRingK!.value = light.ring;
    f.uWindows!.value = light.windows;
    f.uDay!.value = smooth(1, 5, light.torn);
    this.hang(light.torn);
    this.storks.wake(light.sun);
  }

  /** The pall over the bowl, seen only as the shadow it throws: a roof with one hole, where the ball hangs, until it tears. */
  private hang(torn: number) {
    const way = this.forge.uSunWay!.value as Vector3;
    const turn = this.tmpQ0.setFromUnitVectors(Z, way);
    const at = this.pall.getAttribute('position');
    const p = this.tmpV0;
    for (let i = 0; i < at.count; i += 2) {
      const a = (i / at.count) * Math.PI * 2;
      const hole = Math.min(8900, 640 + torn * (1500 + 260 * Math.sin(a * 5 + 1) + 170 * Math.sin(a * 11) + 110 * Math.sin(a * 23 + 2) + 60 * Math.sin(a * 47)));
      const x = Math.cos(a), y = Math.sin(a);
      p.set(x * hole + torn * 300, y * hole, 0).applyQuaternion(turn).addScaledVector(way, 2700).add(BALL);
      at.setXYZ(i, p.x, p.y, p.z);
      p.set(x * 9000, y * 9000, 0).applyQuaternion(turn).addScaledVector(way, 2700).add(BALL);
      at.setXYZ(i + 1, p.x, p.y, p.z);
    }
    at.needsUpdate = true;
  }

  /** Puts the picture at the state. Returns true when the structure moved, so its shadow must be drawn again. */
  update(state: StageState, forShadow?: boolean): boolean {
    const f = this.forge as Record<string, IUniform>;
    const s = this.shared as Record<string, IUniform>;
    const { beat } = state;
    const eye = state.camera.position;
    const floor = this.light.sun > 0.5 ? undefined : this.deckUnder(eye);
    if (floor) this.scenery.floor = floor;
    else delete this.scenery.floor;
    f.uWetY!.value = floor?.y ?? -1e4;
    this.gaze.look(state.camera, floor?.y ?? null);
    f.uBeat!.value = beat;
    f.uWork!.value = state.work;
    const lamp = this.nearLamps(this.gaze.eye, beat, state.work);
    this.see(this.gaze.eye, state.camera.getWorldDirection(this.direction), lamp);
    const v = state.voyager;
    const o = this.voyager.object;
    o.position.set(v.x, v.y, v.z);
    this.voyager.detail = eye.distanceTo(o.position) < 100 ? 'near' : 'far';
    o.rotation.set(v.pitch, v.heading, v.bank, 'YXZ');
    this.voyager.apply(v.pose);
    // Until the pall tears nearly all the air is dark, and only the slab between the halves is lit.
    const slab = this.light.seam === 0 && this.light.torn === 0;
    s.uShafts!.value = smooth(20, 120, state.open) * (slab ? -this.light.glow : 1);
    const moved = state.open !== this.open;
    if (moved) this.pull(state.open);
    this.lay(RAM * (state.work > 0.5 ? 1 - stroke(beat) : 1), beat, state.work, forShadow ?? moved);
    this.hoist(beat, state.open, state.work);
    this.city.cull(this.gaze);
    const after = this.light.sun > 0.5;
    this.crowd.update(beat, state.work, after, this.gaze, (set) => (set === 'lip' ? after : set === 'beat' ? state.open < 60 : true));
    this.sort();
    for (const n of this.near) n.object.visible = !n.object.userData.gone && this.gaze.eye.distanceTo(n.at) < n.reach;
    return moved;
  }

  /** Draws what is near before what it hides. All of the world's meshes stand at its middle, so three cannot tell. */
  private sort() {
    for (const all of this.moving.values()) for (const o of all) {
      const ball = (o as Mesh).geometry.boundingSphere;
      if (!ball || o.renderOrder > 0) continue;
      const d = Math.hypot(ball.center.x + o.position.x - this.gaze.eye.x, ball.center.y - this.gaze.eye.y, ball.center.z - this.gaze.eye.z) - ball.radius;
      o.renderOrder = nearness(d);
    }
  }

  /** The world as this eye finds it: which way the ring's light comes, how dark the air, how wide the pupil. */
  private see(eye: Vector3, gaze: Vector3, lamp: number) {
    const f = this.forge as Record<string, IUniform>;
    const s = this.shared as Record<string, IUniform>;
    const air = this.air!;
    const way = this.tmpV0.copy(BALL).sub(eye);
    const d = way.length();
    way.divideScalar(d);
    const sunWay = f.uSunWay!.value as Vector3;
    const off = this.tmpV1.copy(eye).sub(BALL);
    const along = off.dot(sunWay);
    const clear = along > 0 ? 1 : smooth(560, 900, off.addScaledVector(sunWay, -along).length());
    // High on the ball, or between its lips, the eye has come out from behind it; farther off the smoke hides the sun again.
    const lit = (1 - smooth(640, 1000, d)) * smooth(-40, 20, along);
    const between = (1 - smooth(60, 110, Math.abs(eye.x))) * (1 - smooth(575, 598, d));
    const eclipse = this.light.seam > 0 ? 1 : 0;
    f.uSunShow!.value = Math.max(this.light.sun, lit);
    f.uWhite!.value = 3 * between * eclipse;
    f.uRingShow!.value = this.light.seam > 0 ? 1 : 0;
    const side = this.tmpV2.crossVectors(way, UP).normalize();
    (f.uRake!.value as Vector3).set(BALL.x + side.x * 430, BALL.y + side.y * 430 - 560, BALL.z + side.z * 430);
    const { hammers } = this.shape.info;
    const hx = eye.x - hammers.at[0], hz = eye.z - hammers.at[2];
    const run = Math.min(hammers.n * hammers.step, Math.max(0, hx * hammers.along[0] + hz * hammers.along[2]));
    const pier = 1 - smooth(70, 420, Math.hypot(hx - hammers.along[0] * run, eye.y - hammers.at[1], hz - hammers.along[2] * run));
    // Among the hammers the water throws some of the ring's light back up, from the side the eye is on.
    const aside = Math.sign(hx * hammers.right[0] + hz * hammers.right[2]);
    const fx = hammers.right[0] * 640 * aside - hammers.along[0] * 260 + eye.x;
    const fz = hammers.right[2] * 640 * aside - hammers.along[2] * 260 + eye.z;
    (f.uShore!.value as Vector4).set(fx, 260, fz, 0.55 * eclipse * pier);
    f.uRakeK!.value = this.light.rake * clear;
    (s.uHazeDir!.value as Vector3).copy(eclipse > 0 && lit < 0.5 ? way : sunWay);
    const glowScale = 1 + 0.6 * lit + 1.2 * between;
    (s.uGlint!.value as Color).setRGB(1, 0.98, 0.95).multiplyScalar(this.light.seam > 0 ? 0.35 * (1 - clear) : 0);
    if (this.light.seam > 0) (s.uSunCol!.value as Color).setRGB(air.sun.color[0], air.sun.color[1], air.sun.color[2]).multiplyScalar(1.7 * lit);
    if (eclipse > 0) (s.uHazeSun!.value as Color).setRGB(0.125 * glowScale, 0.134 * glowScale, 0.146 * glowScale);
    else (s.uHazeSun!.value as Color).setRGB(air.sun.color[0], air.sun.color[1], air.sun.color[2]).multiplyScalar(this.light.glow * Math.min(1, this.light.torn));
    const dark = 1 + 0.75 * clear * eclipse;
    (s.uAmb!.value as Color).setRGB(air.ambient[0] * dark, air.ambient[1] * dark, air.ambient[2] * dark);
    // Turned from the white, it opens a little to the lamps and what they light.
    // Toward the sun it shuts again: there the pall itself is bright.
    const turned = smooth(-0.35, 0.45, -gaze.dot(way)) * (1 - lit) * eclipse, glare = smooth(0.35, 0.95, gaze.dot(sunWay)) * clear;
    this.pupil = (1 + 0.16 * clear * eclipse + 0.5 * turned - 1.05 * glare * eclipse - 0.45 * lit * eclipse) / (1 + 0.012 * lamp * this.light.windows) / (1 + 1.5 * glare * (f.uDay!.value as number));
  }

  /** The wet deck the eye is over, if there is one near: the hammers' pier, the landing under the great view, or the lip. */
  private deckUnder(eye: Vector3): { y: number; over: Box3; near: number } | undefined {
    const { at, along, right, n, step } = this.shape.info.hammers;
    const ox = eye.x - at[0], oy = eye.y - at[1], oz = eye.z - at[2];
    const dotA = clamp(ox * along[0] + oy * along[1] + oz * along[2], -100, n * step);
    const dotR = clamp(ox * right[0] + oy * right[1] + oz * right[2], -48, 48);
    const pier = this.deckPier.set(at[0] + along[0] * dotA + right[0] * dotR, at[1] + along[1] * dotA + right[1] * dotR, at[2] + along[2] * dotA + right[2] * dotR);
    // Landing segment from (11, 58.75, 1584) to (52, 58.75, 1300): way = (41, 0, -284), lenSq = 82337
    const tL = clamp(((eye.x - 11) * 41 + (eye.z - 1584) * -284) / 82337, 0, 1);
    const landing = this.deckLanding.set(11 + 41 * tL, 58.75, 1584 - 284 * tL);
    const out = Math.hypot(eye.x, eye.z);
    const kLip = clamp(out, 3001, 3300) / Math.max(out, 1);
    const lip = this.deckLip.set(eye.x * kLip, 900, eye.z * kLip);
    let near: Vector3 | undefined;
    let bestD2 = 8100; // 90^2
    if (pier.y < eye.y) {
      const d2 = pier.distanceToSquared(eye);
      if (d2 < bestD2) { bestD2 = d2; near = pier; }
    }
    if (landing.y < eye.y) {
      const d2 = landing.distanceToSquared(eye);
      if (d2 < bestD2) { bestD2 = d2; near = landing; }
    }
    if (lip.y < eye.y) {
      const d2 = lip.distanceToSquared(eye);
      if (d2 < bestD2) { bestD2 = d2; near = lip; }
    }
    if (!near) return undefined;
    this.deckBox.min.copy(near);
    this.deckBox.max.copy(near);
    this.deckOut.y = near.y;
    this.deckOut.over = this.deckBox;
    return this.deckOut;
  }

  private nearLamps(eye: Vector3, beat: number, work: number) {
    const at = this.forge.uFireAt!.value as Vector4[];
    const col = this.forge.uFireCol!.value as Color[];
    const f = beat - Math.floor(beat);
    const hammer = work * (1 + 1.4 * brace(beat));
    const steady = 1 - 0.25 * work * Math.exp(-f * 7);
    let lamp = 0, count = 0;
    this.scores.fill(0);
    for (const l of this.shape.info.lights) {
      const [x, y, z] = l.at;
      const d = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2;
      if (!DIM.has(l.set)) lamp += l.watts / (d + 20);
      const strikes = l.set === 'hammers';
      const power = (l.watts / (4 * Math.PI * Math.PI)) * GLOW * (strikes ? hammer : steady);
      const score = power / (d + 100);
      if (!power || score <= this.scores[NEAR_LAMPS - 1]!) continue;
      // Reject only lights whose entire sphere of influence is out of view.
      const radius = Math.sqrt(power * (strikes ? 4 : 1) / 0.0015);
      if (!this.gaze.sees(x, y, z, radius)) continue;
      let i = Math.min(count, NEAR_LAMPS - 1);
      while (i && this.scores[i - 1]! < score) {
        this.scores[i] = this.scores[i - 1]!;
        at[i]!.copy(at[i - 1]!);
        col[i]!.copy(col[i - 1]!);
        i--;
      }
      this.scores[i] = score;
      at[i]!.set(x, y, z, strikes ? 2 : 1);
      col[i]!.setRGB(...l.color).lerp(WHITE, 0.45).multiplyScalar(power);
      if (count < NEAR_LAMPS) count++;
    }
    this.forge.uFireCount!.value = count;
    for (let i = count; i < NEAR_LAMPS; i++) at[i]!.w = 0;
    return lamp;
  }

  /** The jaws pull: each half goes out by `open`; the housings give way and their arms sink into the rim. */
  private pull(open: number) {
    this.open = open;
    for (const [set, all] of this.moving) for (const o of all) o.position.x = this.outward(set);
    this.moving.get('gap')?.forEach((o) => (o.visible = open < 60));
    this.moving.get('beat')?.forEach((o) => (o.userData.gone = open >= 60));
    (this.forge.uGapHalf!.value as Vector2).x = 75 + open;
    placeTies(this.shape, this.ties, open);
  }

  /** How far the jaws have pulled a set along x. */
  private outward(set: SetName): number {
    if (set === 'ballW' || set === 'clawW') return -this.open;
    if (set === 'ballE' || set === 'clawE') return this.open;
    return set === 'armW' ? -this.housing() : set === 'armE' ? this.housing() : 0;
  }

  /** How far the housings have given way. */
  private housing(): number {
    return Math.max(JAW, 780 + this.open + 60) - JAW;
  }

  /** Lays out the kit's pieces: those the eye can make out, or `all` when the shadow is drawn again. */
  private lay(lift: number, beat: number, work: number, all: boolean) {
    const tip = this.tmpQ0, rock = this.tmpQ1;
    for (const c of this.placed.values()) c.clear();
    for (const p of this.shape.info.parts) {
      if (p.part.startsWith(MARK) || (p.set === 'beat' && this.open >= 60)) continue;
      const x = p.at[0] + this.outward(p.set);
      const y = p.at[1] + (p.set === 'ram' ? lift : 0);
      const { ball, reach } = this.sizes.get(p.part)!;
      const k = Math.max(p.scale[0], p.scale[1], p.scale[2]);
      if (!all && (this.gaze.far(x, y, p.at[2]) > reach * k || !this.gaze.sees(x, y, p.at[2], ball * k))) continue;
      this.placed.get(p.part)!.add11(x, y, p.at[2], p.scale[0], p.scale[1], p.scale[2], 0, Math.sin(p.yaw / 2), 0, Math.cos(p.yaw / 2), (p.at[2] * 0.37) % 1);
    }
    const row = this.shape.info.hammers.at;
    for (const [set, c] of this.marks) {
      c.clear();
      if (this.gaze.far(row[0], row[1], row[2]) < 1600) c.add11(0, set === 'ram' ? lift : 0, 0, 1, 1, 1, 0, 0, 0, 1, 0.4);
      c.send();
    }
    this.sleds.clear();
    for (const s of this.shape.info.sleds) {
      const [x, y, z] = s.at;
      if (this.gaze.far(x, y, z) > 900 || !this.gaze.sees(x, y, z, 5)) continue;
      // Stuck fast: each pull drags its head up and on a little, and it drops back.
      const u = work > 0.5 ? stroke(beat - s.late) : 0;
      tip.setFromAxisAngle(UP, s.yaw).multiply(rock.setFromAxisAngle(Z, -0.11 * u));
      this.sleds.add11(x - Math.cos(s.yaw) * 0.7 * u, y + 0.3 * u, z + Math.sin(s.yaw) * 0.7 * u, 1, 1, 1, tip.x, tip.y, tip.z, tip.w, (x * 0.37) % 1);
    }
    this.sleds.send();
    this.legs(this.housing());
    for (const c of this.placed.values()) c.send();
  }

  /** Trolleys run along the sagging slings. Each lit charge rises with the
   * counterweights, hangs for the lock, then drops on the downstroke. */
  private hoist(beat: number, open: number, work: number) {
    const at = this.cranes.getAttribute('iAt') as InstancedBufferAttribute;
    const size = this.cranes.getAttribute('iSize') as InstancedBufferAttribute;
    const q = this.cranes.getAttribute('iQuat') as InstancedBufferAttribute;
    const lift = work * (17 * brace(beat) - 48 * stroke(beat));
    const cables = this.shape.info.cables;
    for (let i = 0; i < cables.length; i++) {
      const { a, b, side, sag } = cables[i]!;
      const t = 0.42 + 0.27 * Math.sin(beat * 0.22 + i * 2.41);
      const x = a[0] + t * (b[0] + side * open - a[0]);
      const y = a[1] + t * (b[1] - a[1]) - 4 * sag * t * (1 - t);
      const z = a[2] + t * (b[2] - a[2]);
      const drop = 97 + 12 * (i % 3) - lift;
      const base = i * 4;
      at.setXYZ(base, x, y, z); size.setXYZ(base, 21, 13, 15); q.setXYZW(base, 0, 0, 0, 1);
      at.setXYZ(base + 1, x, y - drop / 2, z); size.setXYZ(base + 1, 1.6, drop, 1.6); q.setXYZW(base + 1, 0, 0, 0, 1);
      at.setXYZ(base + 2, x, y - drop, z); size.setXYZ(base + 2, 29, 16, 13); q.setXYZW(base + 2, 0, 0, 0, 1);
      at.setXYZ(base + 3, x, y - drop - 7, z); size.setXYZ(base + 3, 24, 5, 14); q.setXYZW(base + 3, 0, 0, 0, 1);
    }
    at.needsUpdate = size.needsUpdate = q.needsUpdate = true;
  }

  /** Each leg of a housing hangs from its pin and leans to its foot; as the housings give way the pins turn. */
  private legs(back: number) {
    const m = this.tmpM;
    const q = this.tmpQ0;
    const a = this.tmpV0, b = this.tmpV1, x = this.tmpV2, y = this.tmpV3, z = this.tmpV4;
    const leg = this.placed.get('jaw_leg')!;
    for (const s of this.shape.info.struts) {
      a.set(s.a[0] + Math.sign(s.a[0]) * back, s.a[1], s.a[2]);
      b.set(s.b[0], s.b[1], s.b[2]);
      const long = x.subVectors(b, a).length();
      x.divideScalar(long);
      z.crossVectors(x, UP).normalize();
      y.crossVectors(z, x);
      q.setFromRotationMatrix(m.makeBasis(x, y, z));
      leg.add11(a.x, a.y, a.z, long / 600, 1, 1, q.x, q.y, q.z, q.w, 0.5);
    }
  }
}

/** The least a box may show, in pixels, to each who looks. A deck's mirror is small, and what matters in it is large or near. */
const COARSE = { eye: 1, water: 7, floor: 12 };

/** Draws only as many of a sector's boxes as are big enough to see from here; they lie the biggest first. */
function thinned(m: Mesh, falls: readonly number[], shared: Shared): Mesh {
  const g = m.geometry as InstancedBufferGeometry;
  const all = g.instanceCount;
  const c = new Vector3();
  const eye = new Vector3();
  m.onBeforeRender = (_r: WebGLRenderer, _s, camera: Camera) => {
    const ball = g.boundingSphere!;
    c.copy(ball.center).applyMatrix4(m.matrixWorld);
    const d = Math.max(0, c.distanceTo(eye.setFromMatrixPosition(camera.matrixWorld)) - ball.radius);
    // A sector can span the eye. Even there, keep only the large masses in the blurred mirrors.
    const pass = looker(shared);
    const minimum = camera.type === 'OrthographicCamera' ? 17 : pass === 'eye' ? 0 : pass === 'water' ? 16 : 24;
    const least = Math.max(minimum, (d / shared.uPxPerRad!.value) * COARSE[pass]);
    let n = all;
    FALLS.forEach((size, i) => {
      if (least > size) n = falls[i]!;
    });
    g.instanceCount = n;
    if (!n) g.drawRange.count = -1;
  };
  m.onAfterRender = () => {
    g.drawRange.count = Infinity;
    g.instanceCount = all;
  };
  return m;
}

const UP = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

const CABLE = 10;
const MARK = 'hammer_mark_';

/** What stretches when the jaws pull: the slings from the lesser arms to the ball. */
function tieInstances(shape: Shape): InstancedBufferGeometry {
  const n = shape.info.cables.length * CABLE;
  const iron = matter('iron');
  const g = boxInstances(new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 4), new Uint8Array(n * 2).map((_, i) => (i % 2 ? (i * 37) % 255 : iron)));
  placeTies(shape, g, 0);
  return g;
}

function placeTies(shape: Shape, g: InstancedBufferGeometry, open: number) {
  const [at, size, quat] = ['iAt', 'iSize', 'iQuat'].map((n) => g.getAttribute(n) as InstancedBufferAttribute) as [InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute];
  const a = new Vector3();
  const b = new Vector3();
  const d = new Vector3();
  const q = new Quaternion();
  const x = new Vector3(1, 0, 0);
  let i = 0;
  const beam = (w: number, h: number) => {
    d.subVectors(b, a);
    const l = d.length();
    q.setFromUnitVectors(x, d.divideScalar(l));
    at.setXYZ(i, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    size.setXYZ(i, l, w, h);
    quat.setXYZW(i, q.x, q.y, q.z, q.w);
    i++;
  };
  for (const c of shape.info.cables) {
    const end = new Vector3(...c.b);
    end.x += c.side * open;
    const start = new Vector3(...c.a);
    const on = (t: number, out: Vector3) => out.lerpVectors(start, end, t).setY(start.y + (end.y - start.y) * t - 4 * c.sag * t * (1 - t));
    for (let k = 0; k < CABLE; k++) {
      on(k / CABLE, a);
      on((k + 1) / CABLE, b);
      beam(c.r, c.r);
    }
  }
  at.needsUpdate = size.needsUpdate = quat.needsUpdate = true;
}
