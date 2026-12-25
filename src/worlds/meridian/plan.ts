import { add, cross, DEG, eulerOf, rng, scale, smooth, v3, type Vec3 } from '../../sim/world/space';
import type { Wind } from '../../sim/world/airs';
import type { Ear, Link, Part, Place, RunLine, Solid, WorldPlan } from '../../sim/world/types';
import { curved } from '../../sim/world/path';
import { BAY, bayPoint, baySolids, beamEnd, LANDING_X, QUAY, ribLines, RIBS, ROUTE_RIB, uOfX, type Way } from './bay';
import { COAST } from './coast';
import { DeepDive } from './dive';
import { STANDING, standingSolids } from './harbour';
import { FOLD, GLASS, HOUSE, houseSolids, inHouse, LEANT, poolSolid, wayIn, wayToSeat } from './house';
import { BAYS, bayAngle, HALF, type Lake, LAKES, LEVEL, onLake, RAINS, type Shard, SHARDS, shoreOf, waterOf } from './panes';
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
/** One lamp for each year that was left; they hang on the rim's underside, over the harbour. */
export const LAMP_COUNT = 412;
export const LIT_NOW = 23;
const LAMP_STEP = 14 / 1490;
const LAMP_END = 109.5 * DEG;
/** The middle of the street the way flies: between the two rows that stand true to each other, up the plane and off it. */
const STREET = { s: (BAYS.rows[1] + BAYS.rows[2]) / 2, n: 8.5 } as const;
/** The lake in row `row` that lies at x; and the one the rib run comes over the torn edge to. */
export const lakeOf = (row: number, x: number): Lake => LAKES.find((l) => l.s === row && l.x0 < x && l.x1 > x)!;
export const LANDING_LAKE = LAKES.find((l) => l.id === 'landing')!;
/** Ring space: over a lake at x, `north` metres north of its middle, `up` metres over its water. */
export const overLake = (l: Lake, x: number, north = 0, up = 1.6): Vec3 => ringOf(v3(x, waterOf(l) + up, onLake(l, x, north).z));
/** On every row of the stair over the lowest, the thread of rain that leads up onto it: row to x. */
export const RAINS_UP: ReadonlyMap<number, number> = new Map(
  [498, 530, 562, 594].map((row) => {
    const widest = RAINS.filter((f) => f.from.s === row && f.from.x0 > 600).sort((a, b) => b.wide - a.wide)[0]!;
    return [row, widest.x];
  }),
);
/** Where the way in from the sea goes through the tear: a place in the world. */
export const TEAR_MIDDLE = v3(690, 446, -548);
/** The slat jammed across M+900 at the tear's upper lip: held edge-on it lets the climb by. */
export const JAM = { row: 1426, rest: 25 * DEG, open: 90 * DEG } as const;
/** The ring's slats as the restart sets them: in the plane of the lens, one sheet. */
export const SET_ANGLE = 90 * DEG;
/** Where one leans in the governor's stone, and the glass in the floor it leaned over, which listens. */
export const SEAT_AT = inHouse(LEANT.x, LEANT.y, LEANT.z);
export const EYE_AT = inHouse(GLASS.x, 0.3, GLASS.z);
/** The drive's stump of stone in the water off the bay's west end, and its ear on the side that looks at the sunset. */
export const DRIVE_AT = v3(404, 0, -352);
export const PINION_EYE = v3(394, 9, -362);
export const RAMP_PIVOT = v3(330, -0.5, -500);
/** Where lamp i hangs on the rim's underside; lamp 0 at the west, the last at the east, by the sea. */
export function lampAt(i: number): Vec3 {
  const theta = LAMP_END - (LAMP_COUNT - 1 - i) * LAMP_STEP;
  return v3(1490 * Math.sin(theta), RING.centreY + 1490 * Math.cos(theta), -61);
}

export interface SlatInfo {
  id: string;
  row: number;
  x0: number;
  x1: number;
  column: string;
}

const box = (at: Vec3, size: Vec3, is: string, rot?: Vec3): Solid => (rot ? { at, size, rot, is } : { at, size, is });
/** World up, as ring space has it now. */
const UP = ringOf(v3(0, 1, 0));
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

