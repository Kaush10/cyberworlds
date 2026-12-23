import type { Stream } from '../sim/flow';
import { clamp, lerp, smoothstep, type Vec3 } from '../sim/math';
import { newHit, placeSolid, type Placement, type Solid, type Solids } from '../sim/solids';
import type { RealmDefinition, RealmId } from './types';

/** The sculpted sea furniture: one node of this model per kind. */
export const WAYMARK_MODEL = 'r1-waymarks';

export type WaymarkKind = 'lantern_heron' | 'lantern_lotus' | 'mooring_post' | 'drowned_stair' | 'drowned_kerb' | 'drowned_head';

export interface Waymark {
  kind: WaymarkKind;
  /** Faces downstream at yaw 0 along -Z, like the craft. */
  at: Placement;
  /** Index of the stream whose opening lights this lantern, or -1. */
  stream: number;
  /** 0..1 along that stream. Lamps light in this order. */
  along: number;
}

export const isLantern = (kind: WaymarkKind): boolean => kind === 'lantern_heron' || kind === 'lantern_lotus';

/** Collision in model space. Lanterns have none: they give way. */
const SOLIDS: Record<WaymarkKind, readonly Solid[]> = {
  lantern_heron: [],
  lantern_lotus: [],
  mooring_post: [{ kind: 'capsule', a: [0, -3, 0], b: [0, 4, 0], r: 0.5 }],
  // The landing, then the flight in three lengths, each as high as its steps and cheeks are on average.
  drowned_stair: [
    { kind: 'box', c: [0, -0.75, -1.6], h: [2.9, 3.25, 1.6], yaw: 0 },
    { kind: 'box', c: [0, -1, 1.43], h: [2.9, 3, 1.43], yaw: 0 },
    { kind: 'box', c: [0, -1.7, 4.29], h: [2.9, 2.3, 1.43], yaw: 0 },
    { kind: 'box', c: [0, -1.9, 7.15], h: [2.9, 2.1, 1.43], yaw: 0 },
    // The newel and the broken column standing on the landing.
    { kind: 'capsule', a: [-2.57, 3.8, -0.1], b: [-2.57, 4.8, -0.1], r: 0.42 },
    { kind: 'capsule', a: [1.1, 2.9, -2], b: [1.1, 3.7, -2], r: 0.55 },
  ],
  drowned_kerb: [{ kind: 'box', c: [0.2, -1, 0], h: [7, 1.7, 1.1], yaw: 0 }],
  drowned_head: [{ kind: 'capsule', a: [-1.8, 0.4, 0], b: [1.8, 0.4, 0], r: 3.5 }],
};

/** How far each kind keeps from stone, from the next waymark and from a stream's centre line. */
const ROOM: Record<WaymarkKind, number> = {
  lantern_heron: 2,
  lantern_lotus: 1.5,
  mooring_post: 1.5,
  drowned_stair: 6,
  drowned_kerb: 7,
  drowned_head: 4,
};

/** Hand-set fragments of the drowned harbour, where they compose best. */
const SET_PIECES: Partial<Record<RealmId, readonly { kind: WaymarkKind; x: number; z: number; yaw: number }[]>> = {
  'glass-meridian': [
    // Leaving the spawn: a stair climbing out of the sea, a quay kerb on the far bank.
    { kind: 'drowned_stair', x: 46, z: 742, yaw: -0.7 },
    { kind: 'drowned_kerb', x: -50, z: 655, yaw: 1.45 },
    // The harbour turn: the sleeping head lies outside the bend, a kerb inside it.
    { kind: 'drowned_head', x: -132, z: 322, yaw: 2.9 },
    { kind: 'drowned_kerb', x: -62, z: 404, yaw: 0.6 },
    // The approach to the gate: two kerbs flank the water road, gateposts at its end.
    { kind: 'drowned_kerb', x: -44, z: -612, yaw: 1.62 },
    { kind: 'drowned_kerb', x: 46, z: -640, yaw: 1.5 },
    { kind: 'drowned_stair', x: -92, z: -680, yaw: -2.5 },
    { kind: 'drowned_head', x: 96, z: -560, yaw: 2.3 },
    { kind: 'mooring_post', x: -30, z: -705, yaw: 0 },
    { kind: 'mooring_post', x: 30, z: -705, yaw: 0 },
  ],
};

/** The rhythm of the lantern procession. Distances in metres. */
const ROAD = {
  /** Lanterns stand this far inside the stream's edge, where its pull fades. */
  inside: 2.5,
  /** Spacing in single file on a straight, closing up through a bend so the line describes the curve. */
  straight: 78,
  bend: 46,
  /** A bend is felt this far before and after its corner. */
  reach: 45,
  /** Turn in radians that counts as a full bend. */
  fullTurn: 0.9,
};
/** Lanterns keep this fraction of every stream's radius clear, so the middle of each current stays open. */
const LANTERN_KEEP = 0.8;
/** Seabed deeper than this counts as open water. */
const NAVIGABLE = -1.5;

interface Road {
  points: readonly Vec3[];
  /** Arc length at each point. */
  at: readonly number[];
  length: number;
  /** Arc length and turn angle at each interior corner; the turn is positive to the right. */
  corners: readonly { s: number; turn: number }[];
}

