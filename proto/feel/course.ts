import { clamp, smoothstep, type Vec3 } from '../../src/sim/math';
import type { Hit } from '../../src/sim/solids';
import type { Sight } from '../../src/sim/shell';
import type { RailHit, World } from '../../src/sim/voyager';

/**
 * The feel course at true size, in plain grey blocks. +Z is south, -Z north; the Voyager starts on open dark water
 * facing north. Ahead stands a wall 200 m high and 400 m thick, cut by a gap 60 m wide. Inside the gap a portal
 * opens east into a channel that runs about a kilometre inside the wall to a shaft of light 250 m high. Out of the
 * top, a cable runs to the edge of the wall and down to the water near where you started.
 */

export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

export interface Pillar {
  x: number;
  z: number;
  r: number;
  y0: number;
  y1: number;
}

/** A run line: points, the share of run speed each allows, and how near it carries. */
export interface Rail {
  points: Vec3[];
  pace: number[];
  inner: number;
  outer: number;
  /** A channel carries at any height inside it; a cable only near its own height. */
  flat: boolean;
}

/** A 4 m hatch on a face: its centre and the way the face looks. */
export interface Hatch extends Vec3 {
  nx: number;
  nz: number;
}

export const WALL = { top: 200, south: 140, north: -260, gap: 30, foot: -40 };
export const CHANNEL = { width: 36, top: 44, points: [{ x: 20, z: -40 }, { x: 300, z: -40 }, { x: 560, z: 20 }, { x: 820, z: 0 }, { x: 1040, z: -40 }] };
export const SHAFT = { x: 1040, z: -40, r: 26, top: 250, tower: 40 };
export const HATCH = 4;
/** The cable's far end: a mooring column standing in deep water, high enough to fold from. */
export const MOORING = { x: 120, z: 470, top: 42 };
/** The Voyager rides a cable this far under it. */
export const CABLE_BELOW = 3;

export interface Course {
  west: Box;
  east: Box;
  tower: Box;
  /** Smaller solids: ribs on the gap's faces, a fallen block, gantries, a mast. */
  boxes: Box[];
  pillars: Pillar[];
  rails: Rail[];
  cable: Vec3[];
  hatches: Hatch[];
  /** Light slits in the channel's ceiling, as points along it. */
  slits: Vec3[];
  sights: Sight[];
  /** The mooring the cable ends on, over deep water: the place to fold and drop. */
  mooring: Pillar;
  home: Vec3;
  spawn: { x: number; z: number; yaw: number };
}

const along = (a: { x: number; z: number }, b: { x: number; z: number }, t: number, off = 0) => {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l = Math.hypot(dx, dz);
  return { x: a.x + dx * t - (dz / l) * off, z: a.z + dz * t + (dx / l) * off };
};

