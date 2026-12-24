import { about, add, apply, compose, dot, POSE0, qConj, qEuler, qMul, qRot, scale, sub, turn, unapply, v3, type Pose, type Quat, type Vec3 } from './space';
import type { FreeBody, Part, PartId, Shape, Solid, WorldPlan } from './types';

/**
 * Where everything stands this instant, and what is solid there. Built once per plan; poses are refreshed
 * every step and the grid only when a part has moved.
 */

interface Box {
  part: PartId;
  solid: Solid;
  /** The box's turn and centre in its part's space. */
  q: Quat;
  at: Vec3;
  half: Vec3;
  /** World centre and turn, refreshed with the grid. */
  wq: Quat;
  wat: Vec3;
  radius: number;
  /** The grid cells it is filed under. */
  cells?: { x0: number; x1: number; z0: number; z1: number };
  /** The last question that looked at it. */
  stamp: number;
}

/** A shape where it stands now. */
interface Body {
  part: PartId;
  shape: Shape;
  /** Undefined while its part is gone. */
  pose: Pose | undefined;
  wat: Vec3;
}

export interface Hit {
  /** Distance along the ray, or penetration for a push. */
  t: number;
  normal: Vec3;
  part: PartId;
  point: Vec3;
}

const CELL = 64;
const TALL = CELL * 6;
/** Metres from the Voyager past which a moving part is filed again only one call in so many. */
const FAR = 90;
const LATE = 12;

export class Frame {
  readonly order: Part[];
  /** Where each part's parent stands in `order`; -1 for none. */
  private readonly parents: number[];
  readonly byId = new Map<PartId, Part>();
  private byPart = new Map<PartId, Box[]>();
  private grid = new Map<number, Box[]>();
  /** Boxes too long to file: every question asks them. */
  private tall: Box[] = [];
  /** Shapes are few and smooth: every question asks all of them, by the ball that holds each. */
  private bodies: Body[] = [];
  /** The pose each part was last filed at; undefined for a part that is gone. */
  private seen = new Map<PartId, Pose | undefined>();
  private stamp = 0;
  private calls = 0;

  constructor(readonly plan: WorldPlan) {
    for (const part of plan.parts) this.byId.set(part.id, part);
    const depth = (p: Part): number => (p.parent ? 1 + depth(this.byId.get(p.parent)!) : 0);
    this.order = [...plan.parts].sort((a, b) => depth(a) - depth(b));
    this.parents = this.order.map((p) => (p.parent ? this.order.findIndex((q) => q.id === p.parent) : -1));
    for (const part of plan.parts) {
      for (const shape of part.shapes ?? []) this.bodies.push({ part: part.id, shape, pose: POSE0, wat: shape.at });
      for (const solid of part.solids) {
        const half = v3(solid.size.x / 2, solid.size.y / 2, solid.size.z / 2);
        const box: Box = { part: part.id, solid, q: solid.rot ? qEuler(solid.rot) : { x: 0, y: 0, z: 0, w: 1 }, at: solid.at, half, wq: { x: 0, y: 0, z: 0, w: 1 }, wat: solid.at, radius: Math.hypot(half.x, half.y, half.z), stamp: 0 };
        const own = this.byPart.get(part.id);
        if (own) own.push(box);
        else this.byPart.set(part.id, [box]);
        if (box.radius > TALL) this.tall.push(box);
      }
    }
  }

  /** What each part's pose was last worked out from, in `order`, and the map it was last written to. */
  private memo: { parent: Pose | undefined; angle: number; pose: Pose }[] = [];
  private memoOut?: Map<PartId, Pose>;

