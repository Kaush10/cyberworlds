import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  ClampToEdgeWrapping,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearMipmapLinearFilter,
  type Material,
  Matrix3,
  Matrix4,
  Mesh,
  type Object3D,
  Points,
  Quaternion,
  Sphere,
  type Texture,
  TextureLoader,
  Vector3,
  Vector4,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { type AirSettings, sunVector } from '../../render/hours';
import { type Lamp, LampField } from '../../render/lamplight';
import { discMaterial, glassMaterial, lampPoints, type Shared, stoneMaterial } from '../../render/matter';
import { CASTS, type Scenery } from '../../render/pipeline';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';
import { PeoplePicture } from './people';

/** What ring.py writes beside the bake: the plan's numbers, the module copies and their atlas tiles, marks on the feet. */
interface RingInfo {
  R: number;
  rIn: number;
  half: number;
  cz: number;
  grid: number;
  inset: number;
  instances: { a: number; tile: [number, number] }[];
  /** Lean the bake was lit at, degrees. */
  lean: number;
  /** Toward the sun the bake was lit by, Blender axes (x east, y north, z up). */
  sun: [number, number, number];
  /** The pit the lower ring swings in: half its length east and west, how far it runs south and north of the axle. */
  deep: { x: number; south: number; north: number };
  /** The lens's rows up its own plane; on each, where the whole glass ends going east, or null; where M+1200 snapped. */
  lens: { row0: number; row: number; snap: number; tear: (number | null)[] };
  markers: { lamp?: number[][] };
}

/** All the picture needs to know of the world at one moment. */
export interface StageState {
  time: number;
  /** Lean of the ring, degrees, crown to the north: 50 now, 10 after the restart. */
  lean: number;
  voyager: { x: number; y: number; z: number; heading: number; pitch: number; bank: number; pose: VoyagerPose };
  /** Each ear's place (in the ring's own frame when `ring`), and how lit it is, 0 to 1. */
  ears: readonly { at: readonly [number, number, number]; ring: boolean; lit: number }[];
}

const BASE = `${import.meta.env.BASE_URL}traced/`;
const MASS = `${import.meta.env.BASE_URL}meridian/`;
const DEG = Math.PI / 180;
const nameOf = (o: Mesh) => ((o.material as Material).name || o.name).replace(/\.\d+$/, '');
/** The harbour's matter by name: albedo and sheen. Pale ribs, dark hollows, black iron, wet paving. */
const HARBOUR: Record<string, readonly [[number, number, number], number, [number, number, number]?]> = {
  wall: [[0.42, 0.4, 0.36], 0],
  paving: [[0.26, 0.23, 0.19], 0.1],
  seat: [[0.3, 0.28, 0.24], 0.1],
  craft: [[0.12, 0.11, 0.1], 0.2],
  hollow: [[0.07, 0.07, 0.066], 0],
  iron: [[0.045, 0.04, 0.035], 0.2],
  leaf: [[0.05, 0.04, 0.032], 0.1],
  dark: [[0.004, 0.004, 0.004], 0],
  slit: [[0, 0, 0], 0, [6, 3, 1]],
};
const STONE = new Set(['wall', 'paving', 'seat', 'craft', 'hollow']);
const ALBEDO: Record<string, [number, number, number]> = {
  concrete: [0.42, 0.4, 0.36],
  stone: [0.38, 0.365, 0.33],
  metal: [0.05, 0.05, 0.055],
  hollow: [0.07, 0.07, 0.065],
  glow: [1.0, 0.62, 0.25],
};
const LAMP = new Color(9, 4.6, 1.5);
const LEDGE = new Color(75, 40, 13);
const EAR = new Color(2.2, 4.5, 3.4);
/** What one of the harbour's lamps throws on the stone a metre off. */
const LAMP_LIGHT = new Color(5.2, 2.9, 1.05);
/** Height up the ring at which the rim rises clear of its saddles. */
const RIM_CLEAR = 112;
/** The years still left when the count was made. */
const LIT = 23;
const MULLIONS = [-1200, -900, -600, -300, 0, 300, 600, 900, 1200];
/** Depth of the sea round the pit, metres. */
const SHALLOWS = 26;
/** The bake's light holds only under the sun it was made by, to within about five degrees, and near its own lean:
 * it gives way to the live light over this many degrees. */
const SAME_SUN = Math.cos(5 * DEG);
const SAME_LEAN = 4;

const rand = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

