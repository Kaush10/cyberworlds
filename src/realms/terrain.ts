import { clamp, fbm2, hash2, lerp, noise2, smoothstep } from '../sim/math';
import type { Ground } from '../sim/sea';

export interface Islet {
  x: number;
  z: number;
  /** Shoreline radius before the coast is roughened. */
  radius: number;
  peak: number;
  /** Metres of sand between the waterline and the grass. */
  beach?: number;
  /** Bearing, radians from +x toward +z, of a worn basalt headland. */
  headland?: number;
  /** Bearing of old quay steps cut into the shore. */
  quay?: number;
  /** Drawn out this many times its width along `heading`, as a bar of sand the wind has combed long. */
  stretch?: number;
  heading?: number;
  /** Metres the whole islet lies under the still water: a drowned terrace. */
  drowned?: number;
  /** A relay's paved floor at height `level`, with broad steps down to the water on bearing `stairs`. */
  plaza?: { radius: number; level: number; stairs: number };
}

/** A pillar of basalt standing alone in the water. */
export interface Stack {
  x: number;
  z: number;
  radius: number;
  height: number;
}

/** Water the bed must stay deep under: a stream's path and its half width. */
interface Lane {
  path: readonly { x: number; z: number }[];
  radius: number;
}

/** A circle on the bed: a foundation that sand and silt have drifted against. */
interface Footing {
  x: number;
  z: number;
  radius: number;
}

/**
 * A landform far out of reach, made to be seen as a silhouette: a table mountain, a broken needle, a range
 * of cliffs and hills along a path, or the stepped ruin of a colossal tower.
 */
export type Landform =
  | { kind: 'mesa'; x: number; z: number; radius: number; height: number }
  | { kind: 'needle'; x: number; z: number; radius: number; height: number; /** Bearing the broken top falls toward. */ broken: number }
  | { kind: 'range'; path: readonly { x: number; z: number }[]; width: number; height: number; /** Sea cliff along its shore. */ cliff: number }
  | { kind: 'ruin'; x: number; z: number; size: number; height: number; yaw: number };

interface Shore {
  islets: readonly Islet[];
  stacks: readonly Stack[];
  lanes: readonly Lane[];
  /** Lagoon floor: depth `inner` inside radius `from`, falling to `outer` by `to`, with silt drifted against `silt`. */
  floor: { inner: number; outer: number; from: number; to: number; silt?: readonly Footing[] };
  /** Unit xz direction the wind blows toward. Dunes, ripples and sand spits follow it. */
  wind: { x: number; z: number };
  /** Landforms beyond the playable water. Keep them clear of the sea's 4 km ground maps, so the water out there reads deep. */
  horizon: readonly Landform[];
}

/** 0..1 hints for the landscape painter at one point. */
export interface Paint {
  /** Dressed stone: quay steps. */
  stone: number;
  /** Bare rock: headlands, stacks, cliffs, reefs. */
  rock: number;
  /** Loose wind-blown sand. */
  dune: number;
}

export interface Terrain {
  ground: Ground;
  paint(x: number, z: number, out: Paint): Paint;
}

const CELL = 64;
const SPAN = 1536;
const BED_STEP = 8;
/** No landform comes nearer the centre than this. */
const HORIZON_SKIP = 1900;
const STACK_BEDS = 6;

/**
 * Lagoon floor with islets on wide, shallow aprons, sand spits trailing downwind, deep lanes kept clear,
 * and a few far landforms standing in open sea beyond the playable water.
 * `ground` runs hundreds of times per physics step: islets are found through a coarse grid and the smooth
 * lagoon floor is baked once into a bicubic grid.
 */