  /** World pose of every part from its angle, its parent and any free fall. A part that did not move keeps its pose object. */
  poses(angles: Map<PartId, number>, free: Map<PartId, FreeBody>, out = new Map<PartId, Pose>()): Map<PartId, Pose> {
    const fresh = this.memoOut !== out;
    this.memoOut = out;
    for (let i = 0; i < this.order.length; i++) {
      const part = this.order[i]!;
      const m = (this.memo[i] ??= { parent: undefined, angle: NaN, pose: POSE0 });
      const was = m.pose;
      const loose = free.size > 0 ? free.get(part.id) : undefined;
      if (loose) {
        m.pose = loose.pose;
        m.parent = undefined;
      } else {
        const up = this.parents[i]!;
        const parent = up < 0 ? POSE0 : this.memo[up]!.pose;
        const angle = part.pivot ? (angles.get(part.id) ?? part.angle ?? 0) : 0;
        if (m.parent !== parent || m.angle !== angle) {
          m.parent = parent;
          m.angle = angle;
          m.pose = part.pivot && angle !== 0 ? compose(parent, about(part.pivot.at, part.pivot.axis, angle)) : parent;
        }
      }
      if (fresh || m.pose !== was) out.set(part.id, m.pose);
    }
    return out;
  }

  /**
   * Re-files the boxes of every part that moved, came or went since the last call, and leaves the rest where they are.
   * What moves far from `about` waits its turn, one call in LATE: when the whole ring turns, that is nearly all of it.
   */
  refresh(poses: Map<PartId, Pose>, gone: Set<PartId>, about?: Vec3): void {
    this.calls++;
    let i = 0;
    for (const [id, pose] of poses) {
      i++;
      const now = gone.has(id) ? undefined : pose;
      const known = this.seen.has(id);
      if (known && this.seen.get(id) === now) continue;
      const boxes = this.byPart.get(id);
      if (known && now && about && boxes && (i + this.calls) % LATE !== 0 && boxes.every((b) => b.radius >= 0 && Math.hypot(b.wat.x - about.x, b.wat.y - about.y, b.wat.z - about.z) > b.radius + FAR)) continue;
      this.seen.set(id, now);
      for (const box of boxes ?? []) this.file(box, now);
      for (const b of this.bodies) if (b.part === id) (b.pose = now), now && (b.wat = apply(now, b.shape.at));
    }
  }

  /** Files one box under the grid cells it now covers; with no pose it is taken out of the world. */
  private file(box: Box, pose: Pose | undefined): void {
    if (!pose) {
      this.unfile(box);
      box.radius = -1;
      return;
    }
    const r = (box.radius = Math.hypot(box.half.x, box.half.y, box.half.z));
    box.wq = qMul(pose.q, box.q);
    box.wat = apply(pose, box.at);
    if (r > TALL) return;
    const x0 = Math.floor((box.wat.x - r) / CELL);
    const x1 = Math.floor((box.wat.x + r) / CELL);
    const z0 = Math.floor((box.wat.z - r) / CELL);
    const z1 = Math.floor((box.wat.z + r) / CELL);
    const c = box.cells;
    if (c && c.x0 === x0 && c.x1 === x1 && c.z0 === z0 && c.z1 === z1) return;
    this.unfile(box);
    box.cells = { x0, x1, z0, z1 };
    for (let cx = x0; cx <= x1; cx++)
      for (let cz = z0; cz <= z1; cz++) {
        const key = cx * 100003 + cz;
        const list = this.grid.get(key);
        if (list) list.push(box);
        else this.grid.set(key, [box]);
      }
  }

  private unfile(box: Box): void {
    const c = box.cells;
    if (!c) return;
    for (let cx = c.x0; cx <= c.x1; cx++)
      for (let cz = c.z0; cz <= c.z1; cz++) {
        const list = this.grid.get(cx * 100003 + cz)!;
        list.splice(list.indexOf(box), 1);
      }
    delete box.cells;
  }

  private near(x0: number, z0: number, x1: number, z1: number, visit: (box: Box) => void): void {
    const stamp = ++this.stamp;
    for (let cx = Math.floor(Math.min(x0, x1) / CELL); cx <= Math.floor(Math.max(x0, x1) / CELL); cx++)
      for (let cz = Math.floor(Math.min(z0, z1) / CELL); cz <= Math.floor(Math.max(z0, z1) / CELL); cz++) {
        const list = this.grid.get(cx * 100003 + cz);
        if (!list) continue;
        for (const box of list) {
          if (box.stamp === stamp) continue;
          box.stamp = stamp;
          visit(box);
        }
      }
    for (const box of this.tall) visit(box);
  }

