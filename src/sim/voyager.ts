import { clamp, damp, lerp, smoothstep, spring, stepSpring, wrapAngle, type Spring } from './math';
import { newHit, type Hit } from './solids';

/**
 * The Voyager in motion. Two ways only: it skims whatever surface is under it, and it flies. It goes where it is
 * pointed, faster the more open the air about it is. Let go of up and down and it levels off; let go of everything and it
 * glides to a stop. It climbs over what it is flown into, and nothing ever takes the controls away. A pure function of its
 * state, the hands and the world, stepped on the game's clock.
 */

/** What the hands ask for this instant. */
export interface Hands {
  /** -1 left .. 1 right. */
  steer: number;
  /** -1 brake .. 1 go. */
  throttle: number;
  /** Up, and faster. */
  rise: boolean;
  /** Down to the surface, and faster along it. */
  sink: boolean;
  /** Speak to what is near. */
  signal: boolean;
}

export const handsAtRest = (): Hands => ({ steer: 0, throttle: 0, rise: false, sink: false, signal: false });
/** Whether the hands ask it to go anywhere at all. */
export const asksToMove = (h: Hands): boolean => Math.abs(h.steer) > 0.05 || Math.abs(h.throttle) > 0.05 || h.rise || h.sink;

export type Mode = 'skim' | 'lift';
/** What it is touching. */
export type Medium = 'air' | 'water' | 'structure';

/** The world as the Voyager feels it. */
export interface World {
  /** Distance to the nearest stone, with the normal pointing away from it. */
  solid(x: number, y: number, z: number, out: Hit): Hit;
  /** Height of still water. Defaults to sea level. */
  waterline?: number;
  /** Highest surface under (x, z) at or below height y. */
  floor(x: number, z: number, y: number): number;
  /** How high a swell stands over still water at (x, z). */
  swell?(x: number, z: number): number;
  /** How fast the air itself goes up there, m/s. */
  uplift?(x: number, y: number, z: number): number;
}

/** Speeds in m/s, rates in 1/s, angles in radians. */
export interface Tuning {
  /** Along a surface with go held, and with the keel down as well. */
  skim: number;
  dash: number;
  /** Through the air close to stone, and in the open. */
  fly: number;
  open: number;
  /** Up and down: at first, and once held. */
  rise: number;
  soar: number;
  /** Turn rate, how fast it answers, and the bank of a full turn. */
  turn: number;
  bite: number;
  lean: number;
}

export interface Voyager {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** 0 faces -Z, positive turns left. */
  yaw: number;
  yawRate: number;
  mode: Mode;
  touching: Medium;
  /** Positive banks left. */
  roll: Spring;
  pitch: Spring;
  /** 0 in free air .. 1 riding a surface. */
  support: number;
  /** Seconds since it last rode a surface, 0 while riding one. */
  air: number;
  /** 0 hemmed in by stone .. 1 in open air. */
  room: number;
  /** Seconds up or down has been held, up to when it is at full pace. */
  held: number;
  /** 0 closed .. 1 spread to fly. */
  glide: Spring;
  /** The wall beside it: 0..1 how close, and its normal. */
  wall: { near: number; nx: number; nz: number };
  /** Its acceleration last step, m/s², for the shell to feel. */
  ax: number;
  ay: number;
  az: number;
  /** Seconds it has been asked to go and could not; seconds it still backs out for, and how often it has had to of late. */
  pinned: number;
  backs: number;
  tries: number;
  /** Seconds since any hand moved, and since it last struck stone. */
  idle: number;
  scare: number;
  time: number;
}

/** It has left a surface, come down on one or struck stone: which, and how hard. */
export type VoyagerEvent = { kind: 'leave' | 'touch' | 'graze'; medium: Medium; amount: number };

/** Height of the core above the surface it rides: its lowest keel hangs 1.55 m down and clears it by a hand. */
export const RIDE = 1.65;
/** How much lower it rides with the keel down. */
const LOW = 0.35;
/** It feels stone through three spheres along its length. */
const HULL = { radius: 1.1, reach: 1.7 };
export const GRAVITY = 15;
/** 1/s²: how firmly a surface holds it at its height. */
const HOLDS = 46;
/** Metres over a surface within which it settles onto it by itself. */
const SETTLES = 7;
/** 1/s: how briskly it may close on stone. */
const SHY = 3;
/** Up and down count as this much of go. */
const CARRIES = 0.6;
/** The share of what it falls in a dive that it gains in pace, once it has been held down this long, seconds. */
const FALLS = 0.5;
const COMMITS = 1;
/** 1/s: how pace it has over what it asks for bleeds away near stone, and in the open with go held. */
const BLEEDS = { near: 0.8, open: 0.55 };
/** Seconds of holding until up and down are at their full pace. */
const FULL = 2.6;
/** Seconds ahead it looks for ground that comes up to meet it, and the tallest step it takes by itself, metres. */
const SEES = 0.7;
const STEPS = 16;