export function shore(def: Shore): Terrain {
  const grid = cullGrid(def);
  const bed = bakeBed(def);
  const far = def.horizon.map(bounds);
  const under: Bed = { floor: 0, lane: 0 };

  const sample = (x: number, z: number, paint: Paint | null): number => {
    const { floor, lane } = bed(x, z, under);
    let height = floor;
    if (x * x + z * z > HORIZON_SKIP * HORIZON_SKIP) {
      for (const f of far) {
        if (Math.hypot(x - f.x, z - f.z) < f.reach) height = smax(height, landform(f.form, x, z, paint), 6);
      }
    }
    const gx = Math.floor((x + SPAN) / CELL);
    const gz = Math.floor((z + SPAN) / CELL);
    const cells = SPAN * 2 / CELL;
    if (gx < 0 || gz < 0 || gx >= cells || gz >= cells) return height;
    const near = grid[gz * cells + gx]!;
    if (near.length > 0) {
      const rough = fbm2(x / 70 + 31, z / 70 - 12, 3) - 0.44;
      for (const index of near) {
        const h = index < def.islets.length ? islet(def, def.islets[index]!, x, z, rough, lane, paint) : stack(def.stacks[index - def.islets.length]!, x, z, paint);
        height = smax(height, h, 3);
      }
    }
    if (paint && height < floor + 0.5) paint.rock = Math.max(paint.rock, reef(x, z));
    return height;
  };

  return {
    ground: (x, z) => sample(x, z, null),
    paint(x, z, out) {
      out.stone = 0;
      out.rock = 0;
      out.dune = 0;
      sample(x, z, out);
      return out;
    },
  };
}

