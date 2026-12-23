import type { Vec3 } from './math';

/**
 * Collision primitives. The Blender generators write these in model space, or in the space of the node named by
 * `node` for files placed one node at a time, or in the space of the moving node named by `mover`.
 * A capsule with `rb` is a round cone: radius `r` at `a`, `rb` at `b`. A ring with `h` has a square-cut tube, `r` either
 * side of its radius and `h` either side of its plane, so with `R` equal to `r` it is a flat drum.
 * A box turns by `yaw` about the vertical, or, given `axes`, lies along them: its local x and y as unit vectors.
 */
export type Solid =
  | { kind: 'capsule'; a: Triple; b: Triple; r: number; rb?: number; mover?: string; node?: string }
  | { kind: 'ring'; c: Triple; n: Triple; R: number; r: number; h?: number; mover?: string; node?: string }
  | { kind: 'box'; c: Triple; h: Triple; yaw: number; axes?: [Triple, Triple]; mover?: string; node?: string };

export type Triple = [number, number, number];

/**
 * How a moving node moves: its model-space pose through the model's clip, sampled evenly from start to end as
 * column-major 4x4 matrices (one frame if it has no clip), and the rate in rad/s it spins about its own up axis.
 */
export interface Mover {
  frames: readonly (readonly number[])[];
  spin?: number;
}

/** A model's collision as its generator wrote it. */
export interface Colliders {
  solids: readonly Solid[];
  movers?: Readonly<Record<string, Mover>>;
}

export interface Placement {
  x: number;
  y: number;
  z: number;
  /** Radians about +Y. */
  yaw: number;
  scale: number;
}

/** Solids that ride a structure's moving nodes, in each node's own space, and how those nodes move. */
export interface Moving {
  at: Placement;
  solids: readonly Solid[];
  movers: Readonly<Record<string, Mover>>;
}

export interface Hit {
  distance: number;
  /** Outward surface normal at the nearest point. */
  nx: number;
  ny: number;
  nz: number;
}

/** A solid with the sphere that bounds it, so a query can skip it without measuring. */
interface Bounded {
  solid: Solid;
  x: number;
  y: number;
  z: number;
  radius: number;
}

/** A sphere holding everything under it in a structure's sphere tree: two smaller nodes, or a few solids. */
interface Node {
  x: number;
  y: number;
  z: number;
  radius: number;
  a: Node | null;
  b: Node | null;
  leaf: readonly Bounded[];
}

const LEAF = 4;

const FAR = 1e6;

function transform(p: Triple, at: Placement): Triple {
  const c = Math.cos(at.yaw);
  const s = Math.sin(at.yaw);
  const [x, y, z] = [p[0] * at.scale, p[1] * at.scale, p[2] * at.scale];
  return [at.x + x * c + z * s, at.y + y, at.z - x * s + z * c];
}

function rotate(n: Triple, yaw: number): Triple {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c];
}

export function placeSolid(solid: Solid, at: Placement): Solid {
  switch (solid.kind) {
    case 'capsule':
      return {
        ...solid,
        a: transform(solid.a, at),
        b: transform(solid.b, at),
        r: solid.r * at.scale,
        ...(solid.rb !== undefined && { rb: solid.rb * at.scale }),
      };
    case 'ring':
      return {
        ...solid,
        c: transform(solid.c, at),
        n: rotate(solid.n, at.yaw),
        R: solid.R * at.scale,
        r: solid.r * at.scale,
        ...(solid.h !== undefined && { h: solid.h * at.scale }),
      };
    case 'box':
      return {
        ...solid,
        c: transform(solid.c, at),
        h: [solid.h[0] * at.scale, solid.h[1] * at.scale, solid.h[2] * at.scale],
        yaw: solid.yaw + at.yaw,
        ...(solid.axes && { axes: [rotate(solid.axes[0], at.yaw), rotate(solid.axes[1], at.yaw)] }),
      };
  }
}

/** Every solid of a model, or of one node of it, placed in the world. */
export const placeColliders = (colliders: Colliders, at: Placement, node?: string): Solid[] =>
  colliders.solids.filter((s) => s.node === node && !('mover' in s && s.mover)).map((s) => placeSolid(s, at));

/** The solids of a model that ride its moving nodes, or nothing if none move. */
export function movingColliders(colliders: Colliders, at: Placement): Moving | undefined {
  const solids = colliders.solids.filter((s) => 'mover' in s && s.mover);
  return solids.length > 0 && colliders.movers ? { at, solids, movers: colliders.movers } : undefined;
}