function loadLightmap(name: string): Promise<Texture> {
  return new TextureLoader().loadAsync(BASE + name).then((t) => {
    t.flipY = false;
    t.wrapS = t.wrapT = ClampToEdgeWrapping;
    t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  });
}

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
function brokenBlade(): BufferGeometry {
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
  const { row0, row, snap, tear } = info.lens;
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
    const y = row0 + row * k;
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

  const m = new Matrix4();
  const mullions = new InstancedMesh(new BoxGeometry(1, 1, 1), metal, MULLIONS.length);
  MULLIONS.forEach((x, i) => {
    const h = Math.sqrt(info.rIn * info.rIn - x * x);
    const y0 = Math.max(-60, info.cz - h);
    const y1 = x === 1200 ? snap : info.cz + h;
    m.compose(new Vector3(x, (y0 + y1) / 2, 0), new Quaternion(), new Vector3(halfW(x) * 2, y1 - y0, x === 0 ? 10 : 6));
    mullions.setMatrixAt(i, m);
  });
  const shoes = new InstancedMesh(new BoxGeometry(4, 5, 6), metal, shoe.length);
  shoe.forEach(([x, y], i) => shoes.setMatrixAt(i, m.makeTranslation(x, y, 0)));
  const group = new Group().add(blades(new BoxGeometry(1, 32, 0.4), whole), blades(brokenBlade(), broken), casts(mullions), shoes);
  for (const o of group.children) o.frustumCulled = false;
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
  const frameGeo = new CylinderGeometry(2.6, 2.6, 1.4, 24, 1, true).rotateX(Math.PI / 2);
  const frames = new InstancedMesh(frameGeo, metal, at.length);
  const glass = new InstancedMesh(new CircleGeometry(2.0, 20).rotateY(Math.PI), discMaterial(shared, LAMP), at.length);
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
  return new Group().add(frames, glass, halo);
}

/**
 * World I as a picture: the traced ring and its cradles, the glass, the lamps and the Voyager. It reads
 * the bake's own files (ring.json, three GLBs, three lightmaps), so a new bake drops in unchanged. It decides nothing:
 * `update` puts the ring at the lean and the Voyager where the state says.
 */
export class MeridianStage {
  readonly scenery: Scenery;
  private ears: Points;
  private lean = NaN;
  private sameSun = false;

  private constructor(
    group: Group,
    /** The lamp posts on the quay, for those who walk there to go round. */
    readonly posts: readonly { x: number; z: number }[],
    readonly voyager: Voyager,
    /** Those who live along the harbour; give it their state and the eye each frame. */
    readonly people: PeoplePicture,
    private readonly ring: Group,
    private readonly ringInv: Matrix3,
    private readonly glow: { value: number },
    private readonly sun: DirectionalLight,
    private readonly sky: HemisphereLight,
    private readonly shared: Shared,
    private readonly bake: { sun: Vector3; lean: number },
    deep: RingInfo['deep'],
  ) {
    this.ears = lampPoints(shared, [], 3, EAR);
    group.add(this.ears);
    this.scenery = {
      group,
      bounds: new Sphere(new Vector3(0, 600, -400), 2300),
      basin: [deep.x - (deep.south + deep.north) / 2, (deep.south + deep.north) / 2, (deep.south - deep.north) / 2, SHALLOWS],
    };
  }

