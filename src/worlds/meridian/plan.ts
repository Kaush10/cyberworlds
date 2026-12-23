import { DEG, rng, smooth, v3, type Vec3 } from '../../sim/world/space';
import type { Ear, Link, Part, Place, RunLine, Solid, WorldPlan } from '../../sim/world/types';

/**
 * World I, the Glass Meridian, as data. Numbers from `world-1.md`; the design pages use z north, so every north
 * there is -z here. The ring is written standing upright and turned to its 4 degrees by its angle.
 */

export const RING = { centreY: 500, outer: 1500, inner: 1410, depth: 90, width: 120 } as const;
/** The ring leans back (crown north) by this now, and by RESTARTED after the restart. */
export const TILT_NOW = -4 * DEG;
export const TILT_AFTER = -22 * DEG;
export const ROW_PITCH = 32;
export const SLAT = { depth: 28, thick: 1.6 } as const;
export const MULLIONS = [-1200, -900, -600, -300, 0, 300, 600, 900, 1200];
/** One lamp for each year that was left. */
export const LAMP_COUNT = 412;
export const LIT_NOW = 23;
const LAMP_STEP = 14 / 1490;
const LAMP_END = 109.5 * DEG;
/** The bay rows the player turns into a stair, and the angles that make it one. */
export const BAY_ROWS = [720, 752, 784];
/** The bay blades set upright: their cross edges stack into a ladder up the wound's edge. */
export const STAIR = [90 * DEG, 90 * DEG, 90 * DEG];
export const JAM = { row: 1200, rest: 25 * DEG, open: 90 * DEG } as const;
export const SEAT_AT = v3(0, 2001.5, 16);
export const EYE_AT = v3(0, 2004, 28);
export const STATION_TOP = 700;
export const FOOT_E = { x: 1430, top: 110, half: v3(160, 55, 130) } as const;
export const PINION_EYE = v3(1716, 16, -121);
export const RAMP_PIVOT = v3(330, -0.5, -262);
/** The ring's slats as the restart sets them: on edge, one sheet. */
export const SET_ANGLE = 90 * DEG;

export const innerHalf = (y: number): number => Math.sqrt(Math.max(0, RING.inner ** 2 - (y - RING.centreY) ** 2));
/** The cradle's height along |x|: one smooth curve, always steeper, from the lip to the horn. */
export function cradleHeight(ax: number): number {
  const xs = [700, 1000, 1250, 1430, 1660, 1700];
  const hs = [4, 25, 60, 110, 260, 260];
  if (ax <= xs[0]!) return 4;
  for (let i = 1; i < xs.length; i++)
    if (ax <= xs[i]!) {
      const t = (ax - xs[i - 1]!) / (xs[i]! - xs[i - 1]!);
      return hs[i - 1]! + (hs[i]! - hs[i - 1]!) * t * t * (3 - 2 * t) * 0.4 + (hs[i]! - hs[i - 1]!) * t * 0.6;
    }
  return 260;
}
/** The north wall's faces at sea level: the outer follows the lip, the inner opens to the 170 m slot where the rim leans. */
const cradleInner = (ax: number): number => -213 + 128 * Math.min(1, Math.max(0, (ax - 700) / 730));
export const cradleTopZ = (ax: number): number => (-225 + cradleInner(ax)) / 2;

