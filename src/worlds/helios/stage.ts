import { BoxGeometry, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshDepthMaterial, type Object3D, Quaternion, Sphere, Vector2, Vector3, Vector4, type IUniform, type ShaderMaterial, type WebGLRenderer, type Camera } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type AirSettings, sunVector } from '../../render/hours';
import type { Shared } from '../../render/matter';
import { CASTS, type Scenery } from '../../render/pipeline';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';
import { City } from './city';
import { lamps, ringOfLight, steam, sunItself } from './glow';
import { FORGE_LIGHT, type ForgeLight } from './hours';
import { Copies, Gaze, Kit, nearness, PLACED } from './kit';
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
const WHITE = new Color(1, 1, 1);

const casts = <T extends Object3D>(o: T): T => {
  o.layers.enable(CASTS);
  return o;
};
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A wagon in metres on its rail: a lit coach, or a flat with a billet on it. */
function wagon(hot: boolean): BufferGeometry {
  const box = (mat: string, s: [number, number, number], at: [number, number, number]) => {
    const g = new BoxGeometry(...s).translate(...at).toNonIndexed();
    g.deleteAttribute('uv');
    g.setAttribute('aInfo', new BufferAttribute(new Uint8Array(g.getAttribute('position').count * 2).map((_, i) => (i % 2 ? 128 : matter(mat))), 2));
    return g;
  };
  return mergeGeometries(hot ? [box('iron', [17, 2.5, 5.5], [0, 1.25, 0]), box('hot', [13, 2.6, 3.2], [0, 3.5, 0])] : [box('city', [17, 6.5, 5.5], [0, 3.25, 0]), box('lamp', [14, 0.7, 0.4], [0, 4.6, -2.9]), box('lamp', [14, 0.7, 0.4], [0, 4.6, 2.9])]);
}

/**
 * World VI as a picture. It reads the shape the design scripts exported and the kit of files beside it, and decides
 * nothing: `update` puts the forge at the beat, the halves where the jaws have pulled them, and the Voyager.
 */
export class HeliosStage {
  readonly scenery: Scenery;
  /** How far the eye has opened to where it stands; the page hands it to the pipeline. */
  adapt = 1;
  private readonly moving = new Map<SetName, Object3D[]>();
  private readonly gaze = new Gaze();
  private readonly placed = new Map<string, Copies>();
  private city!: City;
  private crowd!: Crowd;
  private readonly near: { object: Object3D; at: Vector3; reach: number }[] = [];
  private readonly pall: Mesh;
  private open = NaN;
  private air: AirSettings | null = null;
  private light: ForgeLight = FORGE_LIGHT.eclipse!;

