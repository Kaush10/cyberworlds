import { Euler, Group, Matrix4, Quaternion, Vector3 } from 'three';
import type { Lot } from './city';
import { LEVEL } from './floor';
import { Copies, type Kit } from './kit';
import { sides, WALKS } from './walks';
import { fromDesign, matrix, type World } from './world';

const DESIGN = fromDesign(LEVEL);
/** The kit's y up in the design's z up. */
const UPRIGHT = new Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1);
const kitPlaced = (m: Matrix4) => DESIGN.clone().multiply(m).multiply(UPRIGHT);
const ease = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const POSES = ['back', 'wide', 'up', 'down', 'fwd', 'hang'] as const;
type Pose = (typeof POSES)[number];
const isPose = (s: string): s is Pose => (POSES as readonly string[]).includes(s);
const HEIGHT = 3.4;
/** How far off a person is still drawn in full, by half, and at all. */
const NEAR = 32, MIDDLE = 90, FAR = 900;
/** And how many at most in full. */
const FULL = 30;

interface Person {
  at: Vector3;
  size: number;
  yaw: number;
  lean: number;
  pose: Pose;
  dice: number;
  /** Set on those who are walking: which way, how far along they start, how far aside they keep. */
  walk: { path: Path; way: 1 | -1; from: number; aside: number } | null;
  mourner: boolean;
  lamp: boolean;
}

/** The middle line of a hung walk. */
class Path {
  readonly length: number;
  private readonly run: number[] = [0];
  constructor(private readonly p: Vector3[]) {
    for (let i = 1; i < p.length; i++) this.run.push(this.run[i - 1]! + p[i]!.distanceTo(p[i - 1]!));
    this.length = this.run.at(-1)!;
  }
  /** Where on the line a place is nearest, and how far it lies aside. */
  find(q: Vector3): { from: number; aside: number } {
    let best = 0;
    this.p.forEach((p, i) => p.distanceToSquared(q) < this.p[best]!.distanceToSquared(q) && (best = i));
    const i = Math.min(best, this.p.length - 2), d = this.p[i + 1]!.clone().sub(this.p[i]!).normalize(), v = q.clone().sub(this.p[i]!);
    return { from: this.run[i]! + v.dot(d), aside: v.x * -d.z + v.z * d.x };
  }
  /** Puts out at s metres along, aside metres to its right. */
  place(s: number, aside: number, out: Vector3): Vector3 {
    let i = Math.min(Math.floor((s / this.length) * (this.p.length - 1)), this.p.length - 2);
    while (i > 0 && this.run[i]! > s) i--;
    while (i < this.p.length - 2 && this.run[i + 1]! < s) i++;
    const a = this.p[i]!, b = this.p[i + 1]!, k = (s - this.run[i]!) / (this.run[i + 1]! - this.run[i]!);
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return out.set(a.x + (b.x - a.x) * k - ((b.z - a.z) / l) * aside, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k + ((b.x - a.x) / l) * aside);
  }
}

/** Who carries a lamp, of those the design set at each place. */
const LAMPS: Record<string, number> = { run: 0.12, missing: 0.5, waiting: 0.7 };