  /** Loads the bake, the harbour and the Voyager, and builds the set. */
  static async load(shared: Shared): Promise<MeridianStage> {
    const loader = new GLTFLoader();
    const [moduleGltf, feetGltf, crownGltf, massGltf, mass, info, lmRing, lmFeet, lmCrown, voyager] = await Promise.all([
      loader.loadAsync(BASE + 'module.glb'),
      loader.loadAsync(BASE + 'feet.glb'),
      loader.loadAsync(BASE + 'crown.glb'),
      loader.loadAsync(MASS + 'mass.glb'),
      fetch(MASS + 'mass.json').then((r) => r.json() as Promise<{ lamps: number[][] }>),
      fetch(BASE + 'ring.json').then((r) => r.json() as Promise<RingInfo>),
      loadLightmap('lm-ring.webp'),
      loadLightmap('lm-feet.webp'),
      loadLightmap('lm-crown.webp'),
      Voyager.load(),
    ]);
    const look = (name: string, map: Texture, tiled?: { grid: number; inset: number }): Material =>
      stoneMaterial(shared, { albedo: ALBEDO[name] ?? ALBEDO.stone!, sheen: name === 'metal' ? 0.25 : 0, emit: name === 'glow' ? [2.2, 1.4, 0.55] : undefined, grain: name === 'metal' ? 0 : 0.8, bake: { map, tiled } });
    const group = new Group();
    const ring = new Group();
    const ringInv = new Matrix3();
    (shared.uRoof!.value as Vector4).setZ(info.cz).setW(info.rIn);
    const glow = { value: 2.2 };

    // The ring rides one parent, turned about the axle at sea level: its modules, lens and lamps lean together.
    const matrices = info.instances.map((inst) => new Matrix4().makeTranslation(0, info.cz, 0).multiply(new Matrix4().makeRotationZ(inst.a)));
    const tiles = new Float32Array(info.instances.flatMap((inst) => inst.tile));
    moduleGltf.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const geo = o.geometry as BufferGeometry;
      geo.setAttribute('aTile', new InstancedBufferAttribute(tiles, 2));
      const mesh = new InstancedMesh(geo, look(nameOf(o), lmRing, { grid: info.grid, inset: info.inset }), matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.frustumCulled = false;
      ring.add(casts(mesh));
    });
    const blackMetal = stoneMaterial(shared, { albedo: [0.035, 0.035, 0.04], sheen: 0.15 });
    ring.add(lens(info, glassMaterial(shared, info.cz, info.rIn, ringInv, glow), blackMetal), rimLamps(info, shared, blackMetal));
    crownGltf.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.material = look(nameOf(o), lmCrown);
      casts(o);
    });
    ring.add(crownGltf.scene);
    group.add(ring);

    feetGltf.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.material = look(nameOf(o), lmFeet);
      o.material.side = DoubleSide;
      o.updateWorldMatrix(true, false);
      o.geometry = without((o.geometry as BufferGeometry).clone().applyMatrix4(o.matrixWorld), HARBOUR_SPAN).applyMatrix4(o.matrixWorld.clone().invert());
      casts(o);
    });
    group.add(feetGltf.scene);
    const lamps = new LampField(mass.lamps.filter((l) => l[4]).map(([x, y, z]): Lamp => ({ at: new Vector3(x, y, z), color: LAMP_LIGHT, lit: 1, reach: 13 })));
    massGltf.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const name = nameOf(o);
      const [albedo, sheen, emit] = HARBOUR[name] ?? HARBOUR.wall!;
      o.material = stoneMaterial(shared, { albedo, sheen, emit, grain: STONE.has(name) ? 1 : 0, wet: name === 'paving', lamps });
      o.material.side = DoubleSide;
      casts(o);
    });
    group.add(massGltf.scene);
    const footLamps = (info.markers.lamp ?? []).map(([x, y, z]) => [x!, z!, -y!] as const).filter(([x, , z]) => !HARBOUR_SPAN(x, z));
    group.add(lampPoints(shared, footLamps.flat(), 1.6, LEDGE));
    group.add(lampPoints(shared, mass.lamps.flatMap(([x, y, z]) => [x!, y!, z!]), 0.8, LEDGE, mass.lamps.map((l) => l[4]!)));

    const people = new PeoplePicture(shared, lamps, 32);
    voyager.detail = 'near';
    const sun = new DirectionalLight();
    const sky = new HemisphereLight();
    group.add(voyager.object, people.group, sun, sun.target, sky);
    const posts = mass.lamps.filter((l) => l[1]! < 6).map((l) => ({ x: l[0]!, z: l[2]! }));
    return new MeridianStage(group, posts, voyager, people, ring, ringInv, glow, sun, sky, shared, { sun: new Vector3(info.sun[0], info.sun[2], -info.sun[1]).normalize(), lean: info.lean }, info.deep);
  }

  /** Lights the Voyager, the one thing lit live by three's own lights, from the hour's sun and sky. */
  setHour(air: AirSettings) {
    this.sun.color.setRGB(...air.sun.color);
    this.sky.color.setRGB(...air.ambient);
    this.sky.groundColor.setRGB(...air.ground);
    this.glow.value = 2.2 * (air.sun.hidden ? 0.6 : 1);
    this.sameSun = !air.sun.hidden && this.bake.sun.dot(new Vector3(...sunVector(air.sun))) > SAME_SUN;
  }

  /** Puts the picture at the state. Returns true when the structure moved, so its shadow must be drawn again. */
  update(state: StageState): boolean {
    const v = state.voyager;
    const o = this.voyager.object;
    o.position.set(v.x, v.y, v.z);
    o.rotation.set(v.pitch, v.heading, v.bank, 'YXZ');
    this.voyager.apply(v.pose);
    this.sun.target.position.copy(o.position);
    this.sun.position.copy(this.shared.uSunDir!.value as Vector3).multiplyScalar(100).add(o.position);
    const moved = state.lean !== this.lean;
    if (moved) {
      this.lean = state.lean;
      this.ring.rotation.x = -state.lean * DEG;
      this.ring.updateMatrixWorld(true);
      this.ringInv.setFromMatrix4(this.ring.matrixWorld).transpose();
      (this.shared.uRoof!.value as Vector4).setX(Math.sin(state.lean * DEG)).setY(Math.cos(state.lean * DEG));
    }
    this.shared.uBaked!.value = this.sameSun ? Math.max(0, 1 - Math.abs(state.lean - this.bake.lean) / SAME_LEAN) : 0;
    const at: number[] = [];
    const lit: number[] = [];
    const p = new Vector3();
    for (const ear of state.ears) {
      p.set(...ear.at);
      if (ear.ring) p.applyMatrix4(this.ring.matrixWorld);
      at.push(p.x, p.y, p.z);
      lit.push(ear.lit);
    }
    this.ears.geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
    this.ears.geometry.setAttribute('lit', new Float32BufferAttribute(lit, 1));
    return moved;
  }
}
