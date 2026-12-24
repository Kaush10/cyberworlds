import { add, cross, eulerOf, len, norm, qRot, scale, sub, v3, type Vec3 } from '../../sim/world/space';
import type { Solid } from '../../sim/world/types';
import type { KitInfo, Placed } from './places';
import type { WorldInfo } from './world';

/** The picture's own files, which the rules read too. */
export interface ArchiveFiles {
  info: WorldInfo;
  bin: ArrayBuffer;
  kit: KitInfo;
  places: readonly Placed[];
}

/** Bytes of one box and of one vertex, as export.py packs them. */
export const BOX = 28;
export const VERT = 20;

/** How the wall bends round the city, metres of radius, and where its seaward side stands behind its line. */
const BEND = 13000;
export const wallLine = (x: number): number => (x * x) / (2 * BEND);
const outerFace = (x: number, y: number): number => wallLine(x) - 134 - (36 * Math.max(0, 1180 - y)) / 880;
/** The machine's back: its crest, and the middle its shell is drawn round. */
export const HALF = 800;
export const BACK = { y: 235, z: -20 } as const;
export const crestAt = (x: number): number => 470 + 135 * (1 - (x / HALF) ** 2);

/** A place on the machine's back: 0 at the sea side, half a turn at the city side; `off` metres out from its shell. */
export function shellAt(x: number, angle: number, off = 0): Vec3 {
  const e = Math.min(1, Math.max(0, (Math.abs(x) - 560) / 330));
  const reach = (Math.cos(angle) < 0 ? 470 : 330) * Math.sqrt(1 - 0.72 * e * e);
  return v3(x, BACK.y + Math.max(Math.sin(angle), 0) ** 0.92 * (crestAt(x) - BACK.y + off), BACK.z - Math.cos(angle) * (reach + off));
}

/** Only what a body can reach is solid: the play's own ground and some way past it. */
const REACH = { x: 3900, north: -1200, south: 4900 };
/** The least a face or a box may measure to stop a body, and how thick a bare face is taken to be. */
const LEAST = 2.4;
const FACE = 1.2;
const TILE = 220;

export type SolidGroup = 'city' | 'feet' | 'arm' | 'armAfter';

/**
 * What a body meets, read out of the picture's own file: every box as it is drawn, and every face of the machine, the
 * wall and the arm as a slab. So nothing is solid that is not seen, and a new export needs nothing here.
 */
export function solidsOf({ info, bin, kit, places }: ArchiveFiles): Record<SolidGroup, Solid[]> {
  const out: Record<SolidGroup, Solid[]> = { city: [], feet: [], arm: [], armAfter: [] };
  const view = new DataView(bin);
  const within = (x: number, z: number) => Math.abs(x) < REACH.x && z > REACH.north && z < REACH.south;

  for (const c of info.chunks) {
    const group = groupOf(c.group);
    if (!group) continue;
    for (let i = 0, o = c.first * BOX; i < c.count; i++, o += BOX) {
      const x = view.getFloat32(o, true), y = view.getFloat32(o + 4, true), z = view.getFloat32(o + 8, true);
      if (!within(x, z)) continue;
      const [sx, sz, sy] = [12, 14, 16].map((k) => view.getUint16(o + k, true) * 0.02) as [number, number, number];
      const [, second, most] = [sx, sy, sz].sort((a, b) => a - b) as [number, number, number];
      if (second < LEAST || most < 2 * LEAST) continue;
      const yaw = (view.getInt16(o + 18, true) * Math.PI) / 32767;
      const is = info.matter[view.getUint8(o + 26)]!;
      const solid: Solid = { at: v3(x, y + sy / 2, z), size: v3(sx, sy, sz), is };
      if (Math.abs(yaw) > 1e-3) solid.rot = v3(0, yaw, 0);
      out[group].push(...tiled(solid));
      if (group === 'arm') out.armAfter.push(solid);
    }
  }

  let o = info.boxes * BOX;
  const faces: { group: SolidGroup; at: Vec3[]; index: number; tris: number; matter: number }[] = [];
  for (const m of info.meshes) {
    const verts = o;
    const index = o + m.verts * VERT;
    o = index + m.tris * 12;
    const group = groupOf(m.group);
    if (!group) continue;
    const at = Array.from({ length: m.verts }, (_, i) => {
      const k = verts + i * VERT;
      return v3(m.min[0] + view.getUint16(k, true) * m.step[0], m.min[1] + view.getUint16(k + 2, true) * m.step[1], m.min[2] + view.getUint16(k + 4, true) * m.step[2]);
    });
    faces.push({ group, at, index, tris: m.tris, matter: verts });
  }
  for (const l of info.lamps) o += l.count * 32;
  const arm = info.meshes.find((m) => m.group === 'arm');
  const held = faces.find((f) => f.group === 'arm');
  // Where the ending leaves the arm: the same faces, by other corners.
  if (arm && held) faces.push({ ...held, group: 'armAfter', at: held.at.map((_, i) => v3(...[0, 4, 8].map((k) => view.getFloat32(o + i * 12 + k, true)))) });

  for (const f of faces) {
    const corner = (t: number, k: number) => view.getUint32(f.index + t * 12 + k * 4, true);
    for (let t = 0; t < f.tris; t++) {
      const [a, b, c] = [corner(t, 0), corner(t, 1), corner(t, 2)];
      // Two triangles that share a side in the order the export writes a quad are one face. A lone one only caps a beam.
      if (t + 1 >= f.tris || corner(t + 1, 0) !== a || corner(t + 1, 1) !== c) continue;
      const d = corner(++t, 2);
      const p = f.at[a]!;
      if (!within(p.x, p.z)) continue;
      const [q, r, u] = [f.at[b]!, f.at[c]!, f.at[d]!];
      // Two corners in one place: a triangle, and only the cap of a beam.
      if (len(sub(r, u)) < 0.05) continue;
      const solid = slab(p, q, r, u, info.matter[view.getUint8(f.matter + a * VERT + 6)]!);
      if (solid) out[f.group].push(solid);
    }
  }
  out.city = out.city.concat(back(), houses(kit, places));
  return out;
}