/**
 * Held in a pocket of stone, under an overhang or in a corner, it backs out by itself, the way it came in and further each
 * time: after so many seconds going nowhere, for so many more, at this pace. Free for `clear` seconds, it forgets it.
 */
const POCKET = { after: 0.8, backs: 1.2, pace: 26, clear: 7 };

const hit = newHit();

export function newVoyager(x: number, z: number, yaw: number, floor = 0): Voyager {
  return {
    x, y: floor + RIDE, z, vx: 0, vy: 0, vz: 0, yaw, yawRate: 0, mode: 'skim', touching: floor > 0.01 ? 'structure' : 'water',
    roll: spring(0), pitch: spring(0), support: 1, air: 0, room: 0, held: 0, glide: spring(0), wall: { near: 0, nx: 0, nz: 0 },
    ax: 0, ay: 0, az: 0, pinned: 0, backs: 0, tries: 0, idle: 0, scare: 9, time: 0,
  };
}

export const speedOf = (v: Voyager): number => Math.hypot(v.vx, v.vz);

export function stepVoyager(v: Voyager, asked: Hands, w: World, t: Tuning, dt: number, emit: (e: VoyagerEvent) => void): void {
  const hands = outOfPocket(v, asked, dt);
  const fx = -Math.sin(v.yaw);
  const fz = -Math.cos(v.yaw);
  // Right of the heading.
  const sx = -fz;
  const sz = fx;
  const before = { x: v.vx, y: v.vy, z: v.vz };
  const speed = Math.hypot(v.vx, v.vz);
  v.time += dt;
  v.idle = asksToMove(hands) || hands.signal ? 0 : v.idle + dt;
  v.scare += dt;

  // What is near: the surface below and what it is, and stone beside.
  const level = w.waterline ?? 0;
  const floor = w.floor(v.x, v.z, v.y);
  const overWater = floor < level + 0.01;
  const h = v.y - floor - (overWater ? (w.swell?.(v.x, v.z) ?? 0) : 0);
  v.support = 1 - smoothstep(RIDE + 0.6, RIDE + 3.5, h);
  w.solid(v.x, v.y, v.z, hit);
  const beside = hit.distance;
  const wallLike = Math.abs(hit.ny) < 0.6;
  v.wall.near = wallLike ? 1 - smoothstep(2.5, 10, beside) : damp(v.wall.near, 0, 6, dt);
  if (wallLike) {
    const flat = Math.hypot(hit.nx, hit.nz) || 1;
    v.wall.nx = hit.nx / flat;
    v.wall.nz = hit.nz / flat;
  }
  const room = smoothstep(6, 38, Math.min(beside, h));
  v.room = damp(v.room, room, room < v.room ? 2.5 : 0.7, dt);

  // Along and across the heading. Up and down carry it forward too, so one key is enough to go somewhere.
  const climbing = hands.rise && !hands.sink;
  const diving = hands.sink && !hands.rise;
  let u = v.vx * fx + v.vz * fz;
  let side = v.vx * sx + v.vz * sz;
  const go = hands.throttle < -0.1 ? 0 : Math.max(hands.throttle, climbing || diving ? CARRIES : 0);
  const along = lerp(lerp(t.fly, t.open, v.room), diving ? t.dash : t.skim, v.support);
  // A dive in the open turns height into pace, which it carries into the skim.
  const target = go * along + (diving ? FALLS * Math.max(-v.vy, 0) * v.room * smoothstep(COMMITS, FULL, v.held) : 0);
  if (v.backs > 0) u = damp(u, -POCKET.pace, 4, dt);
  else if (go > 0.05 && target > u) u += Math.min((target - u) * 1.3, 26) * dt;
  else {
    // Coast through quick changes of hand, then settle instead of drifting for several ship lengths.
    const coast = lerp(0.55 + 1.9 * smoothstep(1, 2, v.idle), 0.8, v.support);
    u = damp(u, hands.throttle < -0.1 ? -6 : target, hands.throttle < -0.1 ? 1.9 : go > 0.05 ? lerp(BLEEDS.near, BLEEDS.open, smoothstep(0.7, 1, go) * smoothstep(6, 38, beside)) : coast, dt);
  }
  side *= Math.exp(-lerp(3, 5, v.support) * dt);
  v.vx = fx * u + sx * side;
  v.vz = fz * u + sz * side;

  // Heading. The first touch bites at once; it turns wider the faster it goes, but always turns.
  const want = clamp(hands.steer, -1, 1);
  const rate = -want * t.turn * Math.sqrt(clamp(t.skim / Math.max(speed, t.skim), 0.3, 1));
  v.yawRate = damp(v.yawRate, rate, Math.abs(rate) < Math.abs(v.yawRate) ? t.bite * 0.6 : t.bite, dt);
  v.yaw = wrapAngle(v.yaw + v.yawRate * dt);

  // Up and down: a pace asked for, never a fall. Left alone it holds its height, and settles onto a surface close below.
  v.held = climbing || diving ? Math.min(v.held + dt, FULL) : Math.max(v.held - 3 * dt, 0);
  const pace = lerp(t.rise, t.soar, smoothstep(0.4, FULL, v.held) * v.room);
  const down = Math.max(h - RIDE, 0);
  let asks = climbing ? pace : diving ? -pace : 0;
  if (!climbing && down < SETTLES) asks = Math.min(asks, -1.1 * down);
  if (!climbing) asks = Math.max(asks, -(1.1 * Math.min(down, SETTLES) + 1.6 * Math.max(down - SETTLES, 0)));
  if (go > 0 && !diving) {
    // Flown at a face it goes up it, and it steps up onto ground that comes to meet it.
    const into = -(fx * v.wall.nx + fz * v.wall.nz) * v.wall.near;
    if (into > 0.35) asks = Math.max(asks, t.rise * 1.2 * into);
    const step = w.floor(v.x + v.vx * SEES, v.z + v.vz * SEES, v.y + STEPS) + RIDE - v.y;
    if (step > 0.4) asks = Math.max(asks, step / SEES);
  }
  if (!diving) asks += (w.uplift?.(v.x, v.y, v.z) ?? 0) * (1 - v.support);
  const ride = clamp(v.support, 0, 1) * (climbing || asks > 1 ? 0 : 1);
  const held = HOLDS * (RIDE - (diving ? LOW : 0) - h) - 2 * Math.sqrt(HOLDS) * 0.8 * v.vy;
  v.vy += lerp((asks - v.vy) * 3.4, clamp(held, -30, 60), ride) * dt;

  shyOfStone(v, w, dt);
  v.x += v.vx * dt;
  v.y += v.vy * dt;
  v.z += v.vz * dt;
  const grazed = slide(v, w, dt);
  if (grazed > 1.5 && v.scare > 0.4) {
    emit({ kind: 'graze', medium: 'structure', amount: clamp(grazed / 12, 0.1, 1) });
    v.scare = 0;
  }
  const ground = w.floor(v.x, v.z, v.y);
  if (v.y < ground + 0.5) {
    v.y = ground + 0.5;
    v.vy = Math.max(v.vy, 0);
  }

  // Which of the two ways it goes now, and what it touches.
  const riding = v.y - ground < RIDE + 2.2;
  const surface = overWater ? 'water' : 'structure';
  if (riding && v.air > 0.5) emit({ kind: 'touch', medium: surface, amount: clamp(-before.y / 14 + speed / 90, 0.1, 1) });
  if (!riding && v.air === 0) emit({ kind: 'leave', medium: surface, amount: clamp(speed / 40, 0.2, 1) });
  v.air = riding ? 0 : v.air + dt;
  v.mode = riding ? 'skim' : 'lift';
  v.touching = v.support > 0.5 ? surface : 'air';
  stepSpring(v.glide, riding ? 0 : diving ? 0.45 : 1, riding ? 5 : 6, dt);

  // Banking: into the turn that is asked for before the one it makes. The nose follows the way it goes.
  const quick = smoothstep(3, 26, speed);
  stepSpring(v.roll, -(want * 0.45 - (v.yawRate / t.turn) * 0.75) * t.lean * (0.35 + 0.65 * quick), 7, dt);
  stepSpring(v.pitch, Math.atan2(v.vy, Math.max(speed, 16)) * 0.6, 6, dt);

  v.ax = (v.vx - before.x) / dt;
  v.ay = (v.vy - before.y) / dt;
  v.az = (v.vz - before.z) / dt;
}