/** The highest lake's south curb, from which the way leaps up the mullion: where along it the light begins and ends. */
export const LEAP = { row: 594, x0: 742, x1: 896 } as const;
/** How wide the way turns from the mullion up the rim's inner face, metres. */
const TURN = 26;

function bezier(a: Vec3, b: Vec3, c: Vec3, d: Vec3, steps: number): Vec3[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    const at = (k: 'x' | 'y' | 'z') => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
    return v3(at('x'), at('y'), at('z'));
  });
}

/** Cuts the corners off a path three times, keeping its ends. */
function smoothed(path: Vec3[]): Vec3[] {
  let p = path;
  for (let k = 0; k < 3; k++) p = [p[0]!, ...p.slice(1).flatMap((b, i) => [add(scale(p[i]!, 0.75), scale(b, 0.25)), add(scale(p[i]!, 0.25), scale(b, 0.75))]), p[p.length - 1]!];
  return p;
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

export function buildMeridian(): WorldPlan & { slats: SlatInfo[] } {
  const parts: Part[] = [{ id: 'coast', solids: COAST.solids, shapes: COAST.shapes }];
  const links: Link[] = [];
  const lines: RunLine[] = [];
  const ears: Ear[] = [];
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

  // The governor's house leans with the ring, and the rain in its fold lies level.
  parts.push({ id: 'governor', parent: 'ring', solids: houseSolids() });
  links.push({ a: 'ring', b: 'governor', metres: 0 });
  parts.push({ id: 'pool', parent: 'ring', pivot: { at: FOLD, axis: v3(1, 0, 0) }, angle: -TILT_NOW, solids: [poolSolid()] });
  lines.push(wayToSeat());
  ears.push({ id: 'governor', part: 'governor', at: EYE_AT, job: 'restart', latchSeconds: 8, hold: 18, seat: 'lean-board', tone: 196 });
  // The same eye asks once more when the ring has stood up: the call that goes out by the crown's lamp.
  ears.push({ id: 'sender', part: 'governor', at: EYE_AT, job: 'send', latchSeconds: 2, hold: 18, seat: 'lean-board', tone: 392 });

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
      slats.push({ id, row: y, x0, x1, column });
      const jam = y === JAM.row && Math.round(x0) === 903;
      const street = Math.round(edges[c]!) === BAYS.x0 - 3 ? BAYS.rows.indexOf(y as never) : -1;
      const lake = LAKES.find((l) => l.slat === id);
      let angle = near90();
      if (street >= 0) angle = bayAngle(street);
      if (jam) angle = JAM.rest;
      if (lake) angle = LEVEL + lake.slope;
      const solids = lake ? lakeSolids(lake, v3(mid, y, 0)) : [box(v3(mid, y, 0), v3(x1 - x0, SLAT.thick, SLAT.depth), 'slat')];
      parts.push({ id, parent: 'ring', pivot: { at: v3(mid, y, 0), axis: v3(1, 0, 0) }, angle, solids });
      links.push({ a: 'ring', b: id, metres: 4 });
      // Its two shoes, and its top frame on both long edges (east to west), a rail to run. The jam's west shoe answers
      // from far down M+900. A lake and a wall of the street only light when they are touched: nothing there is to be done.
      const job = jam ? 'jam' : lake || street >= 0 ? 'still' : 'slat';
      ears.push({ id: `${id}-e`, part: id, at: v3(x1 - 3, y, 0), job, hold: 90, ...(lake ? { tone: 520 + ((k * 37 + c * 91) % 400) } : {}) });
      ears.push({ id: `${id}-w`, part: id, at: v3(x0 + 3, y, 0), job, hold: jam ? 520 : 90 });
      if (!lake && street < 0)
        for (const side of [-1, 1])
          lines.push({ id: `${id}-rail${side < 0 ? 'n' : 's'}`, part: id, points: [v3(x1 - 1, y + 2.3, side * 13), v3(x0 + 1, y + 2.3, side * 13)], width: 1.6 });
    }
  }

  // Blades of the lower lip that hang by one end under the glass and turn slowly; no link reaches them. The first hangs
  // out over the sunset, and is the one the drive shakes loose.
  for (const [i, [x, s]] of ([[96, 702], [660, 640], [470, 668]] as const).entries())
    parts.push({ id: `hanging-${i}`, parent: 'ring', pivot: { at: v3(x, s, -4), axis: hangAxis }, angle: 90 * DEG, solids: [box(v3(x + (i ? 70 : 120), s, -4), v3(i ? 140 : 240, SLAT.thick, SLAT.depth), 'slat')] });

  // The lake the rib run comes to, over the torn edge.
  const landingLake = v3((LANDING_LAKE.x0 + LANDING_LAKE.x1) / 2, LANDING_LAKE.s, LANDING_LAKE.n);
  parts.push({ id: 'landing', parent: 'ring', pivot: { at: landingLake, axis: v3(1, 0, 0) }, angle: LEVEL + LANDING_LAKE.slope, solids: lakeSolids(LANDING_LAKE, landingLake) });
  links.push({ a: 'ring', b: 'landing', metres: 4 });
  ears.push({ id: 'landing', part: 'landing', at: landingLake, job: 'still', tone: 440 });
  // It carves round on the still water and comes to rest with the sunset before it. West of it the water runs out over the broken end, and a way swoops down into the street of
  // glass between the two sheets that stand true to each other, along it, and out over a lake of the stair.
  const still = (x: number, up = 1.6, north = 7) => overLake(LANDING_LAKE, x, north, up);
  const hook = Array.from({ length: 9 }, (_, i) => still(1350 + 7.5 * Math.sin(i * 22.5 * DEG), 1.6, -0.5 + 7.5 * Math.cos(i * 22.5 * DEG)));
  lines.push({ id: 'still', part: 'ring', points: [still(1296), still(1325), ...hook, still(1342, 1.6, -7.6), still(1330, 1.6, -5)], width: 10, stop: true });
  const first = lakeOf(530, 800);
  const street = curved([still(1322, 1.6, -3), still(1300, 1.6, 2), still(1274, 2.2), v3(1246, 606, 14.5), v3(1227, 584, 16.5), v3(1209, 561, 14), v3(1190, 549, 11), v3(1160, STREET.s, STREET.n), v3(1080, STREET.s, STREET.n), v3(1000, STREET.s, STREET.n), v3(940, STREET.s, STREET.n), v3(905, STREET.s - 2, 8), overLake(first, 874, 2, 7.5), overLake(first, 846, 1, 3), overLake(first, 820, 0), overLake(first, 788, 0)], 4);
  lines.push({ id: 'street', part: 'ring', points: street, faces: street.map(() => UP), width: 6, stop: true });

  // The threads of rain, each a way up from one lake to the next: up the falling water, over the curb, and in.
  for (const [row, x] of RAINS_UP) {
    const [low, lip] = [lakeOf(row - 32, x), lakeOf(row, x)];
    const curbAt = onLake(lip, x, -HALF).z;
    const top = waterOf(lip);
    const deep = waterOf(low);
    const at = (y: number, south: number) => ringOf(v3(x, y, curbAt + south));
    const points = curved([at(deep + 1.7, 10), at(deep + 1.9, 6.5), at(deep + 5, 4.8), at(top - 8, 4.6), at(top - 1.5, 4.6), at(top + 5, 2.4), at(top + 6, -3), at(top + 2.6, -8), at(top + 1.6, -14)], 4);
    lines.push({ id: `rain-${row}`, part: 'ring', points, width: 7, gentle: true });
  }

  // Up mullion M+900 on its sky side, from the key blade's frame to its top, through the open tear.
  const mTop = RING.centreY + Math.sqrt(RING.inner ** 2 - 900 ** 2) - 6;
  // From the highest lake: east along its lit curb, and off its end up the mullion, where the wind goes.
  const curb = overLake(lakeOf(LEAP.row, LEAP.x0), LEAP.x0, -9);
  const turnUp = Array.from({ length: 10 }, (_, i) => v3(900 - TURN * (1 - Math.sin(i * 10 * DEG)), curb.y + TURN * (1 - Math.cos(i * 10 * DEG)), curb.z + ((7.5 - curb.z) * i) / 9));
  const climb = [...[LEAP.x0, 800, 850].map((x) => v3(x, curb.y, curb.z)), ...turnUp, v3(900, mTop - 50, 7.5)];
  const facing = climb.map((_, i) => norm3(add(scale(UP, 1 - Math.min(1, Math.max(0, i - 2) / 9)), scale(v3(0, 0, 1), Math.min(1, Math.max(0, i - 2) / 9)))));
  lines.push({ id: 'm900', part: 'ring', points: climb, faces: facing, width: 4 });
  // The rim: up the inner face, over onto the sky face, along it to the crown, and in along the gimbal's axis.
  // It starts under the end of M+900's line, so the climb is handed on to it, and turns up the face and over its edge wide.
  const rim: Vec3[] = [v3(900, mTop - 90, 7.5)];
  // The eye's floor turns with it: the mullion, the rim's inner face, then level along the crown.
  const faces: Vec3[] = [v3(0, 0, 1)];
  const levelUp = ringOf(v3(0, 1, 0));
  for (let a = 0; a <= 90; a += 7.5) {
    rim.push(v3(900, mTop + 1 - TURN + TURN * Math.sin(a * DEG), 7.5 + TURN - TURN * Math.cos(a * DEG)));
    faces.push(v3(0, -Math.sin(a * DEG), Math.cos(a * DEG)));
  }
  const from = Math.asin(900 / 1460) / DEG;
  const edge = v3(900, mTop + 1, 46);
  const off = 13.5;
  // Along the rim it goes up onto the ridge, with the lens falling away on one hand and the sea under the sunset on the other.
  const onArc = (deg: number) => {
    const r = 1460 + 38 * smooth((from - 4 - deg) / 6) * smooth((deg - off) / 6);
    return v3(r * Math.sin(deg * DEG), RING.centreY + r * Math.cos(deg * DEG), 63.5);
  };
  const onto = onArc(from - 3);
  rim.push(...bezier(edge, v3(900, mTop + 1, 98), v3(onto.x + 28, onto.y - 20, 74), onto, 12));
  while (faces.length < rim.length) {
    const t = (faces.length - 14) / (rim.length - 15);
    faces.push(norm3(v3(0, -(1 - t) + levelUp.y * t, 0.35 * Math.sin(Math.PI * t) + levelUp.z * t)));
  }
  for (let deg = from - 4; deg > off; deg -= 1) rim.push(onArc(deg));
  // Off the crown, over the rim's edge, round behind the house, in by its door out of the sunset, and down onto the still water.
  rim.push(...smoothed(wayIn(onArc(off))));
  while (faces.length < rim.length) faces.push(levelUp);
  lines.push({ id: 'rim', part: 'ring', points: rim, faces, width: 4, stop: true, sight: ringOf(scale(SUNWARD, 9000)) });

  // The bay of ribs, and the way up the route's rib: over, along its beam, then up through the tear onto the first lake.
  const bay = baySolids();
  const e = ringOf(beamEnd(ROUTE_RIB));
  // Off the beam's end it is thrown out through the tear, climbs the open sky in one wide turn to the left, over the hole and
  // the lit bay below it, and comes round from the west down onto still water. Each: place, and the way out of its back.
  const swoop: [Vec3, Vec3][] = [
    [v3(e.x, 622, -4), v3(-0.35, 0, -1)],
    [v3(e.x - 2, 642, 4), v3(-1, 0, -0.5)],
    [v3(e.x - 9, 660, 16), v3(-1, -0.3, 0.35)],
    [v3(e.x - 23, 671, 29), v3(-0.7, -0.7, 0.8)],
    [v3(e.x - 41, 669, 38), v3(-0.1, -0.9, 0.9)],
    [v3(e.x - 55, 655, 41), v3(0.5, -0.5, 1)],
    [v3(e.x - 58, 637, 36), v3(0.6, 0, 1)],
    [v3(e.x - 48, 623, 26), v3(0.4, 0.5, 1)],
    [v3(e.x - 30, 617, 16), v3(0.1, 0.65, 0.8)],
    [v3(1284, 616.6, 10), UP],
    [still(1298), UP],
    [still(1306), UP],
  ];
  const tail: Way[] = swoop.map(([p, up]) => ({ at: onRing(p.x, p.y, p.z), up: norm3(onRing(up.x, up.y, up.z)), sway: 0, hub: 0 }));
  const ribs = ribLines('bay', ROUTE_RIB, tail);
  // Over the tear it is seen against the stair of lakes, and the sunset past them.
  ribs[ROUTE_RIB]!.beyond = onRing(760, 562, 0);
  lines.push(...ribs);
  parts.push({ id: 'bay', solids: bay });
  links.push({ a: 'bay', b: 'ring', metres: 20 });

  // The saddles and horns that hold the axle, and the drive against the east horn.
  parts.push({ id: 'cradle-e', solids: cradleEnd(1) });
  links.push({ a: 'cradle-e', b: 'ring', metres: 20 });
  parts.push({ id: 'cradle-w', solids: cradleEnd(-1) });
  links.push({ a: 'cradle-w', b: 'ring', metres: 20 });
  parts.push({ id: 'drive', solids: [box(v3(DRIVE_AT.x, 7, DRIVE_AT.z), v3(18, 22, 18), 'pinion-house', v3(0, 45 * DEG, 0))] });
  links.push({ a: 'drive', b: 'bay', metres: 40 });
  ears.push({ id: 'drive', part: 'drive', at: PINION_EYE, job: 'drive', hold: 60, wet: true, tone: 110 });
  // What stands on the quay.
  parts.push({ id: 'quayside', solids: standingSolids(STANDING) });
  links.push({ a: 'quayside', b: 'bay', metres: 2 });
  // A walkway of salvaged plate laid across the bearing gap; the restart tears it.
  parts.push({ id: 'walkway', parent: 'cradle-e', solids: [box(v3(1400, 12, -30), v3(30, 1.5, 6), 'walkway')] });

  // The shards: fallen lens in the shallows under the tear. One still sits in a fallen mullion shoe and tilts.
  const shards: Solid[] = SHARDS.flatMap(shardSolids);
  SHARDS.forEach((sh, i) => {
    const wide = Math.max(...sh.outline.map(([a]) => a)) + Math.min(...sh.outline.map(([a]) => a));
    const mid = add(add(sh.foot, scale(sh.along, wide / 2)), scale(sh.up, 8));
    ears.push({ id: `shard-${i}`, part: 'shards', at: v3(mid.x, Math.max(0.5, mid.y), mid.z), job: 'ring', wet: true, tone: 420 + ((i * 53) % 600) });
  });
  const lamp = SHARDS[0]!.foot;
  shards.push(box(v3(lamp.x + 18, 2.6, lamp.z + 9), v3(5.2, 5.2, 1.2), 'fallen-lamp', v3(0, 0.6, 0)));
  parts.push({ id: 'shards', solids: shards });
  const rampYaw = 40 * DEG;
  parts.push({
    id: 'ramp',
    pivot: { at: RAMP_PIVOT, axis: v3(Math.sin(-rampYaw), 0, Math.cos(-rampYaw)) },
    angle: 0,
    solids: [box(v3(RAMP_PIVOT.x + 14 * Math.cos(rampYaw), -1.1, RAMP_PIVOT.z + 14 * Math.sin(rampYaw)), v3(28, 0.8, 60), 'ramp', v3(0, -rampYaw, 0)), box(RAMP_PIVOT, v3(6, 4, 8), 'shoe')],
  });
  ears.push({ id: 'ramp', part: 'ramp', at: v3(RAMP_PIVOT.x, 1, RAMP_PIVOT.z), job: 'ramp', hold: 60, wet: true, tone: 330 });

  const landing = bayPoint(uOfX(LANDING_X) + 18, 30, QUAY);
  const places: Place[] = [
    { id: 'shards', at: v3(565, 12, -745), half: v3(765, 14, 345) },
    { id: 'harbour', at: v3(BAY.cx, 60, -300), half: v3(470, 80, 160) },
    { id: 'ledge', at: v3(landing.x, 6, landing.z), half: v3(45, 6, 30) },
    { id: 'hulls', at: v3(landing.x - 40, 12, landing.z + 20), half: v3(70, 12, 30) },
    { id: 'lamps', at: v3(1380, 60, -250), half: v3(170, 60, 160) },
    { id: 'wound', part: 'ring', at: v3(1330, 616, 12), half: v3(70, 25, 25) },
    { id: 'street', part: 'ring', at: v3(1050, 546, 0), half: v3(148, 62, 14) },
    { id: 'lakes', part: 'ring', at: v3(600, 535, 3), half: v3(300, 95, 22) },
    { id: 'house', part: 'governor', at: inHouse(0, HOUSE.y / 2, 0), half: v3(HOUSE.x - 1, HOUSE.y / 2 - 1, HOUSE.z - 1) },
    { id: 'crown', part: 'ring', at: v3(0, 1990, 60), half: v3(170, 50, 80) },
  ];

  return {
    id: 'meridian',
    parts,
    links,
    lines,
    ears,
    places,
    seats: [{ id: 'lean-board', part: 'governor', at: SEAT_AT, yaw: Math.PI }],
    words: WORDS,
    bound: { at: v3(0, 0, -300), radius: 4000 },
    dive: new DeepDive(),
    start: { at: v3(2488, 54, 1634), yaw: Math.atan2(0.72, 0.69), mode: 'air', pace: 84 },
    winds: WINDS,
    sun: SUNWARD,
    slats,
  };
}

