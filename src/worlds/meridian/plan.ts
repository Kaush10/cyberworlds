import { add, DEG, rng, scale, v3, type Vec3 } from '../../sim/world/space';
import type { Ear, Link, Part, Place, RunLine, Solid, WorldPlan } from '../../sim/world/types';
import { BAY, bayPoint, baySolids, beamEnd, LANDING_X, QUAY, ribLines, ROUTE_RIB, uOfX, type Way } from './bay';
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
/** The three rows just under the tear, between the east rim and M+900. */
export const BAY_ROWS = [530, 562, 594];
/** The blade between the tear's lip and M+900: set flat in the lens, its frame carries a run west to the mullion. */
export const KEY = { row: 594, x0: 903, rest: 20 * DEG } as const;
/** The slat jammed across M+900 at the tear's upper lip: held edge-on it lets the climb by. */
export const JAM = { row: 1426, rest: 25 * DEG, open: 90 * DEG } as const;
/** The ring's slats as the restart sets them: in the plane of the lens, one sheet. */
export const SET_ANGLE = 90 * DEG;
/** The station on the tear's lower lip, level in the world: x from, x to, up the plane, off it. */
export const STATION = { x0: 1290, x1: 1395, s: 616, n: 5 } as const;
/** The governor house hangs from a gimbal off the crown and so stays level at any lean. Ring space. */
export const GIMBAL = v3(0, 2015, 80);
/** The house's floor is this far under the gimbal's axis; the way in runs along the axis. */
const FLOOR_UNDER = 1.6;
/** In the house's own space (the ring's, upright): the lean-board seat facing south, and the governor's glass eye. */
export const SEAT_AT = v3(0, GIMBAL.y - FLOOR_UNDER + 0.5, GIMBAL.z + 16);
export const EYE_AT = v3(0, GIMBAL.y - FLOOR_UNDER + 3, GIMBAL.z + 27);
/** The drive's ear on the pinion house on the east horn's north face, reached by water. */
export const PINION_EYE = v3(1600, 16, -272);
export const RAMP_PIVOT = v3(620, -0.5, -500);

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
/** A box laid in ring space but standing level in the world at the present lean. */
const levelBox = (at: Vec3, size: Vec3, is: string): Solid => box(at, size, is, v3(-TILT_NOW, 0, 0));
/** A box in the world laid along the ring's plane as it rests now: centre and size in ring space. */
const alongRing = (at: Vec3, size: Vec3, is: string): Solid => box(onRing(at.x, at.y, at.z), size, is, v3(TILT_NOW, 0, 0));
/** A point `up` metres above a level surface laid in ring space, written in ring space. */
const above = (p: Vec3, up: number): Vec3 => add(p, scale(ringOf(v3(0, 1, 0)), up));
/** Ring space, 1.6 m over the station's floor at x: where the Voyager rides on it. */
export const stationTop = (x: number): Vec3 => above(v3(x, STATION.s, STATION.n), 1 + 1.6);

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

