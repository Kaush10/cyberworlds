import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  ClampToEdgeWrapping,
  Color,
  CylinderGeometry,
  DirectionalLight,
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
import { bakedMaterial, discMaterial, glassMaterial, lampPoints, liveMaterial, type Shared } from '../../render/matter';
import { CASTS, type Scenery } from '../../render/pipeline';
import { Voyager } from '../../voyager/model';
import type { VoyagerPose } from '../../voyager/pose';

/** What ring.py writes beside the bake: the plan's numbers, the module copies and their atlas tiles, marks on the feet. */
interface RingInfo {
  R: number;
  rIn: number;
  half: number;
  cz: number;
  grid: number;
  inset: number;
  instances: { a: number; tile: [number, number] }[];
  foot: { h: number };
  /** Toward the sun the bake was lit by, Blender axes (x east, y north, z up). */
  sun: [number, number, number];
  /** The cradle's height and width at the sea along |x|, every 10 m. */
  cradle: { x: number[]; h: number[]; w: number[] };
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
  paving: [[0.2, 0.19, 0.17], 0.6],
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
  concrete: [0.5, 0.48, 0.44],
  stone: [0.46, 0.45, 0.41],
  metal: [0.05, 0.05, 0.055],
  glow: [1.0, 0.62, 0.25],
};
const LAMP = new Color(9, 4.6, 1.5);
const LEDGE = new Color(48, 25, 8);
const EAR = new Color(2.2, 4.5, 3.4);
/** The years still left when the count was made. */
const LIT = 23;
/**
 * The tear in the leaning lens, in the ring's own plane (x, and s up the plane from the axle): a long gash from the
 * east rim, s 600 to 1,420, narrowing to a ragged point in the west. On a row at s the whole glass ends, going east,
 * at the returned x, give or take 120; null where the row is whole.
 */
function tearAt(s: number, jag: number): number | null {
  if (s <= 600 || s >= 1420) return null;
  const q = (s - 600) / 820;
  const w = Math.min(q / 0.28, (1 - q) / 0.72);
  return 1330 - 1900 * w ** 0.55 + 120 * jag;
}
/** The deep under the ring: from the glass's own line at sea level to 860 m south, as the basin's straight half
 * length, radius and middle; and the shallow sea's depth round it. */
const DEEP = [1010, 430, 430, 8] as const;
const MULLIONS = [-1200, -900, -600, -300, 0, 300, 600, 900, 1200];
/** Where the slot opens the glass passes down between the cradle's walls; nearer the middle the solid lip cuts it. */
const SLOT_FROM = 1190;
/** The bake's light is used only when it was made under this hour's sun, to within about five degrees. */
const SAME_SUN = Math.cos(5 * DEG);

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

function cradleAt(info: RingInfo, x: number): number {
  const c = info.cradle;
  const ax = Math.abs(x);
  if (ax < c.x[0]! || ax > c.x[c.x.length - 1]!) return -Infinity;
  const i = Math.min(Math.floor((ax - c.x[0]!) / 10), c.x.length - 2);
  const t = (ax - c.x[i]!) / 10;
  return c.h[i]! * (1 - t) + c.h[i + 1]! * t;
}

/** The harbour owns the bay, x 440 to 1,390 north of the axle; the ring's feet stand outside it and nothing floats. */
const HARBOUR_SPAN = (x: number, y: number, z: number) => (x > 430 && x < 1400 && z < -60) || y > 400;