const wind = (id: string, places: [number, number, number, number, number][]): Wind => ({
  id,
  points: curved(places.map(([x, y, z]) => v3(x, y, z)), 4).map((at, i) => {
    const k = Math.min(Math.floor(i / 4), places.length - 2);
    const t = i / 4 - k;
    const of = (j: 3 | 4) => places[k]![j] + (places[k + 1]![j] - places[k]![j]) * t;
    return { at, speed: of(3), reach: of(4) };
  }),
});
/**
 * The winds. The sun-warmed one lifts off the water in the south-east, climbs the face of the lens over the lakes, pours
 * through the tear, and falls round to the left, down into the bay. The other forks off low and goes round the east horn
 * to the same water, for whoever flies wide. Each: x, y, z, metres a second, reach.
 */
export const WINDS: Wind[] = [
  wind('sunward', [
    [2620, 58, 1755, 74, 330], [2250, 36, 1370, 86, 330], [1850, 42, 930, 92, 300], [1500, 116, 520, 92, 260], [1200, 250, 170, 90, 210], [960, 372, -130, 82, 160],
    [800, 430, -372, 70, 130], [690, 446, -548, 62, 120], [575, 424, -706, 60, 130], [420, 370, -800, 60, 140], [265, 296, -800, 58, 150], [160, 212, -720, 54, 150], [128, 126, -625, 46, 150], [165, 52, -545, 32, 140], [250, 4, -486, 12, 120],
  ]),
  wind('round', [
    [2620, 58, 1755, 40, 420], [2380, 70, 1180, 60, 420], [2120, 92, 620, 66, 420], [1975, 116, 60, 66, 330], [1880, 122, -420, 62, 300], [1560, 110, -640, 58, 300], [1180, 90, -600, 52, 280], [820, 60, -520, 42, 240], [560, 20, -470, 24, 200], [420, 4, -450, 10, 150],
  ]),
];
/** The swell the fallen blade raises: from where it falls, past the drive, along the whole bay, and in toward the landing, before the one rib that leads up. */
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
  { id: 'instructions', text: 'Instructions: restart each transmitter. Record what was tried.' },
  { id: 'first-sight', text: 'An instrument, three kilometres across. Still pointed at the same piece of sky.' },
  { id: 'shards', text: 'Fallen lens glass. Each piece still shows part of what it saw.' },
  { id: 'descendants', text: 'Thirty-one of them. All facing away from it.' },
  { id: 'hulls', text: 'Six hulls begun on the same day. None finished.' },
  { id: 'slat-falls', text: 'It moves. It breaks a little each time it moves.' },
  { id: 'lit-lamps', text: 'One lamp for each year left. Twenty-three are lit.' },
  { id: 'keeper', text: 'One of them cleans the lit ones. Only the lit ones.' },
  { id: 'lakes', text: 'Rain, kept level. Nobody made this. Nobody has seen it.' },
  { id: 'bays', text: 'Inside the lens. The dying field, in four hundred strips.' },
  { id: 'seat', text: 'The seat is for a body that does not bend. Dust, unbroken.' },
  { id: 'twenty-three', text: 'Twenty-three.' },
  { id: 'beam', text: 'It sends along the line it sees. I did not know that.' },
  { id: 'view-back', text: 'From here, the glass where I landed is too small to see.' },
  { id: 'departing', text: 'Recorded: they chose to know. They knew. Then they stopped.' },
  { id: 'return-seats', text: 'Two of them are lying in the seats. Looking.' },
  { id: 'return-year', text: 'Twenty-two.' },
];
