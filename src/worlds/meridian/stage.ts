import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  MathUtils,
  Matrix3,
  Matrix4,
  Mesh,
  type Object3D,
  type PerspectiveCamera,
  Points,
  Quaternion,
  Sphere,
  type Texture,
  Vector3,
  Vector4,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { arrive } from '../../render/arrivals';
import { type AirSettings, sunVector } from '../../render/hours';
import { type Harbour, loadHarbour } from '../../render/harbour';
import { discMaterial, glassMaterial, lampPoints, type Shared, type Stone, stoneMaterial } from '../../render/matter';
import { CASTS, type Scenery } from '../../render/pipeline';
import { shellSea } from '../../voyager/light';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';
import { RIBS, ROUTE_RIB } from './bay';
import { Coast, divisions, headlands } from './coast-picture';
import { Curtain } from './curtain';
import { Bays } from './bays';
import { Lakes } from './lakes';
import { Life } from './life';
import { PeoplePicture } from './people';
import { rowAt } from './ring';
import { shards } from './shards';
import { skyline } from './skyline';
import { anyNear, lensGlass, type Places } from './starglass';
import { bar, wornIron, wornStone } from './worn';

/** What ring.py writes beside the bake: the plan's numbers, the module copies and their atlas tiles. */
interface RingInfo {
  R: number;
  rIn: number;
  half: number;
  cz: number;
  /** Radians from joint to joint. */
  step: number;
  grid: number;
  inset: number;
  instances: { a: number; tile: [number, number] }[];
  /** The leans the two bakes were lit at, degrees: as the ring lies now, and risen. */
  lean: number;
  leanRestart: number;
  /** Toward the sun the bake was lit by, Blender axes (x east, y north, z up). */
  sun: [number, number, number];
  /** The pit the lower ring swings in: half its length east and west, how far it runs south and north of the axle. */
  deep: { x: number; south: number; north: number };
  /** On each row of the lens, where the whole glass ends going east, or null; where M+1200 snapped. */
  lens: { snap: number; tear: (number | null)[] };
}

/** All the picture needs to know of the world at one moment. */
export interface StageState {
  time: number;
  /** Lean of the ring, degrees, crown to the north: 50 now, 10 after the restart. */
  lean: number;
  voyager: { x: number; y: number; z: number; heading: number; pitch: number; bank: number; pose: VoyagerPose };
  /** Each ear's place (in the ring's own frame when `ring`), and how lit it is, 0 to 1. */
  ears: readonly { at: readonly [number, number, number]; ring: boolean; lit: number }[];
  /** How brightly the quay's lamps burn that the people tend, by their number in the harbour's list. */
  lamps?: readonly { id: number; lit: number }[];
  /** Seconds since the leaning glass let its water go, once it has. */
  curtain?: number | undefined;
}

const BASE = `${import.meta.env.BASE_URL}traced/`;
const HARBOUR = `${import.meta.env.BASE_URL}harbour/`;
const DEG = Math.PI / 180;
const nameOf = (o: Mesh) => ((o.material as Material).name || o.name).replace(/\.\d+$/, '');
const ALBEDO: Record<string, [number, number, number]> = {
  concrete: [0.42, 0.4, 0.36],
  stone: [0.38, 0.365, 0.33],
  old: [0.17, 0.16, 0.14],
  metal: [0.05, 0.05, 0.055],
  hollow: [0.07, 0.07, 0.065],
  glow: [1.0, 0.62, 0.25],
};
const LAMP = new Color(9, 4.6, 1.5);
const EAR = new Color(2.2, 4.5, 3.4);
/** Height up the ring at which the rim rises clear of its saddles. */
const RIM_CLEAR = 112;
/** How far the roof beams hang below where they were traced, clear of the tilted blades. */
const ROD_DROP = 1.5;
/** The years still left when the count was made. */
const LIT = 23;
/** The wet quay from end to end, whose top lies 2.3 m over the sea. */
const QUAY = { y: 2.3, over: new Box3(new Vector3(440, 2, -300), new Vector3(1400, 21, -150)), near: 170 };
const MULLIONS = [-1200, -900, -600, -300, 0, 300, 600, 900, 1200];
/** Depth of the sea round the pit, metres. */
const SHALLOWS = 26;
/** The bake's light holds only under the sun it was made by, to within about five degrees. */
const SAME_SUN = Math.cos(5 * DEG);

