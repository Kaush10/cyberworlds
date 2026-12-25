import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  Euler,
  Group,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  type Object3D,
  Quaternion,
  RGBAFormat,
  type ShaderMaterial,
  Sphere,
  UnsignedByteType,
  Vector3,
} from 'three';
import type { Shared } from '../../render/matter';
import { LEVEL } from './floor';
import { feltMaterial, type Gardens, gardens, harpMaterial, NearGarden, type Plants } from './garden';
import { STRENGTH } from './hours';
import { boneMaterial, plainMaterial, roomsMaterial } from './matter';
import { Copies, type Kit as NearKit } from './kit';
import { type Mouth, NECK, Near, openMouth, ROOT, shutMouth } from './near';
import { Shoals } from './shoal';
import { Walks, WALKS } from './walks';
import { type Lamp, lamps, shine, type Wire, wires } from './wires';
import type { Rounded } from './rounded';
import { type Box, fromDesign, type Kind, KINDS, matrix, type Rows, type World } from './world';

const DESIGN = fromDesign(LEVEL);
const placed = (rows: Rows) => DESIGN.clone().multiply(matrix(rows));
/** Where a town hangs: one mouth below its arm's end. */
const hung = (rows: Rows, size: number) => DESIGN.clone().multiply(new Matrix4().makeTranslation(0, 0, -NECK * size)).multiply(matrix(rows));
const kindOf = (k: Kind | 'D'): Kind => (k === 'D' ? 'G' : k);
/** What a window gives, against the white of a sunlit wall. */
const GLOW = 18 * STRENGTH;
const LAMP: Lamp['color'] = [24 * STRENGTH, 14.9 * STRENGTH, 7.2 * STRENGTH];

const CALL: Lamp['color'] = [40 * STRENGTH, 33 * STRENGTH, 23 * STRENGTH];
/** The rings of a town's wall that are drawn: every so many storeys, every so many corners. */
interface Rings {
  rows: number[];
  cols: number[];
}
const every = (n: number, step: number) => Array.from({ length: Math.ceil(n / step) }, (_, i) => i * step);

/** The wall of one kind of town: where it stands, storey by storey, and what the windows must know. */
function wall(world: World, kind: Kind, { rows, cols }: Rings) {
  const { grid, L, A, B, K } = world.info.kinds[kind];
  const [, wide] = grid;
  const at = world.numbers(`${kind}/wall`), trees = world.numbers(`${kind}/trees`), box = world.box(kind);
  const n = rows.length * cols.length;
  const position = new Uint16Array(n * 4), room = new Float32Array(n * 4), round = new Float32Array(n);
  const place = (r: number, c: number, out: Vector3) => {
    const i = (r * wide + c) * 4;
    return out.set(at[i]! / 65535, at[i + 1]! / 65535, at[i + 2]! / 65535).multiply(box.size).add(box.lo);
  };
  const a = new Vector3(), b = new Vector3();
  const girth: number[] = [], shares: number[][] = [];
  for (const r of rows) {
    let s = 0;
    const run = [0];
    place(r, 0, a);
    for (let c = 1; c < wide; c++) {
      place(r, c, b);
      s += b.distanceTo(a);
      run.push(s);
      a.copy(b);
    }
    girth.push(s);
    shares.push(run.map((v) => v / Math.max(s, 1e-3)));
  }
  // How green each stretch is: the crowns that stand in it over its own area.
  const green = new Float32Array(n);
  const up = rows[1]! - rows[0]!, round_ = cols.length - 1;
  for (let i = 0; i < trees.length; i += 4) {
    const t = -trees[i + 2]! / L, middle = K * (1.55 * t - 1.75 * t * t);
    const turn = ((Math.atan2(trees[i + 1]! / B, (trees[i]! - middle) / A) / (Math.PI * 2)) % 1 + 1) % 1;
    const r = Math.min(Math.round(-trees[i + 2]! / 6 / up), rows.length - 1), c = Math.round(turn * round_) % round_;
    const o = r * cols.length + c;
    green[o] = green[o]! + (6 * trees[i + 3]! ** 2) / ((girth[r]! / round_) * up * 6 + 1);
  }
  rows.forEach((r, i) =>
    cols.forEach((c, j) => {
      const v = i * cols.length + j, o = (r * wide + c) * 4;
      position.set([at[o]!, at[o + 1]!, at[o + 2]!], v * 4);
      room.set([shares[i]![c]!, r, Math.min(green[i * cols.length + (j % round_)]!, 0.85), c / (wide - 1)], v * 4);
      round[v] = girth[i]!;
    }),
  );
  const index: number[] = [];
  const w = cols.length;
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < w - 1; j++) { const q = i * w + j; index.push(q, q + w + 1, q + 1, q, q + w, q + w + 1); }
  const metres = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) metres[i * 3 + k] = box.lo.getComponent(k) + (position[i * 4 + k]! / 65535) * box.size.getComponent(k);
  return { position, room, round, index, metres, box };
}

