import type { Hit } from '../../src/sim/solids';
import type { Waters } from '../../src/sim/skiff';
import { clamp, smoothstep, type Vec3 } from '../../src/sim/math';

/**
 * A canal quarter in plain blocks, 200 m across, for judging feel where things pass close by. A ring canal 20 m wide
 * runs round four islands parted by a cross of canals, with a tower where they meet. South: a slalom of buoys.
 * East: the rush, where the current carries you. North: rising air and wind rings between high bridges. West: tight
 * piers to glance off. Lights are strung along the lines that fly best. +Z is south, +X east.
 */

export type Kind = 'quay' | 'house' | 'bridge' | 'pier' | 'buoy' | 'tower' | 'post';

export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  kind: Kind;
  color: number;
}

/** An upright cylinder. */
export interface Post {
  x: number;
  z: number;
  r: number;
  y0: number;
  y1: number;
  kind: Kind;
  color: number;
}

/** A wind ring: pass through it and the wind takes you along its axis. */
export interface Ring extends Vec3 {
  /** Unit axis, the way the wind blows through it. */
  dx: number;
  dy: number;
  dz: number;
  r: number;
  speed: number;
  up: number;
}

/** A column of rising air. */
export interface Lift {
  x: number;
  z: number;
  r: number;
  top: number;
  speed: number;
}

/** A stretch of canal whose water flows. */
export interface Stream {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  dx: number;
  dz: number;
  speed: number;
}

export interface Course {
  boxes: Box[];
  posts: Post[];
  rings: Ring[];
  lifts: Lift[];
  streams: Stream[];
  lights: Vec3[];
  spawn: { x: number; z: number; yaw: number };
}

export const RING = { inner: 56, outer: 76, centre: 66 };
const CROSS = 12;
const QUAY_TOP = 1;
const PALETTE = [0xe8c9a0, 0xd98b6a, 0xb8d0c8, 0xf0e0c0, 0xc97b84, 0x9fb6d6, 0xe3b55f, 0xd7c4e8];

const rand = (() => {
  let a = 7;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
})();

function island(boxes: Box[], x0: number, x1: number, z0: number, z1: number, low = false): void {
  boxes.push({ x0, x1, y0: -3, y1: QUAY_TOP, z0, z1, kind: 'quay', color: 0xcbb89a });
  // Houses set back from the quay edge, in rows, of varied height: a crowded middle distance.
  const set = 2.5;
  const w = x1 - x0 - 2 * set;
  const d = z1 - z0 - 2 * set;
  const nx = Math.max(1, Math.round(w / 11));
  const nz = Math.max(1, Math.round(d / 11));
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      const edge = i === 0 || k === 0 || i === nx - 1 || k === nz - 1;
      if (!edge) continue;
      const bx0 = x0 + set + (w / nx) * i + 0.6;
      const bz0 = z0 + set + (d / nz) * k + 0.6;
      const h = low ? 4 + rand() * 4 : 6 + rand() * 14;
      boxes.push({ x0: bx0, x1: bx0 + w / nx - 1.2, y0: QUAY_TOP, y1: QUAY_TOP + h, z0: bz0, z1: bz0 + d / nz - 1.2, kind: 'house', color: PALETTE[Math.floor(rand() * PALETTE.length)]! });
    }
}

const bridgeX = (boxes: Box[], x: number, z0: number, z1: number, low: number, width = 5): void => {
  boxes.push({ x0: x - width / 2, x1: x + width / 2, y0: low, y1: low + 1, z0, z1, kind: 'bridge', color: 0xf2ead8 });
};
const bridgeZ = (boxes: Box[], z: number, x0: number, x1: number, low: number, width = 5): void => {
  boxes.push({ x0, x1, y0: low, y1: low + 1, z0: z - width / 2, z1: z + width / 2, kind: 'bridge', color: 0xf2ead8 });
};