  private constructor(
    private readonly shape: Shape,
    private readonly shared: Shared,
    private readonly forge: Forge,
    group: Group,
    readonly voyager: Voyager,
    private readonly rams: InstancedBufferGeometry,
    private readonly ties: InstancedBufferGeometry,
    private readonly sun: DirectionalLight,
    private readonly sky: HemisphereLight,
  ) {
    this.pall = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ side: DoubleSide }));
    this.pall.customDepthMaterial = new MeshDepthMaterial({ side: DoubleSide });
    this.pall.layers.set(CASTS);
    this.pall.frustumCulled = false;
    group.add(this.pall);
    this.scenery = { group, bounds: new Sphere(new Vector3(0, 500, 0), 3700), basin: [0, 1500, 0, 30] };
  }

  get info() {
    return this.shape.info;
  }

  static async load(shared: Shared): Promise<HeliosStage> {
    const reading = Shape.load();
    const parts = reading.then((s) => Kit.load([...new Set([...s.info.parts.map((p) => p.part), 'jaw_leg', ...City.files(s.info.houses.kinds), ...PEOPLE_FILES])]));
    const [shape, voyager, kit] = await Promise.all([reading, Voyager.load(), parts]);
    const forge: Forge = {
      uBeat: { value: 0 },
      uWork: { value: 1 },
      uBall: { value: BALL.clone() },
      uGapHalf: { value: new Vector2(75, 600) },
      uRake: { value: new Vector3() },
      uRakeK: { value: 0 },
      uSeamK: { value: 0 },
      uRingK: { value: 0 },
      uSkyLit: { value: new Color() },
      uSunWay: { value: new Vector3(0, 0, -1) },
      uWindows: { value: 1 },
      uLampAt: { value: Array.from({ length: NEAR_LAMPS }, () => new Vector4()) },
      uLampCol: { value: Array.from({ length: NEAR_LAMPS }, () => new Color()) },
      uRingShow: { value: 1 },
      uSunShow: { value: 0 },
      uWhite: { value: 0 },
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
    const sun = new DirectionalLight();
    const sky = new HemisphereLight();
    const rams = ramInstances(shape);
    const ties = tieInstances(shape);
    const stage = new HeliosStage(shape, shared, forge, group, voyager, rams, ties, sun, sky);
    const sets = new Set<SetName>([...shape.info.sets.map((s) => s.set), ...shape.info.meshes.map((m) => m.set), ...shape.info.rings.map((r) => r.set)]);
    for (const set of sets) {
      if (set === 'ram') continue;
      for (const { geometry, falls } of shape.boxes(set)) stage.put(set, thinned(drawn(geometry, boxes, shades.boxes), falls, shared));
      for (const geometry of shape.meshes(set)) stage.put(set, drawn(geometry, meshed, shades.meshed));
    }
    for (const g of [rams, ties]) {
      const m = casts(drawn(g, boxes, shades.boxes));
      m.frustumCulled = false;
      group.add(m);
    }
    for (const l of shape.info.lamps) stage.put(l.set, lamps(shared, forge, shape.floats(l.at), shape.floats(l.look)), false);
    const part = forgeMaterial(shared, forge, 'PART', DoubleSide);
    const partShade = forgeShadow(shared, forge, 'PART');
    stage.city = new City(group, shape, kit, part, partShade);
    stage.crowd = new Crowd(group, kit, shared, forge, shape.info);
    stage.buildTrains();
    const names = [...shape.info.parts.map((p) => p.part), ...shape.info.struts.map(() => 'jaw_leg')];
    for (const name of new Set(names)) {
      const c = new Copies(kit.part(name), part, names.filter((n) => n === name).length, PLACED, partShade);
      stage.placed.set(name, c);
      group.add(casts(c.mesh));
    }
    group.add(ringOfLight(shared, forge), sunItself(shared, forge), steam(shared, forge, shape.info.steam));
    voyager.detail = 'near';
    group.add(voyager.object, sun, sun.target, sky);
    return stage;
  }

  private put(set: SetName, o: Object3D, throws = true) {
    if (throws) casts(o);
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
      const cars = g.instanceCount;
      // The lamps along the rails stand for them in the water.
      m.onBeforeRender = () => void (g.instanceCount = this.shared.uReflect!.value > 0 ? 0 : cars);
      m.onAfterRender = () => void (g.instanceCount = cars);
      this.scenery.group.add(m);
    }
  }

  /** Takes an hour's air; the Voyager, the one thing lit by three's own lights, gets its sky from it. */
  setHour(air: AirSettings, light: ForgeLight) {
    this.air = air;
    this.light = light;
    const f = this.forge as Record<string, IUniform>;
    (f.uSunWay!.value as Vector3).set(...sunVector(air.sun));
    (f.uSkyLit!.value as Color).setRGB(...light.skyLit);
    f.uSeamK!.value = light.seam;
    f.uRingK!.value = light.ring;
    f.uWindows!.value = light.windows;
    this.hang(light.torn);
  }

  /** The pall over the bowl, seen only as the shadow it throws: a roof with one hole, where the ball hangs, until it tears. */
  private hang(torn: number) {
    const way = this.forge.uSunWay!.value as Vector3;
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), way);
    const n = 256;
    const at = new Float32Array(n * 6);
    const p = new Vector3();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const hole = Math.min(8900, 640 + torn * (1500 + 260 * Math.sin(a * 5 + 1) + 170 * Math.sin(a * 11) + 110 * Math.sin(a * 23 + 2) + 60 * Math.sin(a * 47)));
      for (const [k, r] of [hole, 9000].entries()) p.set(Math.cos(a) * r + torn * 300 * (1 - k), Math.sin(a) * r, 0).applyQuaternion(turn).addScaledVector(way, 2700).add(BALL).toArray(at, i * 6 + k * 3);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(at, 3));
    g.setIndex(Array.from({ length: n }, (_, i) => [2 * i, 2 * ((i + 1) % n), 2 * ((i + 1) % n) + 1, 2 * i, 2 * ((i + 1) % n) + 1, 2 * i + 1]).flat());
    this.pall.geometry.dispose();
    this.pall.geometry = g;
  }

  /** Puts the picture at the state. Returns true when the structure moved, so its shadow must be drawn again. */
  update(state: StageState): boolean {
    const f = this.forge as Record<string, IUniform>;
    const s = this.shared as Record<string, IUniform>;
    const { beat } = state;
    this.gaze.look(state.camera);
    f.uBeat!.value = beat;
    f.uWork!.value = state.work;
    this.see(this.gaze.eye);
    this.strike(beat, state.work);
    this.nearLamps(this.gaze.eye, beat, state.work);
    const v = state.voyager;
    const o = this.voyager.object;
    o.position.set(v.x, v.y, v.z);
    o.rotation.set(v.pitch, v.heading, v.bank, 'YXZ');
    this.voyager.apply(v.pose);
    this.lightVoyager(o.position);
    // Until the pall tears nearly all the air is dark, and only the slab between the halves is lit.
    const slab = this.light.seam === 0 && this.light.torn === 0;
    s.uShafts!.value = smooth(20, 120, state.open) * (slab ? -this.light.glow : 1);
    const moved = state.open !== this.open;
    if (moved) this.pull(state.open);
    this.city.cull(this.gaze);
    const after = this.light.sun > 0;
    this.crowd.update(beat, after, this.gaze, (set) => (set === 'lip' ? after : set === 'beat' ? state.open < 60 : true));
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
  private see(eye: Vector3) {
    const f = this.forge as Record<string, IUniform>;
    const s = this.shared as Record<string, IUniform>;
    const air = this.air!;
    const way = BALL.clone().sub(eye);
    const d = way.length();
    way.divideScalar(d);
    const sunWay = f.uSunWay!.value as Vector3;
    const off = eye.clone().sub(BALL);
    const along = off.dot(sunWay);
    const clear = along > 0 ? 1 : smooth(560, 900, off.addScaledVector(sunWay, -along).length());
    // High on the ball, or between its lips, the eye has come out from behind it; farther off the smoke hides the sun again.
    const lit = (1 - smooth(640, 1000, d)) * smooth(-40, 20, along);
    const between = (1 - smooth(60, 110, Math.abs(eye.x))) * (1 - smooth(575, 598, d));
    const eclipse = this.light.seam > 0 ? 1 : 0;
    f.uSunShow!.value = Math.max(this.light.sun, lit);
    f.uWhite!.value = 3 * between * eclipse;
    f.uRingShow!.value = this.light.seam > 0 ? 1 : 0;
    const side = new Vector3().crossVectors(way, new Vector3(0, 1, 0)).normalize();
    (f.uRake!.value as Vector3).copy(BALL).addScaledVector(side, 430).add(new Vector3(0, -560, 0));
    f.uRakeK!.value = this.light.rake * clear;
    (s.uHazeDir!.value as Vector3).copy(eclipse > 0 && lit < 0.5 ? way : sunWay);
    const glow = [0.125, 0.134, 0.146].map((c) => c * (1 + 0.6 * lit + 1.2 * between));
    (s.uGlint!.value as Color).setRGB(1, 0.98, 0.95).multiplyScalar(this.light.seam > 0 ? 0.35 * (1 - clear) : 0);
    if (this.light.seam > 0) (s.uSunCol!.value as Color).setRGB(...air.sun.color).multiplyScalar(1.7 * lit);
    if (eclipse > 0) (s.uHazeSun!.value as Color).setRGB(glow[0]!, glow[1]!, glow[2]!);
    else (s.uHazeSun!.value as Color).setRGB(...air.sun.color).multiplyScalar(this.light.torn > 0 ? this.light.glow : 0);
    const dark = 1 + 0.75 * clear * eclipse;
    (s.uAmb!.value as Color).setRGB(air.ambient[0] * dark, air.ambient[1] * dark, air.ambient[2] * dark);
    const lamp = this.shape.info.lights.reduce((e, l) => e + (DIM.has(l.set) ? 0 : l.watts / ((l.at[0] - eye.x) ** 2 + (l.at[1] - eye.y) ** 2 + (l.at[2] - eye.z) ** 2 + 20)), 0);
    this.adapt = (1 + 0.16 * clear * eclipse - 0.45 * lit * eclipse) / (1 + 0.012 * lamp * this.light.windows);
  }

  /** Every ram falls on the beat and is up again before the next: driven down in half a second, let back up in more. */
  private strike(beat: number, work: number) {
    const { hammers } = this.shape.info;
    const f = beat - Math.floor(beat);
    const down = f > 0.64 ? 1 - ((f - 0.64) / 0.36) ** 2.6 : smooth(0.05, 0.56, f);
    const lift = 46 * (work > 0.5 ? down : 1);
    const at = this.rams.getAttribute('iAt') as InstancedBufferAttribute;
    const size = this.rams.getAttribute('iSize') as InstancedBufferAttribute;
    const rest = this.rams.userData.rest as Float32Array;
    for (let i = 0; i < at.count; i++) {
      const part = i % (at.count / hammers.n);
      const y = rest[i * 3 + 1]!;
      const rod = part === this.rams.userData.rod;
      if (part === this.rams.userData.billet) continue;
      at.setY(i, rod ? y + lift / 2 : y + lift);
      if (rod) size.setZ(i, 80 - lift);
    }
    at.needsUpdate = size.needsUpdate = true;
  }

  private nearLamps(eye: Vector3, beat: number, work: number) {
    const at = this.forge.uLampAt!.value as Vector4[];
    const col = this.forge.uLampCol!.value as Color[];
    const f = beat - Math.floor(beat);
    const blow = this.shape.info.lights.map((l) => {
      const flash = l.set === 'hammers' ? (0.55 + 3.4 * Math.exp(-f * 7)) * work : 1 - 0.25 * work * Math.exp(-f * 7);
      return { l, power: (l.watts / (4 * Math.PI * Math.PI)) * 0.6 * flash, d: (l.at[0] - eye.x) ** 2 + (l.at[1] - eye.y) ** 2 + (l.at[2] - eye.z) ** 2 };
    });
    blow.sort((a, b) => b.l.watts / (b.d + 100) - a.l.watts / (a.d + 100));
    at.forEach((v, i) => {
      const b = blow[i];
      if (!b) return void v.set(0, 0, 0, 0);
      v.set(b.l.at[0], b.l.at[1], b.l.at[2], 1);
      col[i]!.setRGB(...b.l.color).lerp(WHITE, 0.45).multiplyScalar(b.power);
    });
  }

  private lightVoyager(p: Vector3) {
    const f = this.forge as Record<string, IUniform>;
    const rake = f.uRake!.value as Vector3;
    const to = rake.clone().sub(p);
    const day = this.light.sun > 0;
    const off = p.clone().sub(BALL);
    const within = !day && off.length() < 640;
    const lit = within && Math.abs(off.x) > 75 && off.dot(f.uSunWay!.value as Vector3) > -40;
    this.sun.position.copy(p).addScaledVector(day || within ? (f.uSunWay!.value as Vector3) : to.clone().normalize(), 100);
    this.sun.target.position.copy(p);
    const roofed = Math.hypot(p.x, p.z) > 2131 && Math.hypot(p.x, p.z) < 2152 && p.y > 371 && p.y < 400;
    const k = roofed ? 0.22 : Math.min(0.5, (0.45 * f.uRakeK!.value) / Math.max(to.lengthSq(), 4e5) + 0.12);
    if (day) this.sun.color.setRGB(...this.air!.sun.color);
    else if (within) this.sun.color.setRGB(1, 0.97, 0.92);
    else this.sun.color.setRGB(0.93 * k, 0.96 * k, k);
    // A lamp that outshines the ring takes its place.
    let best = this.sun.color.g;
    for (const [i, at] of (this.forge.uLampAt!.value as Vector4[]).entries()) {
      const c = (this.forge.uLampCol!.value as Color[])[i]!;
      const e = at.w > 0 ? c.g / (Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z) ** 2 + 6) : 0;
      if (day || within || e <= best) continue;
      best = e;
      this.sun.color.copy(c).multiplyScalar(Math.min(1, 0.3 / e) * (e / c.g));
      this.sun.position.set(at.x, at.y, at.z);
    }
    this.sun.intensity = day ? 2.2 : within ? (lit ? 6 : 1.5) : Math.PI;
    this.sky.color.copy(this.shared.uAmb!.value as Color).lerp(f.uSkyLit!.value as Color, 0.25);
    this.sky.groundColor.copy(this.shared.uGround!.value as Color);
    this.sky.intensity = Math.PI * (roofed ? 0.7 : 1.6);
  }

  /** The jaws pull: each half goes out by `open`; the housings give way and their arms sink into the rim. */
  private pull(open: number) {
    this.open = open;
    const back = Math.max(JAW, 780 + open + 60) - JAW;
    const by = (set: SetName) => ({ ballW: -open, clawW: -open, ballE: open, clawE: open, armW: -back, armE: back })[set as string] ?? 0;
    for (const [set, all] of this.moving) for (const o of all) o.position.x = by(set);
    for (const c of this.placed.values()) c.clear();
    for (const p of this.shape.info.parts) this.placed.get(p.part)!.add(p.at[0] + by(p.set), p.at[1], p.at[2], ...p.scale, 0, Math.sin(p.yaw / 2), 0, Math.cos(p.yaw / 2), (p.at[2] * 0.37) % 1);
    this.legs(back);
    for (const c of this.placed.values()) c.send();
    this.moving.get('gap')?.forEach((o) => (o.visible = open < 60));
    this.moving.get('beat')?.forEach((o) => (o.userData.gone = open >= 60));
    (this.forge.uGapHalf!.value as Vector2).x = 75 + open;
    placeTies(this.shape, this.ties, open);
  }

  /** Each leg of a housing hangs from its pin and leans to its foot; as the housings give way the pins turn. */
  private legs(back: number) {
    const m = new Matrix4();
    const q = new Quaternion();
    const [a, b, x, y, z] = Array.from({ length: 5 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3];
    for (const s of this.shape.info.struts) {
      a.set(...s.a).setX(s.a[0] + Math.sign(s.a[0]) * back);
      b.set(...s.b);
      const long = x.subVectors(b, a).length();
      x.divideScalar(long);
      z.crossVectors(x, UP).normalize();
      y.crossVectors(z, x);
      q.setFromRotationMatrix(m.makeBasis(x, y, z));
      this.placed.get('jaw_leg')!.add(a.x, a.y, a.z, long / 600, 1, 1, q.x, q.y, q.z, q.w, 0.5);
    }
  }
}