export function buildMeridian(): WorldPlan & { slats: SlatInfo[] } {
  const parts: Part[] = [];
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
  // The station on the tear's lip, level, and the arm the way into the governor house runs along.
  const station = v3((STATION.x0 + STATION.x1) / 2, STATION.s, STATION.n);
  ring.push(levelBox(station, v3(STATION.x1 - STATION.x0, 2, 14), 'station'));
  ring.push(levelBox(above(v3(76, GIMBAL.y, GIMBAL.z), -FLOOR_UNDER - 1), v3(60, 2, 12), 'gimbal-arm'));
  parts.push({ id: 'ring', pivot: { at: v3(0, 0, 0), axis: v3(1, 0, 0) }, angle: TILT_NOW, solids: ring });

  // The governor house, written upright in ring space about its gimbal; the story keeps it level.
  const g = GIMBAL;
  const floor = g.y - FLOOR_UNDER;
  const house: Solid[] = [
    box(v3(0, floor - 1, g.z), v3(90, 2, 60), 'house-floor'),
    box(v3(0, floor + 40, g.z), v3(90, 2, 60), 'house-roof'),
    box(v3(0, floor + 20, g.z - 29), v3(90, 40, 2), 'house-wall'),
    box(v3(-44, floor + 20, g.z), v3(2, 40, 60), 'house-wall'),
    box(v3(44, floor + 20, g.z - 20), v3(2, 40, 20), 'house-wall'),
    box(v3(44, floor + 20, g.z + 20), v3(2, 40, 20), 'house-wall'),
    box(v3(44, floor + 29, g.z), v3(2, 22, 20), 'house-wall'),
    box(v3(-24, floor + 20, g.z + 29), v3(42, 40, 2), 'house-wall'),
    box(v3(24, floor + 20, g.z + 29), v3(42, 40, 2), 'house-wall'),
    box(v3(0, floor + 34, g.z + 29), v3(6, 12, 2), 'house-wall'),
  ];
  parts.push({ id: 'governor', parent: 'ring', pivot: { at: g, axis: v3(1, 0, 0) }, angle: -TILT_NOW, solids: house });
  links.push({ a: 'ring', b: 'governor', metres: 0 });
  ears.push({ id: 'governor', part: 'governor', at: EYE_AT, job: 'restart', latchSeconds: 8, hold: 14, seat: 'lean-board', tone: 196 });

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
      const bay = BAY_ROWS.indexOf(y);
      const key = y === KEY.row && Math.round(x0) === KEY.x0;
      const jam = y === JAM.row && Math.round(x0) === 903;
      let angle = near90();
      // The bays: open blades between M+1200 and M+900. East of M+1200 they lie shut, a roof over the route's beam.
      if (bay >= 0 && x0 > 900) angle = x0 > 1200 ? SET_ANGLE + (random() - 0.5) * 6 * DEG : [60, 130, 0][bay]! * DEG;
      if (key) angle = KEY.rest;
      if (jam) angle = JAM.rest;
      parts.push({ id, parent: 'ring', pivot: { at: v3(mid, y, 0), axis: v3(1, 0, 0) }, angle, solids: [box(v3(mid, y, 0), v3(x1 - x0, SLAT.thick, SLAT.depth), 'slat')] });
      links.push({ a: 'ring', b: id, metres: 4 });
      // Its two shoes, and its top frame on both long edges (east to west), a rail to run.
      // The bay shoes answer from anywhere on the station, up to 120 m away; the jam's west shoe from far down M+900.
      const job = jam ? 'jam' : 'slat';
      ears.push({ id: `${id}-e`, part: id, at: v3(x1 - 3, y, 0), job, hold: bay >= 0 && x0 > 900 ? 120 : 90 });
      ears.push({ id: `${id}-w`, part: id, at: v3(x0 + 3, y, 0), job, hold: jam ? 420 : 90 });
      // The key blade's frame stops short of M+900, so a body running it is handed on to the mullion, not into it.
      const west = key ? x0 + 45 : x0 + 1;
      for (const side of [-1, 1])
        lines.push({ id: `${id}-rail${side < 0 ? 'n' : 's'}`, part: id, points: [v3(x1 - 1, y + 2.3, side * 13), v3(west, y + 2.3, side * 13)], width: 1.6 });
    }
  }

  // Three blades at the tear's lower lip, west of M+900, hang by one end under the glass and turn slowly; no link reaches them.
  for (let i = 0; i < 3; i++) {
    const x = 610 + i * 95;
    parts.push({ id: `hanging-${i}`, parent: 'ring', pivot: { at: v3(x, 612, 0), axis: hangAxis }, angle: 90 * DEG, solids: [box(v3(x + 120, 612, 0), v3(240, SLAT.thick, SLAT.depth), 'slat')] });
  }

  // The station: a stop at its east end. The kick: from it west, over the stump of M+1200, onto the key blade's frame.
  const top = stationTop;
  lines.push({ id: 'station', part: 'ring', points: [top(STATION.x0 + 4), top(STATION.x1 - 6)], width: 10, stop: true });
  const keyRail = v3(1196, KEY.row + 13, 2.3);
  lines.push({ id: 'kick', part: 'ring', points: [top(STATION.x1 - 10), top(STATION.x0 + 2), v3(1250, 618, 10), v3(1215, 616, 10.5), v3(1190, keyRail.y + 2, 5), v3(1165, keyRail.y, keyRail.z)], width: 6 });
  // Up mullion M+900 on its sky side, from the key blade's frame to its top, through the open tear.
  const mTop = RING.centreY + Math.sqrt(RING.inner ** 2 - 900 ** 2) - 6;
  const turnUp = Array.from({ length: 10 }, (_, i) => v3(900 + TURN * (1 - Math.sin(i * 10 * DEG)), keyRail.y + TURN * (1 - Math.cos(i * 10 * DEG)), 3.5 + (4 * i) / 9));
  const climb = [v3(1000, keyRail.y, keyRail.z), v3(950, keyRail.y, keyRail.z), ...turnUp, v3(900, mTop - 50, 7.5)];
  lines.push({ id: 'm900', part: 'ring', points: climb, faces: climb.map(() => v3(0, 0, 1)), width: 2 });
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
  const onArc = (deg: number) => v3(1460 * Math.sin(deg * DEG), RING.centreY + 1460 * Math.cos(deg * DEG), 63.5);
  const onto = onArc(from - 3);
  rim.push(...bezier(edge, v3(900, mTop + 1, 98), v3(onto.x + 28, onto.y - 20, 74), onto, 12));
  while (faces.length < rim.length) {
    const t = (faces.length - 14) / (rim.length - 15);
    faces.push(norm3(v3(0, -(1 - t) + levelUp.y * t, 0.35 * Math.sin(Math.PI * t) + levelUp.z * t)));
  }
  const off = 11.5;
  for (let deg = from - 4; deg > off; deg -= 1) rim.push(onArc(deg));
  // Off the crown and up beside the house's arm, level with its floor by the time it is over it.
  rim.push(...bezier(onArc(off), v3(onArc(off).x - 98, onArc(off).y + 19.5, 63.5), v3(160, GIMBAL.y, GIMBAL.z), v3(112, GIMBAL.y, GIMBAL.z), 14), v3(18, GIMBAL.y, GIMBAL.z));
  while (faces.length < rim.length) faces.push(levelUp);
  lines.push({ id: 'rim', part: 'ring', points: rim, faces, width: 4, stop: true });

  // The bay of ribs, and the way up the route's rib: over, along its beam, then up through the tear onto the station.
  const bay = baySolids();
  const e = ringOf(beamEnd(ROUTE_RIB));
  // Off the beam's end it is thrown out through the tear, climbs the open sky in one wide turn to the left, over the hole and
  // the lit bay below it, and comes round from the west down onto the station. Each: place, and the way out of its back.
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
    [v3(STATION.x0 - 6, 616.6, 10), v3(0, 0.64, 0.77)],
  ];
  const level = v3(0, 0.6428, 0.766);
  const tail: Way[] = [...swoop, [top(STATION.x0 + 8), level] as const, [top(STATION.x0 + 16), level] as const].map(([p, up]) => {
    return { at: onRing(p.x, p.y, p.z), up: norm3(onRing(up.x, up.y, up.z)), sway: 0, hub: 0 };
  });
  const ribs = ribLines('bay', ROUTE_RIB, tail);
  lines.push(...ribs);
  parts.push({ id: 'bay', solids: bay });
  links.push({ a: 'bay', b: 'ring', metres: 20 });

  // The saddles and horns that hold the axle, and the drive against the east horn.
  parts.push({ id: 'cradle-e', solids: cradleEnd(1) });
  links.push({ a: 'cradle-e', b: 'ring', metres: 20 });
  parts.push({ id: 'cradle-w', solids: cradleEnd(-1) });
  links.push({ a: 'cradle-w', b: 'ring', metres: 20 });
  parts.push({ id: 'drive-e', solids: [box(v3(1600, 16, -255), v3(40, 30, 30), 'pinion-house')] });
  links.push({ a: 'drive-e', b: 'cradle-e', metres: 10 });
  ears.push({ id: 'drive', part: 'drive-e', at: PINION_EYE, job: 'drive', hold: 45, wet: true, tone: 110 });
  // A walkway of salvaged plate laid across the bearing gap; the restart tears it.
  parts.push({ id: 'walkway', parent: 'cradle-e', solids: [box(v3(1400, 12, -30), v3(30, 1.5, 6), 'walkway')] });

  // The shards: fallen lens in the shallows under the tear. One still sits in a fallen mullion shoe and tilts.
  const shards: Solid[] = [];
  const shardRandom = rng(77);
  let standing = 0;
  for (let i = 0; i < 34; i++) {
    const x = 20 + shardRandom() * 1290;
    const z = -(480 + shardRandom() * 590);
    const yaw = shardRandom() * Math.PI;
    const kind = i % 6 === 0 && standing < 6 ? 'stand' : shardRandom() < 0.35 ? 'lean' : 'lie';
    if (kind === 'stand') standing++;
    const rot = kind === 'stand' ? v3(Math.PI / 2, yaw, 0) : kind === 'lean' ? v3(0.25 + shardRandom() * 0.2, yaw, 0) : v3(0, yaw, 0);
    const y = kind === 'stand' ? 12 : kind === 'lean' ? -1 : -1.6;
    shards.push(box(v3(x, y, z), v3(60, 0.8, 28), 'shard', rot));
    ears.push({ id: `shard-${i}`, part: 'shards', at: v3(x, Math.max(0.5, y), z), job: 'ring', wet: true, tone: 420 + ((i * 53) % 600) });
    if (i === 0) shards.push(box(v3(x + 18, 2.6, z + 9), v3(5.2, 5.2, 1.2), 'fallen-lamp', v3(0, yaw, 0)));
  }
  parts.push({ id: 'shards', solids: shards });
  const rampYaw = -20 * DEG;
  parts.push({
    id: 'ramp',
    pivot: { at: RAMP_PIVOT, axis: v3(Math.sin(-rampYaw), 0, Math.cos(-rampYaw)) },
    angle: 0,
    solids: [box(v3(RAMP_PIVOT.x + 14 * Math.cos(rampYaw), -1.1, RAMP_PIVOT.z + 14 * Math.sin(rampYaw)), v3(28, 0.8, 60), 'shard', v3(0, -rampYaw, 0)), box(RAMP_PIVOT, v3(6, 4, 8), 'shoe')],
  });
  ears.push({ id: 'ramp', part: 'ramp', at: v3(RAMP_PIVOT.x, 1, RAMP_PIVOT.z), job: 'ramp', hold: 60, wet: true, tone: 330 });

  const landing = bayPoint(uOfX(LANDING_X) + 18, 30, QUAY);
  const places: Place[] = [
    { id: 'shards', at: v3(665, 20, -775), half: v3(665, 40, 315) },
    { id: 'harbour', at: v3(BAY.cx, 60, -300), half: v3(470, 80, 160) },
    { id: 'ledge', at: v3(landing.x, 6, landing.z), half: v3(45, 6, 30) },
    { id: 'hulls', at: v3(landing.x - 40, 12, landing.z + 20), half: v3(70, 12, 30) },
    { id: 'lamps', at: v3(1450, 60, -250), half: v3(100, 60, 120) },
    { id: 'wound', part: 'ring', at: station, half: v3(70, 25, 25) },
    { id: 'bays', part: 'ring', at: v3(1150, 562, 0), half: v3(250, 50, 30) },
    { id: 'house', part: 'governor', at: v3(0, floor + 19, g.z), half: v3(44, 19, 29) },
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
    start: { at: v3(-300, 4000, -2900), yaw: Math.atan2(-(260 + 300), -(-360 + 2900)), mode: 'seed', wings: v3(250, 260, -1050) },
    // North-west, 46 degrees north of west, 7 up.
    sun: norm3(v3(-Math.cos(46 * DEG) * Math.cos(7 * DEG), Math.sin(7 * DEG), -Math.sin(46 * DEG) * Math.cos(7 * DEG))),
    slats,
  };
}