/** People, the terraces they stand on, their lamps, and the iron mouths when one is near. */
export class Near {
  readonly group = new Group();
  private readonly people: Person[];
  private readonly crowd: Record<Pose, [Copies, Copies, Copies]>;
  private readonly carried: Copies;
  /** In full, as from a kilometre, and thin. */
  private readonly open: Copies[];
  private readonly shut: Copies[];
  private readonly allMouthCopies: Copies[];
  private readonly allWalkerCopies: Copies[];
  private readonly personDists: Float32Array;
  private readonly mouthOrder: { m: Mouth; far: number }[];
  private readonly m = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly e = new Euler();
  private readonly at = new Vector3();
  private readonly size = new Vector3();
  private readonly lamp = new Matrix4();
  private readonly terraces: { copies: Copies; at: Vector3 }[];
  constructor(private readonly kit: Kit, world: World, mouths: readonly Mouth[]) {
    const balcony = (name: string) => kitPlaced(matrix(world.info.balcony[name]!));
    this.terraces = ([['terrace_15', 'great'], ['terrace_24', 'cost']] as const).map(([part, name]) => {
      const m = balcony(name);
      return { copies: new Copies(kit, part, 1).put([m]), at: new Vector3().setFromMatrixPosition(m) };
    });
    const lamps = ([['great', 12.2, [-1.1, -0.33, 0.55, 1.25]], ['cost', 21.2, [-1.5, -0.75, 0.95, 1.6]]] as const).flatMap(([name, r, turns]) => turns.map((a) => balcony(name).multiply(new Matrix4().makeTranslation(r * Math.cos(a), 0, -r * Math.sin(a)))));
    const stands = new Copies(kit, 'lamp', lamps.length).put(lamps);

    const paths = Object.fromEntries(WALKS.map((v) => {
      const [left, right] = sides(world, v);
      return [v, new Path(left.map((p, i) => p.clone().add(right[i]!).multiplyScalar(0.5)))];
    }));
    this.people = world.info.people.map(([view, x, y, z, h, yaw, lean, pose], i) => {
      // Those on a terrace are placed on it, those on a walk in the world.
      const floor = world.info.balcony[view], own = floor ? matrix(floor) : null;
      if (floor) yaw += Math.atan2(floor[4]!, floor[0]!);
      const at = new Vector3(x, y, z);
      if (own) at.applyMatrix4(own);
      at.applyMatrix4(DESIGN);
      const path: Path | undefined = paths[view], dice = (i * 0.618034) % 1;
      const p: Person = { at, size: h / HEIGHT, yaw, lean, pose: isPose(pose) ? pose : 'back', dice, walk: null, mourner: view === 'cost', lamp: dice < (LAMPS[view] ?? 0) };
      if (path && pose !== 'down') {
        const ahead = path.place(1, 0, new Vector3()).sub(path.place(0, 0, new Vector3()));
        p.walk = { path, way: ahead.x * Math.cos(yaw) - ahead.z * Math.sin(yaw) > 0 ? 1 : -1, ...path.find(at) };
      }
      return p;
    });
    const room = this.people.length;
    this.crowd = Object.fromEntries(POSES.map((p) => [p, [new Copies(kit, `person_${p}`, 90), new Copies(kit, `person_${p}_mid`, 120), new Copies(kit, `person_${p}_far`, room)]])) as unknown as typeof this.crowd;
    this.carried = new Copies(kit, 'lamp_carried', 80);
    const levels = (name: string) => [new Copies(kit, name, 1), new Copies(kit, `${name}_far`, 9), new Copies(kit, `${name}_thin`, mouths.length)];
    this.open = levels('mouth_open');
    this.shut = levels('mouth_closed');
    this.allMouthCopies = [...this.shut, ...this.open];
    this.allWalkerCopies = [...Object.values(this.crowd).flat(), this.carried];
    this.personDists = new Float32Array(this.people.length);
    this.mouthOrder = mouths.map((m) => ({ m, far: 0 }));
    this.group.add(stands.group, this.carried.group, ...this.allMouthCopies.map((c) => c.group), ...this.terraces.map((t) => t.copies.group), ...Object.values(this.crowd).flatMap((l) => l.map((c) => c.group)));
  }

  update(eye: Vector3, time: number, lot: Lot) {
    // The wind is one for all: long and short breaths of it.
    this.kit.gust.value = 0.35 + 0.35 * Math.sin(time * 0.31) * Math.sin(time * 0.113 + 1) + (lot === 'gone' ? 0 : 0.9 * ease(16, 34, lot) * Math.exp(-Math.max(lot - 34, 0) / 14));
    for (let i = 0; i < this.terraces.length; i++) {
      const t = this.terraces[i]!;
      t.copies.group.visible = t.at.distanceTo(eye) < 1500;
    }
    this.walkers(eye, time, lot);
    this.iron(eye, lot);
  }