const pose = new Array<number>(16).fill(0);

/** A pose followed by a turn about its own up axis, into `pose`. */
function turn(angle: number): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  for (let r = 0; r < 3; r++) {
    const x = pose[r]!;
    const z = pose[8 + r]!;
    pose[r] = x * c - z * s;
    pose[8 + r] = x * s + z * c;
  }
}

/** A point through `pose` and then the placement, written into `into`. */
function carry(p: Triple, at: Placement, into: Triple): void {
  const x = (pose[0]! * p[0] + pose[4]! * p[1] + pose[8]! * p[2] + pose[12]!) * at.scale;
  const y = (pose[1]! * p[0] + pose[5]! * p[1] + pose[9]! * p[2] + pose[13]!) * at.scale;
  const z = (pose[2]! * p[0] + pose[6]! * p[1] + pose[10]! * p[2] + pose[14]!) * at.scale;
  const c = Math.cos(at.yaw);
  const s = Math.sin(at.yaw);
  into[0] = at.x + x * c + z * s;
  into[1] = at.y + y;
  into[2] = at.z - x * s + z * c;
}

/**
 * The moving solids of a structure placed in the world, with its clip `progress` of the way through (0..1) and its
 * spinners having turned for `spun` seconds at their full rate. Given `out` from an earlier call, it is posed in
 * place, so a structure that turns every step costs no garbage.
 */
export function poseMoving(moving: Moving, progress: number, spun: number, out?: Solid[]): Solid[] {
  const posed = out ?? moving.solids.map((s) => placeSolid(s, moving.at));
  moving.solids.forEach((s, index) => {
    const { frames, spin = 0 } = moving.movers[s.mover!]!;
    const f = Math.min(Math.max(progress, 0), 1) * (frames.length - 1);
    const i = Math.max(Math.min(Math.floor(f), frames.length - 2), 0);
    const j = Math.min(i + 1, frames.length - 1);
    // Frames are close together, so a blend of neighbours is a rigid pose to well within a centimetre.
    for (let k = 0; k < 16; k++) pose[k] = frames[i]![k]! + (frames[j]![k]! - frames[i]![k]!) * (f - i);
    if (spin !== 0) turn(spin * spun);
    const target = posed[index]!;
    if (s.kind === 'capsule' && target.kind === 'capsule') {
      carry(s.a, moving.at, target.a);
      carry(s.b, moving.at, target.b);
    } else if (s.kind === 'ring' && target.kind === 'ring') {
      carry(s.c, moving.at, target.c);
      steer(s.n, moving.at, target.n);
    } else if (s.kind === 'box' && target.kind === 'box' && s.axes && target.axes) {
      carry(s.c, moving.at, target.c);
      steer(s.axes[0], moving.at, target.axes[0]);
      steer(s.axes[1], moving.at, target.axes[1]);
    }
  });
  return posed;
}

/** A direction through `pose` and then the placement's turn, kept unit length, written into `into`. */
function steer(n: Triple, at: Placement, into: Triple): void {
  const x = pose[0]! * n[0] + pose[4]! * n[1] + pose[8]! * n[2];
  const y = pose[1]! * n[0] + pose[5]! * n[1] + pose[9]! * n[2];
  const z = pose[2]! * n[0] + pose[6]! * n[1] + pose[10]! * n[2];
  const length = Math.hypot(x, y, z);
  const c = Math.cos(at.yaw);
  const s = Math.sin(at.yaw);
  into[0] = (x * c + z * s) / length;
  into[1] = y / length;
  into[2] = (-x * s + z * c) / length;
}

function bound(s: Solid, into: Bounded = { solid: s, x: 0, y: 0, z: 0, radius: 0 }): Bounded {
  if (s.kind === 'capsule') {
    const half = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]) / 2;
    into.x = (s.a[0] + s.b[0]) / 2;
    into.y = (s.a[1] + s.b[1]) / 2;
    into.z = (s.a[2] + s.b[2]) / 2;
    into.radius = half + Math.max(s.r, s.rb ?? s.r);
  } else {
    into.x = s.c[0];
    into.y = s.c[1];
    into.z = s.c[2];
    into.radius = s.kind === 'ring' ? Math.hypot(s.R + s.r, s.h ?? 0) : Math.hypot(...s.h);
  }
  return into;
}

