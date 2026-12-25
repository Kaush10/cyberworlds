import { add, cross, DEG, eulerOf, rng, scale, v3, type Vec3 } from '../../sim/world/space';
import type { Part, Solid, WorldPlan } from '../../sim/world/types';
import { curved } from '../../sim/world/path';
import { BAY, bayPoint, baySolids, RIBS, ROUTE_RIB } from './bay';
import { COAST } from './coast';
import { STANDING, standingSolids } from './harbour';
import { houseSolids, inHouse } from './house';
import { BAYS, bayAngle, HALF, type Lake, LAKES, LEVEL, onLake, type Shard, SHARDS, shoreOf, waterOf } from './panes';
import { innerHalf, MULLIONS, onRing, RING, ringOf, rowAt, TEAR, tearEnd, TILT_NOW } from './ring';

export { LEAN_AFTER, LEAN_NOW, levelAt, MULLIONS, onRing, RING, ringOf, ROW_PITCH, TILT_AFTER, TILT_NOW } from './ring';

/**
 * World I, the Glass Meridian, as data: what is there and where, nothing of how it looks. Numbers from `world-1.md`
 * ("The lean" and "The bay of ribs" win) and the harbour drawing. North there is -z here.
 *
 * Everything on the ring is written in ring space (x, s, n: see `ring.ts`) and turned by the ring's tilt. Everything
 * that stands in the world near the ring is placed from ring space through `onRing` at the present lean, so a change of
 * lean is one number there.
 */

export const SLAT = { depth: 28, thick: 1.6 } as const;
/** Where the way in from the sea goes through the tear: a place in the world. */
export const TEAR_MIDDLE = v3(690, 446, -548);
/** The ring's slats as the restart sets them: in the plane of the lens, one sheet. */
export const SET_ANGLE = 90 * DEG;
/** The drive's stump of stone in the water off the bay's west end, and its ear on the side that looks at the sunset. */
export const DRIVE_AT = v3(404, 0, -352);
export const PINION_EYE = v3(394, 9, -362);
export interface SlatInfo {
  id: string;
  row: number;
  x0: number;
  x1: number;
  column: string;
  /** It hangs level, or stands on edge along the street: the stage draws those itself. */
  still: boolean;
}
export type MeridianPlan = WorldPlan & { slats: SlatInfo[] };

const box = (at: Vec3, size: Vec3, is: string, rot?: Vec3): Solid => (rot ? { at, size, rot, is } : { at, size, is });
/** A box in the world laid along the ring's plane as it rests now: centre and size in ring space. */
const alongRing = (at: Vec3, size: Vec3, is: string): Solid => box(onRing(at.x, at.y, at.z), size, is, v3(TILT_NOW, 0, 0));
/** The horn: free stone east of the saddle, up to 260, with its swept point. */
function hornHeight(ax: number): number {
  if (ax < 1660) return 120 + 140 * Math.sin(((ax - 1520) / 140) * (Math.PI / 2));
  if (ax < 1720) return 260;
  return 260 - 230 * ((ax - 1720) / 130) ** 1.6;
}
function cradleEnd(side: 1 | -1): Solid[] {
  const out: Solid[] = [];
  // The saddle: a sloped stone seat under the rim, 6 m under its underside at the present lean, never in its way.
  out.push(alongRing(v3(side * 1457.5, 80, -80), v3(125, 80, 28), 'saddle'));
  for (let ax = 1520; ax < 1850; ax += 25) {
    const h = Math.max(hornHeight(ax), hornHeight(ax + 25));
    out.push(box(v3(side * (ax + 12.5), h / 2 - 6, -45), v3(25.5, h + 12, 390), 'horn'));
  }
  out.push(box(v3(side * 1512, 0, 0), v3(6, 220, 220), 'bull-gear'));
  return out;
}

/** A shard as it stops a body: upright strips of its outline, set side by side along it. */
function shardSolids({ foot, along, up, outline }: Shard): Solid[] {
  const xs = outline.map(([a]) => a);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const n = 5;
  const w = (x1 - x0) / n;
  const rot = eulerOf(along, up, cross(along, up));
  return Array.from({ length: n }, (_, i) => {
    const x = x0 + w * (i + 0.5);
    const ys = outline.flatMap(([ax, ay], k) => {
      const [bx, by] = outline[(k + 1) % outline.length]!;
      return (ax - x) * (bx - x) <= 0 && ax !== bx ? [ay + ((by - ay) * (x - ax)) / (bx - ax)] : [];
    });
    const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
    return box(add(foot, add(scale(along, x), scale(up, (lo + hi) / 2))), v3(w, hi - lo, 0.8), 'shard', rot);
  });
}

/** How high over a lake's water its brim holds a body, metres. */
const BRIM = 2.8;