/** Maximum with the crease rounded over `k` metres, so surfaces that meet do not leave a ridge line. */
function smax(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

/** Raised knolls of rock on the lagoon floor. */
const reef = (x: number, z: number): number => smoothstep(0.64, 0.8, noise2(x / 47 + 3.1, z / 47 - 8.7) * 0.75 + noise2(x / 19, z / 19) * 0.25);

function islet(def: Shore, i: Islet, x: number, z: number, rough: number, lane: number, paint: Paint | null): number {
  const dx = x - i.x;
  const dz = z - i.z;
  const actual = Math.hypot(dx, dz) + 1e-6;
  const ux = dx / actual;
  const uz = dz / actual;
  // A long islet is a round one measured with a shortened rule along its length.
  const along = i.stretch ? (dx * Math.cos(i.heading ?? 0) + dz * Math.sin(i.heading ?? 0)) * (1 / i.stretch - 1) : 0;
  const d = i.stretch ? Math.hypot(dx + along * Math.cos(i.heading ?? 0), dz + along * Math.sin(i.heading ?? 0)) + 1e-6 : actual;
  const head = i.headland === undefined ? 0 : Math.max(0, ux * Math.cos(i.headland) + uz * Math.sin(i.headland)) ** 5;
  const quay = i.quay === undefined ? 0 : smoothstep(0.72, 0.9, ux * Math.cos(i.quay) + uz * Math.sin(i.quay));
  // Quays were cut along true arcs, so their shore keeps its circle.
  const coast = i.radius * (1 + 0.3 * head) + rough * i.radius * 0.55 * (1 - quay);
  const s = coast - d;
  const beachW = (i.beach ?? clamp(i.radius * 0.2, 6, 30)) * (1 - 0.75 * head) * (1 + 0.6 * quay);
  let h: number;
  if (s < 0) {
    // Sand shelf a couple of metres deep, then a long reef slope to the floor. Headlands drop at once. The shelf's
    // width and depth wander, so through clear water its edge never runs straight like a slab's.
    const shelf = Math.max(24, i.radius * 0.45) * (1 - 0.8 * head) * (0.65 + 0.7 * noise2(x / 38 + 4.1, z / 38 - 6.3));
    const sill = 2.6 + 1.6 * (noise2(x / 17 - 2.2, z / 17 + 5.4) - 0.5);
    h = -0.15 - sill * smoothstep(0, shelf, -s) - 80 * smoothstep(shelf * 0.4, shelf * 2.4 + 90, -s);
    // A lane that runs up to a beach shelves away into its depth, so the channel stays clear without a sheer wall at the sand.
    h = lerp(h, Math.min(h, -0.15 + 0.12 * s - 0.035 * s * s), lane);
  } else {
    const t = Math.min(s / beachW, 1);
    const sand = (1.35 + i.radius * 0.004) * (1 - (1 - t) * (1 - t));
    const cliff = clamp(i.peak * 0.35, 3, 12) * smoothstep(0, 6.5, s);
    const inland = clamp((s - beachW * 0.7) / Math.max(coast - beachW * 0.7, 1), 0, 1);
    // A broad rounded crown with knolls on it, rather than a cone.
    const crown = 0.55 * (1 - (1 - inland) ** 1.8) + 0.45 * inland * inland * (3 - 2 * inland);
    const knolls = 0.7 + 0.6 * noise2(x / 55 + 7.7, z / 55 - 2.3) + 0.25 * (noise2(x / 21 - 3.3, z / 21 + 1.9) - 0.5) * inland;
    const hill = i.peak * crown * knolls;
    h = lerp(sand, cliff, head) + hill - 0.15;
    // Headlands are bedded rock, and their beds weather back into ledges.
    if (head > 0.2) h = lerp(h, ledges(h, 2.3, 0.65), smoothstep(0.2, 0.5, head));
    // No dunes heap up on a relay's floor or its stairs: the sand there stays level with the stone.
    const paved = i.plaza ? smoothstep(i.plaza.radius + 18, i.plaza.radius + 8, actual) : 0;
    const band = smoothstep(0.25, 0.8, s / beachW) * (1 - smoothstep(1.3, 2.6, s / beachW)) * (1 - head) * (1 - quay) * (1 - paved) * (i.stretch ? 0.2 : 1);
    if (band > 0) h += band * Math.min(3.2, 0.6 + i.radius * 0.016) * dune(def, x, z);
    if (paint) paint.dune = Math.max(paint.dune, band);
  }
  if (quay > 0 && h > -3.6 && h < 7 && s > -16) {
    const step = 1;
    const f = h / step - Math.floor(h / step);
    const terraced = (Math.floor(h / step) + smoothstep(0.76, 1, f)) * step;
    const weight = quay * smoothstep(7, 5.5, h) * smoothstep(-16, -9, s);
    h = lerp(h, terraced, weight);
    if (paint) paint.stone = Math.max(paint.stone, weight * smoothstep(-3.6, -2.8, h));
  }
  if (paint && head > 0) paint.rock = Math.max(paint.rock, smoothstep(0.15, 0.5, head) * smoothstep(-12, -1, h) * (1 - smoothstep(2, 9, s)));
  if (i.plaza) h = plaza(i.plaza, dx, dz, actual, h, paint);
  return h - (i.drowned ?? 0);
}

/**
 * A relay's floor: a level pavement round its plinth with a kerb, a ring of steps below it, and on one bearing
 * the beach itself cut into broad shallow treads down to the water. Drifted sand has buried the lower steps.
 */
function plaza(p: { radius: number; level: number; stairs: number }, dx: number, dz: number, d: number, h: number, paint: Paint | null): number {
  const riser = 0.22;
  const ring = p.level - riser * Math.ceil(Math.max(d - p.radius, 0) / 2.2 - 0.05);
  const podium = smoothstep(p.radius + 5.2, p.radius + 4.2, d);
  // Built surfaces rise out of the ground under them, so where they fade they sink below it.
  let stone = lerp(h - 1, d < p.radius ? p.level : ring, podium);
  const toward = (dx * Math.cos(p.stairs) + dz * Math.sin(p.stairs)) / d;
  const flight = smoothstep(0.86, 0.95, toward) * smoothstep(0.25, 0.45, h) * smoothstep(p.radius + 22, p.radius + 17, d);
  if (flight > 0) {
    const f = h / riser - Math.floor(h / riser);
    stone = Math.max(stone, lerp(h - 1, (Math.floor(h / riser) + smoothstep(0.82, 1, f)) * riser, flight));
  }
  if (stone < h - 0.6) return h;
  const drift = smoothstep(0.6, 0.82, noise2(dx / 6 + dz / 13, dz / 6 - 3.7) * 0.8 + noise2(dx / 1.9, dz / 1.9) * 0.2) * smoothstep(p.radius * 0.6, p.radius + 2, d);
  const laid = smoothstep(h - 0.25, h + 0.05, stone) * (1 - drift);
  if (paint) paint.stone = Math.max(paint.stone, laid);
  const built = lerp(Math.max(h, stone), stone, smoothstep(p.radius + 0.4, p.radius, d));
  return lerp(built, h + 0.12 * drift, drift * smoothstep(p.radius, p.radius + 3, d));
}

/** Transverse dunes: long gentle backs to windward, steeper slip faces downwind, crests broken by noise. */
function dune(def: Shore, x: number, z: number): number {
  const along = (x * def.wind.x + z * def.wind.z) / 26 + 1.1 * noise2(x / 38, z / 38);
  const f = along - Math.floor(along);
  const shape = f < 0.7 ? f / 0.7 : (1 - f) / 0.3;
  return shape * shape * (3 - 2 * shape) * (0.35 + 0.8 * noise2(x / 47 - 4.2, z / 47 + 6.1));
}

/**
 * A pillar of bedded rock: beds stacked like a pile of worn plates, each eroded back unevenly so ledges run round
 * it at different widths, on a bench cut by the waves just under the surface and a skirt of fallen blocks.
 */
function stack(s: Stack, x: number, z: number, paint: Paint | null): number {
  const dx = x - s.x;
  const dz = z - s.z;
  const d = Math.hypot(dx, dz) + 1e-6;
  const ux = dx / d;
  const uz = dz / d;
  const plan = 0.8 + 0.4 * noise2(ux * 1.6 + s.x, uz * 1.6 + s.z);
  // Shallow vertical joints, so the walls break into blocks rather than a turned drum.
  const joints = 1 - 0.05 * noise2(Math.atan2(uz, ux) * 4.5 + s.z, 3.1);
  let h = -70;
  let top = 0;
  for (let k = 0; k < STACK_BEDS; k++) {
    const r = s.radius * plan * joints * (1.08 - 0.12 * k) * (0.88 + 0.24 * noise2(ux * 2.1 + k * 7.1, uz * 2.1 - k * 3.3));
    top += (s.height / STACK_BEDS) * (0.8 + 0.4 * hash2(k, Math.round(s.x)));
    const crown = k === STACK_BEDS - 1 ? Math.min(top, s.height) * (0.95 + 0.05 * noise2(x / 3 + 9, z / 3)) : top;
    h = Math.max(h, lerp(-70, crown, smoothstep(r + 0.7, r - 0.5, d)));
  }
  const base = s.radius * plan;
  const bench = -0.45 + 0.25 * noise2(x / 2.2, z / 2.2);
  h = Math.max(h, lerp(-70, bench, smoothstep(base * 1.55 + 1.5, base * 1.2, d)));
  const foot = s.height * 0.1 * smoothstep(base * 2.1, base * 1.1, d) * (0.5 + noise2(x / 2.5, z / 2.5));
  const rubble = -1.6 - 70 * smoothstep(base * 1.4, base * 3.2 + 14, d);
  h = Math.max(h, rubble + foot);
  if (paint && h > -15) paint.rock = Math.max(paint.rock, smoothstep(base * 2.6 + 8, base * 1.2, d));
  return h;
}

interface Placed {
  form: Landform;
  x: number;
  z: number;
  /** Nothing of the landform lies further than this from (x, z). */
  reach: number;
}

function bounds(form: Landform): Placed {
  switch (form.kind) {
    case 'mesa':
      return { form, x: form.x, z: form.z, reach: form.radius * 2.2 + 300 };
    case 'needle':
      return { form, x: form.x, z: form.z, reach: form.radius * 4 + 60 };
    case 'ruin':
      return { form, x: form.x, z: form.z, reach: form.size * 3.6 + 60 };
    case 'range': {
      const x = form.path.reduce((a, p) => a + p.x, 0) / form.path.length;
      const z = form.path.reduce((a, p) => a + p.z, 0) / form.path.length;
      return { form, x, z, reach: Math.max(...form.path.map((p) => Math.hypot(p.x - x, p.z - z))) + form.width + 320 };
    }
  }
}

function landform(form: Landform, x: number, z: number, paint: Paint | null): number {
  switch (form.kind) {
    case 'mesa':
      return mesa(form, x, z, paint);
    case 'needle':
      return needle(form, x, z, paint);
    case 'range':
      return range(form, x, z, paint);
    case 'ruin':
      return ruin(form, x, z, paint);
  }
}

/** Ledges every `step` metres, so a slope reads as beds of rock weathered back. */
function ledges(h: number, step: number, amount: number): number {
  const f = h / step - Math.floor(h / step);
  return lerp(h, (Math.floor(h / step) + smoothstep(0.55, 1, f)) * step, amount);
}

/** Table mountain: a flat cap, a wall stepped by its beds, a long scree apron down to the sea. */
function mesa(f: Extract<Landform, { kind: 'mesa' }>, x: number, z: number, paint: Paint | null): number {
  const dx = x - f.x;
  const dz = z - f.z;
  const d = Math.hypot(dx, dz) + 1e-6;
  const ux = dx / d;
  const uz = dz / d;
  // Gullies bite into the rim, and the wall is wider where they do.
  const rim = f.radius * (0.82 + 0.3 * fbm2(ux * 1.7 + f.x * 1e-3, uz * 1.7 + f.z * 1e-3, 3));
  const s = rim - d;
  const wall = f.radius * (0.12 + 0.1 * noise2(ux * 3.1 - 4, uz * 3.1 + 2));
  const foot = f.height * 0.4;
  const scree = f.radius * 0.7;
  let h: number;
  if (s >= 0) h = f.height * (1 - 0.025 * noise2(x / 80, z / 80)) - 6 * smoothstep(0, f.radius * 0.5, s) * noise2(x / 140 + 3, z / 140);
  else if (s > -wall) h = ledges(lerp(f.height, foot, -s / wall), 27, 0.85);
  else h = -45 + (foot + 45) * (1 - clamp((-s - wall) / scree, 0, 1)) ** 2;
  if (paint) paint.rock = Math.max(paint.rock, smoothstep(4, -2, s) * smoothstep(-wall - scree * 0.3, -wall, s));
  return h;
}

/** A tapering spire of rock with its top broken off on a slant, on a skirt of its own rubble. */
function needle(f: Extract<Landform, { kind: 'needle' }>, x: number, z: number, paint: Paint | null): number {
  const dx = x - f.x;
  const dz = z - f.z;
  const d = Math.hypot(dx, dz) + 1e-6;
  const r = f.radius * (0.84 + 0.32 * noise2((dx / d) * 2.2 + f.x, (dz / d) * 2.2 + f.z));
  let h = -60 * smoothstep(r * 1.1, r * 3.8, d) - 2;
  if (d < r) {
    const body = f.height * ((r - d) / (r * 0.5)) ** 0.4;
    const lean = (dx * Math.cos(f.broken) + dz * Math.sin(f.broken)) / (r * 0.5);
    const top = f.height * (0.9 - 0.12 * lean) - 30 * noise2(x / 11, z / 11);
    h = Math.max(h, ledges(Math.min(body, top), 19, 0.55));
  }
  h = Math.max(h, f.height * 0.08 * smoothstep(r * 2.4, r * 0.9, d) * (0.5 + noise2(x / 14, z / 14)));
  if (paint) paint.rock = Math.max(paint.rock, smoothstep(r * 1.6, r, d));
  return h;
}

/**
 * A long landmass along a path: sea cliffs in tiers along its shore, a back of hills behind with a serrated
 * crest, and tips that taper into the sea.
 */
function range(f: Extract<Landform, { kind: 'range' }>, x: number, z: number, paint: Paint | null): number {
  let best = Infinity;
  let along = 0;
  let total = 0;
  for (let k = 0; k + 1 < f.path.length; k++) {
    const a = f.path[k]!;
    const b = f.path[k + 1]!;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const ex = (b.x - a.x) / length;
    const ez = (b.z - a.z) / length;
    const t = clamp((x - a.x) * ex + (z - a.z) * ez, 0, length);
    const gap = Math.hypot(x - a.x - ex * t, z - a.z - ez * t);
    if (gap < best) {
      best = gap;
      along = total + t;
    }
    total += length;
  }
  const t = along / total;
  const ends = smoothstep(0, 0.2, t) * smoothstep(1, 0.7, t);
  const width = f.width * (0.35 + 0.65 * ends) * (0.75 + 0.5 * noise2(x / 420 + 7, z / 420));
  const s = width - best;
  if (s < 0) return -2 - 48 * smoothstep(0, 260, -s);
  const crest = 1 - Math.abs(2 * fbm2(x / (f.width * 0.9) + 3.3, z / (f.width * 0.9) - 1.7, 4) - 1);
  const high = f.height * (0.3 + 0.7 * ends) * (0.55 + 0.6 * crest * crest);
  const cliff = Math.min(f.cliff * (0.45 + 0.55 * ends) * (0.7 + 0.6 * noise2(x / 300, z / 300)), high * 0.7);
  const face = 5 + cliff * 0.12;
  const back = (high - cliff) * (1 - (1 - Math.min(s / width, 1)) ** 2);
  if (paint) paint.rock = Math.max(paint.rock, smoothstep(face + 14, face, s) * smoothstep(4, 10, cliff));
  return ledges(lerp(-2, cliff, smoothstep(0, face, s)), 12, 0.7) + ledges(back, 23, 0.45);
}

/**
 * The stepped ruin of a colossal tower: five setbacks ribbed with pilasters, one side fallen in, and the
 * stump of a mast still standing on the highest corner.
 */
function ruin(f: Extract<Landform, { kind: 'ruin' }>, x: number, z: number, paint: Paint | null): number {
  const c = Math.cos(f.yaw);
  const sn = Math.sin(f.yaw);
  const lx = ((x - f.x) * c + (z - f.z) * sn) / f.size;
  const lz = (-(x - f.x) * sn + (z - f.z) * c) / f.size;
  const box = (lx ** 8 + lz ** 8) ** 0.125;
  // Pilasters: every face steps out a little at regular bays.
  const bay = Math.abs(lx) > Math.abs(lz) ? lz : lx;
  const rib = 1 + 0.03 * smoothstep(0.35, 0.5, Math.abs((bay * 6) % 1 - 0.5) * 2);
  const tiers = 5;
  const k = clamp(Math.floor((1 - box * rib) / 0.16) + 1, 0, tiers);
  let h = (f.height * k) / tiers;
  const fallen = f.height * (0.5 + 0.38 * (lx + 1) * 0.5) - f.height * 0.12 * noise2(lx * 7, lz * 7);
  h = Math.min(h, fallen);
  const mast = Math.hypot(lx - 0.42, lz + 0.3);
  if (mast < 0.07) h = Math.max(h, f.height * (1.35 - 0.3 * noise2(lx * 40, lz * 40)) * smoothstep(0.07, 0.05, mast));
  const skirt = f.height * 0.1 * smoothstep(1.7, 1.0, box) * (0.4 + noise2(lx * 9, lz * 9)) - 50 * smoothstep(1.2, 3.2, box) - 2;
  if (paint) {
    paint.stone = Math.max(paint.stone, smoothstep(1.08, 1.0, box));
    paint.rock = Math.max(paint.rock, smoothstep(1.0, 1.1, box) * smoothstep(1.8, 1.3, box));
  }
  return Math.max(h * smoothstep(1.02, 0.99, box * rib), skirt);
}

/** For each grid cell, the islets and stacks whose shape can reach it. */
function cullGrid(def: Shore): number[][] {
  const cells = (SPAN * 2) / CELL;
  const grid: number[][] = Array.from({ length: cells * cells }, () => []);
  const shapes = [
    ...def.islets.map((i) => ({ x: i.x, z: i.z, reach: (i.radius * 1.7 + Math.max(24, i.radius * 0.45) * 1.35 * 2.4 + 100) * (i.stretch ?? 1) })),
    ...def.stacks.map((s) => ({ x: s.x, z: s.z, reach: s.radius * 3.4 + 20 })),
  ];
  shapes.forEach((shape, index) => {
    for (let gz = 0; gz < cells; gz++) {
      for (let gx = 0; gx < cells; gx++) {
        const cx = clamp(shape.x, gx * CELL - SPAN, (gx + 1) * CELL - SPAN);
        const cz = clamp(shape.z, gz * CELL - SPAN, (gz + 1) * CELL - SPAN);
        if (Math.hypot(cx - shape.x, cz - shape.z) < shape.reach) grid[gz * cells + gx]!.push(index);
      }
    }
  });
  return grid;
}

interface Bed {
  floor: number;
  /** 1 inside a lane, falling to 0 clear of it. */
  lane: number;
}

/** Bakes the smooth lagoon floor and the lane weight once, and returns a C1 bicubic lookup of both. */
function bakeBed(def: Shore): (x: number, z: number, out: Bed) => Bed {
  const n = (SPAN * 2) / BED_STEP + 1;
  let data: Float32Array | null = null;
  const bake = () => {
    const out = new Float32Array(n * n * 2);
    const at: Bed = { floor: 0, lane: 0 };
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        floor(def, i * BED_STEP - SPAN, j * BED_STEP - SPAN, at);
        out[(j * n + i) * 2] = at.floor;
        out[(j * n + i) * 2 + 1] = at.lane;
      }
    }
    return out;
  };
  const wx = [0, 0, 0, 0];
  const wz = [0, 0, 0, 0];
  const { inner, outer, from, to } = def.floor;
  return (x, z, out) => {
    const fx = (x + SPAN) / BED_STEP;
    const fz = (z + SPAN) / BED_STEP;
    if (!(fx >= 1 && fz >= 1 && fx < n - 2 && fz < n - 2)) {
      out.floor = lerp(inner, outer, smoothstep(from, to, Math.hypot(x, z)));
      out.lane = 0;
      return out;
    }
    data ??= bake();
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    catmullRom(fx - i, wx);
    catmullRom(fz - j, wz);
    let h = 0;
    let lane = 0;
    for (let b = 0; b < 4; b++) {
      let k = ((j - 1 + b) * n + i - 1) * 2;
      for (let a = 0; a < 4; a++, k += 2) {
        const w = wx[a]! * wz[b]!;
        h += data[k]! * w;
        lane += data[k + 1]! * w;
      }
    }
    out.floor = h;
    out.lane = clamp(lane, 0, 1);
    return out;
  };
}