/** Splits solids at the middle of their widest spread until each leaf holds a few. */
function tree(items: readonly Bounded[]): Node {
  const node: Node = { x: 0, y: 0, z: 0, radius: 0, a: null, b: null, leaf: items };
  if (items.length <= LEAF) return node;
  const keys = [(p: Bounded) => p.x, (p: Bounded) => p.y, (p: Bounded) => p.z];
  const spread = (key: (p: Bounded) => number) => Math.max(...items.map(key)) - Math.min(...items.map(key));
  const key = keys.reduce((best, k) => (spread(k) > spread(best) ? k : best));
  const sorted = [...items].sort((p, q) => key(p) - key(q));
  const half = sorted.length >> 1;
  return { ...node, a: tree(sorted.slice(0, half)), b: tree(sorted.slice(half)), leaf: [] };
}

function place(n: Node, x: number, y: number, z: number, radius: number): void {
  n.x = x;
  n.y = y;
  n.z = z;
  n.radius = radius;
}

/** Sets every sphere of a tree from its solids as they now stand. */
function refit(n: Node): Node {
  if (n.a && n.b) {
    const a = refit(n.a);
    const b = refit(n.b);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d + b.radius <= a.radius) place(n, a.x, a.y, a.z, a.radius);
    else if (d + a.radius <= b.radius) place(n, b.x, b.y, b.z, b.radius);
    else {
      const radius = (d + a.radius + b.radius) / 2;
      const t = (radius - a.radius) / d;
      place(n, a.x + dx * t, a.y + dy * t, a.z + dz * t, radius);
    }
    return n;
  }
  let x = 0;
  let y = 0;
  let z = 0;
  for (const p of n.leaf) {
    bound(p.solid, p);
    x += p.x / n.leaf.length;
    y += p.y / n.leaf.length;
    z += p.z / n.leaf.length;
  }
  let radius = 0;
  for (const p of n.leaf) radius = Math.max(radius, Math.hypot(p.x - x, p.y - y, p.z - z) + p.radius);
  place(n, x, y, z, radius);
  return n;
}

/** How far a point stands outside a bounding sphere. */
function gap(n: Bounded | Node, x: number, y: number, z: number): number {
  const dx = x - n.x;
  const dy = y - n.y;
  const dz = z - n.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - n.radius;
}

/** Measures the solids under a node that could be nearer than `out`, nearer half first. */
function visit(n: Node, x: number, y: number, z: number, reach: number, out: Hit): void {
  if (n.a && n.b) {
    const ga = gap(n.a, x, y, z);
    const gb = gap(n.b, x, y, z);
    if (ga <= gb) {
      if (ga <= reach && ga <= out.distance) visit(n.a, x, y, z, reach, out);
      if (gb <= reach && gb <= out.distance) visit(n.b, x, y, z, reach, out);
    } else {
      if (gb <= reach && gb <= out.distance) visit(n.b, x, y, z, reach, out);
      if (ga <= reach && ga <= out.distance) visit(n.a, x, y, z, reach, out);
    }
    return;
  }
  for (const p of n.leaf) {
    const near = gap(p, x, y, z);
    if (near <= reach && near <= out.distance) measure(p.solid, x, y, z, out);
  }
}