export function buildCourse(): Course {
  const { top, south, north, gap, foot } = WALL;
  const west: Box = { x0: -1600, x1: -gap, y0: foot, y1: top, z0: north, z1: south };
  const east: Box = { x0: gap, x1: 1600, y0: foot, y1: top, z0: north, z1: south };
  const tower: Box = { x0: SHAFT.x - SHAFT.tower, x1: SHAFT.x + SHAFT.tower, y0: top - 2, y1: SHAFT.top, z0: SHAFT.z - SHAFT.tower, z1: SHAFT.z + SHAFT.tower };
  const boxes: Box[] = [];
  const portal = { z0: -40 - CHANNEL.width / 2, z1: -40 + CHANNEL.width / 2 };
  // Ribs down the gap's faces every 60 m, where the wall's load comes down.
  for (let z = south - 30; z > north; z -= 60) {
    boxes.push({ x0: -gap, x1: -gap + 3, y0: foot, y1: top, z0: z - 3, z1: z + 3 });
    if (z + 3 < portal.z0 - 2 || z - 3 > portal.z1 + 2) boxes.push({ x0: gap - 3, x1: gap, y0: foot, y1: top, z0: z - 3, z1: z + 3 });
  }
  // A block fallen from high up, lying in the water: the one wound.
  boxes.push({ x0: -16, x1: 3, y0: foot, y1: 9, z0: 38, z1: 62 });
  // Gantries across the gap for the eye to measure the height by.
  boxes.push({ x0: -gap, x1: gap, y0: 26, y1: 29, z0: 92, z1: 97 });
  boxes.push({ x0: -gap, x1: gap, y0: 120, y1: 126, z0: -150, z1: -142 });
  // The mast at the wall's edge that carries the cable.
  const mast = { x: 760, z: south - 6 };
  boxes.push({ x0: mast.x - 1.5, x1: mast.x + 1.5, y0: top, y1: top + 18, z0: mast.z - 1.5, z1: mast.z + 1.5 });

  // Columns in the channel, off its axis, to steer round at a run.
  const P = CHANNEL.points;
  const pillars: Pillar[] = [
    { ...along(P[0]!, P[1]!, 0.55, 9), r: 3, y0: foot, y1: CHANNEL.top },
    { ...along(P[1]!, P[2]!, 0.5, -9), r: 3, y0: foot, y1: CHANNEL.top },
    { ...along(P[2]!, P[3]!, 0.45, 8), r: 3, y0: foot, y1: CHANNEL.top },
    { ...along(P[3]!, P[4]!, 0.3, -8), r: 3, y0: foot, y1: CHANNEL.top },
  ];

  const home = { x: 60, y: 0, z: 560 };
  // The cable: from the tower's south rim to the mast, then down to a mooring near home.
  const cable: Vec3[] = [];
  const spans: [Vec3, Vec3, number][] = [
    [{ x: SHAFT.x - 8, y: SHAFT.top + 6, z: SHAFT.z + SHAFT.tower - 2 }, { x: mast.x, y: top + 26, z: mast.z }, 4],
    [{ x: mast.x, y: top + 26, z: mast.z }, { x: MOORING.x, y: MOORING.top + 2, z: MOORING.z }, 30],
  ];
  for (const [a, b, sag] of spans)
    for (let i = cable.length ? 1 : 0; i <= 12; i++) {
      const t = i / 12;
      cable.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), z: a.z + (b.z - a.z) * t });
    }
  const lengths = (pts: Vec3[]) => pts.map((_, i) => pts.slice(1, i + 1).reduce((s, p, k) => s + Math.hypot(p.x - pts[k]!.x, p.y - pts[k]!.y, p.z - pts[k]!.z), 0));
  // The channel carries fully until the last 160 m, then eases you down for the shaft.
  const channelLine = P.map((p) => ({ x: p.x, y: 1, z: p.z }));
  const cl = lengths(channelLine);
  const total = cl[cl.length - 1]!;
  const channelPace = cl.map((s) => 1 - 0.65 * smoothstep(total - 200, total - 40, s));
  const cableLen = lengths(cable);
  const cableTotal = cableLen[cableLen.length - 1]!;
  const cablePace = cableLen.map((s) => 0.85 + 0.15 * smoothstep(0, 200, s) - 0.45 * smoothstep(cableTotal - 300, cableTotal - 60, s));
  const rails: Rail[] = [
    { points: channelLine, pace: channelPace, inner: CHANNEL.width / 2 - 2, outer: CHANNEL.width / 2 + 6, flat: true },
    { points: cable, pace: cablePace, inner: 10, outer: 22, flat: false },
  ];

  // Hatches: thick along the waterline and round the portal, thinning upward, as people would have used them.
  const hatches: Hatch[] = [];
  const rows = [3, 9, 15, 24, 36, 52, 76, 110, 150];
  const keep = (x: number, y: number, z: number, k: number) => {
    const h = Math.abs(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + k) * 43758.5453) % 1;
    return h < 1 - smoothstep(0, 130, y) * 0.85;
  };
  for (const y of rows)
    for (let z = south - 8; z > north + 4; z -= 14) {
      if (keep(-gap, y, z, 1)) hatches.push({ x: -gap, y, z, nx: 1, nz: 0 });
      const inPortal = z > portal.z0 - 3 && z < portal.z1 + 3 && y < CHANNEL.top + 3;
      if (!inPortal && keep(gap, y, z, 2)) hatches.push({ x: gap, y, z, nx: -1, nz: 0 });
    }
  for (const y of rows.slice(0, 6))
    for (let x = -400; x < 600; x += 14) if (Math.abs(x) > gap + 4 && keep(x, y, south, 3)) hatches.push({ x, y, z: south, nx: 0, nz: 1 });
  // In the channel, a row on each wall at the water and one high up: the measure goes with you.
  for (let k = 0; k < P.length - 1; k++) {
    const a = P[k]!;
    const b = P[k + 1]!;
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    const nx = -(b.z - a.z) / l;
    const nz = (b.x - a.x) / l;
    for (let s = 20; s < l - 24; s += 22)
      for (const side of [-1, 1])
        for (const y of [3, 30]) {
          const p = along(a, b, s / l, (side * CHANNEL.width) / 2);
          hatches.push({ x: p.x, y, z: p.z, nx: -nx * side, nz: -nz * side });
        }
  }
  const slits: Vec3[] = [];
  for (let k = 0; k < P.length - 1; k++) {
    const l = Math.hypot(P[k + 1]!.x - P[k]!.x, P[k + 1]!.z - P[k]!.z);
    for (let s = 30; s < l - 10; s += 60) slits.push({ ...along(P[k]!, P[k + 1]!, s / l), y: CHANNEL.top });
  }
  const sights: Sight[] = [
    { x: 0, y: 90, z: south },
    { x: -6, y: 9, z: 50, wound: true },
    { x: gap, y: 20, z: -40 },
    { x: SHAFT.x, y: SHAFT.top, z: SHAFT.z },
    { x: mast.x, y: top + 26, z: mast.z },
    { x: 0, y: 123, z: -146 },
    { ...home, y: 6 },
  ];
  const mooring: Pillar = { x: MOORING.x, z: MOORING.z, r: 2.5, y0: WALL.foot, y1: MOORING.top };
  pillars.push(mooring);
  return { mooring, west, east, tower, boxes, pillars, rails, cable, hatches, slits, sights, home, spawn: { x: 0, z: 250, yaw: 0 } };
}