/** A blade hung by its west end under the glass: this axis turns it from lying east along the row to hanging down. */
const hangAxis = (() => {
  const down = ringOf(v3(0, -1, 0));
  return norm3(v3(0, -down.z, down.y));
})();

function norm3(v: Vec3): Vec3 {
  const l = Math.hypot(v.x, v.y, v.z);
  return v3(v.x / l, v.y / l, v.z / l);
}

export const WORDS = [
  { id: 'instructions', text: 'Instructions: restart each transmitter. Record what was tried.' },
  { id: 'first-sight', text: 'An instrument, three kilometres across. Still pointed at the same piece of sky.' },
  { id: 'shards', text: 'Fallen lens glass. Each piece still shows part of what it saw.' },
  { id: 'descendants', text: 'Thirty-one of them. All facing away from it.' },
  { id: 'hulls', text: 'Six hulls begun on the same day. None finished.' },
  { id: 'slat-falls', text: 'It moves. It breaks a little each time it moves.' },
  { id: 'lit-lamps', text: 'One lamp for each year left. Twenty-three are lit.' },
  { id: 'keeper', text: 'One of them cleans the lit ones. Only the lit ones.' },
  { id: 'bays', text: 'Inside the lens. The dying field, in four hundred strips.' },
  { id: 'seat', text: 'The seat is for a body that does not bend. Dust, unbroken.' },
  { id: 'twenty-three', text: 'Twenty-three.' },
  { id: 'beam', text: 'It sends along the line it sees. I did not know that.' },
  { id: 'view-back', text: 'From here, the glass where I landed is too small to see.' },
  { id: 'departing', text: 'Recorded: they chose to know. They knew. Then they stopped.' },
  { id: 'return-seats', text: 'Two of them are lying in the seats. Looking.' },
  { id: 'return-year', text: 'Twenty-two.' },
];