function measure(s: Solid, x: number, y: number, z: number, out: Hit): void {
  let dx: number;
  let dy: number;
  let dz: number;
  let r: number;
  if (s.kind === 'capsule') {
    if (s.rb !== undefined && s.rb !== s.r) {
      measureCone(s.a, s.b, s.r, s.rb, x, y, z, out);
      return;
    }
    const [ax, ay, az] = s.a;
    const ex = s.b[0] - ax;
    const ey = s.b[1] - ay;
    const ez = s.b[2] - az;
    // A capsule whose ends meet is a sphere.
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / Math.max(ex * ex + ey * ey + ez * ez, 1e-12)));
    dx = x - ax - ex * t;
    dy = y - ay - ey * t;
    dz = z - az - ez * t;
    r = s.r;
  } else if (s.kind === 'ring') {
    // Axes come rounded from the generators and blended between frames, so they are only nearly unit.
    const length = Math.hypot(s.n[0], s.n[1], s.n[2]);
    const nx = s.n[0] / length;
    const ny = s.n[1] / length;
    const nz = s.n[2] / length;
    const px = x - s.c[0];
    const py = y - s.c[1];
    const pz = z - s.c[2];
    const axial = px * nx + py * ny + pz * nz;
    let rx = px - nx * axial;
    let ry = py - ny * axial;
    let rz = pz - nz * axial;
    let q = Math.hypot(rx, ry, rz);
    if (q < 1e-6) {
      // On the axis every point of the circle is equally near: take the one square to the axis and a world axis.
      [rx, ry, rz] = Math.abs(nx) < 0.9 ? [0, nz, -ny] : [-nz, 0, nx];
      q = Math.hypot(rx, ry, rz);
      rx *= 1e-6 / q;
      ry *= 1e-6 / q;
      rz *= 1e-6 / q;
      q = 1e-6;
    }
    if (s.h !== undefined) {
      measureBand(q - s.R, axial, s.r, s.h, rx / q, ry / q, rz / q, nx, ny, nz, out);
      return;
    }
    const k = s.R / q;
    dx = px - rx * k;
    dy = py - ry * k;
    dz = pz - rz * k;
    r = s.r;
  } else {
    // Local axes: the given pair and their cross product, or the yaw's.
    let ux: number, uy: number, uz: number, vx: number, vy: number, vz: number;
    if (s.axes) {
      [ux, uy, uz] = s.axes[0];
      [vx, vy, vz] = s.axes[1];
    } else {
      ux = Math.cos(s.yaw);
      uy = 0;
      uz = -Math.sin(s.yaw);
      vx = 0;
      vy = 1;
      vz = 0;
    }
    const wx = uy * vz - uz * vy;
    const wy = uz * vx - ux * vz;
    const wz = ux * vy - uy * vx;
    const px = x - s.c[0];
    const py = y - s.c[1];
    const pz = z - s.c[2];
    const lx = px * ux + py * uy + pz * uz;
    const ly = px * vx + py * vy + pz * vz;
    const lz = px * wx + py * wy + pz * wz;
    const qx = Math.abs(lx) - s.h[0];
    const qy = Math.abs(ly) - s.h[1];
    const qz = Math.abs(lz) - s.h[2];
    let nx = Math.max(qx, 0) * Math.sign(lx);
    let ny = Math.max(qy, 0) * Math.sign(ly);
    let nz = Math.max(qz, 0) * Math.sign(lz);
    let distance = Math.hypot(nx, ny, nz);
    if (distance === 0) {
      distance = Math.max(qx, qy, qz);
      nx = qx === distance ? Math.sign(lx) : 0;
      ny = qx !== distance && qy === distance ? Math.sign(ly) : 0;
      nz = nx === 0 && ny === 0 ? Math.sign(lz) : 0;
    } else {
      nx /= distance;
      ny /= distance;
      nz /= distance;
    }
    if (distance < out.distance) {
      out.distance = distance;
      out.nx = nx * ux + ny * vx + nz * wx;
      out.ny = nx * uy + ny * vy + nz * wy;
      out.nz = nx * uz + ny * vz + nz * wz;
    }
    return;
  }
  const len = Math.max(Math.hypot(dx, dy, dz), 1e-6);
  if (len - r < out.distance) {
    out.distance = len - r;
    out.nx = dx / len;
    out.ny = dy / len;
    out.nz = dz / len;
  }
}

/**
 * A square-cut ring, measured in the plane through its axis: `a` out from the tube's middle, `b` along the axis,
 * against a rectangle `r` by `h`, with (ux, uy, uz) pointing away from the axis and (nx, ny, nz) along it.
 */
function measureBand(a: number, b: number, r: number, h: number, ux: number, uy: number, uz: number, nx: number, ny: number, nz: number, out: Hit): void {
  const qa = Math.abs(a) - r;
  const qb = Math.abs(b) - h;
  let da = Math.max(qa, 0) * Math.sign(a);
  let db = Math.max(qb, 0) * Math.sign(b);
  let distance = Math.hypot(da, db);
  if (distance === 0) {
    distance = Math.max(qa, qb);
    da = qa >= qb ? Math.sign(a) : 0;
    db = qa >= qb ? 0 : Math.sign(b);
  } else {
    da /= distance;
    db /= distance;
  }
  if (distance < out.distance) {
    out.distance = distance;
    out.nx = da * ux + db * nx;
    out.ny = da * uy + db * ny;
    out.nz = da * uz + db * nz;
  }
}

