import { BufferGeometry, Color, Float32BufferAttribute, Group, type IUniform, Mesh, Vector4 } from 'three';
import { lampPoints, type Shared, stoneMaterial } from '../../render/matter';

/** Metres a second: a hull crosses the harbour in some four minutes. */
const SPEED = 4.5;
const LENGTH = 22;
const LAMP = new Color(34, 18, 6);
const LAMP_UP = 3.4;
/** Closed ways over open water: middle x and z, half widths, and where on it a hull starts, radians. One in the harbour, one south of the ring, one north-east. */
const WAYS = [
  [760, -640, 520, 130, 1.6],
  [1000, 900, 850, 250, -0.2],
  [1500, -1950, 800, 320, 4.5],
] as const;

/** A long low hull drawn to a raked point at both ends, like those moored at the landing, with a post for its lamp. */
function hull(): BufferGeometry {
  const half = LENGTH / 2;
  const ends = 24;
  const at: number[] = [];
  const index: number[] = [];
  const section = (t: number): [number, number][] => {
    const w = 0.115 * LENGTH * Math.max(1 - Math.abs(t) ** 2.3, 0) ** 0.95 + 0.03;
    const deck = 0.034 * LENGTH * (Math.max(1 - t * t, 0) ** 0.7 + Math.abs(t) ** 3);
    const keel = 0.05 * LENGTH * Math.max(1 - t * t, 0) ** 0.6 + 0.02;
    return [[0, deck + 0.15], [w * 0.95, deck + 0.05], [w, deck - 0.1], [w * 0.58, -keel * 0.5], [0, -keel], [-w * 0.58, -keel * 0.5], [-w, deck - 0.1], [-w * 0.95, deck + 0.05]];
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
 * What still moves here when nobody plays: three hulls under one lamp each, crossing slowly for as long as anyone looks.
 * Where a hull is follows from the time alone, and the sea reads the same places to draw the wakes.
 */
export class Life {
  readonly group = new Group();
  private readonly hulls: Group[];
  private readonly wakes: Vector4[];

  constructor(shared: Shared) {
    this.wakes = (shared.uHulls as IUniform<Vector4[]>).value;
    const shape = hull();
    const stuff = stoneMaterial(shared, { albedo: [0.09, 0.08, 0.07], sheen: 0.2 });
    this.hulls = WAYS.map(() => new Group().add(new Mesh(shape, stuff), lampPoints(shared, [-3, LAMP_UP + 0.3, 0], 1.6, LAMP)));
    this.group.add(...this.hulls);
    this.group.name = 'life';
  }

  update(time: number) {
    this.hulls.forEach((h, i) => {
      const [x, z, rx, rz, start] = WAYS[i]!;
      const a = start + (time * SPEED) / rx;
      const [dx, dz] = [-rx * Math.sin(a), rz * Math.cos(a)];
      const l = Math.hypot(dx, dz);
      h.position.set(x + rx * Math.cos(a), 0.06 * Math.sin(time * 0.9 + i), z + rz * Math.sin(a));
      h.rotation.set(0.02 * Math.sin(time * 0.7 + i * 2), Math.atan2(-dz, dx), 0.008 * Math.sin(time * 0.9 + i), 'YXZ');
      this.wakes[i]!.set(h.position.x, h.position.z, dx / l, dz / l);
    });
  }
}