function catmullRom(t: number, w: number[]): void {
  const t2 = t * t;
  const t3 = t2 * t;
  w[0] = 0.5 * (-t3 + 2 * t2 - t);
  w[1] = 0.5 * (3 * t3 - 5 * t2 + 2);
  w[2] = 0.5 * (-3 * t3 + 4 * t2 + t);
  w[3] = 0.5 * (t3 - t2);
}

/** The unbaked floor: depth by distance, shoals, downwind spits and reef knolls, with the lanes kept deep. */
function floor(def: Shore, x: number, z: number, out: Bed): void {
  const { inner, outer, from, to } = def.floor;
  const base = lerp(inner, outer, smoothstep(from, to, Math.hypot(x, z)));
  const shoal = smoothstep(0.52, 0.74, fbm2(x / 300 + 2.3, z / 300 - 5.1, 3)) * (0.75 + 0.25 * noise2(x / 60, z / 60));
  let h = lerp(base, -3.2, shoal * smoothstep(-60, -20, base));
  for (const i of def.islets) {
    const ax = x - i.x;
    const az = z - i.z;
    const along = ax * def.wind.x + az * def.wind.z;
    if (along < -i.radius) continue;
    const across = ax * def.wind.z - az * def.wind.x;
    const length = i.radius * 3.4 + 60;
    const width = i.radius * (0.55 + 0.35 * along / length) + 12;
    // It climbs from the windward shore: a sheer start would ring in the bed's bicubic lookup and rise as a dome.
    const spit = Math.exp(-((across / width) ** 2)) * smoothstep(-i.radius, 0, along) * (1 - smoothstep(0, length, along));
    h = Math.max(h, lerp(base, -1.1 - 3.5 * (Math.max(along, 0) / length), spit));
  }
  h += reef(x, z) * 2.6;
  // Sand banks up against foundations, so stone meets the bed in a drift rather than a seam.
  for (const f of def.floor.silt ?? []) {
    const drift = smoothstep(f.radius + 20, f.radius * 0.9, Math.hypot(x - f.x, z - f.z));
    if (drift > 0) h = Math.max(h, Math.min(h + 4.5 * drift, -1.6));
  }
  let lane = 0;
  for (const l of def.lanes) {
    for (let k = 0; k + 1 < l.path.length; k++) {
      const d = segmentDistance(x, z, l.path[k]!, l.path[k + 1]!);
      lane = Math.max(lane, 1 - smoothstep(l.radius + 6, l.radius + 70, d));
    }
  }
  out.floor = lerp(h, Math.min(h, base), lane);
  out.lane = lane;
}

function segmentDistance(x: number, z: number, a: { x: number; z: number }, b: { x: number; z: number }): number {
  const ex = b.x - a.x;
  const ez = b.z - a.z;
  const t = clamp(((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez), 0, 1);
  return Math.hypot(x - a.x - ex * t, z - a.z - ez * t);
}
