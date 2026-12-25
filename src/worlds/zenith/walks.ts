import { Group, Matrix4, Vector3 } from 'three';
import { LEVEL } from './floor';
import { Copies, type Kit } from './kit';
import { fromDesign, type World } from './world';

const DESIGN = fromDesign(LEVEL);
export const WALKS = ['run', 'missing', 'waiting'] as const;
export type Walk = (typeof WALKS)[number];
/** The walk whose town is gone ends in the air: this many metres short of where it was tied. */
const TORN = 34;

/** The two sides of a hung walk, place by place. */
export function sides(world: World, walk: Walk): [Vector3[], Vector3[]] {
  const at = world.metres(`${walk}/tile/v`, world.box(`${walk}/tile`)), n = at.length / 6;
  const side = (from: number) => Array.from({ length: n }, (_, i) => new Vector3(at[(from + i) * 3]!, at[(from + i) * 3 + 1]!, at[(from + i) * 3 + 2]!).applyMatrix4(DESIGN));
  return [side(0), side(n)];
}

interface Piece { at: Vector3; m: Matrix4; i: number }
const NEAR = 46, FAR = 900, LAMPS = 420;

/** What the walks end in: a lip rolled like the front of a wing with its comb on it, lamps set in the floor, and one torn end. */
export class Walks {
  readonly group = new Group();
  /** Every lamp, for the points that stand for them from afar. */
  readonly lamps: Vector3[] = [];
  private readonly pieces: Piece[] = [];
  private readonly stands: Piece[] = [];
  private readonly near: Copies[];
  private readonly far: Copies;
  private readonly lamp: Copies;
  private readonly allCopies: Copies[];

  constructor(kit: Kit, world: World) {
    const up = new Vector3(0, 1, 0), out = new Vector3(), along = new Vector3(), a = new Vector3();
    for (const walk of WALKS) {
      const both = sides(world, walk);
      both.forEach((side, k) => {
        const over = both[1 - k]!;
        let run = 0, next = 0, lit = 12;
        const long = side.reduce((s, p, i) => s + (i ? p.distanceTo(side[i - 1]!) : 0), 0), end = walk === 'missing' ? long - TORN : long;
        for (let i = 0; i + 1 < side.length; i++) {
          const p = side[i]!, q = side[i + 1]!, step = p.distanceTo(q);
          along.copy(q).sub(p).divideScalar(step);
          out.copy(p).sub(over[i]!);
          out.addScaledVector(along, -out.dot(along)).normalize();
          for (; next < run + step && next + 4 <= end; next += 4) {
            a.copy(p).addScaledVector(along, next - run);
            // x along, y up, the kit's z back into the floor: which way along follows from the two.
            const z = out.clone().negate(), x = along.clone().multiplyScalar(Math.sign(up.clone().cross(z).dot(along))), y = z.clone().cross(x);
            if (x.dot(along) < 0) a.addScaledVector(along, 4);
            a.y += 0.02;
            this.pieces.push({ at: a.clone(), m: new Matrix4().makeBasis(x, y, z).setPosition(a), i: this.pieces.length });
          }
          for (; lit < run + step && lit < end - 8; lit += 24) {
            a.copy(p).addScaledVector(along, lit - run).addScaledVector(out, -2.8);
            this.stands.push({ at: a.clone(), m: new Matrix4().makeRotationY(lit).setPosition(a), i: 0 });
            this.lamps.push(a.clone().addScaledVector(up, 0.5));
          }
          run += step;
        }
      });
      if (walk === 'missing') {
        const middle = both[0].map((p, i) => p.clone().add(both[1][i]!).multiplyScalar(0.5)), wide = both[0].map((p, i) => p.distanceTo(both[1][i]!));
        let i = middle.length - 1, left = TORN;
        while (left > 0 && i > 0) left -= middle[i]!.distanceTo(middle[--i]!);
        along.copy(middle[i]!).sub(middle[i - 1]!).normalize();
        const z = along.clone().cross(up).normalize(), k = wide[i]! / 16;
        this.group.add(new Copies(kit, 'walk_end', 1).put([new Matrix4().makeBasis(along, z.clone().cross(along), z).scale(new Vector3(1, 1, k)).setPosition(middle[i]!)]).group);
        this.torn = i / (middle.length - 1);
      }
    }
    this.near = ['edge_a', 'edge_b', 'edge_c'].map((name) => new Copies(kit, name, 24));
    this.far = new Copies(kit, 'edge_far', this.pieces.length);
    this.lamp = new Copies(kit, 'lamp', this.stands.length);
    this.allCopies = [...this.near, this.far, this.lamp];
    this.group.add(...this.allCopies.map((c) => c.group));
  }
  /** Up to which share of its length the torn walk still has a floor. */
  readonly torn: number = 1;

  update(eye: Vector3) {
    const all = this.allCopies;
    for (let i = 0; i < all.length; i++) all[i]!.begin();
    for (let k = 0; k < this.pieces.length; k++) {
      const { at, m, i } = this.pieces[k]!;
      const d = at.distanceTo(eye);
      if (d < FAR) (d < NEAR ? this.near[i % 3]! : this.far).add(m, (i * 0.618) % 1);
    }
    for (let k = 0; k < this.stands.length; k++) {
      const { at, m } = this.stands[k]!;
      if (at.distanceTo(eye) < LAMPS) this.lamp.add(m);
    }
    for (let i = 0; i < all.length; i++) all[i]!.end();
  }
}