  /** Asks one shape how far off a world point is; more than `reach` is not worked out. */
  private off(b: Body, at: Vec3, reach: number, normal: Vec3): number {
    if (!b.pose) return Infinity;
    const limit = b.shape.radius + reach;
    if ((at.x - b.wat.x) ** 2 + (at.y - b.wat.y) ** 2 + (at.z - b.wat.z) ** 2 > limit * limit) return Infinity;
    if (b.pose === POSE0) return b.shape.near(at, normal);
    const d = b.shape.near(unapply(b.pose, at), normal);
    Object.assign(normal, turn(b.pose, normal));
    return d;
  }

  /** Every box a sphere overlaps, with the push that frees it, deepest first. */
  push(at: Vec3, r: number, skip?: PartId): Hit[] {
    const hits: Hit[] = [];
    this.near(at.x - r, at.z - r, at.x + r, at.z + r, (box) => {
      if (box.radius < 0 || box.part === skip) return;
      const dx = at.x - box.wat.x;
      const dy = at.y - box.wat.y;
      const dz = at.z - box.wat.z;
      if (dx * dx + dy * dy + dz * dz > (box.radius + r) ** 2) return;
      const local = qRot(qConj(box.wq), v3(dx, dy, dz));
      const c = v3(Math.max(-box.half.x, Math.min(box.half.x, local.x)), Math.max(-box.half.y, Math.min(box.half.y, local.y)), Math.max(-box.half.z, Math.min(box.half.z, local.z)));
      const off = sub(local, c);
      const d = Math.hypot(off.x, off.y, off.z);
      if (d >= r) return;
      let n: Vec3;
      let depth: number;
      if (d > 1e-6) {
        n = v3(off.x / d, off.y / d, off.z / d);
        depth = r - d;
      } else {
        // Inside: leave by the nearest face.
        const px = box.half.x - Math.abs(local.x);
        const py = box.half.y - Math.abs(local.y);
        const pz = box.half.z - Math.abs(local.z);
        if (py <= px && py <= pz) n = v3(0, Math.sign(local.y) || 1, 0), (depth = py + r);
        else if (px <= pz) n = v3(Math.sign(local.x) || 1, 0, 0), (depth = px + r);
        else n = v3(0, 0, Math.sign(local.z) || 1), (depth = pz + r);
      }
      hits.push({ t: depth, normal: qRot(box.wq, n), part: box.part, point: at });
    });
    for (const b of this.bodies) {
      const normal = v3(), d = b.part === skip ? Infinity : this.off(b, at, r, normal);
      if (d < r) hits.push({ t: r - d, normal, part: b.part, point: at });
    }
    return hits.sort((a, b) => b.t - a.t);
  }

  /** Signed distance to the nearest box within `reach`, its outward normal and part; distance is `reach` if none is nearer. */
  nearest(at: Vec3, reach: number): Hit {
    let best: Hit = { t: reach, normal: v3(0, 1, 0), part: '', point: at };
    this.near(at.x - reach, at.z - reach, at.x + reach, at.z + reach, (box) => {
      if (box.radius < 0) return;
      const dx = at.x - box.wat.x;
      const dy = at.y - box.wat.y;
      const dz = at.z - box.wat.z;
      const limit = Math.min(best.t, reach) + box.radius;
      if (dx * dx + dy * dy + dz * dz > limit * limit) return;
      const local = qRot(qConj(box.wq), v3(dx, dy, dz));
      const qx = Math.abs(local.x) - box.half.x;
      const qy = Math.abs(local.y) - box.half.y;
      const qz = Math.abs(local.z) - box.half.z;
      let d: number;
      let n: Vec3;
      if (qx > 0 || qy > 0 || qz > 0) {
        const ox = Math.max(qx, 0) * Math.sign(local.x);
        const oy = Math.max(qy, 0) * Math.sign(local.y);
        const oz = Math.max(qz, 0) * Math.sign(local.z);
        d = Math.hypot(ox, oy, oz);
        n = v3(ox / d, oy / d, oz / d);
      } else {
        d = Math.max(qx, qy, qz);
        n = qx >= qy && qx >= qz ? v3(Math.sign(local.x) || 1, 0, 0) : qy >= qz ? v3(0, Math.sign(local.y) || 1, 0) : v3(0, 0, Math.sign(local.z) || 1);
      }
      if (d < best.t) best = { t: d, normal: qRot(box.wq, n), part: box.part, point: at };
    });
    for (const b of this.bodies) {
      const normal = v3(), d = this.off(b, at, Math.min(best.t, reach), normal);
      if (d < best.t) best = { t: d, normal, part: b.part, point: at };
    }
    return best;
  }

