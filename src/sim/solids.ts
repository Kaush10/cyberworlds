import type { Vec3 } from './math';

/** Collision primitives. The Blender generators write these in model space. */
export type Solid =
  | { kind: 'capsule'; a: Triple; b: Triple; r: number; mover?: string }
  | { kind: 'ring'; c: Triple; n: Triple; R: number; r: number; mover?: string }
  | { kind: 'box'; c: Triple; h: Triple; yaw: number; mover?: string };

export type Triple = [number, number, number];

export interface Placement {
  x: number;
  y: number;
  z: number;
  /** Radians about +Y. */
  yaw: number;
  scale: number;
}

interface Group {
  center: Vec3;
  radius: number;
  solids: Solid[];
}

export interface Hit {
  distance: number;
  /** Outward surface normal at the nearest point. */
  nx: number;
  ny: number;
  nz: number;
}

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
      return { ...solid, a: transform(solid.a, at), b: transform(solid.b, at), r: solid.r * at.scale };
    case 'ring':
      return { ...solid, c: transform(solid.c, at), n: rotate(solid.n, at.yaw), R: solid.R * at.scale, r: solid.r * at.scale };
    case 'box':
      return {
        ...solid,
        c: transform(solid.c, at),
        h: [solid.h[0] * at.scale, solid.h[1] * at.scale, solid.h[2] * at.scale],
        yaw: solid.yaw + at.yaw,
      };
  }
}

function bounds(solids: Solid[]): { center: Vec3; radius: number } {
  const points: { p: Triple; r: number }[] = solids.flatMap((s) =>
    s.kind === 'capsule'
      ? [
          { p: s.a, r: s.r },
          { p: s.b, r: s.r },
        ]
      : [{ p: s.c, r: s.kind === 'ring' ? s.R + s.r : Math.hypot(...s.h) }],
  );
  const center = { x: 0, y: 0, z: 0 };
  for (const { p } of points) {
    center.x += p[0] / points.length;
    center.y += p[1] / points.length;
    center.z += p[2] / points.length;
  }
  const radius = Math.max(...points.map(({ p, r }) => Math.hypot(p[0] - center.x, p[1] - center.y, p[2] - center.z) + r));
  return { center, radius };
}

function measure(s: Solid, x: number, y: number, z: number, out: Hit): void {
  let dx: number;
  let dy: number;
  let dz: number;
  let r: number;
  if (s.kind === 'capsule') {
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
    const [nx, ny, nz] = s.n;
    const px = x - s.c[0];
    const py = y - s.c[1];
    const pz = z - s.c[2];
    const axial = px * nx + py * ny + pz * nz;
    const rx = px - nx * axial;
    const ry = py - ny * axial;
    const rz = pz - nz * axial;
    const k = s.R / Math.max(Math.hypot(rx, ry, rz), 1e-6);
    dx = px - rx * k;
    dy = py - ry * k;
    dz = pz - rz * k;
    r = s.r;
  } else {
    const c = Math.cos(s.yaw);
    const sn = Math.sin(s.yaw);
    const wx = x - s.c[0];
    const wz = z - s.c[2];
    const lx = wx * c - wz * sn;
    const ly = y - s.c[1];
    const lz = wx * sn + wz * c;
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
      out.nx = nx * c + nz * sn;
      out.ny = ny;
      out.nz = -nx * sn + nz * c;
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

/** Every monument in a realm as one signed distance field. */
export class Solids {
  private readonly groups: Group[];

  constructor(structures: readonly (readonly Solid[])[]) {
    this.groups = structures.filter((s) => s.length > 0).map((s) => ({ solids: [...s], ...bounds([...s]) }));
  }

  /** Nearest surface. Structures further than `reach` are skipped. */
  nearest(x: number, y: number, z: number, reach: number, out: Hit): Hit {
    out.distance = FAR;
    for (const g of this.groups) {
      const gap = Math.hypot(x - g.center.x, y - g.center.y, z - g.center.z) - g.radius;
      if (gap > reach || gap > out.distance) continue;
      for (const s of g.solids) measure(s, x, y, z, out);
    }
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