function normalsOf(metres: Float32Array, index: ArrayLike<number>): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(metres, 3));
  g.setIndex(Array.from(index));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function wallShape(world: World, kind: Kind, rings: Rings): BufferGeometry {
  const w = wall(world, kind, rings), g = normalsOf(w.metres, w.index);
  g.setAttribute('position', new BufferAttribute(w.position, 4, true));
  g.setAttribute('aRoom', new BufferAttribute(w.room, 4));
  g.setAttribute('aRound', new BufferAttribute(w.round, 1));
  return g;
}

/** All towns' wall light in one picture: a row of tiles, each as high as the town has traced storeys. */
function wallLights(world: World) {
  const tiles: [x: number, y: number, round: number, up: number][] = [];
  const W = 256;
  let x = 0, y = 0, tall = 0;
  const spots = world.info.held.map(([k]) => {
    const [rows, cols] = world.info.kinds[kindOf(k)].grid;
    const h = Math.ceil(rows / 6), w = Math.ceil(cols / 8);
    if (x + w > W) [x, y, tall] = [0, y + tall, 0];
    const spot = { x, y, w, h };
    x += w;
    tall = Math.max(tall, h);
    tiles.push([spot.x, spot.y, w - 1, h - 1]);
    return spot;
  });
  const H = y + tall;
  const picture = (hour: 'sunset' | 'dusk') => {
    const data = new Uint8Array(W * H * 4);
    spots.forEach((s, i) => {
      const from = world.numbers(`wall${i}/${hour}`);
      for (let r = 0; r < s.h; r++) data.set(from.subarray(r * s.w * 4, (r + 1) * s.w * 4), ((s.y + r) * W + s.x) * 4);
    });
    const t = new DataTexture(data, W, H, RGBAFormat, UnsignedByteType);
    t.minFilter = t.magFilter = LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  return { tiles, uWallDay: { value: picture('sunset') }, uWallDusk: { value: picture('dusk') } };
}

/** What each kind of town is built from, once. */
interface Kit {
  bone: { shape: BufferGeometry; near: ReturnType<World['numbers']> | undefined }[];
  /** The nearest bone with its bends rounded, made when an eye first comes that close. */
  round: () => Rounded;
  walls: BufferGeometry[];
  garden: Gardens;
  box: Box;
  boneLook: ShaderMaterial;
  /** Half widths, curl and length, as the shader takes them. */
  form: [number, number, number, number];
  length: number;
}

/** Within this many metres of a town its bone is drawn round. */
const ROUND = 130;

/** One hanging town, in its own frame: its mouth at 0, itself below. */
class Town {
  readonly object = new Group();
  private readonly bones: Mesh[];
  private readonly close: () => Mesh;
  private round: Mesh | undefined;
  readonly rooms: Mesh[];
  private readonly felts: Mesh<Plants>[];
  private readonly harps: Mesh<Plants>;
  private readonly look: { uTown: { value: [number, number] }; uWiden: { value: number } };
  private readonly swing: { phase: number; period: number; reach: number };
  private readonly sway = new Matrix4();
  private static readonly turn = new Euler();
  private static readonly at = new Vector3();
  private static readonly back = new Matrix4();
  /** Where it hangs. */
  readonly base = new Matrix4();
  readonly middle = new Vector3();

  constructor(shared: Shared, atlas: Atlas, private readonly kit: Kit, world: World, near: NearKit, reach: Shared['uNear'], light: number, dice: number, power: number, base: Matrix4) {
    this.look = { uTown: { value: [dice, power] }, uWiden: { value: 1 } };
    const own: Shared = { ...this.look, uTile: { value: atlas.tiles[light]! }, uWallDay: atlas.uWallDay, uWallDusk: atlas.uWallDusk, uGlow: { value: GLOW }, uShape: { value: kit.form }, uNear: reach };
    this.bones = kit.bone.map(({ shape, near }) => new Mesh(world.lit(shape, `bone${light}`, near), kit.boneLook));
    this.close = () => new Mesh(world.litRound(kit.round(), `bone${light}`), kit.boneLook);
    const rooms = roomsMaterial(shared, kit.box, own);
    this.rooms = kit.walls.map((g) => new Mesh(g, rooms));
    const plants = (from: Plants, look: ShaderMaterial) => {
      const g = from.clone();
      g.boundingSphere = kit.bone[0]!.shape.boundingSphere;
      return new Mesh(g, look);
    };
    const matted = feltMaterial(shared, own);
    this.felts = kit.garden.felts.map((g) => plants(g, matted));
    this.harps = plants(kit.garden.harps, harpMaterial(shared, own, near));
    this.harps.renderOrder = 11;
    for (const [name, all] of Object.entries({ bone: this.bones, rooms: this.rooms, felt: this.felts, harps: [this.harps] })) all.forEach((m, i) => (m.name = `town ${name}${i}`));
    this.object.add(...this.bones, ...this.rooms, ...this.felts, this.harps);
    this.object.matrixAutoUpdate = false;
    const L = kit.length;
    // A pendulum of its own length would take longer still; the wind holds it to this.
    this.swing = { phase: dice * 40, period: 8 + L / 260, reach: 1.7 / L };
    this.hang(base);
  }

  hang(base: Matrix4) {
    this.base.copy(base);
    this.middle.set(0, 0, -0.45).multiplyScalar(this.length).applyMatrix4(base);
  }
  /** Its gardens and where they hang now, when the eye is close enough to see what they are made of. */
  gardenBy(eye: Vector3): { at: Matrix4; garden: Gardens }[] {
    return this.object.visible && this.middle.distanceTo(eye) < this.length * 0.75 + 200 ? [{ at: this.object.matrix, garden: this.kit.garden }] : [];
  }
  private get length() {
    return 1.7 / this.swing.reach;
  }
  set power(p: number) {
    this.look.uTown.value[1] = p;
  }

  /** fine under 1 draws it more simply: the marsh below shows all of it a second time. */
  update(eye: Vector3, time: number, swing: number, fine: number) {
    const s = this.swing, w = (time * Math.PI * 2) / s.period + s.phase;
    const k = s.reach * swing;
    this.sway.makeRotationFromEuler(Town.turn.set(k * (Math.sin(w) + 0.35 * Math.sin(w * 0.37 + 1)), k * 0.7 * Math.sin(w * 0.83 + 2), 0));
    this.object.matrix.multiplyMatrices(this.base, this.sway);
    this.object.matrixWorldNeedsUpdate = true;
    const far = Math.max(this.middle.distanceTo(eye) - this.length * 0.5, 0);
    const [half, , curl, long] = this.kit.form, at = Town.at.copy(eye).applyMatrix4(Town.back.copy(this.object.matrix).invert()), t = Math.min(1, Math.max(0, -at.z / long));
    const beside = Math.hypot(at.x - curl * t * (1.55 - 1.75 * t), at.y, at.z + t * long) - half;
    if (beside < ROUND && !this.round) this.object.add((this.round = Object.assign(this.close(), { name: 'town round' })));
    if (this.round) this.round.visible = beside < ROUND;
    const level = beside < ROUND ? -1 : far < 900 * fine ? 0 : far < 5200 * fine ? 1 : 2;
    for (let i = 0; i < this.bones.length; i++) this.bones[i]!.visible = i === level;
    const roomIdx = far < 4200 ? 0 : 1;
    for (let i = 0; i < this.rooms.length; i++) this.rooms[i]!.visible = i === roomIdx;
    const share = far < 420 ? 1 : Math.max(0.3, 420 / far);
    this.look.uWiden.value = Math.sqrt(1 / share);
    const feltIdx = far < 600 * fine ? 0 : 1;
    const feltOn = far < 9000;
    for (let i = 0; i < this.felts.length; i++) {
      const m = this.felts[i]!;
      m.visible = i === feltIdx && feltOn;
      m.geometry.instanceCount = Math.ceil(m.geometry.getAttribute('iPlant').count * share);
    }
    this.harps.visible = far < 7000;
    this.harps.geometry.instanceCount = Math.ceil(this.harps.geometry.getAttribute('iPlant').count * share);
  }
  /** Adds its garden entry to `out` when the eye is close enough. */
  pushGarden(eye: Vector3, out: { at: Matrix4; garden: Gardens }[]) {
    if (this.object.visible && this.middle.distanceTo(eye) < this.length * 0.75 + 200) out.push({ at: this.object.matrix, garden: this.kit.garden });
  }
}
type Atlas = ReturnType<typeof wallLights>;

/** A town being let go: seconds until its mouth opens when under 0, seconds it has fallen when over; or long gone. */
export type Lot = number | 'gone';
/** When a town let go touches the cloud, seconds after its mouth opens. */
export const TOUCH = 23.75;

export class City {
  readonly group = new Group();
  /** All that hangs on the one thread. */
  private readonly hangs = new Group();
  private readonly towns: Town[] = [];
  /** The crown cut into eight, each drawn as finely as it is near. */
  private readonly arms: { middle: Vector3; r: number; levels: Mesh[] }[];
  private readonly falling: Town;
  private readonly from = { at: new Vector3(), turn: new Quaternion(), tilted: new Quaternion() };
  private readonly marsh: Object3D[] = [];
  /** What is kept out of the marsh's mirror while it is drawn. */
  private readonly away: Object3D[] = [];
  /** The bone of the towns below, at two distances: from the city's height they are as far off as a town of another city. */
  private readonly sunk: Mesh[][] = [];
  /** Where the town that is let go hangs, in the engine's places. */
  readonly mouth = new Vector3();
  readonly signal = { value: 0 };
  /** The row of lamps at the stop. */
  private readonly row: { mesh: Mesh; all: Lamp[] };
  private readonly jolt = { value: 0 };
  private readonly near: Near;
  private readonly walks: Walks;
  /** What stays of its mouth on the town that falls. */
  private readonly root: Copies;
  private readonly garden: NearGarden;
  private readonly shoals: Shoals;
  private readonly fallTurn = new Quaternion();
  private readonly fallPos = new Vector3();
  private readonly fallScale = new Vector3(1, 1, 1);
  private readonly fallMat = new Matrix4();
  private readonly rootMat = new Matrix4();
  private readonly rootList: Matrix4[] = [];
  private readonly gardensNear: { at: Matrix4; garden: Gardens }[] = [];

  constructor(shared: Shared, world: World, near: NearKit, traffic: number, row: readonly { x: number; y: number; z: number }[]) {
    const { info } = world, all: Shared = { ...shared, uSignal: this.signal, uJolt: this.jolt };
    const atlas = wallLights(world);
    const kits = Object.fromEntries(
      KINDS.map((kind): [Kind, Kit] => {
        const [rows, cols] = info.kinds[kind].grid, box = world.box(kind);
        const bone = [0, 1, 2].map((i) => ({ shape: world.shape(`${kind}/bone${i}`, kind).geometry, near: i ? world.numbers(`${kind}/bone${i}/near`) : undefined }));
        let round: Rounded | undefined;
        return [kind, {
          box,
          bone,
          round: () => (round ??= world.round(bone[0]!.shape, kind)),
          walls: [wallShape(world, kind, { rows: every(rows, 3), cols: every(cols, 4) }), wallShape(world, kind, { rows: every(rows, 6), cols: every(cols, 8) })],
          garden: gardens(world, kind),
          boneLook: boneMaterial(all, box, near.bone),
          form: [info.kinds[kind].A, info.kinds[kind].B, info.kinds[kind].K, info.kinds[kind].L],
          length: info.kinds[kind].L,
        }];
      }),
    ) as Record<Kind, Kit>;
    this.garden = new NearGarden(near);
    this.hangs.add(this.garden.group);
    this.group.add(this.hangs);
    const necks = info.held.map(([k]) => (0.4 * info.kinds[kindOf(k)].A) / 94);
    info.held.forEach(([k, rows], i) => {
      const t = new Town(all, atlas, kits[kindOf(k)], world, near, this.garden.reach, i, (i * 0.618) % 1, k === 'D' ? 0 : 1, hung(rows, necks[i]!));
      this.towns.push(t);
      this.hangs.add(t.object);
    });

    const still = (name: string, g: BufferGeometry, m: ShaderMaterial, on = this.hangs) => {
      const mesh = new Mesh(g, m);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(DESIGN);
      mesh.name = name;
      on.add(mesh);
      return mesh;
    };
    const armLook = boneMaterial(all, world.box('arms'), near.bone);
    const levels = [0, 1, 2].map((i) => eighths(world.lit(world.shape(`arms/bone${i}`, 'arms').geometry, 'arms', i ? world.numbers(`arms/bone${i}/near`) : undefined), world.box('arms')));
    this.arms = levels[0]!.map((g, k) => {
      const { center, radius } = g.boundingSphere!;
      return { middle: center.clone().applyMatrix4(DESIGN), r: radius, levels: levels.map((l, i) => still(`arms${i}`, l[k]!, armLook)) };
    });
    still('bare', world.lit(world.shape('props/bare/bone', 'props/bare/bone').geometry, 'bare'), boneMaterial(all, world.box('props/bare/bone'), near.bone), this.group);
    const iron = { albedo: [0.05, 0.048, 0.05], shine: 0.22 } as const;
    for (const [name, on] of [['props/city/iron', this.hangs], ['props/bare/iron', this.group]] as const) {
      const { geometry, box } = world.shape(name, name);
      still(name, geometry, plainMaterial(all, box, iron), on);
    }

    this.walks = new Walks(near, world);
    this.hangs.add(this.walks.group);
    for (const v of WALKS) {
      const { geometry, box } = world.shape(`${v}/tile`, `${v}/tile`);
      if (v === 'missing') geometry.setDrawRange(0, Math.floor((geometry.getIndex()!.count / 6) * this.walks.torn) * 6);
      still(`walk ${v}`, geometry, plainMaterial(all, box, { albedo: [0.62, 0.58, 0.51], shine: 1, floor: near.bone }));
    }

    const far = this.others(all, world, near);
    this.group.add(...far);
    const strung = this.strung(world);
    this.group.add(wires(all, strung.still));
    this.hangs.add(wires(all, strung.wires), lamps(all, [...strung.lamps, ...this.walks.lamps.map((at): Lamp => ({ at, radius: 0.2, color: LAMP }))]));

    const all8 = row.map(({ x, y, z }): Lamp => ({ at: new Vector3(x, y, z), radius: 1.9, color: CALL }));
    this.row = { mesh: lamps(all, all8), all: all8 };
    this.group.add(this.row.mesh);

    // The great town of the lot, and how it lies some seconds into its fall, as the design has it.
    const [, , cost] = info.props.find(([v]) => v === 'cost')!;
    const gone = placed(cost), at = new Vector3().setFromMatrixPosition(gone);
    const mouths: Mouth[] = [...info.empty.map(([, rows]) => openMouth(rows)), ...info.held.map(([, rows], i) => shutMouth(rows, necks[i]!))];
    const empty = info.empty.map(([, rows]) => placed(rows)), own = [...empty].sort((a, b) => flat(a, at) - flat(b, at))[0]!;
    mouths[empty.indexOf(own)]!.own = true;
    this.near = new Near(near, world, mouths);
    this.root = new Copies(near, 'mouth_root', 1);
    this.hangs.add(this.root.group);
    this.shoals = new Shoals(all, near, this.towns.map((t) => new Vector3().setFromMatrixPosition(t.base)), traffic);
    this.hangs.add(this.near.group, this.shoals.group);
    own.decompose(this.from.at, this.from.turn, new Vector3());
    // The mouth itself may be turned any way about its own axis: the town's claw points out from the crown.
    const out = new Vector3(this.from.at.x, 0, this.from.at.z).normalize();
    const upright = new Matrix4().makeBasis(out, new Vector3(0, 1, 0).cross(out), new Vector3(0, 1, 0));
    this.from.turn.setFromRotationMatrix(upright);
    this.from.at.y -= NECK;
    this.from.tilted.setFromRotationMatrix(gone);
    this.mouth.copy(this.from.at);
    this.falling = new Town(all, atlas, kits.G, world, near, this.garden.reach, info.held.findIndex(([k]) => k === 'G'), 0.37, 1, new Matrix4());
    this.hangs.add(this.falling.object);

    // Below, where they all went.
    for (const kind of KINDS) {
      const places = info.marsh.filter(([k]) => k === kind).map(([, rows]) => placed(rows));
      if (!places.length) continue;
      const light = info.held.findIndex(([k]) => k === kind), kit = kits[kind];
      const own: Shared = { uTown: { value: [0.21, 1] }, uTile: { value: atlas.tiles[light]! }, uWallDay: atlas.uWallDay, uWallDusk: atlas.uWallDusk, uGlow: { value: GLOW * 1.6 }, uShape: { value: kit.form } };
      const standing = (geometry: BufferGeometry, look: ShaderMaterial) => {
        const m = new InstancedMesh(geometry, look, places.length);
        m.name = 'marsh';
        places.forEach((p, i) => m.setMatrixAt(i, p));
        m.computeBoundingSphere();
        this.marsh.push(m);
        return m;
      };
      const rooms = roomsMaterial(all, kit.box, own), bone = boneMaterial(all, kit.box, near.bone);
      standing(kit.walls[1]!, rooms);
      this.sunk.push([1, 2].map((i) => standing(world.lit(kit.bone[i]!.shape, `bone${light}`, kit.bone[i]!.near), bone)));
    }
    const boats = world.numbers('boats');
    this.marsh.push(lamps(all, points(boats, 9, [LAMP[0] * 3, LAMP[1] * 3.2, LAMP[2] * 3.8])));
    this.group.add(...this.marsh);
  }

  /** At 64 pixels the lit walls and the lamps carry the image. Leaves and ironwork fall below a pixel. */
  get shell() {
    return [...this.towns, this.falling].flatMap((t) => t.rooms).concat(this.row.mesh);
  }

  /** The four other cities, thin, each lit in its own place. */
  private others(shared: Shared, world: World, near: NearKit): Mesh[] {
    const { info } = world;
    const at: number[] = [], index: number[] = [], wallAt: number[] = [], wallIndex: number[] = [], room: number[] = [], round: number[] = [], town: number[] = [];
    const p = new Vector3();
    const add = (metres: ArrayLike<number>, tris: ArrayLike<number>, m: Matrix4 | null, to: number[], ix: number[]) => {
      const n = to.length / 3;
      for (let i = 0; i < metres.length; i += 3) {
        p.set(metres[i]!, metres[i + 1]!, metres[i + 2]!);
        if (m) p.applyMatrix4(m);
        to.push(p.x, p.y, p.z);
      }
      for (let i = 0; i < tris.length; i++) ix.push(tris[i]! + n);
    };
    add(world.metres('arms/bone2/v', world.box('arms')), world.numbers('arms/bone2/t'), null, at, index);
    const thin = Object.fromEntries(KINDS.map((k) => { const [rows, cols] = info.kinds[k].grid; return [k, wall(world, k, { rows: every(rows, 12), cols: every(cols, 8) })]; })) as Record<Kind, ReturnType<typeof wall>>;
    info.held.forEach(([k, rows], i) => {
      const kind = kindOf(k), m = matrix(rows), w = thin[kind];
      add(world.metres(`${kind}/bone2/v`, world.box(kind)), world.numbers(`${kind}/bone2/t`), m, at, index);
      add(w.metres, w.index, m, wallAt, wallIndex);
      for (const v of w.room) room.push(v);
      for (const v of w.round) round.push(v);
      for (let q = 0; q < w.metres.length / 3; q++) town.push((i * 0.618 + 0.31) % 1, k === 'D' ? 0 : 1);
    });
    const bone = normalsOf(new Float32Array(at), index), walls = normalsOf(new Float32Array(wallAt), wallIndex);
    walls.setAttribute('aRoom', new BufferAttribute(new Float32Array(room), 4));
    walls.setAttribute('aRound', new BufferAttribute(new Float32Array(round), 1));
    walls.setAttribute('aTown', new BufferAttribute(new Float32Array(town), 2));
    const box: Box = { lo: new Vector3(), size: new Vector3(1, 1, 1) };
    const boneLook = boneMaterial(shared, box, near.bone), roomLook = roomsMaterial(shared, box, { uGlow: { value: GLOW }, uShape: { value: [1, 1, 0, 1] }, uTown: { value: [0, 1] }, uTile: { value: [0, 0, 1, 1] }, uWallDay: { value: null }, uWallDusk: { value: null } }, true);
    return info.cities.flatMap((rows, c) =>
      ([[bone, boneLook, 'bone'], [walls, roomLook, 'wall']] as const).map(([g, look, name]) => {
        const own = world.lit(g, `far${c}/${name}`);
        for (const a of ['aRoom', 'aRound', 'aTown']) if (g.hasAttribute(a)) own.setAttribute(a, g.getAttribute(a));
        const mesh = new Mesh(own, look);
        mesh.name = `far ${name}`;
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(placed(rows));
        return mesh;
      }),
    );
  }

  /** Threads, stays, long thin walks, falling water, kerbs, and every small lamp that hangs on them. */
  private strung(world: World): { wires: Wire[]; still: Wire[]; lamps: Lamp[] } {
    const { info } = world, at = world.numbers('lines');
    const out: Wire[] = [], still: Wire[] = [], lights: Lamp[] = [];
    const p = new Vector3();
    const line = (from: number, n: number, m: Matrix4, step: number, strand: Wire['strand'], swing: number, wide = 1, to = out) => {
      const ids = every(n, step);
      if (ids.at(-1) !== n - 1) ids.push(n - 1);
      const points = new Float32Array(ids.length * 4);
      const size = m.getMaxScaleOnAxis();
      ids.forEach((id, i) => {
        const o = (from + id) * 4;
        p.set(at[o]!, at[o + 1]!, at[o + 2]!).applyMatrix4(m);
        points.set([p.x, p.y, p.z, at[o + 3]! * wide * size], i * 4);
      });
      to.push({ strand, points, swing });
    };
    for (const [mat, mod, kind, , from, n] of info.lines) {
      if (mat === 'fall') info.held.forEach(([k, rows]) => kindOf(k) === kind && line(from, n, hung(rows, (0.4 * info.kinds[kind].A) / 94), 1, 'water', 0));
      else if (mat === 'signal') line(from, n, DESIGN, 1, 'signal', 0, 0.35);
      else if (mat === 'bone2') line(from, n, DESIGN, 2, 'walk', 1.4);
      else {
        line(from, n, DESIGN, 1, 'steel', mod === 'repair' ? 2.5 : 0, 1, mod === 'bare' ? still : out);
        if (mod !== 'bare') for (const rows of info.cities) line(from, n, placed(rows), 5, 'steel', 0, 1, still);
      }
    }
    // Every arm is a road: low kerbs, a lamp every 48 metres.
    const roads = world.numbers('roads');
    let start = 0;
    const up = new Vector3(0, 0, 1), t = new Vector3(), y = new Vector3(), n = new Vector3(), a = new Vector3(), b = new Vector3();
    for (const [count] of info.roads) {
      const kerb: number[][] = [[], []];
      let run = 0, next = 40;
      for (let i = 0; i < count; i++) {
        const o = (start + i) * 4, j = (start + Math.min(i + 1, count - 1)) * 4, h = (start + Math.max(i - 1, 0)) * 4;
        a.set(roads[o]!, roads[o + 1]!, roads[o + 2]!);
        t.set(roads[j]! - roads[h]!, roads[j + 1]! - roads[h + 1]!, roads[j + 2]! - roads[h + 2]!).normalize();
        y.crossVectors(up, t).normalize();
        n.crossVectors(t, y);
        if (i) run += a.distanceTo(b);
        b.copy(a);
        for (const [q, k] of [[0, -1], [1, 1]] as const) {
          p.copy(a).addScaledVector(y, k * roads[o + 3]! * 0.55).addScaledVector(n, 0.3).applyMatrix4(DESIGN);
          kerb[q]!.push(p.x, p.y, p.z, 0.9);
        }
        // The arm's points lie some 24 metres apart.
        if (run >= next) {
          next += 48;
          for (const k of [-1, 1]) lights.push({ at: a.clone().addScaledVector(y, k * roads[o + 3]! * 0.55).addScaledVector(n, 1.5).applyMatrix4(DESIGN), radius: 0.5, color: LAMP });
        }
      }
      start += count;
      for (const k of kerb) out.push({ strand: 'bone', points: new Float32Array(k), swing: 0 });
    }
    lights.push(...points(world.numbers('lamps'), 0.55, LAMP));
    return { wires: out, still, lamps: lights };
  }

  /** Leaves only what stands in the marsh to be drawn, or gives all the rest back. */
  mirrored(on: boolean) {
    if (on) for (const o of this.group.children) if (o.visible && !this.marsh.includes(o)) this.away.push(o);
    for (const o of this.away) o.visible = !on;
    if (!on) this.away.length = 0;
  }

  /** Moves everything to the moment. deep is how far the cloud below has opened, 0 to 1. */
  update(eye: Vector3, time: number, lot: Lot, deep: number, craft: { x: number; y: number; z: number }, lit: readonly number[]) {
    shine(this.row.mesh, this.row.all, lit);
    // Letting go of a town sets all the others swinging.
    this.jolt.value = lot === 'gone' || lot < 0 ? 0 : 5 * Math.min(lot / 2, 1) * Math.exp(-lot / 30);
    const fine = deep > 0 ? 0.35 : 1;
    for (let i = 0; i < this.towns.length; i++) this.towns[i]!.update(eye, time, 1 + this.jolt.value, fine);
    this.near.update(eye, time, lot);
    this.walks.update(eye);
    this.shoals.update(eye, time, craft);
    for (let k = 0; k < this.arms.length; k++) {
      const { middle, r, levels } = this.arms[k]!;
      const far = middle.distanceTo(eye) - r, lvl = far < 250 ? 0 : far < 6000 ? 1 : 2;
      for (let i = 0; i < levels.length; i++) levels[i]!.visible = i === lvl;
    }
    for (let i = 0; i < this.marsh.length; i++) this.marsh[i]!.visible = deep > 0;
    const high = eye.y > 3200;
    for (let k = 0; k < this.sunk.length; k++) {
      const levels = this.sunk[k]!;
      for (let i = 0; i < levels.length; i++) levels[i]!.visible = deep > 0 && (i === 1) === high;
    }
    this.signal.value = -1e5 + (deep > 0 ? 1e5 + 9e4 * Math.max(0, deep * 1.6 - 0.6) ** 2 : 0);
    const f = this.falling;
    f.object.visible = lot !== 'gone' && lot < TOUCH + 12;
    if (lot !== 'gone' && f.object.visible) this.fall(eye, time, lot);
    this.rootList.length = 0;
    if (f.object.visible && lot !== 'gone' && lot >= 0) this.rootList.push(this.rootMat.copy(f.object.matrix).multiply(ROOT));
    this.root.put(this.rootList);
    this.gardensNear.length = 0;
    for (let i = 0; i < this.towns.length; i++) this.towns[i]!.pushGarden(eye, this.gardensNear);
    f.pushGarden(eye, this.gardensNear);
    this.garden.update(eye, this.gardensNear);
  }

  private fall(eye: Vector3, time: number, lot: number) {
    const f = this.falling;
    const t = Math.max(lot, 0);
    // Air holds a town of this size back only near the end.
    const down = 0.5 * 9.81 * t * t;
    const lean = t < 8.33 ? (t / 8.33) ** 2 : 1 + 0.9 * (1 - Math.exp(-(t - 8.33) / 11));
    this.fallTurn.copy(this.from.turn).slerp(this.from.tilted, lean);
    this.fallPos.set(this.from.at.x, this.from.at.y - down, this.from.at.z);
    f.hang(this.fallMat.compose(this.fallPos, this.fallTurn, this.fallScale));
    // Its lights go out street by street before the mouth opens. As it falls they are on again.
    f.power = lot < -14 ? 1 : lot < 0 ? Math.max(0, Math.min(1, (-lot - 6) / 8)) : Math.min(1, lot / 1.6);
    f.update(eye, time, lot >= 0 ? 0 : 1, 1);
  }
}

/** Cuts the crown into eight round its thread, all on the same corners. */
function eighths(from: BufferGeometry, box: Box): BufferGeometry[] {
  const at = from.getAttribute('position').array, index = from.getIndex()!.array, parts: number[][] = Array.from({ length: 8 }, () => []);
  const x = (i: number) => box.lo.x + (at[i * 4]! / 65535) * box.size.x, y = (i: number) => box.lo.y + (at[i * 4 + 1]! / 65535) * box.size.y, z = (i: number) => box.lo.z + (at[i * 4 + 2]! / 65535) * box.size.z;
  for (let t = 0; t < index.length; t += 3) {
    const i = index[t]!, turn = Math.atan2(y(i), x(i)) / (Math.PI / 4);
    parts[((Math.round(turn) % 8) + 8) % 8]!.push(i, index[t + 1]!, index[t + 2]!);
  }
  return parts.map((own) => {
    const g = new BufferGeometry(), bounds = new Box3(), p = new Vector3();
    for (const [name, a] of Object.entries(from.attributes)) g.setAttribute(name, a);
    g.setIndex(own);
    for (const i of own) bounds.expandByPoint(p.set(x(i), y(i), z(i)));
    g.boundingSphere = bounds.getBoundingSphere(new Sphere());
    return g;
  });
}

const flat = (m: Matrix4, p: Vector3) => Math.hypot(m.elements[12]! - p.x, m.elements[14]! - p.z);
const points = (at: ArrayLike<number>, radius: number, color: Lamp['color']): Lamp[] =>
  Array.from({ length: at.length / 3 }, (_, i) => ({ at: new Vector3(at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!).applyMatrix4(DESIGN), radius, color }));
