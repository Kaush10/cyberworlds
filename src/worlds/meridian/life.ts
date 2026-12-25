import { type BufferAttribute, BufferGeometry, Color, Euler, Float32BufferAttribute, Group, InstancedMesh, type IUniform, Matrix4, Mesh, type Points, Quaternion, Vector3, Vector4 } from 'three';
import { lampPoints, type Shared, stoneMaterial } from '../../render/matter';
import { flocks } from './flocks';

/** Metres a second: a hull crosses the harbour in some four minutes. */
const SPEED = 4.5;
const LENGTH = 22;
const LAMP = new Color(34, 18, 6);
const LAMP_UP = 3.4;
/**
 * Closed ways over open water: middle x and z, half widths, where on it a hull starts, radians, how much larger than a
 * harbour boat it is, and how many lighters it tows. One in the harbour; one south of the ring, across the sun's path as
 * seen from the open sea; one north-east.
 */
const WAYS = [
  { x: 760, z: -640, rx: 520, rz: 130, start: 1.6, size: 1, tow: 0 },
  { x: 1000, z: 900, rx: 850, rz: 250, start: -0.12, size: 2.2, tow: 12 },
  { x: 1500, z: -1950, rx: 800, rz: 320, start: 4.5, size: 2.2, tow: 12 },
] as const;
/** From lamp to lamp along a tow, and from the hull that draws it to the first; metres. */
const GAP = 24;
const LINE = 46;
/** A lighter's length as a share of a harbour boat's. */
const LIGHTER = 0.42;

/** A long low hull drawn to a raked point at both ends, like those moored at the landing, with a post for its lamp and,
 * where `house` metres are given, a roof over its waist. */