/** One cradle as boxes: north and south walls stepping up along x, and the horn's sheer outer end. */
function cradle(side: 1 | -1): Solid[] {
  const out: Solid[] = [];
  const outer = -225;
  for (let ax = 700; ax < 1700; ax += 25) {
    const mid = ax + 12.5;
    const zin = cradleInner(mid);
    const width = zin - outer;
    for (const zs of [1, -1]) {
      const z = (zs * (outer + zin)) / 2;
      // The top follows the curve as a slope, so the edge can be run.
      const a = v3(side * ax, cradleHeight(ax), z);
      const b = v3(side * (ax + 25), cradleHeight(ax + 25), z);
      const hollow = zs === 1 && side === 1 && mid > 1330 && mid < 1530;
      const h = Math.max(a.y, b.y);
      out.push(plank(a, b, width, hollow ? h - 40 : h + 8));
      // The hollow of the north face: low down by the observing ledge the wall stands back behind the ledge.
      if (hollow) out.push(box(v3(side * mid, 20, (-128 + zin) / 2), v3(25.5, 40, zin + 128), 'stone'));
    }
    // Arched buttresses on the north face, one every 75 m, shrinking toward the lip. Drawn only: they stand off the route.
    if (ax % 75 === 0 && side === 1) out.push(box(v3(side * mid, cradleHeight(mid) * 0.45, -232), v3(8, cradleHeight(mid) * 0.9, 14), 'stone', undefined, true));
  }
  // The horn's sheer outer end, and the bearing block between the walls where the rim passes through.
  out.push(box(v3(side * 1430, 50, 0), v3(160, 120, 170), 'stone'));
  return out;
}

const ringPoint = (r: number, theta: number, z: number): Vec3 => v3(r * Math.sin(theta), RING.centreY + r * Math.cos(theta), z);

/** Where lamp i stands on the ring's north face; lamp 0 at the west foot, the last at the east. */
export function lampAt(i: number): Vec3 {
  return ringPoint(1490, LAMP_END - (LAMP_COUNT - 1 - i) * LAMP_STEP, -61);
}

export interface SlatInfo {
  id: string;
  row: number;
  x0: number;
  x1: number;
  column: string;
}

const box = (at: Vec3, size: Vec3, look?: string, rot?: Vec3, ghost?: boolean): Solid => {
  const s: Solid = { at, size };
  if (look) s.look = look;
  if (rot) s.rot = rot;
  if (ghost) s.ghost = true;
  return s;
};

/** A plank from a to b (both on its top surface), `width` across, as a turned box. */
function plank(a: Vec3, b: Vec3, width: number, thick = 1.5, look = 'stone'): Solid {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const lengthH = Math.hypot(dx, dz);
  const length = Math.hypot(lengthH, dy);
  const yaw = Math.atan2(-dz, dx);
  const pitch = Math.atan2(dy, lengthH);
  const mid = v3((a.x + b.x) / 2, (a.y + b.y) / 2 - thick / 2 / Math.cos(pitch), (a.z + b.z) / 2);
  return box(mid, v3(length, thick, width), look, v3(0, yaw, pitch));
}