  /** First box a segment from a to b meets. */
  ray(a: Vec3, b: Vec3, skip?: (part: PartId) => boolean): Hit | undefined {
    const d = sub(b, a);
    const length = Math.hypot(d.x, d.y, d.z);
    if (length < 1e-9) return undefined;
    let best: Hit | undefined;
    const pad = 0;
    this.near(Math.min(a.x, b.x) - pad, Math.min(a.z, b.z) - pad, Math.max(a.x, b.x) + pad, Math.max(a.z, b.z) + pad, (box) => {
      if (box.radius < 0 || skip?.(box.part)) return;
      // Reject boxes far from the segment.
      const t0 = Math.max(0, Math.min(1, ((box.wat.x - a.x) * d.x + (box.wat.y - a.y) * d.y + (box.wat.z - a.z) * d.z) / (length * length)));
      const cx = a.x + d.x * t0 - box.wat.x;
      const cy = a.y + d.y * t0 - box.wat.y;
      const cz = a.z + d.z * t0 - box.wat.z;
      if (cx * cx + cy * cy + cz * cz > box.radius * box.radius) return;
      const inv = qConj(box.wq);
      const o = qRot(inv, sub(a, box.wat));
      const v = qRot(inv, d);
      let tin = 0;
      let tout = 1;
      let axis = -1;
      let sign = 1;
      const ax = [o.x, o.y, o.z];
      const av = [v.x, v.y, v.z];
      const ah = [box.half.x, box.half.y, box.half.z];
      for (let k = 0; k < 3; k++) {
        const ok = ax[k]!;
        const vk = av[k]!;
        const hk = ah[k]!;
        if (Math.abs(vk) < 1e-12) {
          if (ok < -hk || ok > hk) return;
          continue;
        }
        let t1 = (-hk - ok) / vk;
        let t2 = (hk - ok) / vk;
        let s = -1;
        if (t1 > t2) [t1, t2, s] = [t2, t1, 1];
        if (t1 > tin) (tin = t1), (axis = k), (sign = s);
        if (t2 < tout) tout = t2;
        if (tin > tout) return;
      }
      if (axis < 0) return; // starts inside
      const t = tin * length;
      if (best && best.t <= t) return;
      const n = qRot(box.wq, v3(axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0));
      best = { t, normal: n, part: box.part, point: v3(a.x + d.x * tin, a.y + d.y * tin, a.z + d.z * tin) };
    });
    for (const b of this.bodies) if (!skip?.(b.part)) best = this.march(b, a, scale(d, 1 / length), best?.t ?? length) ?? best;
    return best;
  }

  /** Feels its way along a ray to a shape's skin. One that only grazes it for long meets nothing. */
  private march(b: Body, a: Vec3, dir: Vec3, length: number): Hit | undefined {
    if (!b.pose) return undefined;
    const to = sub(b.wat, a), mid = dot(to, dir), aside = dot(to, to) - mid * mid, r = b.shape.radius;
    if (aside > r * r) return undefined;
    const half = Math.sqrt(r * r - aside), end = Math.min(length, mid + half), normal = v3();
    for (let t = Math.max(0, mid - half), k = 0; t < end && k < 64; k++) {
      const at = add(a, scale(dir, t)), d = this.off(b, at, Infinity, normal);
      if (d < 0.03) return k === 0 ? undefined : { t, normal, part: b.part, point: at };
      t += Math.max(d * 0.7, 0.02);
    }
    return undefined;
  }

  /** Highest surface under a point within `down` metres, looking from `up` metres above it. */
  floor(at: Vec3, up: number, down: number, skip?: (part: PartId) => boolean): Hit | undefined {
    return this.ray(v3(at.x, at.y + up, at.z), v3(at.x, at.y - down, at.z), skip);
  }
}