function road(path: readonly Vec3[]): Road {
  const at = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1]! + Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z));
  const corners = [];
  for (let i = 1; i + 1 < path.length; i++) {
    const a = Math.atan2(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z);
    const b = Math.atan2(path[i + 1]!.x - path[i]!.x, path[i + 1]!.z - path[i]!.z);
    corners.push({ s: at[i]!, turn: -Math.atan2(Math.sin(b - a), Math.cos(b - a)) });
  }
  return { points: path, at, length: at[at.length - 1]!, corners };
}

function pointAt(r: Road, s: number): Vec3 {
  const d = clamp(s, 0, r.length);
  let i = 0;
  while (i < r.at.length - 2 && r.at[i + 1]! < d) i++;
  const a = r.points[i]!;
  const b = r.points[i + 1]!;
  const t = (d - r.at[i]!) / Math.max(r.at[i + 1]! - r.at[i]!, 1e-6);
  return { x: lerp(a.x, b.x, t), y: 0, z: lerp(a.z, b.z, t) };
}

/** Direction of travel, averaged over a few tens of metres so corners round off. */
function headingAt(r: Road, s: number): { x: number; z: number } {
  const a = pointAt(r, s - 14);
  const b = pointAt(r, s + 14);
  const len = Math.max(Math.hypot(b.x - a.x, b.z - a.z), 1e-6);
  return { x: (b.x - a.x) / len, z: (b.z - a.z) / len };
}

/** 0 on a straight, 1 deep in a bend. */
function bendAt(r: Road, s: number): number {
  let bend = 0;
  for (const c of r.corners) bend = Math.max(bend, (Math.abs(c.turn) / ROAD.fullTurn) * (1 - smoothstep(0, ROAD.reach, Math.abs(s - c.s))));
  return clamp(bend, 0, 1);
}

/** Horizontal distance from a point to a stream's centre line. */
export function streamDistance(stream: Stream, x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 1 < stream.path.length; i++) {
    const a = stream.path[i]!;
    const b = stream.path[i + 1]!;
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const t = clamp(((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez), 0, 1);
    best = Math.min(best, Math.hypot(x - a.x - ex * t, z - a.z - ez * t));
  }
  return best;
}

const yawAlong = (dir: { x: number; z: number }): number => Math.atan2(-dir.x, -dir.z);

/**
 * Every waymark of a realm: a single file of lanterns along each water stream, mooring posts at each stream's mouth,
 * and the realm's hand-set fragments. Candidates that would stand on land, in stone, in a stream's course or on top of
 * another waymark are left out, so the result is always sailable. `stone` holds the realm's monuments.
 */
export function placeWaymarks(realm: RealmDefinition, stone: Solids): readonly Waymark[] {
  const placed: Waymark[] = [];
  const hit = newHit();
  const water = realm.streams.filter((s) => s.medium === 'water');
  const fits = (kind: WaymarkKind, x: number, z: number, keep: number): boolean => {
    const room = ROOM[kind];
    if (realm.ground(x, z) > NAVIGABLE - room * 0.5) return false;
    if (stone.nearest(x, 0, z, 60, hit).distance < room + 4) return false;
    if (water.some((s) => streamDistance(s, x, z) < s.radius * keep)) return false;
    return placed.every((w) => Math.hypot(w.at.x - x, w.at.z - z) > room + ROOM[w.kind] + 2);
  };
  const add = (kind: WaymarkKind, x: number, z: number, yaw: number, stream = -1, along = 0, keep = 1.05): boolean => {
    if (!fits(kind, x, z, keep)) return false;
    placed.push({ kind, at: { x, y: 0, z, yaw, scale: 1 }, stream, along });
    return true;
  };

  for (const piece of SET_PIECES[realm.id] ?? []) add(piece.kind, piece.x, piece.z, piece.yaw);

  realm.streams.forEach((stream, index) => {
    if (stream.medium !== 'water') return;
    const r = road(stream.path);
    const bank = (s: number, side: -1 | 1, out: number) => {
      const p = pointAt(r, s);
      const dir = headingAt(r, s);
      return { x: p.x - dir.z * side * out, z: p.z + dir.x * side * out, yaw: yawAlong(dir) };
    };
    for (const side of [-1, 1] as const) {
      const post = bank(0, side, stream.radius + 5);
      add('mooring_post', post.x, post.z, post.yaw, index, 0);
    }
    // The procession keeps to the bank on the inside of the stream's turns, where the eye follows the curve,
    // stepping across only when stone or shallows leave no room. A heron leads it out and stands at its end.
    const inner: -1 | 1 = r.corners.reduce((sum, c) => sum + c.turn, 0) >= 0 ? 1 : -1;
    const stations: number[] = [];
    const last = r.length - 10;
    for (let s = 12; s < last - ROAD.bend * 0.8; s += lerp(ROAD.straight, ROAD.bend, bendAt(r, s))) stations.push(s);
    stations.push(last);
    stations.forEach((s, i) => {
      const kind: WaymarkKind = i === 0 || i === stations.length - 1 ? 'lantern_heron' : 'lantern_lotus';
      for (const side of [inner, -inner as -1 | 1]) {
        const p = bank(s, side, stream.radius - ROAD.inside);
        if (add(kind, p.x, p.z, p.yaw, index, s / r.length, LANTERN_KEEP)) break;
      }
    });
  });
  return placed;
}

/** The waymarks' collision shapes in world space, one group per waymark that has any. */
export const waymarkSolids = (marks: readonly Waymark[]): Solid[][] =>
  marks.filter((w) => SOLIDS[w.kind].length > 0).map((w) => SOLIDS[w.kind].map((s) => placeSolid(s, w.at)));