  private walkers(eye: Vector3, time: number, lot: Lot) {
    const all = this.allWalkerCopies;
    for (let i = 0; i < all.length; i++) all[i]!.begin();
    const { m, turn, e, at, size, lamp, personDists } = this;
    for (let i = 0; i < this.people.length; i++) personDists[i] = this.people[i]!.at.distanceTo(eye);
    personDists.sort();
    const near = Math.min(NEAR, personDists[FULL] ?? NEAR);
    for (let i = 0; i < this.people.length; i++) {
      const p = this.people[i]!;
      let yaw = p.yaw;
      at.copy(p.at);
      if (p.walk) {
        const { path, way, from, aside } = p.walk;
        // They are carried as much as they walk: each at its own pace, quicker in a gust.
        const s = (((from + way * (time * (1 + 0.7 * p.dice) + 0.5 * Math.sin(time * 0.9 + p.dice * 30))) % path.length) + path.length) % path.length;
        path.place(s, aside, at);
        at.y += 0.05 * Math.max(0, Math.sin(time * 2.1 + p.dice * 50));
        yaw += 0.08 * Math.sin(time * 0.7 + p.dice * 20);
      }
      const far = at.distanceTo(eye);
      if (far > FAR) continue;
      let lean = p.lean + 0.02 * Math.sin(time * 1.571 + p.dice * 6);
      if (p.mourner && lot !== 'gone') {
        // The crowd leans as one after what falls, and is a long time coming back.
        const t = lot - 0.7 * p.dice;
        lean += -0.10 * (1 - ease(-1, 1.5, t)) + 0.27 * ease(0.8, 7.5, t) * (1 - 0.8 * ease(30, 48, t));
      }
      e.set(0, yaw, -lean, 'YZX');
      turn.setFromEuler(e);
      m.compose(at, turn, size.setScalar(p.size));
      this.crowd[p.pose][far < near ? 0 : far < MIDDLE ? 1 : 2].add(m, p.dice);
      if (p.lamp && far < 400) this.carried.add(lamp.makeTranslation(0.62, 1.7, 0.1).premultiply(m));
    }
    for (let i = 0; i < all.length; i++) all[i]!.end();
  }

  /** Every coupling of the city: one in full, a handful as they are a kilometre off, the rest thin. */
  private iron(eye: Vector3, lot: Lot) {
    for (let i = 0; i < this.allMouthCopies.length; i++) this.allMouthCopies[i]!.begin();
    const opening = lot !== 'gone' && lot >= -1 && lot < 4;
    const all = this.mouthOrder;
    for (let i = 0; i < all.length; i++) {
      const entry = all[i]!;
      entry.far = entry.m.own && opening ? 0 : entry.m.at.distanceTo(eye) / entry.m.size;
    }
    all.sort((a, b) => a.far - b.far);
    for (let k = 0; k < all.length; k++) {
      const { m, far } = all[k]!;
      const level = k === 0 && far < 260 ? 0 : k < 9 && far < 1500 ? 1 : 2;
      if (m.shut || (m.own && lot !== 'gone' && lot < 0)) this.shut[level]!.add(m.from);
      // A second and a half, all fingers together, and a little spring at the end.
      else this.open[level]!.add(m.from, 0, m.own && lot !== 'gone' ? ease(0, 1.5, lot) + 0.05 * Math.sin(Math.max(lot - 1.5, 0) * 5) * Math.exp(-Math.max(lot - 1.5, 0)) * (lot > 1.5 ? 1 : 0) : 1);
    }
    for (let i = 0; i < this.allMouthCopies.length; i++) this.allMouthCopies[i]!.end();
  }
}

export interface Mouth {
  /** From the kit's metres to the world. */
  from: Matrix4;
  at: Vector3;
  size: number;
  /** A town hangs from it. */
  shut: boolean;
  /** The one that is let go. */
  own: boolean;
}
/** The arm's end stays inside the collar. */
const SUNK = 34;
/** The design's plain mouth is one unit wide: the kit's stands 94 metres to that. */
const OPEN = new Matrix4().makeScale(1 / 94, 1 / 94, 1 / 94).multiply(new Matrix4().makeTranslation(0, 0, -SUNK)).multiply(UPRIGHT);
export const openMouth = (rows: number[]): Mouth => mouth(DESIGN.clone().multiply(matrix(rows)).multiply(OPEN), false);
/** The mouth over a town, size 1 for a great one. */
export const shutMouth = (rows: number[], size: number): Mouth =>
  mouth(DESIGN.clone().multiply(new Matrix4().makeTranslation(0, 0, -SUNK * size)).multiply(matrix(rows)).multiply(new Matrix4().makeScale(size, size, size)).multiply(UPRIGHT), true);
const mouth = (from: Matrix4, shut: boolean): Mouth => ({ from, at: new Vector3().setFromMatrixPosition(from), size: from.getMaxScaleOnAxis(), shut, own: false });
/** How far below its arm's end a great town begins: the mouth fills the gap. */
export const NECK = 130;
/** What is left of the mouth on a town let go, in the town's own frame. */
export const ROOT = new Matrix4().makeTranslation(0, 0, 96).multiply(UPRIGHT);