/** Draws only as many of a sector's boxes as are big enough to see from here; they lie the biggest first. */
function thinned(m: Mesh, falls: readonly number[], shared: Shared): Mesh {
  const g = m.geometry as InstancedBufferGeometry;
  const all = g.instanceCount;
  const c = new Vector3();
  m.onBeforeRender = (_r: WebGLRenderer, _s, camera: Camera) => {
    const ball = g.boundingSphere!;
    c.copy(ball.center).applyMatrix4(m.matrixWorld);
    const mirror = shared.uReflect!.value > 0;
    const d = Math.max(0, c.distanceTo(camera.position) - ball.radius);
    const least = (d / (shared.uPxPerRad!.value as number)) * (mirror ? 2.4 : 0.55);
    let n = all;
    FALLS.forEach((size, i) => {
      if (least > size) n = falls[i]!;
    });
    g.instanceCount = n;
  };
  m.onAfterRender = () => {
    g.instanceCount = all;
  };
  return m;
}

const UP = new Vector3(0, 1, 0);

/** The rams of all the hammers, a few boxes each, as one draw. */
function ramInstances(shape: Shape): InstancedBufferGeometry {
  const { hammers } = shape.info;
  const set = shape.info.sets.find((s) => s.set === 'ram')!;
  const at0 = shape.floats(set.at);
  const size0 = shape.floats(set.size);
  const info0 = shape.bytes(set.info);
  const along = new Vector3(...hammers.along);
  const turn = new Quaternion().setFromAxisAngle(UP, hammers.yaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2));
  const at: number[] = [];
  const p = new Vector3();
  for (let h = 0; h < hammers.n; h++)
    for (let i = 0; i < set.n; i++) {
      p.set(...hammers.at).addScaledVector(along, h * hammers.step);
      at.push(p.x + at0[i * 3]!, p.y + at0[i * 3 + 1]!, p.z + at0[i * 3 + 2]!);
    }
  const n = hammers.n * set.n;
  const g = boxInstances(new Float32Array(at), new Float32Array(n * 3).map((_, i) => size0[i % (set.n * 3)]!), new Float32Array(n * 4).map((_, i) => turn.toArray()[i % 4]!), new Uint8Array(n * 2).map((_, i) => info0[i % (set.n * 2)]!));
  const index = (test: (i: number) => boolean) => Array.from({ length: set.n }, (_, i) => i).findIndex(test);
  g.userData = { rest: new Float32Array(at), billet: index((i) => info0[i * 2] === matter('hot')), rod: index((i) => size0[i * 3 + 2]! > 60) };
  return g;
}

const CABLE = 18;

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