export function buildMeridian(): WorldPlan & { slats: SlatInfo[] } {
  const parts: Part[] = [];
  const links: Link[] = [];
  const lines: RunLine[] = [];
  const ears: Ear[] = [];
  const random = rng(1931);

  // The ring: rim in 4 degree segments, mullions, spine, and the stations on its inner face.
  const ring: Solid[] = [];
  for (let i = 0; i < 90; i++) {
    const theta = i * 4 * DEG;
    const c = ringPoint(RING.outer - RING.depth / 2, theta, 0);
    ring.push(box(c, v3(104, RING.depth, RING.width), c.y < 0 ? 'sunk' : 'rim', v3(0, 0, -theta)));
  }
  for (const x of MULLIONS) {
    const h = Math.sqrt(RING.inner ** 2 - x ** 2);
    let bottom = RING.centreY - h + 2;
    const top = RING.centreY + h - 2;
    const wide = x === 0 ? 14 : 6;
    if (x === 1200) bottom = 704; // snapped at +700: only the upper piece hangs from the rim
    ring.push(box(v3(x, (bottom + top) / 2, 0), v3(wide, top - bottom, x === 0 ? 10 : 6), x === 0 ? 'spine' : 'metal'));
  }
  // The stump of M+1200 under the sea, and the shoe station at the wound's edge.
  ring.push(box(v3(1200, -120, 0), v3(6, 240, 6), 'metal'));
  ring.push(box(v3(1350, STATION_TOP - 3, 5), v3(100, 6, 90), 'metal'));
  // The kicker: a shoe ledge that bends a run from the station up onto the face of the first bay blade, set upright.
  ring.push(plank(v3(1330, STATION_TOP, 25), v3(1330, 706.5, 9), 8, 1.5, 'metal'));
  parts.push({ id: 'ring', pivot: { at: v3(0, 0, 0), axis: v3(1, 0, 0) }, angle: TILT_NOW, solids: ring });

  // The governor house on the crown, with the seat facing south down the lens axis.
  const house: Solid[] = [
    box(v3(0, 2039, 0), v3(90, 2, 60), 'metal'),
    box(v3(0, 2020, -29), v3(90, 40, 2), 'metal'),
    box(v3(-44, 2020, 0), v3(2, 40, 60), 'metal'),
    box(v3(44, 2020, -20), v3(2, 40, 20), 'metal'),
    box(v3(44, 2020, 20), v3(2, 40, 20), 'metal'),
    box(v3(44, 2031, 0), v3(2, 18, 20), 'metal'),
    box(v3(-24, 2020, 29), v3(42, 40, 2), 'metal'),
    box(v3(24, 2020, 29), v3(42, 40, 2), 'metal'),
    box(v3(0, 2035, 29), v3(6, 10, 2), 'metal'),
    box(v3(-22, 2026, -8), v3(4, 50, 50), 'wheel', undefined, true),
    box(v3(SEAT_AT.x, 2001, SEAT_AT.z), v3(3, 1, 6), 'seat', v3(0.5, 0, 0), true),
    box(v3(EYE_AT.x, EYE_AT.y, EYE_AT.z + 0.5), v3(3, 3, 0.5), 'eye', undefined, true),
    box(v3(0, 2006, 30.5), v3(12, 12, 1), 'crownlamp', undefined, true),
  ];
  parts.push({ id: 'governor', parent: 'ring', solids: house });
  links.push({ a: 'ring', b: 'governor', metres: 0 });
  ears.push({ id: 'governor', part: 'governor', at: EYE_AT, job: 'restart', latchSeconds: 8, hold: 14, seat: 'lean-board', tone: 196 });

  // The slats: a row every 32 m, between mullions and the rim. The lower east lens is gone.
  const slats: SlatInfo[] = [];
  for (let k = 0; k < 59; k++) {
    const y = 16 + k * ROW_PITCH;
    const half = innerHalf(y) - 3;
    if (half < 40) continue;
    const edges = [-half, ...MULLIONS.filter((m) => Math.abs(m) < half - 30), half];
    for (let c = 0; c < edges.length - 1; c++) {
      const x0 = edges[c]! + 3;
      const x1 = edges[c + 1]! - 3;
      if (x1 - x0 < 30) continue;
      const mid = (x0 + x1) / 2;
      if (y < 700 && x0 >= 597) continue; // the wound
      const column = `c${Math.round(edges[c]!)}`;
      const id = `slat-${y}-${column}`;
      slats.push({ id, row: y, x0, x1, column });
      let angle = random() * Math.PI;
      if (y > 1000 && y < 1190 && x0 > 590 && x0 < 1210) angle = random() * 20 * DEG; // a floor to land on below the jam
      const bay = BAY_ROWS.indexOf(y);
      if (bay >= 0 && x0 > 1200) angle = [100, 20, 160][bay]! * DEG;
      if ((y === 784 || y === 752) && x0 > 900 && x0 < 1000) angle = 90 * DEG; // hanging open: a clear way west from the ladder's top
      if (y === JAM.row && x0 > 900 && x0 < 1000) angle = JAM.rest;
      parts.push({
        id,
        parent: 'ring',
        pivot: { at: v3(mid, y, 0), axis: v3(1, 0, 0) },
        angle,
        solids: [box(v3(mid, y, 0), v3(x1 - x0, SLAT.thick, SLAT.depth), 'glass')],
      });
      links.push({ a: 'ring', b: id, metres: 4 });
      // Its two shoes, and its top frame on both long edges (east to west), a rail to run.
      // The bay shoes must answer from anywhere on the station floor, up to 120 m below the third row.
      ears.push({ id: `${id}-e`, part: id, at: v3(x1 - 3, y, 0), job: y === JAM.row && x0 > 900 && x0 < 1000 ? 'jam' : 'slat', hold: bay >= 0 && x0 > 1200 ? 120 : 90 });
      ears.push({ id: `${id}-w`, part: id, at: v3(x0 + 3, y, 0), job: y === JAM.row && x0 > 900 && x0 < 1000 ? 'jam' : 'slat', hold: y === JAM.row && x0 > 900 && x0 < 1000 ? 420 : 90 });
      for (const side of [-1, 1])
        lines.push({ id: `${id}-rail${side < 0 ? 'n' : 's'}`, part: id, points: [v3(x1 - 1, y + 2.3, side * 13), v3(x0 + 1, y + 2.3, side * 13)], width: 1.6 });
      if (bay >= 0 && x0 > 1200) lines.push({ id: `${id}-cross`, part: id, points: [v3(1330, y + 4, 13), v3(1330, y + 4, -13)], width: 4 });
    }
  }

  // Three slats at the wound's edge hang by one end and turn slowly; no link reaches them.
  for (let i = 0; i < 3; i++) {
    const x = 700 + i * 160;
    const id = `hanging-${i}`;
    parts.push({ id, parent: 'ring', pivot: { at: v3(x, 690, 0), axis: v3(0, 0, 1) }, angle: -(78 + i * 5) * DEG, solids: [box(v3(x + 140, 690, 0), v3(280, SLAT.thick, SLAT.depth), 'glass')] });
  }

  // The lamp band: a groove beside the lamps on the north face, from the foot to the wound's edge, then onto the station.
  const band: Vec3[] = [];
  for (let deg = 104.86; deg >= 82.2; deg -= 0.5) band.push(ringPoint(1482, deg * DEG, -63.5));
  // Past the rim's inner corner before it turns in, then onto the station.
  band.push(v3(1384, 701.6, -63.5), v3(1376, STATION_TOP + 1.6, -36), v3(1366, STATION_TOP + 1.6, -30));
  lines.push({ id: 'band', part: 'ring', points: band, width: 3, stop: true });
  lines.push({ id: 'kicker', part: 'ring', points: [v3(1330, STATION_TOP + 1.6, 45), v3(1330, STATION_TOP + 1.6, 25), v3(1330, 708.1, 9.4), v3(1330, 710.8, 6), v3(1330, 712.5, 4)], width: 8 });
  // Up mullion M+900, then the stepped ledge on the inner face to the crown and over onto its top.
  lines.push({ id: 'm900', part: 'ring', points: [v3(900, 730, -6.2), v3(900, RING.centreY + Math.sqrt(RING.inner ** 2 - 900 ** 2) - 8, -6.2)], width: 2 });
  const rim: Vec3[] = [];
  // It leaves the mullion and swings out along the inner face, clear of the blade ends.
  const rimFrom = Math.asin(900 / 1404) / DEG;
  for (let deg = rimFrom; deg >= 2.5; deg -= 1) rim.push(ringPoint(1404, deg * DEG, -6 - 34 * smooth(Math.min(1, (rimFrom - deg) / 3))));
  rim.push(v3(60, 1903, -40), v3(60, 1903, -64), v3(60, 2002, -64), v3(66, 2001.6, -36), v3(70, 2001.6, -20));
  lines.push({ id: 'rim', part: 'ring', points: rim, width: 4, stop: true });

  // The cradles (replacing the block feet): one swept wall a side that grows out of the basin lip and rises to a horn
  // outside the rim. Height along x: 4 at 700, 25 at 1000, 60 at 1250, 110 at 1430, 260 at 1660, sheer at 1700.
  const { top } = FOOT_E;
  const foot = cradle(1);
  foot.push(box(v3(1430, -1, -141), v3(180, 6, 22), 'stone')); // observing ledge, 2 m above the sea, in the hollow of the north face
  foot.push(plank(v3(1430, -0.6, -176), v3(1430, 2, -152), 180)); // the face flares out into the sea and becomes the ledge
  const ledgeTops = [24, 46, 68, 90];
  for (const ly of ledgeTops) foot.push(box(v3(1430, ly - 3, -136), v3(200, 6, 12), 'stone', undefined, true));
  // Doors, seats, hull frames and tool rows: traces of the makers' bodies. Drawn, never collided with.
  for (let i = 0; i < 40; i++) {
    const ly = [2, ...ledgeTops][i % 5]!;
    foot.push(box(v3(1340 + ((i * 37) % 180), ly + 1.8, -130.2), v3(3.6, 2.0, 0.4), 'door', undefined, true));
  }
  for (let i = 0; i < 12; i++) foot.push(box(v3(1350 + i * 14, 3, -146), v3(2.6, 1.2, 6), 'seat', v3(0.6, 0, 0), true));
  for (let i = 0; i < 6; i++) {
    foot.push(box(v3(1360 + i * 28, 24 + 3, -137), v3(18, 5, 4), 'hull', undefined, true));
    foot.push(box(v3(1360 + i * 28, 24.2, -133), v3(4, 0.3, 1), 'tools', undefined, true));
  }
  foot.push(box(v3(1270, 0, 0), v3(10, 180, 180), 'drum', undefined, true));
  parts.push({ id: 'foot-e', solids: foot });
  // A walkway of salvaged plate laid across the bearing gap; the restart tears it.
  parts.push({ id: 'walkway', parent: 'foot-e', solids: [box(v3(1258, 20, -20), v3(30, 1.5, 6), 'walkway')] });
  links.push({ a: 'foot-e', b: 'ring', metres: 20 });

  parts.push({ id: 'drive-e', solids: [box(v3(1704, 0, 0), v3(6, 220, 220), 'gear'), box(v3(1716, 16, -100), v3(24, 30, 40), 'metal')] });
  links.push({ a: 'drive-e', b: 'foot-e', metres: 10 });
  ears.push({ id: 'drive', part: 'drive-e', at: PINION_EYE, job: 'drive', hold: 45, wet: true, tone: 110 });

  parts.push({ id: 'foot-w', solids: [...cradle(-1), box(v3(-1704, 0, 0), v3(6, 220, 220), 'gear')] });
  links.push({ a: 'foot-w', b: 'ring', metres: 20 });

  // The basin lip: a cut stone edge 12 wide, 4 above the sea, round the north side; run 1 goes from the shards to the foot.
  const lip: Solid[] = [box(v3(0, 0, -219), v3(2540, 8, 12), 'stone')];
  lip.push(plank(v3(1268, 4, -219), v3(1330, 4, -165), 12));
  lip.push(box(v3(0, 0, 481), v3(2540, 8, 12), 'stone'));
  for (const sx of [-1, 1]) lip.push(box(v3(sx * 1276, 0, 131), v3(12, 8, 700), 'stone'));
  parts.push({ id: 'basin', solids: lip });
  // Run 1: along the lip, then up the cradle's top edge, and round onto the foot of the lamp band.
  const edge: Vec3[] = [v3(400, 5.6, -219)];
  for (let x = 700; x <= 1400; x += 50) edge.push(v3(x, cradleHeight(x) + 1.6, cradleTopZ(x)));
  edge.push(v3(1425, cradleHeight(1425) + 1.6, -150), v3(1430, 113, -110), v3(1430, 115, -80));
  lines.push({ id: 'lip', part: 'basin', points: edge, width: 12 });

  // The shards: fallen lens in the shallows. One still sits in a fallen mullion shoe and tilts.
  const shards: Solid[] = [];
  const shardRandom = rng(77);
  let standing = 0;
  for (let i = 0; i < 34; i++) {
    const x = 250 + shardRandom() * 930;
    const z = -(300 + shardRandom() * 330);
    const yaw = shardRandom() * Math.PI;
    const kind = i % 6 === 0 && standing < 6 ? 'stand' : shardRandom() < 0.35 ? 'lean' : 'lie';
    if (kind === 'stand') standing++;
    const rot = kind === 'stand' ? v3(Math.PI / 2, yaw, 0) : kind === 'lean' ? v3(0.25 + shardRandom() * 0.2, yaw, 0) : v3(0, yaw, 0);
    const y = kind === 'stand' ? 12 : kind === 'lean' ? -1 : -1.6;
    shards.push(box(v3(x, y, z), v3(60, 0.8, 28), 'glass', rot));
    ears.push({ id: `shard-${i}`, part: 'shards', at: v3(x, Math.max(0.5, y), z), job: 'ring', wet: true, tone: 420 + ((i * 53) % 600) });
    if (i === 0) shards.push(box(v3(x + 18, 2.6, z + 9), v3(5.2, 5.2, 1.2), 'lamp', v3(0, yaw, 0))); // the fallen rim lamp: the measure
  }
  parts.push({ id: 'shards', solids: shards });
  // The tilting segment: pivot on its long edge in the shoe; tilted, it rises toward the east-south-east.
  const rampYaw = -20 * DEG;
  parts.push({
    id: 'ramp',
    pivot: { at: RAMP_PIVOT, axis: v3(Math.sin(-rampYaw), 0, Math.cos(-rampYaw)) },
    angle: 0,
    solids: [box(v3(RAMP_PIVOT.x + 14 * Math.cos(rampYaw), -1.1, RAMP_PIVOT.z + 14 * Math.sin(rampYaw)), v3(28, 0.8, 60), 'glass', v3(0, -rampYaw, 0)), box(RAMP_PIVOT, v3(6, 4, 8), 'metal')],
  });
  ears.push({ id: 'ramp', part: 'ramp', at: v3(RAMP_PIVOT.x, 1, RAMP_PIVOT.z), job: 'ramp', hold: 60, wet: true, tone: 330 });

  // The seabed's stone ribs show through the clear shallows.
  const bed: Solid[] = [];
  for (let x = -2400; x <= 2400; x += 140) if (Math.abs(x) > 1300) bed.push(box(v3(x, -4, -300), v3(6, 2, 1400), 'rib', undefined, true));
  for (let z = -1400; z <= 600; z += 140) if (z < -240) bed.push(box(v3(0, -4, z), v3(4800, 2, 6), 'rib', undefined, true));
  parts.push({ id: 'bed', solids: bed });

  const places: Place[] = [
    { id: 'shards', at: v3(715, 20, -465), half: v3(520, 40, 230) },
    { id: 'near-foot', at: v3(1430, 50, -150), half: v3(420, 200, 380) },
    { id: 'ledge', at: v3(1430, 8, -141), half: v3(95, 8, 14) },
    { id: 'hulls', at: v3(1430, 12, -150), half: v3(100, 12, 24) },
    { id: 'foot-top', at: v3(1430, top + 6, 0), half: v3(170, 10, 140) },
    { id: 'wound', part: 'ring', at: v3(1350, 710, 0), half: v3(70, 30, 70) },
    { id: 'bays', part: 'ring', at: v3(1150, 765, 0), half: v3(260, 70, 30) },
    { id: 'house', part: 'governor', at: v3(0, 2015, 0), half: v3(44, 18, 29) },
    { id: 'crown', part: 'ring', at: v3(0, 2010, 0), half: v3(160, 40, 70) },
  ];

  const plan: WorldPlan & { slats: SlatInfo[] } = {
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
    sun: norm3(v3(-0.7, Math.tan(7 * DEG), 0.7)),
    slats,
  };
  return plan;
}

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
