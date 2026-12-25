import { about, apply, compose, POSE0, qEuler, qMul, v3, type Pose, type Quat, type Vec3 } from './space';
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
  cells: { x0: number; x1: number; z0: number; z1: number } | undefined;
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
  private readonly offLocal: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly nearAt: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly nearNormal: Vec3 = { x: 0, y: 1, z: 0 };
  private readonly marchAt: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly marchNormal: Vec3 = { x: 0, y: 1, z: 0 };
  private readonly rayHit: Hit = { t: 0, normal: { x: 0, y: 1, z: 0 }, part: '', point: { x: 0, y: 0, z: 0 } };
  private readonly floorA: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly floorB: Vec3 = { x: 0, y: 0, z: 0 };

  constructor(readonly plan: WorldPlan) {
    for (const part of plan.parts) this.byId.set(part.id, part);
    const depth = (p: Part): number => (p.parent ? 1 + depth(this.byId.get(p.parent)!) : 0);
    this.order = [...plan.parts].sort((a, b) => depth(a) - depth(b));
    this.parents = this.order.map((p) => (p.parent ? this.order.findIndex((q) => q.id === p.parent) : -1));
    for (const part of plan.parts) {
      for (const shape of part.shapes ?? []) this.bodies.push({ part: part.id, shape, pose: POSE0, wat: shape.at });
      for (const solid of part.solids) {
        const half = v3(solid.size.x / 2, solid.size.y / 2, solid.size.z / 2);
        const box: Box = { part: part.id, solid, q: solid.rot ? qEuler(solid.rot) : { x: 0, y: 0, z: 0, w: 1 }, at: solid.at, half, wq: { x: 0, y: 0, z: 0, w: 1 }, wat: solid.at, radius: Math.sqrt(half.x * half.x + half.y * half.y + half.z * half.z), cells: undefined, stamp: 0 };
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
      if (known && now && about && boxes && (i + this.calls) % LATE !== 0) {
        let allFar = true;
        for (let bi = 0; bi < boxes.length; bi++) {
          const b = boxes[bi]!;
          if (b.radius < 0) { allFar = false; break; }
          const dx = b.wat.x - about.x, dy = b.wat.y - about.y, dz = b.wat.z - about.z;
          const lim = b.radius + FAR;
          if (dx * dx + dy * dy + dz * dz <= lim * lim) { allFar = false; break; }
        }
        if (allFar) continue;
      }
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
    const r = (box.radius = Math.sqrt(box.half.x * box.half.x + box.half.y * box.half.y + box.half.z * box.half.z));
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
    box.cells = undefined;
  }

  /** Asks one shape how far off a world point is; more than `reach` is not worked out. */
  private off(b: Body, at: Vec3, reach: number, normal: Vec3): number {
    if (!b.pose) return Infinity;
    const limit = b.shape.radius + reach;
    const dx = at.x - b.wat.x, dy = at.y - b.wat.y, dz = at.z - b.wat.z;
    if (dx * dx + dy * dy + dz * dz > limit * limit) return Infinity;
    if (b.pose === POSE0) return b.shape.near(at, normal);
    // Unapply pose into scratch without allocating Vec3/Quat.
    const q = b.pose.q, p = b.pose.p;
    const vx = at.x - p.x, vy = at.y - p.y, vz = at.z - p.z;
    const qx = -q.x, qy = -q.y, qz = -q.z, qw = q.w;
    const tx = 2 * (qy * vz - qz * vy);
    const ty = 2 * (qz * vx - qx * vz);
    const tz = 2 * (qx * vy - qy * vx);
    const loc = this.offLocal;
    loc.x = vx + qw * tx + (qy * tz - qz * ty);
    loc.y = vy + qw * ty + (qz * tx - qx * tz);
    loc.z = vz + qw * tz + (qx * ty - qy * tx);
    const d = b.shape.near(loc, normal);
    // Rotate normal back into world space in place.
    const nx = normal.x, ny = normal.y, nz = normal.z;
    const rtx = 2 * (q.y * nz - q.z * ny);
    const rty = 2 * (q.z * nx - q.x * nz);
    const rtz = 2 * (q.x * ny - q.y * nx);
    normal.x = nx + qw * rtx + (q.y * rtz - q.z * rty);
    normal.y = ny + qw * rty + (q.z * rtx - q.x * rtz);
    normal.z = nz + qw * rtz + (q.x * rty - q.y * rtx);
    return d;
  }

  /** Every box a sphere overlaps, with the push that frees it, deepest first. */
  push(at: Vec3, r: number, skip?: PartId): Hit[] {
    const hits: Hit[] = [];
    const ax = at.x, ay = at.y, az = at.z;
    const stamp = ++this.stamp;
    const cx0 = Math.floor((ax - r) / CELL), cx1 = Math.floor((ax + r) / CELL);
    const cz0 = Math.floor((az - r) / CELL), cz1 = Math.floor((az + r) / CELL);
    for (let cx = cx0; cx <= cx1 + 1; cx++) {
      const tallPass = cx > cx1;
      const czStart = tallPass ? 0 : cz0;
      const czEnd = tallPass ? 0 : cz1;
      const base = cx * 100003;
      for (let cz = czStart; cz <= czEnd; cz++) {
        const list = tallPass ? this.tall : this.grid.get(base + cz);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const box = list[i]!;
          if (!tallPass) {
            if (box.stamp === stamp) continue;
            box.stamp = stamp;
          }
          if (box.radius < 0 || box.part === skip) continue;
          const dx = ax - box.wat.x, dy = ay - box.wat.y, dz = az - box.wat.z;
          const lim = box.radius + r;
          if (dx * dx + dy * dy + dz * dz > lim * lim) continue;
          const q = box.wq;
          const qx = -q.x, qy = -q.y, qz = -q.z, qw = q.w;
          const tx = 2 * (qy * dz - qz * dy), ty = 2 * (qz * dx - qx * dz), tz = 2 * (qx * dy - qy * dx);
          const lx = dx + qw * tx + (qy * tz - qz * ty);
          const ly = dy + qw * ty + (qz * tx - qx * tz);
          const lz = dz + qw * tz + (qx * ty - qy * tx);
          const clx = Math.max(-box.half.x, Math.min(box.half.x, lx));
          const cly = Math.max(-box.half.y, Math.min(box.half.y, ly));
          const clz = Math.max(-box.half.z, Math.min(box.half.z, lz));
          const ox = lx - clx, oy = ly - cly, oz = lz - clz;
          const d = Math.sqrt(ox * ox + oy * oy + oz * oz);
          if (d >= r) continue;
          let nx: number, ny: number, nz: number, depth: number;
          if (d > 1e-6) {
            nx = ox / d; ny = oy / d; nz = oz / d;
            depth = r - d;
          } else {
            // Inside: leave by the nearest face.
            const px = box.half.x - Math.abs(lx);
            const py = box.half.y - Math.abs(ly);
            const pz = box.half.z - Math.abs(lz);
            if (py <= px && py <= pz) { nx = 0; ny = Math.sign(ly) || 1; nz = 0; depth = py + r; }
            else if (px <= pz) { nx = Math.sign(lx) || 1; ny = 0; nz = 0; depth = px + r; }
            else { nx = 0; ny = 0; nz = Math.sign(lz) || 1; depth = pz + r; }
          }
          const rtx = 2 * (q.y * nz - q.z * ny), rty = 2 * (q.z * nx - q.x * nz), rtz = 2 * (q.x * ny - q.y * nx);
          hits.push({ t: depth, normal: { x: nx + qw * rtx + (q.y * rtz - q.z * rty), y: ny + qw * rty + (q.z * rtx - q.x * rtz), z: nz + qw * rtz + (q.x * rty - q.y * rtx) }, part: box.part, point: at });
        }
      }
    }
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i]!;
      if (b.part === skip) continue;
      const d = this.off(b, at, r, this.nearNormal);
      if (d < r) hits.push({ t: r - d, normal: { x: this.nearNormal.x, y: this.nearNormal.y, z: this.nearNormal.z }, part: b.part, point: at });
    }
    return hits.sort((a, b) => b.t - a.t);
  }

  /** Zero-allocation signed distance query into a caller-supplied `{ distance, nx, ny, nz }` record. */
  nearestInto(x: number, y: number, z: number, reach: number, out: { distance: number; nx: number; ny: number; nz: number }): PartId {
    let bestT = reach, bestNx = 0, bestNy = 1, bestNz = 0, bestPart: PartId = '';
    const stamp = ++this.stamp;
    const cx0 = Math.floor((x - reach) / CELL), cx1 = Math.floor((x + reach) / CELL);
    const cz0 = Math.floor((z - reach) / CELL), cz1 = Math.floor((z + reach) / CELL);
    for (let cx = cx0; cx <= cx1 + 1; cx++) {
      const tallPass = cx > cx1;
      const czStart = tallPass ? 0 : cz0;
      const czEnd = tallPass ? 0 : cz1;
      const base = cx * 100003;
      for (let cz = czStart; cz <= czEnd; cz++) {
        const list = tallPass ? this.tall : this.grid.get(base + cz);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const box = list[i]!;
          if (!tallPass) {
            if (box.stamp === stamp) continue;
            box.stamp = stamp;
          }
          if (box.radius < 0) continue;
          const dx = x - box.wat.x, dy = y - box.wat.y, dz = z - box.wat.z;
          const limit = (bestT < reach ? bestT : reach) + box.radius;
          if (dx * dx + dy * dy + dz * dz > limit * limit) continue;
          const q = box.wq;
          const iqx = -q.x, iqy = -q.y, iqz = -q.z, qw = q.w;
          const tx = 2 * (iqy * dz - iqz * dy), ty = 2 * (iqz * dx - iqx * dz), tz = 2 * (iqx * dy - iqy * dx);
          const lx = dx + qw * tx + (iqy * tz - iqz * ty);
          const ly = dy + qw * ty + (iqz * tx - iqx * tz);
          const lz = dz + qw * tz + (iqx * ty - iqy * tx);
          const qx = Math.abs(lx) - box.half.x;
          const qy = Math.abs(ly) - box.half.y;
          const qz = Math.abs(lz) - box.half.z;
          let d: number, nx: number, ny: number, nz: number;
          if (qx > 0 || qy > 0 || qz > 0) {
            const ox = (qx > 0 ? qx : 0) * Math.sign(lx);
            const oy = (qy > 0 ? qy : 0) * Math.sign(ly);
            const oz = (qz > 0 ? qz : 0) * Math.sign(lz);
            d = Math.sqrt(ox * ox + oy * oy + oz * oz);
            if (d >= bestT) continue;
            nx = ox / d; ny = oy / d; nz = oz / d;
          } else {
            d = qx >= qy ? (qx >= qz ? qx : qz) : (qy >= qz ? qy : qz);
            if (d >= bestT) continue;
            if (qx >= qy && qx >= qz) { nx = Math.sign(lx) || 1; ny = 0; nz = 0; }
            else if (qy >= qz) { nx = 0; ny = Math.sign(ly) || 1; nz = 0; }
            else { nx = 0; ny = 0; nz = Math.sign(lz) || 1; }
          }
          bestT = d;
          const rtx = 2 * (q.y * nz - q.z * ny), rty = 2 * (q.z * nx - q.x * nz), rtz = 2 * (q.x * ny - q.y * nx);
          bestNx = nx + qw * rtx + (q.y * rtz - q.z * rty);
          bestNy = ny + qw * rty + (q.z * rtx - q.x * rtz);
          bestNz = nz + qw * rtz + (q.x * rty - q.y * rtx);
          bestPart = box.part;
        }
      }
    }
    if (this.bodies.length > 0) {
      const at = this.nearAt;
      at.x = x; at.y = y; at.z = z;
      const n = this.nearNormal;
      for (let i = 0; i < this.bodies.length; i++) {
        const b = this.bodies[i]!;
        const d = this.off(b, at, bestT < reach ? bestT : reach, n);
        if (d < bestT) {
          bestT = d; bestNx = n.x; bestNy = n.y; bestNz = n.z; bestPart = b.part;
        }
      }
    }
    out.distance = bestT;
    out.nx = bestNx;
    out.ny = bestNy;
    out.nz = bestNz;
    return bestPart;
  }

  /** Signed distance to the nearest box within `reach`, its outward normal and part; distance is `reach` if none is nearer. */
  nearest(at: Vec3, reach: number): Hit {
    const tmp = { distance: reach, nx: 0, ny: 1, nz: 0 };
    const part = this.nearestInto(at.x, at.y, at.z, reach, tmp);
    return { t: tmp.distance, normal: { x: tmp.nx, y: tmp.ny, z: tmp.nz }, part, point: at };
  }

  /** First box a segment from a to b meets. */
  ray(a: Vec3, b: Vec3, skip?: (part: PartId) => boolean, reuse = false): Hit | undefined {
    const ax = a.x, ay = a.y, az = a.z;
    const dx = b.x - ax, dy = b.y - ay, dz = b.z - az;
    const lenSq = dx * dx + dy * dy + dz * dz;
    const length = Math.sqrt(lenSq);
    if (length < 1e-9) return undefined;
    let bestFound = false;
    let bestT = length, bestNx = 0, bestNy = 1, bestNz = 0, bestPart: PartId = '';
    let bestPx = 0, bestPy = 0, bestPz = 0;
    const stamp = ++this.stamp;
    const x0 = ax < b.x ? ax : b.x, x1 = ax > b.x ? ax : b.x;
    const z0 = az < b.z ? az : b.z, z1 = az > b.z ? az : b.z;
    const cx0 = Math.floor(x0 / CELL), cx1 = Math.floor(x1 / CELL);
    const cz0 = Math.floor(z0 / CELL), cz1 = Math.floor(z1 / CELL);
    for (let cx = cx0; cx <= cx1 + 1; cx++) {
      const tallPass = cx > cx1;
      const czStart = tallPass ? 0 : cz0;
      const czEnd = tallPass ? 0 : cz1;
      const base = cx * 100003;
      for (let cz = czStart; cz <= czEnd; cz++) {
        const list = tallPass ? this.tall : this.grid.get(base + cz);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const box = list[i]!;
          if (!tallPass) {
            if (box.stamp === stamp) continue;
            box.stamp = stamp;
          }
          if (box.radius < 0 || skip?.(box.part)) continue;
          // Reject boxes far from the segment.
          let t0 = ((box.wat.x - ax) * dx + (box.wat.y - ay) * dy + (box.wat.z - az) * dz) / lenSq;
          if (t0 < 0) t0 = 0;
          else if (t0 > 1) t0 = 1;
          const cxp = ax + dx * t0 - box.wat.x;
          const cyp = ay + dy * t0 - box.wat.y;
          const czp = az + dz * t0 - box.wat.z;
          if (cxp * cxp + cyp * cyp + czp * czp > box.radius * box.radius) continue;
          const q = box.wq;
          const iqx = -q.x, iqy = -q.y, iqz = -q.z, qw = q.w;
          const ax0 = ax - box.wat.x, ay0 = ay - box.wat.y, az0 = az - box.wat.z;
          const otx = 2 * (iqy * az0 - iqz * ay0), oty = 2 * (iqz * ax0 - iqx * az0), otz = 2 * (iqx * ay0 - iqy * ax0);
          const ox = ax0 + qw * otx + (iqy * otz - iqz * oty);
          const oy = ay0 + qw * oty + (iqz * otx - iqx * otz);
          const oz = az0 + qw * otz + (iqx * oty - iqy * otx);
          const vtx = 2 * (iqy * dz - iqz * dy), vty = 2 * (iqz * dx - iqx * dz), vtz = 2 * (iqx * dy - iqy * dx);
          const vx = dx + qw * vtx + (iqy * vtz - iqz * vty);
          const vy = dy + qw * vty + (iqz * vtx - iqx * vtz);
          const vz = dz + qw * vtz + (iqx * vty - iqy * vtx);
          let tin = 0, tout = 1, axis = -1, sign = 1;
          // X slab
          if (Math.abs(vx) < 1e-12) { if (ox < -box.half.x || ox > box.half.x) continue; }
          else {
            let t1 = (-box.half.x - ox) / vx, t2 = (box.half.x - ox) / vx, s = -1;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
            if (t1 > tin) { tin = t1; axis = 0; sign = s; }
            if (t2 < tout) tout = t2;
            if (tin > tout) continue;
          }
          // Y slab
          if (Math.abs(vy) < 1e-12) { if (oy < -box.half.y || oy > box.half.y) continue; }
          else {
            let t1 = (-box.half.y - oy) / vy, t2 = (box.half.y - oy) / vy, s = -1;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
            if (t1 > tin) { tin = t1; axis = 1; sign = s; }
            if (t2 < tout) tout = t2;
            if (tin > tout) continue;
          }
          // Z slab
          if (Math.abs(vz) < 1e-12) { if (oz < -box.half.z || oz > box.half.z) continue; }
          else {
            let t1 = (-box.half.z - oz) / vz, t2 = (box.half.z - oz) / vz, s = -1;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
            if (t1 > tin) { tin = t1; axis = 2; sign = s; }
            if (t2 < tout) tout = t2;
            if (tin > tout) continue;
          }
          if (axis < 0) continue; // starts inside
          const t = tin * length;
          if (bestFound && bestT <= t) continue;
          const nx = axis === 0 ? sign : 0, ny = axis === 1 ? sign : 0, nz = axis === 2 ? sign : 0;
          const rtx = 2 * (q.y * nz - q.z * ny), rty = 2 * (q.z * nx - q.x * nz), rtz = 2 * (q.x * ny - q.y * nx);
          bestFound = true;
          bestT = t;
          bestNx = nx + qw * rtx + (q.y * rtz - q.z * rty);
          bestNy = ny + qw * rty + (q.z * rtx - q.x * rtz);
          bestNz = nz + qw * rtz + (q.x * rty - q.y * rtx);
          bestPart = box.part;
          bestPx = ax + dx * tin;
          bestPy = ay + dy * tin;
          bestPz = az + dz * tin;
        }
      }
    }
    if (this.bodies.length > 0) {
      const dirX = dx / length, dirY = dy / length, dirZ = dz / length;
      const mAt = this.marchAt, mNormal = this.marchNormal;
      for (let i = 0; i < this.bodies.length; i++) {
        const body = this.bodies[i]!;
        if (skip?.(body.part) || !body.pose) continue;
        const limit = bestFound ? bestT : length;
        const tox = body.wat.x - ax, toy = body.wat.y - ay, toz = body.wat.z - az;
        const mid = tox * dirX + toy * dirY + toz * dirZ;
        const aside = tox * tox + toy * toy + toz * toz - mid * mid;
        const r = body.shape.radius;
        if (aside > r * r) continue;
        const half = Math.sqrt(r * r - aside);
        const end = limit < mid + half ? limit : mid + half;
        for (let t = mid - half > 0 ? mid - half : 0, k = 0; t < end && k < 64; k++) {
          mAt.x = ax + dirX * t; mAt.y = ay + dirY * t; mAt.z = az + dirZ * t;
          const d = this.off(body, mAt, Infinity, mNormal);
          if (d < 0.03) {
            if (k > 0) {
              bestFound = true;
              bestT = t;
              bestNx = mNormal.x; bestNy = mNormal.y; bestNz = mNormal.z;
              bestPart = body.part;
              bestPx = mAt.x; bestPy = mAt.y; bestPz = mAt.z;
            }
            break;
          }
          t += d * 0.7 > 0.02 ? d * 0.7 : 0.02;
        }
      }
    }
    if (!bestFound) return undefined;
    if (reuse) {
      const h = this.rayHit;
      h.t = bestT;
      h.normal.x = bestNx; h.normal.y = bestNy; h.normal.z = bestNz;
      h.part = bestPart;
      h.point.x = bestPx; h.point.y = bestPy; h.point.z = bestPz;
      return h;
    }
    return { t: bestT, normal: { x: bestNx, y: bestNy, z: bestNz }, part: bestPart, point: { x: bestPx, y: bestPy, z: bestPz } };
  }

  /** Highest surface under a point within `down` metres, looking from `up` metres above it. */
  floor(at: Vec3, up: number, down: number, skip?: (part: PartId) => boolean): Hit | undefined {
    this.floorA.x = at.x; this.floorA.y = at.y + up; this.floorA.z = at.z;
    this.floorB.x = at.x; this.floorB.y = at.y - down; this.floorB.z = at.z;
    return this.ray(this.floorA, this.floorB, skip);
  }

  /** Zero-allocation floor check into the internal scratch Hit. Valid until the next ray/floorAt call. */
  floorAt(x: number, y: number, z: number, up: number, down: number): Hit | undefined {
    this.floorA.x = x; this.floorA.y = y + up; this.floorA.z = z;
    this.floorB.x = x; this.floorB.y = y - down; this.floorB.z = z;
    return this.ray(this.floorA, this.floorB, undefined, true);
  }
}