const rand = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

/** The light traced with the ring risen is `late`: nobody sees it before the restart. */
const lightmap = (name: string, late = false): Texture => arrive(BASE + name, { anisotropy: 8, late }).texture;

/** The harbour owns the bay, x 440 to 1,390 north of the axle; the ring's saddles stand outside it. */
const HARBOUR_SPAN = (x: number, z: number) => x > 430 && x < 1400 && z < -60;

/** Keeps the triangles whose middle lies outside `drop`. */
function without(geo: BufferGeometry, drop: (x: number, z: number) => boolean): BufferGeometry {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  const pos = flat.getAttribute('position');
  const keep: number[] = [];
  for (let t = 0; t < pos.count; t += 3) {
    const c = [0, 2].map((k) => (pos.getComponent(t, k) + pos.getComponent(t + 1, k) + pos.getComponent(t + 2, k)) / 3);
    if (!drop(c[0]!, c[1]!)) keep.push(t, t + 1, t + 2);
  }
  const out = new BufferGeometry();
  for (const [name, attr] of Object.entries(flat.attributes)) {
    const a = new Float32Array(keep.length * attr.itemSize);
    keep.forEach((v, i) => {
      for (let k = 0; k < attr.itemSize; k++) a[i * attr.itemSize + k] = attr.getComponent(v, k);
    });
    out.setAttribute(name, new Float32BufferAttribute(a, attr.itemSize));
  }
  return out;
}

const casts = (o: Object3D) => {
  o.layers.enable(CASTS);
  return o;
};

/** A blade snapped short: unit length along x, its far end a jagged line. Its UVs run like a whole blade's. */
export function brokenBlade(): BufferGeometry {
  const r = rand(31);
  const geo = new BoxGeometry(1, 32, 0.4, 1, 12, 1);
  const pos = geo.getAttribute('position');
  const jag = Array.from({ length: 13 }, (_, k) => (k % 2 ? 0.04 + r() * 0.12 : r() * 0.04));
  for (let i = 0; i < pos.count; i++) if (pos.getX(i) > 0.49) pos.setX(i, 0.5 - jag[Math.round((pos.getY(i) / 32 + 0.5) * 12)]!);
  return geo;
}

/**
 * The lens in the ring's own frame (lens plane z = 0): blades 28.8 m deep in a 1.6 m frame, in bays between mullions
 * every 300 m. On the rows the tear crosses, the glass ends broken at its own length and nothing stands to the east
 * but bare mullions; a few of the broken blades hang from their last shoe, and M+1200 is snapped.
 */