/**
 * Round cone: two spheres and the cone that wraps them. Past the tangent line at either end the nearest point is on
 * that end's sphere, between them it is on the cone, whose normal leans toward the narrow end by the cone's slope.
 */
function measureCone(a: Triple, b: Triple, ra: number, rb: number, x: number, y: number, z: number, out: Hit): void {
  const ex = b[0] - a[0];
  const ey = b[1] - a[1];
  const ez = b[2] - a[2];
  const length = Math.max(Math.hypot(ex, ey, ez), 1e-9);
  const ux = ex / length;
  const uy = ey / length;
  const uz = ez / length;
  const px = x - a[0];
  const py = y - a[1];
  const pz = z - a[2];
  const along = px * ux + py * uy + pz * uz;
  const rx = px - ux * along;
  const ry = py - uy * along;
  const rz = pz - uz * along;
  const radial = Math.hypot(rx, ry, rz);
  // The side leans out by `sin` toward `a` when `a` is the wider end.
  const sin = Math.min(Math.max((ra - rb) / length, -1), 1);
  const cos = Math.sqrt(1 - sin * sin);
  // Where the outward normal through this point meets the axis, in units along it.
  const foot = along - (radial * sin) / Math.max(cos, 1e-9);
  let distance: number;
  let nx: number;
  let ny: number;
  let nz: number;
  // A sphere that swallows the other leaves no side at all.
  const sphere = cos < 1e-9 ? (ra >= rb ? 0 : 1) : foot <= 0 ? 0 : foot >= length ? 1 : -1;
  if (sphere >= 0) {
    const [cx, cy, cz] = sphere === 0 ? a : b;
    const dx = x - cx;
    const dy = y - cy;
    const dz = z - cz;
    const len = Math.max(Math.hypot(dx, dy, dz), 1e-6);
    distance = len - (sphere === 0 ? ra : rb);
    nx = dx / len;
    ny = dy / len;
    nz = dz / len;
  } else {
    const outx = radial > 1e-9 ? rx / radial : 0;
    const outy = radial > 1e-9 ? ry / radial : 0;
    const outz = radial > 1e-9 ? rz / radial : 0;
    distance = radial * cos + along * sin - ra;
    nx = outx * cos + ux * sin;
    ny = outy * cos + uy * sin;
    nz = outz * cos + uz * sin;
  }
  if (distance < out.distance) {
    out.distance = distance;
    out.nx = nx;
    out.ny = ny;
    out.nz = nz;
  }
}

/** Every monument in a realm as one signed distance field. */
export class Solids {
  private readonly trees: (Node | null)[];

  constructor(structures: readonly (readonly Solid[])[]) {
    this.trees = structures.map((s) => (s.length > 0 ? refit(tree(s.map((solid) => bound(solid)))) : null));
  }

  /** Takes up a structure's solids again after they have been moved in place. */
  moved(index: number): void {
    const t = this.trees[index];
    if (t) refit(t);
  }

  /** Nearest surface. Structures further than `reach` are skipped. */
  nearest(x: number, y: number, z: number, reach: number, out: Hit): Hit {
    out.distance = FAR;
    for (const t of this.trees) {
      if (!t) continue;
      const g = gap(t, x, y, z);
      if (g <= reach && g <= out.distance) visit(t, x, y, z, reach, out);
    }
    // On the axis of a shape every way out is as near, and so none is named: a hair to one side, one is.
    if (out.distance < FAR && Math.hypot(out.nx, out.ny, out.nz) < 0.5) return this.nearest(x + 6e-5, y + 3e-5, z + 7e-5, reach, out);
    return out;
  }

  /** How far a sphere can travel along a segment before touching stone, as a 0..1 fraction. */
  clearFraction(from: Vec3, to: Vec3, radius: number): number {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dy, dz);
    const hit: Hit = { distance: FAR, nx: 0, ny: 0, nz: 0 };
    let travelled = 0;
    let clear = 0;
    // Every step advances at least a quarter metre, so the march always reaches the end.
    while (travelled < length) {
      const t = travelled / length;
      this.nearest(from.x + dx * t, from.y + dy * t, from.z + dz * t, length + radius, hit);
      if (hit.distance < radius) return clear;
      clear = t;
      travelled += Math.max(hit.distance - radius, 0.25);
    }
    return 1;
  }
}

export const newHit = (): Hit => ({ distance: FAR, nx: 0, ny: 1, nz: 0 });