/** The near kit where a body meets it: each part's own few boxes, stood where the part stands. Those turn about the plumb line only. */
function houses(kit: KitInfo, places: readonly Placed[]): Solid[] {
  const boxes = new Map(kit.parts.map((p) => [p.name, p.solids ?? []]));
  return places.flatMap(({ part, at, turn: [qx, qy, qz, qw], size }) => {
    if (Math.abs(at[0]) > REACH.x || at[2] < REACH.north || at[2] > REACH.south) return [];
    const rot = v3(0, 2 * Math.atan2(qy, qw), 0);
    return (boxes.get(part) ?? []).map(([x, y, z, w, h, d]): Solid => ({
      at: add(v3(...at), qRot({ x: qx, y: qy, z: qz, w: qw }, v3(x! * size[0], y! * size[1], z! * size[2]))),
      size: v3(w! * size[0], h! * size[1], d! * size[2]),
      rot,
      is: part,
    }));
  });
}

/** The ground plan's great blocks in pieces: a question asked beside one then need not ask every other in the city. */
function tiled(box: Solid): Solid[] {
  const [n, m] = [Math.ceil(box.size.x / TILE), Math.ceil(box.size.z / TILE)];
  if ((n === 1 && m === 1) || box.rot) return [box];
  const size = v3(box.size.x / n, box.size.y, box.size.z / m);
  return Array.from({ length: n * m }, (_, i) => ({ ...box, size, at: v3(box.at.x + ((i % n) - (n - 1) / 2) * size.x, box.at.y, box.at.z + (Math.floor(i / n) - (m - 1) / 2) * size.z) }));
}

function groupOf(group: string): SolidGroup | undefined {
  if (group === 'arm') return 'arm';
  if (group === 'after') return 'feet';
  // The lifts move, a veil is only water, and a kit is drawn elsewhere.
  return group === 'city' || group === 'cut' || group.startsWith('near:') ? 'city' : undefined;
}

/** A face as a thin box laid in it. The wall's own faces go back to its other side, so no hollow lies behind them. */
function slab(p: Vec3, q: Vec3, r: Vec3, s: Vec3, is: string): Solid | undefined {
  const X = norm(sub(v3(q.x + r.x, q.y + r.y, q.z + r.z), v3(p.x + s.x, p.y + s.y, p.z + s.z)));
  const n = cross(sub(r, p), sub(s, q));
  if (len(n) < 1) return undefined;
  const Y = norm(n);
  const Z = cross(X, Y);
  const mid = v3((p.x + q.x + r.x + s.x) / 4, (p.y + q.y + r.y + s.y) / 4, (p.z + q.z + r.z + s.z) / 4);
  const reach = (way: Vec3) => 2 * Math.max(...[p, q, r, s].map((c) => Math.abs((c.x - mid.x) * way.x + (c.y - mid.y) * way.y + (c.z - mid.z) * way.z)));
  const [w, h] = [reach(X), reach(Z)];
  if (Math.min(w, h) < LEAST || Math.max(w, h) < 2 * LEAST || Math.max(w, h) > 700) return undefined;
  if (is === 'dark' && underBack(mid)) return undefined;
  if (Math.abs(n.z) > 0.9 * len(n) && Math.min(w, h) > 30 && (is === 'archive' || is === 'empty' || is === 'wall') && Math.abs(mid.x) > 780) {
    const deep = mid.z - outerFace(mid.x, mid.y);
    if (deep > 8) return { at: v3(mid.x, mid.y, mid.z - deep / 2), size: Math.abs(X.y) > 0.5 ? v3(h, w, deep) : v3(w, h, deep), rot: v3(0, -Math.atan(mid.x / BEND), 0), is };
  }
  return { at: mid, size: v3(w, FACE, h), rot: eulerOf(X, Y, Z), is };
}

/** Is this the lining drawn under the machine's plates? What fills the back stands in for it. */
function underBack(at: Vec3): boolean {
  if (at.y < BACK.y || Math.abs(at.x) > 900) return false;
  const angle = Math.atan2(at.y - BACK.y, -(at.z - BACK.z));
  const inner = shellAt(at.x, angle, -60);
  const way = Math.hypot(at.y - BACK.y, at.z - BACK.z);
  return Math.abs(way - Math.hypot(inner.y - BACK.y, inner.z - BACK.z)) < 45 && angle < 2.2;
}

/** What fills the machine's back under its plates, so a gap between two of them is a pit and never a way in. */
function back(): Solid[] {
  const out: Solid[] = [];
  const steps = 12;
  for (let x = -860; x < 860; x += 86)
    for (let j = 0; j < steps; j++) {
      const mid = x + 43;
      const span = 0.62 * Math.PI;
      const [a, b] = [(j / steps) * span, ((j + 1) / steps) * span];
      const [p, q] = [shellAt(mid, a, 6), shellAt(mid, b, 6)];
      const Z = norm(sub(q, p));
      const X = v3(1, 0, 0);
      const Y = cross(Z, X);
      const at = v3(mid, (p.y + q.y) / 2, (p.z + q.z) / 2);
      out.push({ at: sub(at, scale(Y, 30)), size: v3(88, 60, len(sub(q, p)) + 14), rot: eulerOf(X, Y, Z), is: 'back' });
    }
  return out;
}