function lens(info: RingInfo, glass: Material, metal: Material): Group {
  const r = rand(11);
  const clipR = info.rIn - 3;
  const { snap, tear } = info.lens;
  const halfW = (x: number) => (x === 0 ? 7 : 3);
  const whole: { matrix: Matrix4; slat: [number, number, number] }[] = [];
  const broken: typeof whole = [];
  const shoe: [number, number][] = [];
  const X = new Vector3(1, 0, 0);
  const Z = new Vector3(0, 0, 1);
  const blade = (hinge: number, y: number, len: number, ang: number, droop: number) =>
    new Matrix4()
      .makeTranslation(hinge, y, 0)
      .multiply(new Matrix4().makeRotationAxis(Z, -droop))
      .multiply(new Matrix4().compose(new Vector3(len / 2, 0, 0), new Quaternion().setFromAxisAngle(X, ang), new Vector3(len, 1, 1)));
  tear.forEach((end, k) => {
    const y = rowAt(k + 2);
    const w = Math.sqrt(Math.max(clipR * clipR - (y - info.cz) ** 2, 0));
    const posts = MULLIONS.filter((m) => Math.abs(m) < w - 10 && !(m === 1200 && y > snap));
    const from = [-w, ...posts.map((m) => m + halfW(m))];
    const to = [...posts.map((m) => m - halfW(m)), w];
    from.forEach((a, i) => {
      const b = to[i]!;
      if (b - a < 30) return;
      const ang = (r() - 0.5) * 0.16;
      const seed = r();
      if (end === null || b <= end) {
        whole.push({ matrix: blade(a, y, b - a, ang, 0), slat: [ang, seed, b - a] });
        shoe.push([a + 2, y], [b - 2, y]);
      } else if (end - a > 24) {
        broken.push({ matrix: blade(a, y, end - a, ang, r() < 0.14 ? 0.35 + r() * 0.9 : 0), slat: [ang, seed, end - a] });
        shoe.push([a + 2, y]);
      }
    });
  });
  const blades = (geo: BufferGeometry, list: typeof whole) => {
    const mesh = new InstancedMesh(geo, glass, list.length);
    list.forEach((b, i) => mesh.setMatrixAt(i, b.matrix));
    geo.setAttribute('aSlat', new InstancedBufferAttribute(new Float32Array(list.flatMap((b) => b.slat)), 3));
    mesh.renderOrder = 5;
    return casts(mesh);
  };

  const block = (x: number, y: number, z: number, w: number, h: number, d: number) => new Matrix4().makeScale(w, h, d).setPosition(x, y, z);
  const bars = (list: Matrix4[]) => {
    const mesh = new InstancedMesh(bar(), metal, list.length);
    list.forEach((b, i) => mesh.setMatrixAt(i, b));
    return mesh;
  };
  // A mullion is two broad plates and the web that holds them apart.
  const mullions = MULLIONS.flatMap((x) => {
    const h = Math.sqrt(info.rIn * info.rIn - x * x);
    const [y0, y1] = [Math.max(-60, info.cz - h), x === 1200 ? snap : info.cz + h];
    const [w, d, plate] = [halfW(x) * 2, x === 0 ? 10 : 6, x === 0 ? 1.6 : 1.1];
    const put = (z: number, wide: number, deep: number) => block(x, (y0 + y1) / 2, z, wide, y1 - y0, deep);
    return [put((d - plate) / 2, w, plate), put((plate - d) / 2, w, plate), put(0, w * 0.62, d - 2 * plate)];
  });
  // A shoe is two jaws on the blade's end, a gap between them, and the thin broad wedge that draws them shut.
  const shoes = shoe.flatMap(([x, y]) => [block(x, y, 1.6, 4, 5, 2.7), block(x, y, -1.6, 4, 5, 2.7), block(x, y, 0, 3.2, 3.6, 1), block(x, y + 0.7 * Math.sin(x * 7 + y), 0.35, 2.3, 0.3, 6.8)]);
  const group = new Group().add(blades(new BoxGeometry(1, 32, 0.4), whole), blades(brokenBlade(), broken), casts(bars(mullions)), bars(shoes));
  for (const o of group.children) o.frustumCulled = false;
  group.name = 'lens';
  return group;
}

/**
 * The rim lamps: round glass 4 m across in a 5.2 m frame, every 14 m along the rim's north face, 10 m in from the
 * outer edge, one for each year that was left. The count began at the west foot and ran over the crown; the last
 * 23, over the east foot, are lit. In the ring's own frame.
 */
function rimLamps(info: RingInfo, shared: Shared, metal: Material): Group {
  const r = info.R - 10;
  const zFace = -info.half;
  const aE = Math.asin((RIM_CLEAR - info.cz) / r);
  const aW = Math.PI - aE;
  const at: number[] = [];
  for (let a = aW; a > aE; a -= 14 / r) at.push(a);
  const frameGeo = new CylinderGeometry(2.6, 2.6, 1.4, 16, 1, true).rotateX(Math.PI / 2);
  const frames = new InstancedMesh(frameGeo, metal, at.length);
  const glass = new InstancedMesh(new CircleGeometry(2.0, 16).rotateY(Math.PI), discMaterial(shared, LAMP), at.length);
  const lit = new Float32Array(at.length * 3);
  const m = new Matrix4();
  const q = new Quaternion();
  const glow: number[] = [];
  at.forEach((a, i) => {
    const x = r * Math.cos(a);
    const y = info.cz + r * Math.sin(a);
    q.setFromAxisAngle(new Vector3(0, 0, 1), a);
    m.compose(new Vector3(x, y, zFace - 0.2), q, new Vector3(1, 1, 1));
    frames.setMatrixAt(i, m);
    m.compose(new Vector3(x, y, zFace - 0.6), q, new Vector3(1, 1, 1));
    glass.setMatrixAt(i, m);
    const on = i >= at.length - LIT ? 1 : 0;
    lit[i * 3] = on;
    if (on) glow.push(x, y, zFace - 3);
  });
  glass.geometry.setAttribute('aSlat', new InstancedBufferAttribute(lit, 3));
  const halo = lampPoints(shared, glow, 7, LAMP);
  for (const o of [frames, glass]) o.frustumCulled = false;
  frames.name = 'rim-lamp-frames';
  const lamps = new Group().add(frames, glass, halo);
  lamps.name = 'rim-lamps';
  return lamps;
}