export function buildCourse(): Course {
  const boxes: Box[] = [];
  const posts: Post[] = [];
  const { inner, outer, centre } = RING;
  // The outer frame, closing the world at 100 m.
  for (const [x0, x1, z0, z1] of [
    [-100, -30, -100, -outer], [-22, 100, -100, -outer], [-100, 40, outer, 100], [48, 100, outer, 100],
    [-100, -outer, -outer, -8], [-100, -outer, 0, outer], [outer, 100, -outer, 20], [outer, 100, 28, outer],
  ] as const)
    island(boxes, x0, x1, z0, z1);
  // Little dead-end inlets in the frame, closed at the back.
  for (const [x0, x1, z0, z1] of [[-30, -22, -100, -92], [40, 48, 92, 100], [-100, -92, -8, 0], [92, 100, 20, 28]] as const)
    boxes.push({ x0, x1, y0: -3, y1: 12, z0, z1, kind: 'house', color: 0xc97b84 });
  // Four inner islands; low houses near the crossing so the tower's spiral clears them early.
  island(boxes, -inner, -CROSS, -inner, -CROSS, true);
  island(boxes, CROSS, inner, -inner, -CROSS);
  island(boxes, -inner, -CROSS, CROSS, inner);
  island(boxes, CROSS, inner, CROSS, inner, true);

  // Bridges: low ones to pass under, high ones over the north canal to glide beneath.
  bridgeX(boxes, -20, inner - 0.5, outer + 0.5, 4.2);
  bridgeX(boxes, 24, inner - 0.5, outer + 0.5, 4.2, 4);
  bridgeX(boxes, 32, -outer - 0.5, -inner + 0.5, 14);
  bridgeX(boxes, 8, -outer - 0.5, -inner + 0.5, 14);
  bridgeZ(boxes, -40, -outer - 0.5, -inner + 0.5, 4.2);
  bridgeZ(boxes, 30, inner - 0.5, outer + 0.5, 4.6);
  bridgeZ(boxes, -34, -CROSS - 0.5, CROSS + 0.5, 4.2);
  bridgeZ(boxes, 30, -CROSS - 0.5, CROSS + 0.5, 4.2);
  bridgeX(boxes, 34, -CROSS - 0.5, CROSS + 0.5, 4.2);
  // A low bridge over the west canal.
  boxes.push({ x0: -outer - 0.5, x1: -inner + 0.5, y0: 4.2, y1: 5.2, z0: 20, z1: 25, kind: 'bridge', color: 0xf2ead8 });

  // West canal: piers from both quays, close enough to glance off.
  for (let i = 0; i < 5; i++) {
    const z = -40 + i * 16;
    const west = i % 2 === 0;
    boxes.push({ x0: west ? -outer : -inner - 6.5, x1: west ? -outer + 6.5 : -inner, y0: -2, y1: 0.9, z0: z, z1: z + 2.2, kind: 'pier', color: 0x8a6a4a });
    posts.push({ x: west ? -outer + 6.8 : -inner - 6.8, z: z + 1.1, r: 0.35, y0: -2, y1: 2.6, kind: 'post', color: 0x6b4f37 });
  }
  // North-west corner: a pier into the canal.
  boxes.push({ x0: -50, x1: -48, y0: -2, y1: 0.9, z0: -outer, z1: -outer + 6, kind: 'pier', color: 0x8a6a4a });

  // South canal: the slalom.
  for (let i = 0; i < 9; i++) {
    const x = -44 + i * 11;
    posts.push({ x, z: centre + (i % 2 === 0 ? -4 : 4), r: 0.6, y0: -1, y1: 1.3, kind: 'buoy', color: i % 2 === 0 ? 0xff5a36 : 0xffd23f });
  }
  // The tower where the canals cross.
  posts.push({ x: 0, z: 0, r: 4, y0: -3, y1: 46, kind: 'tower', color: 0xf6efe2 });

  // Rising air: round the tower, and a vent at the north-east corner that starts the glide along the north canal.
  const lifts: Lift[] = [
    { x: 0, z: 0, r: 15, top: 52, speed: 7 },
    { x: centre - 1, z: -centre + 4, r: 12, top: 12, speed: 10 },
  ];
  // Wind rings: generous, and they sweep the boat up.
  const rings: Ring[] = [];
  const axis = (dx: number, dy: number, dz: number) => {
    const l = Math.hypot(dx, dy, dz);
    return { dx: dx / l, dy: dy / l, dz: dz / l };
  };
  for (const [x, y] of [[48, 8], [22, 6.5], [-4, 5.5], [-30, 5]] as const) rings.push({ x, y, z: -centre, ...axis(-1, 0, 0), r: 3.6, speed: 18, up: 2.5 });
  // The spiral round the tower: rising rings, a turn and a climb at a time.
  for (let i = 0; i < 7; i++) {
    const a = i * 0.95 + 0.6;
    const y = 8 + i * 5;
    const tx = -Math.cos(a);
    const tz = Math.sin(a);
    rings.push({ x: Math.sin(a) * 9.5, y, z: Math.cos(a) * 9.5, ...axis(tx, 0.35, tz), r: 3.2, speed: 15, up: 5 });
  }
  // The rush: the east canal runs north, fast.
  const streams: Stream[] = [{ x0: inner, x1: outer, z0: -inner - 4, z1: inner + 4, dx: 0, dz: -1, speed: 9 }];

  // Lights along the best lines: the weave of the slalom, the S of the rush, the glide, the spiral.
  const lights: Vec3[] = [];
  for (let x = -50; x <= 46; x += 2.75) lights.push({ x, y: 0.9, z: centre - 4.6 * Math.cos(((x + 44) / 11) * Math.PI) * -1 });
  for (let z = 52; z >= -50; z -= 4) lights.push({ x: centre + 3.5 * Math.sin((z / 102) * Math.PI * 2), y: 0.9, z });
  for (let x = 52; x >= -36; x -= 4) {
    const near = rings.slice(0, 4).reduce((best, r) => (Math.abs(r.x - x) < Math.abs(best.x - x) ? r : best));
    lights.push({ x, y: Math.max(1, near.y + (x > 45 ? -(x - 45) * 0.8 : 0)), z: -centre });
  }
  for (let i = 0; i < 40; i++) {
    const a = i * 0.165 + 0.6;
    lights.push({ x: Math.sin(a) * 9.5, y: 6 + i * 0.83, z: Math.cos(a) * 9.5 });
  }
  return { boxes, posts, rings, lifts, streams, lights, spawn: { x: -40, z: centre, yaw: -Math.PI / 2 } };
}