/** The hands it goes by: none while it backs out of where it was held. */
function outOfPocket(v: Voyager, hands: Hands, dt: number): Hands {
  if (v.backs > 0) {
    v.backs = Math.max(v.backs - dt, 0);
    return { ...hands, throttle: 0, rise: false, sink: false };
  }
  const goes = hands.throttle > 0.1 || hands.rise;
  const still = Math.hypot(v.vx, v.vy, v.vz) < 2.5;
  v.pinned = goes && still ? Math.max(v.pinned, 0) + dt : Math.min(v.pinned, 0) - dt;
  if (v.pinned < -POCKET.clear) v.tries = 0;
  if (v.pinned < POCKET.after) return hands;
  v.tries++;
  v.backs = POCKET.backs * Math.min(v.tries, 4);
  v.pinned = 0;
  return hands;
}

/**
 * It may close on stone no faster than it could stop in 1/SHY seconds, so steering into a wall is a firm lean along it that
 * starts from nothing. What it sheds against the face, it keeps along it.
 */
function shyOfStone(v: Voyager, w: World, dt: number): void {
  const speed = Math.hypot(v.vx, v.vz);
  if (speed < 0.5) return;
  const ux = v.vx / speed;
  const uz = v.vz / speed;
  const reach = Math.min(speed / SHY, 30) + HULL.reach + HULL.radius;
  w.solid(v.x + ux * reach * 0.5, v.y, v.z + uz * reach * 0.5, hit);
  if (hit.distance > reach * 0.5 + HULL.radius || Math.abs(hit.ny) > 0.7) return;
  const flat = Math.hypot(hit.nx, hit.nz) || 1;
  const nx = hit.nx / flat;
  const nz = hit.nz / flat;
  w.solid(v.x, v.y, v.z, hit);
  const room = Math.max(hit.distance - HULL.radius - HULL.reach * Math.abs(ux * nx + uz * nz), 0);
  const closing = -(v.vx * nx + v.vz * nz);
  const press = closing - SHY * room;
  if (press <= 0) return;
  const give = 1 - Math.exp(-20 * dt);
  v.vx += nx * press * give;
  v.vz += nz * press * give;
  keepPace(v, speed, 1 - (closing / speed) ** 2);
}