/** Metres down the fairway by which its last light burns and the ring takes it up. */
const RING_CATCHES = 2500;

/**
 * World I as a picture: the traced ring and its cradles, the glass, the lamps and the Voyager. It reads
 * the bake's own files (ring.json, three GLBs, five lightmaps), so a new bake drops in unchanged. It decides nothing:
 * `update` puts the ring at the lean and the Voyager where the state says.
 */
export class MeridianStage {
  readonly scenery: Scenery;
  private ears: Points;
  private readonly earPos = new Float32BufferAttribute(new Float32Array(24), 3);
  private readonly earLit = new Float32BufferAttribute(new Float32Array(8), 1);
  private readonly earTmp = new Vector3();
  private readonly curtain: Curtain;
  private readonly life: Life;
  private readonly divisions: ReturnType<typeof divisions>;
  private readonly skyline: ReturnType<typeof skyline>;
  private readonly mirrorHooks: ((on: boolean) => void)[] = [];
  private flare = 0;
  private lean = NaN;

  private constructor(
    group: Group,
    shell: Object3D[],
    readonly voyager: Voyager,
    /** Those who live along the harbour; give it their state and the eye each frame. */
    readonly people: PeoplePicture,
    private readonly ring: Group,
    private readonly ringInv: Matrix3,
    private readonly glow: { value: number },
    private readonly shared: Shared,
    private readonly harbour: Harbour,
    private readonly bake: { sun: Vector3; lean: number; risen: number },
    readonly places: Places,
    private readonly lakes: Lakes,
    readonly bays: Bays,
    private readonly coast: Coast,
    deep: RingInfo['deep'],
  ) {
    this.ears = lampPoints(shared, [], 3, EAR);
    this.ears.geometry.setAttribute('position', this.earPos);
    this.ears.geometry.setAttribute('lit', this.earLit);
    this.ears.geometry.setDrawRange(0, 0);
    group.add((this.curtain = new Curtain(shared)).object);
    this.life = new Life(shared);
    this.divisions = divisions(shared);
    this.skyline = skyline(shared);
    ring.add(this.divisions.ticks);
    group.add(this.ears, this.life.group, coast.group, headlands(shared), this.skyline.group);
    const rimFrames = ring.getObjectByName('rim-lamp-frames');
    this.scenery = {
      group,
      // The quay can show the ring in both the sea and the wet paving in the same frame.
      shell,
      bounds: new Sphere(new Vector3(0, 600, -400), 2300),
      basin: [deep.x - (deep.south + deep.north) / 2, (deep.south + deep.north) / 2, (deep.south - deep.north) / 2, SHALLOWS],
      floor: QUAY,
      shore: coast.shore,
      mirrors: (on) => {
        coast.mirrored(on);
        harbour.mirrored(on);
        lakes.mirrored(on);
        voyager.mirrored(on);
        if (rimFrames) rimFrames.visible = !on;
        for (const fn of this.mirrorHooks) fn(on);
      },
      // Among the fallen panes the sea lies nearly still.
      calm: { x: 700, z: -780, half: [620, 320], share: 0.72 },
      meet: (eye) => {
        this.lakes.group.visible = this.bays.group.visible = anyNear(eye, this.places);
      },
    };
  }

  /** Registers an extra callback when entering or leaving a water/floor mirror pass. */
  onMirror(fn: (on: boolean) => void): void {
    this.mirrorHooks.push(fn);
  }