/** A lake as it stops a body: its glass, and the still water on it, in the space of a blade standing square to the lens. */
function lakeSolids(l: Lake, middle: Vec3): Solid[] {
  const mid = (l.x0 + l.x1) / 2;
  const [c, k] = [Math.cos(l.slope), Math.sin(l.slope)];
  const up = waterOf(l) - onLake(l, mid, 0).y - 0.2;
  const shore = shoreOf(l);
  const south = (HALF - shore) / 2;
  // From the world, where the water is level, into the pane's own slope.
  const laid = (y: number, z: number) => add(middle, v3(0, y * c + z * k, -y * k + z * c));
  const at = laid(up, south);
  const level = v3(-l.slope, 0, 0);
  // Nobody slides off a lake by accident: it takes a leap to leave it, but where the water runs out toward the street.
  const brims = [-HALF - 0.4, HALF + 0.4].map((z) => box(laid(up + BRIM / 2, z), v3(l.x1 - l.x0, BRIM, 0.8), 'brim', level));
  if (l.id !== 'landing') for (const x of [l.x0 - mid, l.x1 - mid]) brims.push(box(add(laid(up + BRIM / 2, 0), v3(x, 0, 0)), v3(0.8, BRIM, HALF * 2), 'brim', level));
  return [box(add(middle, v3(0, -0.25, 0)), v3(l.x1 - l.x0, 0.5, HALF * 2), 'lake'), box(at, v3(l.x1 - l.x0, 0.4, HALF + shore), 'lake', level), ...brims];
}

export function buildMeridian(): MeridianPlan {
  const parts: Part[] = [{ id: 'coast', solids: COAST.solids, shapes: COAST.shapes }];
  const random = rng(1931);
  const jag = rng(11);
  const near90 = () => SET_ANGLE + (random() + random() + random() - 1.5) * 5 * DEG;

  // The ring: rim in 4 degree segments, mullions (standing proud of the glass on the sky side), and the spine.
  const ring: Solid[] = [];
  for (let i = 0; i < 90; i++) {
    const theta = i * 4 * DEG;
    const r = RING.outer - RING.depth / 2;
    ring.push(box(v3(r * Math.sin(theta), RING.centreY + r * Math.cos(theta), 0), v3(104, RING.depth, RING.width), 'rim', v3(0, 0, -theta)));
  }
  for (const x of MULLIONS) {
    const h = Math.sqrt(RING.inner ** 2 - x ** 2);
    const bottom = RING.centreY - h + 2;
    // M+1200 is snapped at the tear's lip: only its lower length stands.
    const top = x === 1200 ? 640 : RING.centreY + h - 2;
    ring.push(box(v3(x, (bottom + top) / 2, 0), v3(x === 0 ? 14 : 6, top - bottom, 8), x === 0 ? 'spine' : 'mullion'));
  }
  parts.push({ id: 'ring', pivot: { at: v3(0, 0, 0), axis: v3(1, 0, 0) }, angle: TILT_NOW, solids: ring });

  // The governor's house leans with the ring.
  parts.push({ id: 'governor', parent: 'ring', solids: houseSolids() });

  // The slats: a row every 32 m between mullions and the rim. The tear takes each row's east end, raggedly.
  const slats: SlatInfo[] = [];
  for (let k = 0; k < 64; k++) {
    const y = rowAt(k);
    const half = innerHalf(y) - 3;
    if (half < 40) continue;
    const torn = tearEnd(y);
    const end = torn === null ? Infinity : torn + (jag() * 2 - 1) * TEAR.jag;
    const edges = [-half, ...MULLIONS.filter((m) => Math.abs(m) < half - 30), half];
    for (let c = 0; c < edges.length - 1; c++) {
      const x0 = edges[c]! + 3;
      const x1 = Math.min(edges[c + 1]! - 3, end);
      if (x1 - x0 < 20) continue;
      const mid = (x0 + x1) / 2;
      const column = `c${Math.round(edges[c]!)}`;
      const id = `slat-${y}-${column}`;
      const street = Math.round(edges[c]!) === BAYS.x0 - 3 ? BAYS.rows.indexOf(y as never) : -1;
      const lake = LAKES.find((l) => l.slat === id);
      slats.push({ id, row: y, x0, x1, column, still: !!lake || street >= 0 });
      let angle = near90();
      if (street >= 0) angle = bayAngle(street);
      if (lake) angle = LEVEL + lake.slope;
      const solids = lake ? lakeSolids(lake, v3(mid, y, 0)) : [box(v3(mid, y, 0), v3(x1 - x0, SLAT.thick, SLAT.depth), 'slat')];
      parts.push({ id, parent: 'ring', pivot: { at: v3(mid, y, 0), axis: v3(1, 0, 0) }, angle, solids });
    }
  }

  // Blades of the lower lip that hang by one end under the glass and turn slowly; no link reaches them. The first hangs
  // out over the sunset, and is the one the drive shakes loose.
  for (const [i, [x, s]] of ([[96, 702], [660, 640], [470, 668]] as const).entries())
    parts.push({ id: `hanging-${i}`, parent: 'ring', pivot: { at: v3(x, s, -4), axis: hangAxis }, angle: 90 * DEG, solids: [box(v3(x + (i ? 70 : 120), s, -4), v3(i ? 140 : 240, SLAT.thick, SLAT.depth), 'slat')] });

  // The lake at the torn edge.
  const landing = LAKES.find((l) => l.id === 'landing')!;
  const landingLake = v3((landing.x0 + landing.x1) / 2, landing.s, landing.n);
  parts.push({ id: 'landing', parent: 'ring', pivot: { at: landingLake, axis: v3(1, 0, 0) }, angle: LEVEL + landing.slope, solids: lakeSolids(landing, landingLake) });
  parts.push({ id: 'bay', solids: baySolids() });

  // The saddles and horns that hold the axle, and the drive against the east horn.
  parts.push({ id: 'cradle-e', solids: cradleEnd(1) });
  parts.push({ id: 'cradle-w', solids: cradleEnd(-1) });
  parts.push({ id: 'drive', solids: [box(v3(DRIVE_AT.x, 7, DRIVE_AT.z), v3(18, 22, 18), 'pinion-house', v3(0, 45 * DEG, 0))] });
  // What stands on the quay.
  parts.push({ id: 'quayside', solids: standingSolids(STANDING) });
  // A walkway of salvaged plate laid across the bearing gap; the restart tears it.
  parts.push({ id: 'walkway', parent: 'cradle-e', solids: [box(v3(1400, 12, -30), v3(30, 1.5, 6), 'walkway')] });

  // The shards: fallen lens in the shallows under the tear. 
  const shards: Solid[] = SHARDS.flatMap(shardSolids);
  const lamp = SHARDS[0]!.foot;
  shards.push(box(v3(lamp.x + 18, 2.6, lamp.z + 9), v3(5.2, 5.2, 1.2), 'fallen-lamp', v3(0, 0.6, 0)));
  parts.push({ id: 'shards', solids: shards });

  return {
    id: 'meridian',
    parts,
    ears: [
      { id: 'drive', part: 'drive', at: PINION_EYE, job: 'drive', latchSeconds: 3, tone: 110 },
      { id: 'governor', part: 'governor', at: inHouse(0, 20, 34), job: 'restart', latchSeconds: 3, reach: 260, tone: 196 },
    ],
    places: [{ id: 'harbour', at: v3(BAY.cx, 60, -300), half: v3(470, 80, 160) }],
    words: WORDS,
    // Over the drowned towns the evening sun has warmed, and, once the old drive runs again, over its works.
    thermals: [
      { at: v3(1360, 0, 400), radius: 130, high: 760, rises: 14 },
      { at: v3(-1040, 0, 650), radius: 160, high: 900, rises: 15 },
      { at: v3(420, 0, -760), radius: 90, high: 900, rises: 17, ear: 'drive' },
    ],
    bound: { at: v3(0, 0, -300), radius: 4000 },
    start: { at: v3(2488, 54, 1634), yaw: Math.atan2(0.72, 0.69), mode: 'air', pace: 84 },
    sun: SUNWARD,
    slats,
  };
}