/** Speed shed against stone comes back along it as far as the touch was glancing: 0 head on, 1 along the face. */
function keepPace(v: Voyager, before: number, glancing: number): void {
  const after = Math.hypot(v.vx, v.vz);
  if (after < 0.5) return;
  const keep = 1 + (before / after - 1) * 0.92 * clamp(glancing, 0, 1);
  v.vx *= keep;
  v.vz *= keep;
}

/** Resolves stone after the move, and turns the heading along a face it slides on. Returns m/s shed. */
function slide(v: Voyager, w: World, dt: number): number {
  const before = Math.hypot(v.vx, v.vz);
  let shed = 0;
  let touch = 0;
  let tx = 0;
  let tz = 0;
  for (let pass = 0; pass < 2; pass++)
    for (const at of [HULL.reach, 0, -HULL.reach]) {
      w.solid(v.x - Math.sin(v.yaw) * at, v.y, v.z - Math.cos(v.yaw) * at, hit);
      const depth = HULL.radius - hit.distance;
      if (depth <= 0) continue;
      const { nx, ny, nz } = hit;
      if (Math.abs(ny) > 0.65) {
        // A floor or a ceiling: it is set clear of it.
        v.y += Math.sign(ny) * depth;
        v.vy = ny > 0 ? Math.max(v.vy, 0) : Math.min(v.vy, 0);
        continue;
      }
      const f = Math.hypot(nx, nz) || 1;
      const ux = nx / f;
      const uz = nz / f;
      v.x += ux * depth;
      v.z += uz * depth;
      const into = v.vx * ux + v.vz * uz;
      if (into < 0) {
        v.vx -= ux * into;
        v.vz -= uz * into;
        shed += -into;
      }
      touch = Math.max(touch, depth);
      tx = -uz;
      tz = ux;
    }
  if (touch === 0) return 0;
  const along = before > 0.5 ? (v.vx * tx + v.vz * tz) / before : 0;
  keepPace(v, before, along * along);
  const face = Math.atan2(-tx, -tz);
  let off = wrapAngle(face - v.yaw);
  if (Math.abs(off) > Math.PI / 2) off = wrapAngle(off + Math.PI);
  v.yaw = wrapAngle(v.yaw + off * clamp(touch * 10, 0, 1) * 3 * dt);
  return shed;
}