  /** Loads the bake, the harbour and the Voyager, and builds the set. */
  static async load(shared: Shared): Promise<MeridianStage> {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const [moduleGltf, feetGltf, crownGltf, harbour, info, lmRing, lmRing10, lmFeet, lmFeet10, lmCrown, voyager, coast] = await Promise.all([
      loader.loadAsync(BASE + 'module.glb'),
      loader.loadAsync(BASE + 'feet.glb'),
      loader.loadAsync(BASE + 'crown.glb'),
      loadHarbour(HARBOUR, shared, RIBS[ROUTE_RIB]!),
      fetch(BASE + 'ring.json').then((r) => r.json() as Promise<RingInfo>),
      lightmap('lm-ring.webp'),
      lightmap('lm-ring-10.webp', true),
      lightmap('lm-feet.webp'),
      lightmap('lm-feet-10.webp', true),
      lightmap('lm-crown.webp'),
      Voyager.load(shared),
      Coast.load(shared),
    ]);
    const look = (name: string, bake: NonNullable<Stone['bake']>) =>
      stoneMaterial(shared, { albedo: ALBEDO[name] ?? ALBEDO.stone!, sheen: name === 'metal' ? 0.25 : 0, emit: name === 'glow' ? [2.2, 1.4, 0.55] : undefined, grain: name === 'metal' ? 0 : 0.8, bake });
    const group = new Group();
    const ring = new Group();
    const ringInv = new Matrix3();
    const places: Places = { uRingInv: { value: ringInv }, uStill: { value: 1 } };
    (shared.uRoof!.value as Vector4).setZ(info.cz).setW(info.rIn);
    const glow = { value: 2.2 };

    const tiled = { grid: info.grid, inset: info.inset, centre: info.cz, radius: info.R - 45, joint: info.step * (info.R - 45), lean: info.lean * DEG };

    // The ring rides one parent, turned about the axle at sea level: its modules, lens and lamps lean together.
    const matrices = info.instances.map((inst) => new Matrix4().makeTranslation(0, info.cz, 0).multiply(new Matrix4().makeRotationZ(inst.a)));
    const tiles = new Float32Array(info.instances.flatMap((inst) => inst.tile));
    moduleGltf.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const geo = o.geometry as BufferGeometry;
      geo.setAttribute('aTile', new InstancedBufferAttribute(tiles, 2));
      const name = nameOf(o);
      const plain = look(name, { map: lmRing, risen: lmRing10, tiled });
      const mesh = new InstancedMesh(geo, name === 'concrete' ? wornStone(plain, places, harbour.grain) : plain, matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.frustumCulled = false;
      ring.add(casts(mesh));
    });
    const blackMetal = () => stoneMaterial(shared, { albedo: [0.035, 0.035, 0.04], sheen: 0.15 });
    const lakes = new Lakes(shared, places, harbour.grain);
    const bays = new Bays(shared, places, voyager, harbour.grain);
    const glass = lens(info, lensGlass(glassMaterial(shared, info.cz, info.rIn, ringInv, glow), places), wornIron(blackMetal(), places, harbour.grain));
    const [whole, broken, mullions] = glass.children as [Object3D, Object3D, Object3D];
    const shell = [...ring.children, whole, broken, mullions, feetGltf.scene, crownGltf.scene, ...harbour.great, ...lakes.great];
    lakes.group.visible = bays.group.visible = false;  // until `meet` finds the eye near them
    ring.add(glass, rimLamps(info, shared, blackMetal()), lakes.group, bays.group);
    crownGltf.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.material = look(nameOf(o), { map: lmCrown, risen: lmCrown });
      casts(o);
    });
    ring.add(crownGltf.scene);
    group.add(ring);

    feetGltf.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.material = look(nameOf(o), { map: lmFeet, risen: lmFeet10 });
      o.material.side = DoubleSide;
      o.updateWorldMatrix(true, false);
      o.geometry = without((o.geometry as BufferGeometry).clone().applyMatrix4(o.matrixWorld), HARBOUR_SPAN).applyMatrix4(o.matrixWorld.clone().invert());
      casts(o);
    });
    group.add(feetGltf.scene);
    harbour.rods.traverse(casts);
    // The roof beams lie along the lens and rise with it out of the clamps that held them.
    harbour.rods.rotation.x = info.lean * DEG;
    harbour.rods.position.z = -ROD_DROP;
    ring.add(harbour.rods);
    group.add(harbour.group, shards(shared, places));

    const people = new PeoplePicture(shared, harbour.lamps, 32);
    const sea = shellSea(shared);
    shell.push(sea);
    group.add(voyager.object, people.group, sea);
    return new MeridianStage(group, shell, voyager, people, ring, ringInv, glow, shared, harbour, { sun: new Vector3(info.sun[0], info.sun[2], -info.sun[1]).normalize(), lean: info.lean, risen: info.leanRestart }, places, lakes, bays, coast, info.deep);
  }

  setHour(air: AirSettings) {
    this.glow.value = 2.2 * (air.sun.hidden ? 0.6 : 1);
    const sameSun = !air.sun.hidden && this.bake.sun.dot(new Vector3(...sunVector(air.sun))) > SAME_SUN;
    this.shared.uBaked!.value = sameSun ? 1 : 0;
    this.harbour.setHour(air, sameSun);
  }

  /** After that, for the eye that is to see it: who is drawn how finely depends on how near they are. */
  seenFrom(camera: PerspectiveCamera, people: Parameters<PeoplePicture['update']>[0]): void {
    this.voyager.detail = camera.position.distanceTo(this.voyager.object.position) < 100 ? 'near' : 'far';
    this.harbour.seenFrom(camera.position);
    this.coast.seenFrom(camera);
    this.people.update(people, camera);
  }

  /** The lights catch one after another down the fairway, `metres` of it so far, and last of all the ring's divisions. */
  kindle(metres: number): void {
    this.coast.kindle(metres);
    this.flare = Math.exp(-(((metres - RING_CATCHES) / 420) ** 2));
    this.divisions.kindle(this.shared.uRise!.value as number, this.flare);
  }

  /** Puts the picture at the state. Returns true when the structure moved, so its shadow must be drawn again. */
  update(state: StageState): boolean {
    const v = state.voyager;
    const o = this.voyager.object;
    o.position.set(v.x, v.y, v.z);
    o.rotation.set(v.pitch, v.heading, v.bank, 'YXZ');
    this.voyager.apply(v.pose);
    this.life.update(state.time);
    this.harbour.setTime(state.time, state.lamps);
    this.scenery.floor = this.lakes.floorUnder(o.position) ?? QUAY;
    const moved = state.lean !== this.lean;
    if (moved) {
      this.lean = state.lean;
      this.ring.rotation.x = -state.lean * DEG;
      this.ring.updateMatrixWorld(true);
      const rise = Math.min(Math.max((this.bake.lean - state.lean) / (this.bake.lean - this.bake.risen), 0), 1);
      this.shared.uRise!.value = rise;
      this.harbour.setRisen(rise);
      this.divisions.kindle(rise, this.flare);
      this.skyline.kindle(rise);
      this.life.wake(rise);
      // As the ring stands up its panes come true and the lens is one sheet again.
      this.places.uStill.value = MathUtils.smoothstep(state.lean, this.bake.lean - 6, this.bake.lean - 2);
      this.ringInv.setFromMatrix4(this.ring.matrixWorld).transpose();
      (this.shared.uRoof!.value as Vector4).setX(Math.sin(state.lean * DEG)).setY(Math.cos(state.lean * DEG));
    }
    this.curtain.update(state.lean, state.curtain);
    o.updateMatrixWorld(true);
    this.bays.meet(this.voyager, this.ring.matrixWorld);
    const n = Math.min(state.ears.length, this.earLit.count);
    const p = this.earTmp;
    for (let i = 0; i < n; i++) {
      const ear = state.ears[i]!;
      p.set(ear.at[0], ear.at[1], ear.at[2]);
      if (ear.ring) p.applyMatrix4(this.ring.matrixWorld);
      this.earPos.setXYZ(i, p.x, p.y, p.z);
      this.earLit.setX(i, ear.lit);
    }
    this.ears.geometry.setDrawRange(0, n);
    if (n > 0) {
      this.earPos.needsUpdate = true;
      this.earLit.needsUpdate = true;
    }
    return moved;
  }
}