/** Keeps the triangles whose middle lies outside `drop`. */
function without(geo: BufferGeometry, drop: (x: number, y: number, z: number) => boolean): BufferGeometry {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  const pos = flat.getAttribute('position');
  const keep: number[] = [];
  for (let t = 0; t < pos.count; t += 3) {
    const c = [0, 1, 2].map((k) => (pos.getComponent(t, k) + pos.getComponent(t + 1, k) + pos.getComponent(t + 2, k)) / 3);
    if (!drop(c[0]!, c[1]!, c[2]!)) keep.push(t, t + 1, t + 2);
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

/**
 * The lens in the ring's own frame (lens plane z = 0): blades 28 m deep in a 1.6 m frame, one row every 32 m, in bays
 * between mullions every 300 m. Up the east side the wound bites a ragged hole: blades end broken at different
 * lengths, a few hang from one shoe, the mullions stand bare through it and M+1200 is snapped.
 */
function lens(info: RingInfo, glass: Material, metal: Material) {
  const r = rand(11);
  const clipR = info.rIn - 3;
  const halfW = (x: number) => (x === 0 ? 7 : 3);
  const slat: { x: number; y: number; len: number; ang: number; seed: number; droop: number; pivot: number }[] = [];
  const shoe: [number, number][] = [];
  const woundAt = (y: number) => {
    const x = tearAt(y, r() * 2 - 1);
    return x === null ? null : ([x, 2000] as const);
  };
  for (let y = 16; y < info.cz + clipR - 14; y += 32) {
    const w = Math.sqrt(clipR * clipR - (y - info.cz) ** 2);
    const cuts: [number, number][] = [[-w, 0]];
    for (const m of MULLIONS) if (Math.abs(m) < w - 10) cuts.push([m, halfW(m)]);
    cuts.push([w, 0]);
    let xs = 650;
    while (xs < SLOT_FROM && cradleAt(info, xs) < y - 16) xs += 5;
    const hole = woundAt(y);
    for (let k = 0; k + 1 < cuts.length; k++) {
      let segs: [number, number][] = [[cuts[k]![0] + cuts[k]![1], cuts[k + 1]![0] - cuts[k + 1]![1]]];
      const lips: [number, number][] = xs < SLOT_FROM ? [[-SLOT_FROM, -xs], [xs, SLOT_FROM]] : [];
      for (const [lo, hi] of [...lips, ...(hole ? [hole] : [])])
        segs = segs.flatMap(([a, b]): [number, number][] => (b <= lo || a >= hi ? [[a, b]] : ([[a, lo], [hi, b]] as [number, number][]).filter(([p, q]) => q > p)));
      for (const [a, b] of segs) {
        const len = b - a;
        if (len < 30) continue;
        // A blade the wound broke: it ends short at the hole, and now and then hangs from its last shoe.
        const broken = hole !== null && (Math.abs(b - hole[0]) < 1 || Math.abs(a - hole[1]) < 1);
        const droop = broken && r() < 0.3 ? (0.25 + 0.6 * r()) * (Math.abs(b - hole![0]) < 1 ? -1 : 1) : 0;
        const pivot = Math.abs(b - (hole?.[0] ?? NaN)) < 1 ? a : b;
        slat.push({ x: (a + b) / 2, y, len, ang: (r() - 0.5) * 0.16, seed: r(), droop, pivot });
        if (!broken || !droop) shoe.push([a + 2, y], [b - 2, y]);
        else shoe.push([pivot === a ? a + 2 : b - 2, y]);
      }
    }
  }
  const slats = casts(new InstancedMesh(new BoxGeometry(1, 31.2, 0.4), glass, slat.length)) as InstancedMesh;
  const attr = new Float32Array(slat.length * 3);
  const m = new Matrix4();
  const q = new Quaternion();
  const X = new Vector3(1, 0, 0);
  const Z = new Vector3(0, 0, 1);
  slat.forEach((s, i) => {
    q.setFromAxisAngle(X, s.ang);
    m.compose(new Vector3(s.x, s.y, 0), q, new Vector3(s.len, 1, 1));
    if (s.droop) {
      const turn = new Matrix4().makeTranslation(s.pivot, s.y, 0).multiply(new Matrix4().makeRotationAxis(Z, s.droop)).multiply(new Matrix4().makeTranslation(-s.pivot, -s.y, 0));
      m.premultiply(turn);
    }
    slats.setMatrixAt(i, m);
    attr.set([s.ang, s.seed, s.len], i * 3);
  });
  slats.geometry.setAttribute('aSlat', new InstancedBufferAttribute(attr, 3));
  slats.renderOrder = 5;

  const mull = MULLIONS.flatMap((x) => {
    const h = Math.sqrt(info.rIn * info.rIn - x * x);
    const top = info.cz + h;
    const bottom = Math.max(-60, info.cz - h);
    const piece = (y0: number, y1: number) => ({ x, w: halfW(x) * 2, d: x === 0 ? 10 : 6, y0, y1 });
    // M+1200 snapped where the wound begins: its stump stands below, a short piece still hangs from the rim.
    return x === 1200 ? [piece(bottom, 640), piece(top - 90, top)] : [piece(bottom, top)];
  });
  const mullions = casts(new InstancedMesh(new BoxGeometry(1, 1, 1), metal, mull.length)) as InstancedMesh;
  mull.forEach((u, i) => {
    m.compose(new Vector3(u.x, (u.y0 + u.y1) / 2, 0), new Quaternion(), new Vector3(u.w, u.y1 - u.y0, u.d));
    mullions.setMatrixAt(i, m);
  });
  const shoes = new InstancedMesh(new BoxGeometry(4, 5, 6), metal, shoe.length);
  shoe.forEach(([x, y], i) => {
    m.makeTranslation(x, y, 0);
    shoes.setMatrixAt(i, m);
  });
  for (const o of [slats, mullions, shoes]) o.frustumCulled = false;
  return { group: new Group().add(slats, mullions, shoes), count: slat.length };
}

/**
 * The rim lamps: round glass 4 m across in a 5.2 m frame, every 14 m along the rim's north face, 10 m in from the
 * outer edge, one for each year that was left. The count began at the west foot and ran over the crown; the last
 * 23, over the east foot, are lit. In the ring's own frame.
 */
function rimLamps(info: RingInfo, shared: Shared, metal: Material) {
  const r = info.R - 10;
  const zFace = -info.half;
  const aW = Math.PI - Math.asin((info.foot.h + 2 - info.cz) / r);
  const aE = Math.asin((info.foot.h + 2 - info.cz) / r);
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
  return { group: new Group().add(frames, glass, halo), total: at.length };
}

/**
 * World I as a picture: the traced ring and its cradles, the glass, the lamps and the Voyager. It reads
 * the bake's own files (ring.json, two GLBs, two lightmaps), so a new bake drops in unchanged. It decides nothing:
 * `update` puts the ring at the lean and the Voyager where the state says.
 */
export class MeridianStage {
  readonly scenery: Scenery;
  private ears: Points;
  private lean = NaN;

  private constructor(
    group: Group,
    readonly voyager: Voyager,
    private readonly ring: Group,
    private readonly ringInv: Matrix3,
    private readonly glow: { value: number },
    private readonly sun: DirectionalLight,
    private readonly sky: HemisphereLight,
    private readonly shared: Shared,
  ) {
    this.ears = lampPoints(shared, [], 3, EAR);
    group.add(this.ears);
    this.scenery = {
      group,
      bounds: new Sphere(new Vector3(0, 600, -400), 2300),
      basin: DEEP,
    };
  }

  /**
   * Loads the bake, the harbour and the Voyager, and builds the set. Stone and ceramic carry the bake's light when it
   * was made under `air`'s sun, and are lit live with the shadow map when it was not.
   */
  static async load(shared: Shared, air: AirSettings): Promise<MeridianStage> {
    const loader = new GLTFLoader();
    const [moduleGltf, feetGltf, massGltf, mass, info, lmRing, lmFeet, voyager] = await Promise.all([
      loader.loadAsync(BASE + 'module.glb'),
      loader.loadAsync(BASE + 'feet.glb'),
      loader.loadAsync(MASS + 'mass.glb'),
      fetch(MASS + 'mass.json').then((r) => r.json() as Promise<{ lamps: number[][] }>),
      fetch(BASE + 'ring.json').then((r) => r.json() as Promise<RingInfo>),
      loadLightmap('lm-ring.webp'),
      loadLightmap('lm-feet.webp'),
      Voyager.load(),
    ]);
    const [bx, by, bz] = info.sun;
    const baked = new Vector3(bx, bz, -by).normalize().dot(new Vector3(...sunVector(air.sun))) > SAME_SUN;
    const look = (name: string, lightmap: Texture, tiled?: { grid: number; inset: number }): Material => {
      const albedo = ALBEDO[name] ?? ALBEDO.stone!;
      if (!baked) return liveMaterial(shared, albedo, name === 'metal' ? 0.25 : 0);
      return bakedMaterial(shared, lightmap, { albedo, sheen: name === 'metal' ? 0.25 : 0, emit: name === 'glow' ? 2.2 : 0, ...(tiled ? { tiled } : {}) });
    };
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
    const blackMetal = liveMaterial(shared, [0.035, 0.035, 0.04], 0.15);
    ring.add(lens(info, glassMaterial(shared, info.cz, info.rIn, ringInv, glow), blackMetal).group, rimLamps(info, shared, blackMetal).group);
    group.add(ring);

    feetGltf.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.material = look(nameOf(o), lmFeet);
      o.updateWorldMatrix(true, false);
      o.geometry = without((o.geometry as BufferGeometry).clone().applyMatrix4(o.matrixWorld), HARBOUR_SPAN).applyMatrix4(o.matrixWorld.clone().invert());
      casts(o);
    });
    group.add(feetGltf.scene);
    massGltf.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const name = nameOf(o);
      const [albedo, sheen, emit] = HARBOUR[name] ?? HARBOUR.wall!;
      o.material = liveMaterial(shared, albedo, sheen, emit, STONE.has(name) ? 1 : 0);
      casts(o);
    });
    group.add(massGltf.scene);
    const footLamps = (info.markers.lamp ?? []).map(([x, y, z]) => [x!, z!, -y!] as const).filter(([x, y, z]) => !HARBOUR_SPAN(x, y, z));
    group.add(lampPoints(shared, footLamps.flat(), 1.6, LEDGE));
    group.add(lampPoints(shared, mass.lamps.flatMap(([x, y, z]) => [x!, y!, z!]), 0.8, LEDGE, mass.lamps.map((l) => l[4]!)));

    voyager.detail = 'near';
    const sun = new DirectionalLight();
    const sky = new HemisphereLight();
    group.add(voyager.object, sun, sun.target, sky);
    return new MeridianStage(group, voyager, ring, ringInv, glow, sun, sky, shared);
  }

  /** Lights the Voyager, the one thing lit live by three's own lights, from the hour's sun and sky. */
  setHour(air: AirSettings) {
    this.sun.color.setRGB(...air.sun.color);
    this.sky.color.setRGB(...air.ambient);
    this.sky.groundColor.setRGB(...air.ground);
    this.glow.value = 2.2 * (air.sun.hidden ? 0.6 : 1);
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
