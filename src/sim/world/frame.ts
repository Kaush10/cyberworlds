import { about, apply, compose, POSE0, qConj, qEuler, qMul, qRot, sub, v3, type Pose, type Quat, type Vec3 } from './space';
import type { FreeBody, Part, PartId, Solid, WorldPlan } from './types';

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
}

export interface Hit {
  /** Distance along the ray, or penetration for a push. */
  t: number;
  normal: Vec3;
  part: PartId;
  point: Vec3;
}

const CELL = 64;

export class Frame {
  readonly order: Part[];
  readonly byId = new Map<PartId, Part>();
  private boxes: Box[] = [];
  private grid = new Map<number, number[]>();
  private tall: number[] = [];
  private seen: Pose[] = [];
  private goneSeen = -1;

  constructor(readonly plan: WorldPlan) {
    for (const part of plan.parts) this.byId.set(part.id, part);
    const depth = (p: Part): number => (p.parent ? 1 + depth(this.byId.get(p.parent)!) : 0);
    this.order = [...plan.parts].sort((a, b) => depth(a) - depth(b));
    for (const part of plan.parts)
      for (const solid of part.solids) {
        if (solid.ghost) continue;
        const half = v3(solid.size.x / 2, solid.size.y / 2, solid.size.z / 2);
        this.boxes.push({ part: part.id, solid, q: solid.rot ? qEuler(solid.rot) : { x: 0, y: 0, z: 0, w: 1 }, at: solid.at, half, wq: { x: 0, y: 0, z: 0, w: 1 }, wat: solid.at, radius: Math.hypot(half.x, half.y, half.z) });
      }
  }

  private memo = new Map<PartId, { parent: Pose; angle: number; pose: Pose }>();

  /** World pose of every part from its angle, its parent and any free fall. A part that did not move keeps its pose object. */
  poses(angles: Map<PartId, number>, free: Map<PartId, FreeBody>, out = new Map<PartId, Pose>()): Map<PartId, Pose> {
    for (const part of this.order) {
      const loose = free.get(part.id);
      if (loose) {
        out.set(part.id, loose.pose);
        continue;
      }
      const parent = part.parent ? (out.get(part.parent) ?? POSE0) : POSE0;
      const angle = angles.get(part.id) ?? part.angle ?? 0;
      const m = this.memo.get(part.id);
      if (m && m.parent === parent && m.angle === angle) {
        out.set(part.id, m.pose);
        continue;
      }
      const pose = part.pivot && angle !== 0 ? compose(parent, about(part.pivot.at, part.pivot.axis, angle)) : parent;
      this.memo.set(part.id, { parent, angle, pose });
      out.set(part.id, pose);
    }
    return out;
  }

  /** Re-files every box by where it stands now. Cheap enough to do whenever anything moved. */
  refresh(poses: Map<PartId, Pose>, gone: Set<PartId>): void {
    let same = this.seen.length === poses.size && this.goneSeen === gone.size;
    let i = 0;
    for (const pose of poses.values()) {
      if (this.seen[i] !== pose) same = false;
      this.seen[i++] = pose;
    }
    this.seen.length = i;
    if (same) return;
    this.goneSeen = gone.size;
    this.grid.clear();
    this.tall = [];
    this.boxes.forEach((box, i) => {
      if (gone.has(box.part)) {
        box.radius = -1;
        return;
      }
      box.radius = Math.hypot(box.half.x, box.half.y, box.half.z);
      const pose = poses.get(box.part) ?? POSE0;
      box.wq = qMul(pose.q, box.q);
      box.wat = apply(pose, box.at);
      const r = box.radius;
      if (r > CELL * 6) {
        this.tall.push(i);
        return;
      }
      for (let cx = Math.floor((box.wat.x - r) / CELL); cx <= Math.floor((box.wat.x + r) / CELL); cx++)
        for (let cz = Math.floor((box.wat.z - r) / CELL); cz <= Math.floor((box.wat.z + r) / CELL); cz++) {
          const key = cx * 100003 + cz;
          let list = this.grid.get(key);
          if (!list) this.grid.set(key, (list = []));
          list.push(i);
        }
    });
  }

  private near(x0: number, z0: number, x1: number, z1: number, visit: (box: Box) => void): void {
    const seen = new Set<number>();
    for (let cx = Math.floor(Math.min(x0, x1) / CELL); cx <= Math.floor(Math.max(x0, x1) / CELL); cx++)
      for (let cz = Math.floor(Math.min(z0, z1) / CELL); cz <= Math.floor(Math.max(z0, z1) / CELL); cz++)
        for (const i of this.grid.get(cx * 100003 + cz) ?? []) {
          if (seen.has(i)) continue;
          seen.add(i);
          visit(this.boxes[i]!);
        }
    for (const i of this.tall) visit(this.boxes[i]!);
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
    return best;
  }

  /** Highest surface under a point within `down` metres, looking from `up` metres above it. */
  floor(at: Vec3, up: number, down: number, skip?: (part: PartId) => boolean): Hit | undefined {
    return this.ray(v3(at.x, at.y + up, at.z), v3(at.x, at.y - down, at.z), skip);
  }
}