// ---------- distance to stone ----------

const tmp: Hit = { distance: 0, nx: 0, ny: 0, nz: 0 };
const tmp2: Hit = { distance: 0, nx: 0, ny: 0, nz: 0 };

function sdBox(b: Box, x: number, y: number, z: number, out: Hit): number {
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  const cz = (b.z0 + b.z1) / 2;
  const qx = Math.abs(x - cx) - (b.x1 - b.x0) / 2;
  const qy = Math.abs(y - cy) - (b.y1 - b.y0) / 2;
  const qz = Math.abs(z - cz) - (b.z1 - b.z0) / 2;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  const oz = Math.max(qz, 0);
  const outside = Math.hypot(ox, oy, oz);
  if (outside > 0) {
    out.nx = (ox * Math.sign(x - cx)) / outside;
    out.ny = (oy * Math.sign(y - cy)) / outside;
    out.nz = (oz * Math.sign(z - cz)) / outside;
    return (out.distance = outside);
  }
  const m = Math.max(qx, qy, qz);
  out.nx = m === qx ? Math.sign(x - cx) : 0;
  out.ny = m === qy && m !== qx ? Math.sign(y - cy) : 0;
  out.nz = m === qz && m !== qx && m !== qy ? Math.sign(z - cz) : 0;
  return (out.distance = m);
}

/** A vertical shape: distance `flat` across in xz with its outward normal, and a height range. */
function extrude(flat: number, fnx: number, fnz: number, y: number, y0: number, y1: number, out: Hit): number {
  const cy = (y0 + y1) / 2;
  const qy = Math.abs(y - cy) - (y1 - y0) / 2;
  const or = Math.max(flat, 0);
  const oy = Math.max(qy, 0);
  const outside = Math.hypot(or, oy);
  if (outside > 0) {
    out.nx = (fnx * or) / outside;
    out.nz = (fnz * or) / outside;
    out.ny = (oy / outside) * Math.sign(y - cy);
    return (out.distance = outside);
  }
  if (flat > qy) {
    out.nx = fnx;
    out.nz = fnz;
    out.ny = 0;
    return (out.distance = flat);
  }
  out.nx = out.nz = 0;
  out.ny = Math.sign(y - cy);
  return (out.distance = qy);
}

function sdPillar(p: Pillar, x: number, y: number, z: number, out: Hit): number {
  const dx = x - p.x;
  const dz = z - p.z;
  const r = Math.hypot(dx, dz) || 1e-6;
  return extrude(r - p.r, dx / r, dz / r, y, p.y0, p.y1, out);
}

