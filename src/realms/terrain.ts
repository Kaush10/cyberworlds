import { clamp, fbm2, lerp, noise2, smoothstep } from '../sim/math';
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
}

/** A pillar of basalt standing alone in the water. */
export interface Stack {
  x: number;
  z: number;
  radius: number;
  height: number;
}

/** Water the bed must stay deep under: a stream's path and its half width. */
export interface Lane {
  path: readonly { x: number; z: number }[];
  radius: number;
}

export interface Shore {
  islets: readonly Islet[];
  stacks: readonly Stack[];
  lanes: readonly Lane[];
  /** Lagoon floor: depth `inner` inside radius `from`, falling to `outer` by `to`. */
  floor: { inner: number; outer: number; from: number; to: number };
  /** Unit xz direction the wind blows toward. Dunes, ripples and sand spits follow it. */
  wind: { x: number; z: number };
  /** Mainland coast: nearest radius, and the unit xz direction left as open sea. */
  mainland: { from: number; open: { x: number; z: number } };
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
const MAINLAND_SKIP = 1300;

/**
 * Lagoon floor with islets on wide, shallow aprons, sand spits trailing downwind, deep lanes kept clear,
 * and a mainland of cliffs and ridges beyond the playable water.
 * `ground` runs hundreds of times per physics step: islets are found through a coarse grid and the smooth
 * lagoon floor is baked once into a bicubic grid.
 */
export function shore(def: Shore): Terrain {
  const grid = cullGrid(def);
  const bed = bakeBed(def);
  const under: Bed = { floor: 0, lane: 0 };

  const sample = (x: number, z: number, paint: Paint | null): number => {
    const { floor, lane } = bed(x, z, under);
    let height = floor;
    const r = Math.hypot(x, z);
    if (r > MAINLAND_SKIP) height = smax(height, mainland(def, x, z, r, paint), 6);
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
  const d = Math.hypot(dx, dz) + 1e-6;
  const ux = dx / d;
  const uz = dz / d;
  const head = i.headland === undefined ? 0 : Math.max(0, ux * Math.cos(i.headland) + uz * Math.sin(i.headland)) ** 5;
  const quay = i.quay === undefined ? 0 : smoothstep(0.72, 0.9, ux * Math.cos(i.quay) + uz * Math.sin(i.quay));
  // Quays were cut along true arcs, so their shore keeps its circle.
  const coast = i.radius * (1 + 0.3 * head) + rough * i.radius * 0.55 * (1 - quay);
  const s = coast - d;
  const beachW = (i.beach ?? clamp(i.radius * 0.2, 6, 30)) * (1 - 0.75 * head) * (1 + 0.6 * quay);
  let h: number;
  if (s < 0) {
    // Sand shelf a couple of metres deep, then the drop to the floor. Headlands drop at once.
    const shelf = Math.max(24, i.radius * 0.45) * (1 - 0.8 * head);
    h = -0.15 - 2.6 * smoothstep(0, shelf, -s) - 80 * smoothstep(shelf * 0.7, shelf * 2.4 + 60, -s);
    // A lane that runs up to a beach shelves away into its depth, so the channel stays clear without a sheer wall at the sand.
    h = lerp(h, Math.min(h, -0.15 + 0.12 * s - 0.035 * s * s), lane);
  } else {
    const t = Math.min(s / beachW, 1);
    const sand = (1.35 + i.radius * 0.004) * (1 - (1 - t) * (1 - t));
    const cliff = clamp(i.peak * 0.35, 3, 12) * smoothstep(0, 3.2, s);
    const inland = clamp((s - beachW * 0.7) / Math.max(coast - beachW * 0.7, 1), 0, 1);
    // A broad rounded crown with knolls on it, rather than a cone.
    const crown = 0.55 * (1 - (1 - inland) ** 1.8) + 0.45 * inland * inland * (3 - 2 * inland);
    const knolls = 0.7 + 0.6 * noise2(x / 55 + 7.7, z / 55 - 2.3) + 0.25 * (noise2(x / 21 - 3.3, z / 21 + 1.9) - 0.5) * inland;
    const hill = i.peak * crown * knolls;
    h = lerp(sand, cliff, head) + hill - 0.15;
    const band = smoothstep(0.25, 0.8, s / beachW) * (1 - smoothstep(1.3, 2.6, s / beachW)) * (1 - head) * (1 - quay);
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
  return h;
}

/** Transverse dunes: long gentle backs to windward, steeper slip faces downwind, crests broken by noise. */
function dune(def: Shore, x: number, z: number): number {
  const along = (x * def.wind.x + z * def.wind.z) / 26 + 1.1 * noise2(x / 38, z / 38);
  const f = along - Math.floor(along);
  const shape = f < 0.7 ? f / 0.7 : (1 - f) / 0.3;
  return shape * shape * (3 - 2 * shape) * (0.35 + 0.8 * noise2(x / 47 - 4.2, z / 47 + 6.1));
}

function stack(s: Stack, x: number, z: number, paint: Paint | null): number {
  const dx = x - s.x;
  const dz = z - s.z;
  const d = Math.hypot(dx, dz) + 1e-6;
  // Lobed in plan, so the pillar reads as fractured columns rather than a turned drum.
  const lobes = noise2((dx / d) * 1.9 + s.x, (dz / d) * 1.9 + s.z) * 0.7 + noise2(x / 3.5, z / 3.5) * 0.3;
  const radius = s.radius * (0.7 + 0.6 * lobes);
  const wall = clamp((radius - d) / 2.2, 0, 1) ** 0.4;
  const crown = s.height * (0.86 + 0.14 * noise2(x / 5 + 9, z / 5)) * (1 - 0.12 * (d / radius) ** 2);
  // A foot of fallen blocks rises a third of the way up before the sheer wall.
  const foot = s.height * 0.3 * smoothstep(radius * 1.7, radius * 0.9, d) * (0.7 + 0.6 * noise2(x / 2.5, z / 2.5));
  const rubble = -1.5 - 70 * smoothstep(radius * 0.9, radius * 3 + 14, d);
  const h = Math.max(lerp(-70, crown, wall), rubble + foot);
  if (paint && h > -15) paint.rock = Math.max(paint.rock, smoothstep(radius * 2.4 + 8, radius, d) * smoothstep(radius * 0.4, radius * 0.85, d));
  return h;
}

function mainland(def: Shore, x: number, z: number, r: number, paint: Paint | null): number {
  const ux = x / r;
  const uz = z / r;
  const open = ux * def.mainland.open.x + uz * def.mainland.open.z;
  const coast = def.mainland.from + 300 * fbm2(ux * 3.1 + 5, uz * 3.1 - 3, 3) + 2800 * smoothstep(0.5, 0.9, open);
  const warp = 70 * (fbm2(x / 260 - 11, z / 260 + 4, 3) - 0.45);
  const s = r - coast + warp;
  if (s < -260) return -1e9;
  const cliffH = 34 + 80 * noise2(x / 520 + 1.7, z / 520 - 9.2);
  const cove = smoothstep(0.62, 0.74, noise2(x / 330 - 6, z / 330 + 2));
  const cliffW = lerp(26, 220, cove);
  const rise = smoothstep(0, cliffW, s);
  // Strata: soft ledges every nine metres, so the cliffs read as layered rock eroded back.
  const raw = cliffH * rise;
  const ledge = raw / 9 - Math.floor(raw / 9);
  const strata = (Math.floor(raw / 9) + smoothstep(0.55, 1, ledge)) * 9;
  let h = lerp(raw, strata, 0.6 * (1 - cove)) - 3;
  if (s < 0) h = -3 - 50 * smoothstep(0, 260, -s);
  else {
    h += ridge(x, z, s, 380, 170) + ridge(x, z, s, 950, 330) + ridge(x, z, s, 1800, 560);
    if (paint) paint.rock = Math.max(paint.rock, (1 - cove) * smoothstep(-6, 8, s) * (1 - smoothstep(cliffW, cliffW + 60, s)));
  }
  return h;
}

/** One range of hills parallel to the coast, `at` metres inland, with a ridged crest. */
function ridge(x: number, z: number, s: number, at: number, height: number): number {
  const across = (s - at) / (at * 0.55);
  if (across < -1 || across > 1) return 0;
  const hump = (1 - across * across) ** 2;
  const crest = 1 - Math.abs(2 * fbm2(x / (at * 0.7) + at, z / (at * 0.7) - at, 4) - 1);
  return height * hump * (0.35 + 0.75 * crest * crest);
}

/** For each grid cell, the islets and stacks whose shape can reach it. */
function cullGrid(def: Shore): number[][] {
  const cells = (SPAN * 2) / CELL;
  const grid: number[][] = Array.from({ length: cells * cells }, () => []);
  const shapes = [
    ...def.islets.map((i) => ({ x: i.x, z: i.z, reach: i.radius * 1.7 + Math.max(24, i.radius * 0.45) * 2.4 + 70 })),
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
    if (along < 0) continue;
    const across = ax * def.wind.z - az * def.wind.x;
    const length = i.radius * 3.4 + 60;
    const width = i.radius * (0.55 + 0.35 * along / length) + 12;
    const spit = Math.exp(-((across / width) ** 2)) * (1 - smoothstep(0, length, along));
    h = Math.max(h, lerp(base, -1.1 - 3.5 * (along / length), spit));
  }
  h += reef(x, z) * 2.6;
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