function boxDistance(b: Box, x: number, y: number, z: number, out: Hit): number {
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
    return outside;
  }
  const m = Math.max(qx, qy, qz);
  out.nx = m === qx ? Math.sign(x - cx) : 0;
  out.ny = m === qy && m !== qx ? Math.sign(y - cy) : 0;
  out.nz = m === qz && m !== qx && m !== qy ? Math.sign(z - cz) : 0;
  return m;
}

function postDistance(p: Post, x: number, y: number, z: number, out: Hit): number {
  const dx = x - p.x;
  const dz = z - p.z;
  const flat = Math.hypot(dx, dz) || 1e-6;
  const qr = flat - p.r;
  const cy = (p.y0 + p.y1) / 2;
  const qy = Math.abs(y - cy) - (p.y1 - p.y0) / 2;
  const or = Math.max(qr, 0);
  const oy = Math.max(qy, 0);
  const outside = Math.hypot(or, oy);
  if (outside > 0) {
    out.nx = ((or / outside) * dx) / flat;
    out.nz = ((or / outside) * dz) / flat;
    out.ny = (oy / outside) * Math.sign(y - cy);
    return outside;
  }
  if (qr > qy) {
    out.nx = dx / flat;
    out.nz = dz / flat;
    out.ny = 0;
    return qr;
  }
  out.nx = 0;
  out.nz = 0;
  out.ny = Math.sign(y - cy);
  return qy;
}

const scratch: Hit = { distance: 0, nx: 0, ny: 0, nz: 0 };

/** The course as the hull and the camera feel it. */
export function watersOf(c: Course): Waters {
  return {
    water: () => 0,
    solid(x, y, z, out) {
      out.distance = Infinity;
      for (const b of c.boxes) {
        // Cheap reject by the box's bounds before measuring.
        if (x < b.x0 - out.distance || x > b.x1 + out.distance || z < b.z0 - out.distance || z > b.z1 + out.distance) continue;
        const d = boxDistance(b, x, y, z, scratch);
        if (d < out.distance) Object.assign(out, scratch, { distance: d });
      }
      for (const p of c.posts) {
        const d = postDistance(p, x, y, z, scratch);
        if (d < out.distance) Object.assign(out, scratch, { distance: d });
      }
      return out;
    },
    floor(x, z, y) {
      let top = 0;
      for (const b of c.boxes) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 <= y && b.y1 > top) top = b.y1;
      for (const p of c.posts) if (Math.hypot(x - p.x, z - p.z) < p.r && p.y1 <= y && p.y1 > top) top = p.y1;
      return top;
    },
    lift(x, y, z) {
      let up = 0;
      for (const l of c.lifts) {
        const near = 1 - smoothstep(l.r * 0.6, l.r, Math.hypot(x - l.x, z - l.z));
        up = Math.max(up, l.speed * near * (1 - smoothstep(l.top - 6, l.top, y)));
      }
      return up;
    },
    current(x, z, out) {
      out.x = 0;
      out.z = 0;
      for (const s of c.streams) {
        // Soft at the sides and the ends, so the water takes you up and lets you go.
        const w = smoothstep(s.x0, s.x0 + 4, x) * (1 - smoothstep(s.x1 - 4, s.x1, x)) * smoothstep(s.z0, s.z0 + 14, z) * (1 - smoothstep(s.z1 - 14, s.z1, z));
        out.x += s.dx * s.speed * w;
        out.z += s.dz * s.speed * w;
      }
      return out;
    },
  };
}

/** Whether a move from a to b passed through a ring, within a generous reach of its rim. */
export function threads(r: Ring, a: Vec3, b: Vec3): boolean {
  const da = (a.x - r.x) * r.dx + (a.y - r.y) * r.dy + (a.z - r.z) * r.dz;
  const db = (b.x - r.x) * r.dx + (b.y - r.y) * r.dy + (b.z - r.z) * r.dz;
  if (!(da < 0 && db >= 0)) return false;
  const t = clamp(da / (da - db), 0, 1);
  const px = a.x + (b.x - a.x) * t - r.x;
  const py = a.y + (b.y - a.y) * t - r.y;
  const pz = a.z + (b.z - a.z) * t - r.z;
  return Math.hypot(px, py, pz) < r.r + 1.5;
}