function hull(house = 0): BufferGeometry {
  const half = LENGTH / 2;
  const ends = 24;
  const at: number[] = [];
  const index: number[] = [];
  const section = (t: number): [number, number][] => {
    const w = 0.115 * LENGTH * Math.max(1 - Math.abs(t) ** 2.3, 0) ** 0.95 + 0.03;
    const deck = 0.034 * LENGTH * (Math.max(1 - t * t, 0) ** 0.7 + Math.abs(t) ** 3);
    const keel = 0.05 * LENGTH * Math.max(1 - t * t, 0) ** 0.6 + 0.02;
    return [[0, deck + 0.15 + house * Math.exp(-(((t - 0.1) / 0.22) ** 4))], [w * 0.95, deck + 0.05], [w, deck - 0.1], [w * 0.58, -keel * 0.5], [0, -keel], [-w * 0.58, -keel * 0.5], [-w, deck - 0.1], [-w * 0.95, deck + 0.05]];
  };
  for (let j = 0; j <= ends; j++) {
    const t = Math.sin((j / ends - 0.5) * Math.PI);
    for (const [y, h] of section(t)) at.push(t * half * (h > 0 ? 1 : 0.92), h + 0.25, y);
  }
  for (let j = 0; j < ends; j++)
    for (let k = 0; k < 8; k++) {
      const [a, b] = [j * 8 + k, j * 8 + ((k + 1) % 8)];
      index.push(a, b, a + 8, b, b + 8, a + 8);
    }
  const post = at.length / 3;
  for (const h of [0.8, LAMP_UP]) for (let k = 0; k < 4; k++) at.push(-3 + 0.09 * Math.cos((k * Math.PI) / 2), h, 0.09 * Math.sin((k * Math.PI) / 2));
  for (let k = 0; k < 4; k++) {
    const [a, b] = [post + k, post + ((k + 1) % 4)];
    index.push(a, a + 4, b, b, a + 4, b + 4);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(at, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(new Array<number>((at.length / 3) * 2).fill(0), 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/**
 * What still moves here when nobody plays: a boat in the harbour, and two long tows outside it, each a line of lamps
 * 300 m long that can be told for what it is from 3 km. They cross slowly for as long as anyone looks.
 * Where a hull is follows from the time alone, and the sea reads the same places to draw the wakes.
 */
export class Life {
  readonly group = new Group();
  /** The birds that come with the ring: how far they have risen, 0 to 1. */
  readonly wake;
  private readonly hulls: Group[];
  private readonly wakes: Vector4[];
  private readonly lighters: InstancedMesh;
  private readonly lamps: Points;
  private readonly tmpM = new Matrix4();
  private readonly tmpQ = new Quaternion();
  private readonly tmpE = new Euler(0, 0, 0, 'YXZ');
  private readonly tmpP = new Vector3();
  private readonly tmpS = new Vector3(LIGHTER, LIGHTER, LIGHTER);

  constructor(shared: Shared) {
    this.wake = flocks(shared, this.group);
    this.wakes = (shared.uHulls as IUniform<Vector4[]>).value;
    const [boat, tug] = [hull(), hull(2.6)];
    const stuff = stoneMaterial(shared, { albedo: [0.09, 0.08, 0.07], sheen: 0.2 });
    this.hulls = WAYS.map(({ size, tow }) => {
      const h = new Group().add(new Mesh(tow ? tug : boat, stuff), lampPoints(shared, [-3, LAMP_UP + 0.3, 0], 1.6, LAMP));
      h.scale.setScalar(size);
      return h;
    });
    const towed = WAYS.reduce((n, w) => n + w.tow, 0);
    this.lighters = new InstancedMesh(boat, stuff, towed);
    this.lighters.frustumCulled = false;
    this.lamps = lampPoints(shared, new Array<number>(towed * 3).fill(0), 1.6, LAMP.clone().multiplyScalar(2));
    this.group.add(...this.hulls, this.lighters, this.lamps);
    this.group.name = 'life';
  }

  update(time: number) {
    const lamps = this.lamps.geometry.getAttribute('position') as BufferAttribute;
    let n = 0;
    const { tmpM, tmpQ, tmpE, tmpP, tmpS } = this;
    for (let i = 0; i < WAYS.length; i++) {
      const w = WAYS[i]!;
      const baseA = w.start + (time * SPEED) / w.rx;
      const sa0 = Math.sin(baseA), ca0 = Math.cos(baseA);
      const vx0 = -w.rx * sa0, vz0 = w.rz * ca0;
      const vl0 = Math.hypot(vx0, vz0);
      const wx0 = vx0 / vl0, wz0 = vz0 / vl0;
      const ax0 = w.x + w.rx * ca0, az0 = w.z + w.rz * sa0;
      const heading0 = Math.atan2(-wz0, wx0);
      const h = this.hulls[i]!;
      h.position.set(ax0, 0.06 * Math.sin(time * 0.9 + i), az0);
      h.rotation.set(0.02 * Math.sin(time * 0.7 + i * 2), heading0, 0.008 * Math.sin(time * 0.9 + i), 'YXZ');
      this.wakes[i]!.set(ax0, az0, wx0, wz0);
      for (let k = 0; k < w.tow; k++, n++) {
        const back = LINE + k * GAP;
        const a = baseA - back / vl0;
        const sa = Math.sin(a), ca = Math.cos(a);
        const vx = -w.rx * sa, vz = w.rz * ca;
        const heading = Math.atan2(-vz, vx);
        const ax = w.x + w.rx * ca, az = w.z + w.rz * sa;
        tmpP.set(ax, 0, az);
        tmpE.set(0.05 * Math.sin(time * 1.1 + k * 1.7), heading, 0, 'YXZ');
        this.lighters.setMatrixAt(n, tmpM.compose(tmpP, tmpQ.setFromEuler(tmpE), tmpS));
        lamps.setXYZ(n, ax, (LAMP_UP + 0.3) * LIGHTER + 0.6, az);
      }
    }
    this.lighters.instanceMatrix.needsUpdate = lamps.needsUpdate = true;
  }
}