function sdChannel(x: number, y: number, z: number, out: Hit): number {
  const P = CHANNEL.points;
  let best = Infinity;
  let nx = 0;
  let nz = 0;
  for (let k = 0; k < P.length - 1; k++) {
    const a = P[k]!;
    const b = P[k + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    const px = x - (a.x + dx * t);
    const pz = z - (a.z + dz * t);
    const d = Math.hypot(px, pz);
    if (d < best) {
      best = d;
      nx = px / (d || 1);
      nz = pz / (d || 1);
    }
  }
  return extrude(best - CHANNEL.width / 2, nx, nz, y, WALL.foot - 10, CHANNEL.top, out);
}

function sdShaft(x: number, y: number, z: number, out: Hit): number {
  const dx = x - SHAFT.x;
  const dz = z - SHAFT.z;
  const r = Math.hypot(dx, dz) || 1e-6;
  return extrude(r - SHAFT.r, dx / r, dz / r, y, WALL.foot - 10, SHAFT.top + 60, out);
}

/** a minus b: the stone of a where b is not. */
function carve(a: Hit, b: Hit): void {
  if (-b.distance > a.distance) {
    a.distance = -b.distance;
    a.nx = -b.nx;
    a.ny = -b.ny;
    a.nz = -b.nz;
  }
}

const take = (out: Hit, h: Hit) => {
  if (h.distance < out.distance) {
    out.distance = h.distance;
    out.nx = h.nx;
    out.ny = h.ny;
    out.nz = h.nz;
  }
};

function nearestOn(points: readonly Vec3[], flat: boolean, x: number, y: number, z: number): { d: number; k: number; t: number } {
  let best = { d: Infinity, k: 0, t: 0 };
  for (let k = 0; k < points.length - 1; k++) {
    const a = points[k]!;
    const b = points[k + 1]!;
    const dx = b.x - a.x;
    const dy = flat ? 0 : b.y - a.y;
    const dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (flat ? 0 : (y - a.y) * dy) + (z - a.z) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
    const d = Math.hypot(x - (a.x + dx * t), flat ? 0 : y - (a.y + dy * t), z - (a.z + dz * t));
    if (d < best.d) best = { d, k, t };
  }
  return best;
}

/** The course as the Voyager and the camera feel it. */
export function worldOf(c: Course): World {
  return {
    solid(x, y, z, out) {
      out.distance = Infinity;
      take(out, (sdBox(c.west, x, y, z, tmp), tmp));
      sdBox(c.east, x, y, z, tmp);
      if (tmp.distance < out.distance + 80) {
        const e = { ...tmp };
        carve(e, (sdChannel(x, y, z, tmp2), tmp2));
        carve(e, (sdShaft(x, y, z, tmp2), tmp2));
        take(out, e);
      }
      sdBox(c.tower, x, y, z, tmp);
      if (tmp.distance < out.distance + 40) {
        const t = { ...tmp };
        carve(t, (sdShaft(x, y, z, tmp2), tmp2));
        take(out, t);
      }
      for (const b of c.boxes) {
        if (x < b.x0 - out.distance || x > b.x1 + out.distance || z < b.z0 - out.distance || z > b.z1 + out.distance || y > b.y1 + out.distance) continue;
        take(out, (sdBox(b, x, y, z, tmp), tmp));
      }
      for (const p of c.pillars) {
        if (Math.abs(x - p.x) > out.distance + p.r || Math.abs(z - p.z) > out.distance + p.r) continue;
        take(out, (sdPillar(p, x, y, z, tmp), tmp));
      }
      return out;
    },
    floor(x, z, y) {
      let top = 0;
      const on = (b: Box) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 <= y + 0.5 && b.y1 > top;
      if (on(c.west)) top = c.west.y1;
      if (on(c.east) && !(Math.hypot(x - SHAFT.x, z - SHAFT.z) < SHAFT.r)) top = c.east.y1;
      if (on(c.tower) && Math.hypot(x - SHAFT.x, z - SHAFT.z) >= SHAFT.r) top = c.tower.y1;
      for (const b of c.boxes) if (on(b)) top = b.y1;
      return top;
    },
    lift(x, y, z) {
      const r = Math.hypot(x - SHAFT.x, z - SHAFT.z);
      if (r > SHAFT.r) return 0;
      return 26 * (1 - smoothstep(SHAFT.r - 8, SHAFT.r, r)) * (1 - smoothstep(SHAFT.top, SHAFT.top + 12, y)) * smoothstep(-1, 3, y);
    },
    rail(x, y, z, out: RailHit) {
      out.distance = Infinity;
      for (const r of c.rails) {
        if (r.flat && y > CHANNEL.top + 4) continue;
        const n = nearestOn(r.points, r.flat, x, y, z);
        if (n.d >= out.distance) continue;
        const a = r.points[n.k]!;
        const b = r.points[n.k + 1]!;
        const dx = b.x - a.x;
        const dy = r.flat ? 0 : b.y - a.y;
        const dz = b.z - a.z;
        const l = Math.hypot(dx, dy, dz);
        out.distance = n.d;
        out.tx = dx / l;
        out.ty = dy / l;
        out.tz = dz / l;
        out.y = r.flat ? y : a.y + dy * n.t - CABLE_BELOW;
        out.pace = r.pace[n.k]! + (r.pace[n.k + 1]! - r.pace[n.k]!) * n.t;
        out.inner = r.inner;
        out.outer = r.outer;
      }
      return out;
    },
  };
}