/** The swell the fallen blade raises: from where it falls, past the drive, along the whole bay, and in toward the landing. */
export const SWELL = {
  points: curved([v3(150, 0, -500), v3(290, 0, -436), v3(400, 0, -392), ...[-440, -340, -230, -120, -10].map((u) => bayPoint(u, 104, 0)), bayPoint(80, 116, 0), v3(1090, 0, -312), v3(1138, 0, -342), v3(1178, 0, -352), v3(1210, 0, -343), v3(1233, 0, -322), ...[104, 86, 68].map((v) => bayPoint(RIBS[ROUTE_RIB]! - 6, v, 0))], 4),
  speed: 50,
  height: 6,
  reach: 80,
  rises: 60,
  falls: 130,
} as const;

/** A blade hung by its west end under the glass: this axis turns it from lying east along the row to hanging down. */
const hangAxis = (() => {
  const down = ringOf(v3(0, -1, 0));
  return norm3(v3(0, -down.z, down.y));
})();

function norm3(v: Vec3): Vec3 {
  const l = Math.hypot(v.x, v.y, v.z);
  return v3(v.x / l, v.y / l, v.z / l);
}

/** The way to the sun: north-west, 46 degrees north of west, 7 up. */
const SUNWARD = v3(-Math.cos(46 * DEG) * Math.cos(7 * DEG), Math.sin(7 * DEG), -Math.sin(46 * DEG) * Math.cos(7 * DEG));

export const WORDS = [
  { id: 'instructions', text: 'Something here was built to listen. It has gone quiet.' },
  { id: 'shards', text: 'Fallen lens glass. Each piece still shows part of what it saw.' },
  { id: 'descendants', text: 'Thirty-one of them, and every one has turned to look.' },
  { id: 'slat-falls', text: 'It moves. The way up to the crown is open.' },
  { id: 'beam', text: 'It is sending again. The light goes the way we are going.' },
  { id: 'departing', text: 'One lit. Six more to find.' },
];
