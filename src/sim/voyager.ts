import { clamp, damp, lerp, smoothstep, spring, stepSpring, wrapAngle, type Spring } from './math';
import { newHit, type Hit } from './solids';

/**
 * The Voyager in motion: one body for water, air and structure. A cushion of air holds it off whatever surface is
 * near, so skimming, leaping, gliding and touching down are one continuous force, never a switch. It moves in four
 * ways: it skims, it lifts into a glide, it folds and drops like a seed, and it runs along a line of structure met at
 * speed. It always knows what it touches, because its one signal travels through that. A pure function of its
 * state, the hands and the world, stepped on the game's fixed clock.
 */

/** What the hands ask for this instant. */
export interface Hands {
  /** -1 left .. 1 right. */
  steer: number;
  /** -1 brake .. 1 go. */
  throttle: number;
  /** Press: leap from a surface, fold in the air, spread again from a fold, jump off a run. */
  leap: boolean;
  /** The signal: a tap sends a pulse, a hold sends a carrier for as long as it is held. */
  signal: boolean;
}

export const handsAtRest = (): Hands => ({ steer: 0, throttle: 0, leap: false, signal: false });

/** The four ways it moves. */
export type Mode = 'skim' | 'lift' | 'fold' | 'run';
/** What it is touching, which is what its signal travels through. */
export type Medium = 'air' | 'water' | 'structure';

/** The nearest run line: a channel's axis or a cable. */
export interface RailHit {
  distance: number;
  /** Unit tangent the way the line runs. */
  tx: number;
  ty: number;
  tz: number;
  /** Height to ride at by its nearest point. */
  y: number;
  /** Share of the tuning's run speed the line allows here, 0..1. */
  pace: number;
  /** m/s: how slow a body the line takes; not given, it wants one near its cruise. */
  takes?: number | undefined;
  /** Distance within which it carries fully, and beyond which not at all. */
  inner: number;
  outer: number;
  /**
   * The nearest point itself. A world that gives it lets the Voyager run lines at any angle: up a wall face, a groove,
   * a mullion. Without it, a run follows the line's heading over the ground and keeps to its height.
   */
  px?: number;
  py?: number;
  pz?: number;
  /** Run every line, not only steep ones, along its own tangent in three dimensions, held to it exactly. */
  exact?: boolean;
}

/** A line steeper than this, with its nearest point given, is run along its own tangent in three dimensions. */
const STEEP = 0.35;

/** The world as the Voyager feels it. */
export interface World {
  /** Distance to the nearest stone, with the normal pointing away from it. */
  solid(x: number, y: number, z: number, out: Hit): Hit;
  /** Height of still water. Defaults to sea level. */
  waterline?: number;
  /** Highest surface under (x, z) at or below height y. */
  floor(x: number, z: number, y: number): number;
  /** Rising air at a point, m/s. */
  lift(x: number, y: number, z: number): number;
  rail(x: number, y: number, z: number, out: RailHit): RailHit;
  /** The wind at a point, m/s, where one blows: it carries a glide with it, and what skims under it less. */
  wind?(x: number, y: number, z: number): { x: number; z: number } | undefined;
  /** A swell under (x, z): how high the sea stands there, the velocity it carries what rides it at, and how hard, 0..1. */
  swell?(x: number, z: number): { height: number; vx: number; vz: number; hold: number } | undefined;
}

/** A tuning: everything that makes calm, lively and daring different. Speeds in m/s, rates in 1/s, angles in radians. */
export interface Tuning {
  name: string;
  /** Skimming speed with go held, and run speed where a line carries fully. */
  cruise: number;
  run: number;
  /** Seconds a run takes to come in and go out. */
  engage: number;
  /** Turn rate at cruise, and how fast the turn rate answers the hands. */
  turn: number;
  bite: number;
  /** Bank in a full turn at cruise. */
  lean: number;
  /** How fast sideways slip dies. */
  grip: number;
  /** m/s² of go from rest. */
  accel: number;
  /** 1/s: how fast a let-go Voyager slows on the water. */
  coast: number;
  /** Vertical speed of a leap, sink of a glide, climb along a wall. */
  leap: number;
  sink: number;
  climb: number;
  /** Slowest a glide ever goes. */
  glideFloor: number;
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
  /** 0 not running .. 1 running. */
  engage: Spring;
  /** 0..1, how much the line it runs carries it, eased. */
  carry: Spring;
  /** 0 in free air .. 1 riding a surface. */
  support: number;
  /** Seconds since it last rode a surface, 0 while riding one. */
  air: number;
  /** Seconds left of the dip before a leap. */
  dip: number;
  /** Forward pace stored by a plunge and spent as the keel breaks the surface. */
  surge: number;
  /** 0 closed .. 1 spread to glide. */
  glide: Spring;
  /** 0..1 spread wide to land. */
  flare: Spring;
  /** The wall beside it: 0..1 how close, and its normal. */
  wall: { near: number; nx: number; nz: number };
  /** Its acceleration last step, m/s², for the shell to feel. */
  ax: number;
  ay: number;
  az: number;
  /** Seconds since any hand moved, since stone came too close, since it last left a run. */
  idle: number;
  scare: number;
  freed: number;
  /** The signal: seconds held, the medium a carrier runs through (null when none), and a carrier broken by leaving it. */
  signal: { held: number; carrier: Medium | null; broken: boolean };
  time: number;
  last: { leap: boolean; signal: boolean };
  /** The way it went along a line run in three dimensions last step, so steering never turns a run round. */
  runDir?: { x: number; y: number; z: number } | undefined;
  /** Speed along a steep run, kept by the run itself between steps. */
  runPace?: number | undefined;
}

export type VoyagerEvent =
  | { kind: 'leap'; amount: number }
  | { kind: 'touch'; amount: number }
  | { kind: 'plunge'; amount: number }
  | { kind: 'graze'; amount: number }
  | { kind: 'mode'; mode: Mode }
  | { kind: 'pulse'; through: Medium }
  | { kind: 'carrier'; on: boolean; through: Medium };

/** Height of the core above the surface it rides: its lowest keel hangs 1.55 m down and clears it by a hand. */
export const RIDE = 1.65;
/** Seconds of dip before a leap leaves the surface: seen at once, felt as a spring. */
export const DIP = 0.14;
/** A press held longer than this is a carrier, not a pulse. */
export const TAP = 0.25;
/** It feels stone through three spheres along its length. */
const HULL = { radius: 1.1, reach: 1.7 };
export const GRAVITY = 15;
/** The cushion: stiffness, and the most it may push, in m/s². */
const CUSHION = { k: 90, most: 2.6 * GRAVITY };
/** Under water a fold is pushed up this hard, net of its weight, and slowed at this rate, 1/s. */
const WATER = { buoyancy: 1.6 * GRAVITY, drag: 2.6 };
/** Share of a wind's pace that reaches what skims the water under it. */
const LEE = 0.7;
/** 1/s: how firmly a swell takes up what it lifts, and how firmly wind or swell turns a body that nobody steers. */
const SURF = 3;
const SWINGS = 1.2;
/** Radians a swell lets the hands turn off its way before it draws the bow back, and how hard: a leap leaves it, a carve does not. */
const LEEWAY = 0.4;
const STEADIES = 3.5;
/** 1/s: how briskly it may close on stone. */
const SHY = 3;

const hit = newHit();
const rail: RailHit = { distance: 1e9, tx: 0, ty: 0, tz: -1, y: 0, pace: 0, inner: 0, outer: 1 };

export function newVoyager(x: number, z: number, yaw: number, floor = 0): Voyager {
  return {
    x, y: floor + RIDE, z, vx: 0, vy: 0, vz: 0, yaw, yawRate: 0, mode: 'skim', touching: floor > 0.01 ? 'structure' : 'water',
    roll: spring(0), pitch: spring(0), engage: spring(0), carry: spring(0), support: 1, air: 0, dip: 0, surge: 0,
    glide: spring(0), flare: spring(0), wall: { near: 0, nx: 0, nz: 0 }, ax: 0, ay: 0, az: 0,
    idle: 0, scare: 9, freed: 9, signal: { held: 0, carrier: null, broken: false }, time: 0, last: { leap: false, signal: false },
  };
}

export const speedOf = (v: Voyager): number => Math.hypot(v.vx, v.vz);

export function stepVoyager(v: Voyager, hands: Hands, w: World, t: Tuning, dt: number, emit: (e: VoyagerEvent) => void): void {
  const fx = -Math.sin(v.yaw);
  const fz = -Math.cos(v.yaw);
  // Right of the heading.
  const sx = -fz;
  const sz = fx;
  const pressLeap = hands.leap && !v.last.leap;
  const pressSignal = hands.signal && !v.last.signal;
  v.last.leap = hands.leap;
  v.last.signal = hands.signal;
  const before = { x: v.vx, y: v.vy, z: v.vz };
  v.time += dt;
  const moving = Math.abs(hands.steer) > 0.05 || Math.abs(hands.throttle) > 0.05 || hands.leap || hands.signal;
  v.idle = moving ? 0 : v.idle + dt;
  v.scare += dt;
  v.freed += dt;
  const speed = Math.hypot(v.vx, v.vz);

  // What is near: the surface below and what it is, a wall beside, a run line.
  const floor = w.floor(v.x, v.z, v.y);
  const level = w.waterline ?? 0;
  const overWater = floor < level + 0.01;
  const swell = overWater ? w.swell?.(v.x, v.z) : undefined;
  const sea = swell?.height ?? 0;
  const h = v.y - floor - sea;
  const submerged = overWater && h < 0.3;
  const wind = w.wind?.(v.x, v.y, v.z);
  v.support = submerged ? 1 : 1 - smoothstep(RIDE + 0.6, RIDE + 3.5, h);
  w.solid(v.x, v.y, v.z, hit);
  const wallLike = Math.abs(hit.ny) < 0.6;
  const flat = Math.hypot(hit.nx, hit.nz) || 1;
  v.wall.near = wallLike ? 1 - smoothstep(2.5, 10, hit.distance) : damp(v.wall.near, 0, 6, dt);
  if (wallLike) {
    v.wall.nx = hit.nx / flat;
    v.wall.nz = hit.nz / flat;
  }
  const touchingWall = wallLike && hit.distance < 3;
  w.rail(v.x, v.y, v.z, rail);
  const heading = speed > 1 ? { x: v.vx / speed, z: v.vz / speed } : { x: fx, z: fz };
  const steep = rail.px !== undefined && (rail.exact === true || Math.abs(rail.ty) > STEEP);
  const railAlong = steep ? 1 : Math.abs(heading.x * rail.tx + heading.z * rail.tz) / (Math.hypot(rail.tx, rail.tz) || 1);
  const onRail = 1 - smoothstep(rail.inner, rail.outer, rail.distance);
  // A wall face is a line too, when the hull runs close along it.
  const skid = wallLike && Math.abs(heading.x * v.wall.nx + heading.z * v.wall.nz) < 0.5 ? 1 - smoothstep(4, 9, hit.distance) : 0;
  const line = Math.max(onRail, skid);
  stepSpring(v.carry, line, 1.6, dt);
  const carry = clamp(v.carry.value, 0, 1);

  // The four ways it moves, and what moves it from one to the next.
  const was = v.mode;
  const flying = v.support < 0.5 && !submerged;
  // A gentle line takes a body at a walk, and lets it be as slow.
  const takes = onRail > 0.3 ? (rail.takes ?? t.cruise * 0.85) : t.cruise * 0.85;
  const meets = line > 0.6 && speed > takes && (onRail < 0.6 || railAlong > 0.75) && v.freed > 0.8 && v.dip === 0;
  switch (v.mode) {
    case 'skim':
      if (meets) v.mode = 'run';
      else if (flying) v.mode = 'lift';
      else if (overWater && w.lift(v.x, v.y, v.z) > 4) {
        v.mode = 'lift';
        v.vy = Math.max(v.vy, 6);
      }
      break;
    case 'lift':
      if (pressLeap) v.mode = 'fold';
      else if (meets && onRail > 0.6) v.mode = 'run';
      else if (v.support > 0.7 && v.vy < 1) v.mode = 'skim';
      break;
    case 'fold':
      if (pressLeap && flying) v.mode = 'lift';
      else if (pressLeap && submerged) v.mode = 'skim';
      else if (submerged ? false : v.support > 0.7 && (v.vy >= -0.5 || !overWater)) v.mode = 'skim';
      break;
    case 'run':
      if (pressLeap) {
        v.mode = 'lift';
        v.vy = Math.max(v.vy, 0) + t.leap;
        v.freed = 0;
        emit({ kind: 'leap', amount: 1 });
      } else if (w.lift(v.x, v.y, v.z) > 4) {
        // Rising air takes it off the line.
        v.mode = 'lift';
        v.vy = Math.max(v.vy, 6);
        v.freed = 0;
      } else if (line < 0.15 || (steep ? Math.hypot(v.vx, v.vy, v.vz) : speed) < Math.min(t.cruise * 0.55, takes * 0.6)) {
        v.mode = flying ? 'lift' : 'skim';
        v.freed = 0;
      }
      break;
  }
  if (v.mode !== was) emit({ kind: 'mode', mode: v.mode });
  stepSpring(v.engage, v.mode === 'run' ? 1 : 0, 4 / t.engage, dt);
  const engage = clamp(v.engage.value, 0, 1);
  const folded = v.mode === 'fold';

  // Along and across the heading.
  let u = v.vx * fx + v.vz * fz;
  let side = v.vx * sx + v.vz * sz;
  const going = hands.throttle > 0.1;
  const surface = v.mode === 'skim' ? v.support : 0;
  const drive = Math.max(surface, engage * Math.max(carry, onRail));
  // A run holds its own speed; it gains going down a line and bleeds going up one.
  const runTo = t.run * (onRail > 0.3 ? lerp(1, rail.pace, onRail) : 1) - rail.ty * 60 * onRail;
  // What the wind blows along the heading, and what a swell carries it at, are paces it keeps without trying.
  const tail = wind && v.mode !== 'run' ? Math.max(wind.x * fx + wind.z * fz, 0) * (v.mode === 'skim' ? LEE * v.support : 1) : 0;
  const carried = swell ? Math.max(swell.vx * fx + swell.vz * fz, 0) * swell.hold : 0;
  const free = Math.max(tail, carried);
  if (!submerged) v.surge = Math.max(0, v.surge - 4 * dt);
  const skimTo = Math.max((t.cruise + v.surge) * Math.max(hands.throttle, 0) + tail, carried);
  const target = lerp(skimTo, clamp(runTo, t.cruise, t.run * 1.15), engage);
  let push = 0;
  if (going || engage > 0.05 || (free > u && v.mode === 'skim')) push = clamp((target - u) * 2.4, -22, lerp(t.accel, 30, engage)) * drive;
  if (hands.throttle < -0.3) push += (u > 0.5 ? -16 : u > -3 ? -3 : 0) * Math.max(surface, engage, 0.3);
  // Let go on the water it slows and settles; in the air it hardly slows at all; under water, hard.
  const coast = going || engage > 0.05 ? 0 : surface * (t.coast * Math.max(u - free, Math.min(u, 0)) + (u > free ? Math.sign(u) * 0.5 * smoothstep(0, 0.8, Math.abs(u)) : 0));
  const through = u > 0 ? Math.max(u - tail, 0) : u;
  const airDrag = (1 - drive) * (folded ? 0.002 : 0.004) * through * Math.abs(through);
  u += (push - coast - airDrag) * dt;
  if (submerged) u = damp(u, 0, 1.4, dt);
  const g = clamp(v.glide.value, 0, 1);
  if (v.mode === 'lift' && u < t.glideFloor + tail) u += Math.min((t.glideFloor + tail - u) * 4, 40) * g * dt;
  if (v.mode === 'lift' && u > t.cruise + 10 + tail) u = damp(u, t.cruise + 10 + tail, 0.5, dt);

  // Sideways slip dies by grip; most of what it carried comes back along the heading, so a carve keeps its way.
  const grip = lerp(2.5, t.grip, Math.max(surface, engage));
  const kept = side * Math.exp(-grip * dt);
  if (u > 0) u = Math.sqrt(u * u + (side * side - kept * kept) * 0.6);
  side = kept;
  v.vx = fx * u + sx * side;
  v.vz = fz * u + sz * side;
  if (swell && v.support > 0.3 && !submerged && !folded) {
    // The face of a swell pushes the way it runs, up to its own pace, whichever way the hull points.
    const pace = Math.hypot(swell.vx, swell.vz) || 1;
    const lag = pace - (v.vx * swell.vx + v.vz * swell.vz) / pace;
    const shove = Math.max(lag, 0) * SURF * swell.hold * dt;
    v.vx += (swell.vx / pace) * shove;
    v.vz += (swell.vz / pace) * shove;
  }

  // Heading. The first touch bites at once; it turns wider the faster it goes, but always turns.
  const want = clamp(hands.steer, -1, 1);
  const pace = lerp(0.5, 1, smoothstep(0, 5, speed)) * Math.sqrt(clamp(t.cruise / Math.max(speed, t.cruise), 0.2, 1));
  let rate = -want * t.turn * pace * (folded ? 0.4 : v.support > 0.3 ? 1 : 0.85);
  // Running a line, the heading is drawn along it when the hands are still, so the run carries you round its bends.
  if (onRail > 0.2 && engage > 0.2 && Math.hypot(rail.tx, rail.tz) > 0.3) {
    const sense = fx * rail.tx + fz * rail.tz >= 0 ? 1 : -1;
    const along = Math.atan2(-rail.tx * sense, -rail.tz * sense);
    rate += wrapAngle(along - v.yaw) * 1.6 * onRail * engage * (1 - Math.abs(want));
  }
  // Carried, and nobody steering, it swings round to go with what carries it.
  const [cx, cz, by] = swell && swell.hold > 0.1 && v.support > 0.3 ? [swell.vx, swell.vz, swell.hold * 1.8] : wind && v.mode === 'lift' ? [wind.x, wind.z, 1] : [0, 0, 0];
  if (by > 0 && Math.hypot(cx, cz) > 6) rate += clamp(wrapAngle(Math.atan2(-cx, -cz) - v.yaw) * SWINGS * by, -1, 1) * (1 - Math.abs(want));
  if (swell && swell.hold > 0.1 && v.support > 0.3) {
    const off = wrapAngle(Math.atan2(-swell.vx, -swell.vz) - v.yaw);
    rate += (off - clamp(off, -LEEWAY, LEEWAY)) * STEADIES * swell.hold;
  }
  const unwinding = Math.abs(rate) < Math.abs(v.yawRate) && rate * v.yawRate >= 0;
  v.yawRate = damp(v.yawRate, rate, unwinding ? t.bite * 0.6 : t.bite, dt);
  v.yaw = wrapAngle(v.yaw + v.yawRate * dt);

  // Up and down. Gravity always. Near a surface, a cushion that only ever pushes, so a leap leaves it and a fall lands
  // in it, except a fold over water, which goes in clean and comes up on its own. Spread, it glides and climbs.
  let ay = -GRAVITY;
  const cushion = clamp(GRAVITY + CUSHION.k * (RIDE - h) - 2 * Math.sqrt(CUSHION.k) * v.vy, 0, CUSHION.most * (swell ? 2 : 1));
  if (!(folded && overWater) && !submerged) ay += cushion * v.support;
  if (submerged) {
    ay += WATER.buoyancy + GRAVITY - WATER.drag * v.vy - (v.y > level - 0.6 && v.vy > 0 ? GRAVITY * 0.8 : 0);
  }
  if (pressLeap && v.mode === 'skim' && v.support > 0.4 && v.dip <= 0) v.dip = DIP;
  if (v.dip > 0) {
    v.dip -= dt;
    ay -= 30;
    if (v.dip <= 0) {
      v.dip = 0;
      v.vy = Math.max(v.vy, 0) + t.leap + Math.min(speed, 40) * 0.04;
      v.mode = 'lift';
      emit({ kind: 'mode', mode: 'lift' });
      emit({ kind: 'leap', amount: clamp(speed / 30, 0.3, 1) });
    }
  }
  const lift = w.lift(v.x, v.y, v.z);
  // Climbing: rising air, or sinking with falling air, and a wall it rides with its hull, as it rides water.
  const climb = lift + t.climb * v.wall.near * smoothstep(6, 16, speed);
  const settling = v.mode === 'skim' && overWater;
  stepSpring(v.glide, v.mode === 'lift' ? 1 : 0, v.mode === 'fold' ? 12 : settling ? 6 : 8, dt);
  const gl = clamp(v.glide.value, 0, 1);
  if (!submerged) {
    const air = 1 - v.support;
    // The spread plates hold it toward a gentle sink, or a climb.
    const holdTo = climb > 0.5 ? climb - t.sink * 0.5 : Math.min(climb, 0) - t.sink;
    ay = lerp(ay, (holdTo - v.vy) * 2.6, gl * air);
    // Running a cable through the air, it keeps to the line's slope and height.
    if (engage > 0.2 && onRail > 0.2 && v.support < 0.6) {
      const keep = rail.ty * u + (rail.y - v.y) * 0.8;
      ay = lerp(ay, (keep - v.vy) * 3, onRail * engage * air);
    }
  }
  // The last metres are bounded by the height left, so every touch down is a settle: it flares before it lands.
  // A fold over water is the one fall that is not bounded: it goes in.
  const closing = !folded && v.mode !== 'run' && v.vy < -1 && h < 14 && (h - RIDE) / -v.vy < 0.45;
  stepSpring(v.flare, closing ? 1 : 0, closing ? 14 : 5, dt);
  v.vy += ay * dt;
  if (!(folded && overWater) && !submerged) {
    const floorMost = -(2 + 2.2 * Math.max(h - RIDE, 0));
    if (v.vy < floorMost) v.vy = damp(v.vy, floorMost, 18, dt);
  }
  v.vy = Math.max(v.vy, -60);
  const steepRun = v.mode === 'run' && steep && onRail > 0.15;
  if (steepRun) runSteep(v, t, onRail, dt);
  else {
    v.runDir = undefined;
    v.runPace = undefined;
  }

  const wasAir = v.air;
  const wasUnder = submerged;
  // On a line laid up a face, the line carries it: stone ahead is where the line turns, not a wall to shy from.
  if (!steepRun) cushionStone(v, w, dt);
  v.x += v.vx * dt;
  v.y += v.vy * dt;
  v.z += v.vz * dt;
  const grazed = slide(v, w, dt);
  if (grazed > 1) {
    emit({ kind: 'graze', amount: clamp(grazed / 12, 0.1, 1) });
    v.scare = 0;
  }
  const ground = w.floor(v.x, v.z, v.y);
  const top = ground + sea;
  if (ground > level + 0.01 && v.y < top + 0.35) {
    v.y = top + 0.35;
    v.vy = Math.max(v.vy, 0);
  }
  v.y = Math.max(v.y, level - 12);
  const riding = v.y - top < RIDE + 1.2;
  v.air = riding ? 0 : v.air + dt;
  if (!wasUnder && overWater && v.y < level + sea + 0.3 && folded) {
    v.surge = Math.min(9, Math.max(0, -before.y - 6) * 0.45);
    emit({ kind: 'plunge', amount: clamp(-before.y / 30, 0.2, 1) });
  } else if (riding && wasAir > 0.35) emit({ kind: 'touch', amount: clamp(-before.y / 8 + speed / 60, 0.1, 1) });
  w.solid(v.x, v.y, v.z, hit);
  if (hit.distance < 3.5 && speed > 22) v.scare = Math.min(v.scare, 0.2);

  // What it touches now, and the signal that runs through it. Leaving a medium breaks a carrier.
  v.touching = v.mode === 'run' || touchingWall ? 'structure' : v.y < level + sea + 0.3 && overWater ? 'water' : v.support > 0.5 ? (overWater ? 'water' : 'structure') : 'air';
  signal(v, hands.signal, pressSignal, dt, emit);

  // Banking: into the turn it is asked for before the one it makes, and onto a wall it climbs, hull to the stone.
  const leanFor = clamp((v.yawRate * Math.max(speed, 4)) / (t.turn * t.cruise), -1.3, 1.3) * t.lean;
  const anticipate = -want * t.lean * 0.45;
  const onWall = (v.wall.nx * sx + v.wall.nz * sz) * v.wall.near * (1 - v.support) * gl;
  stepSpring(v.roll, clamp(leanFor + anticipate, -0.7, 0.7) * (folded ? 0.3 : 1) + onWall, 12, dt);
  const nose = folded ? 0 : v.support > 0.6 ? clamp(push / 120, -0.05, 0.08) - v.dip * 3 : Math.atan2(v.vy, Math.max(speed, 8)) * 0.5 + v.flare.value * 0.25;
  stepSpring(v.pitch, nose, 8, dt);

  v.ax = (v.vx - before.x) / dt;
  v.ay = (v.vy - before.y) / dt;
  v.az = (v.vz - before.z) / dt;
}

/**
 * Up a wall, a groove or a mullion: it runs along the line's own tangent, the way it was going, or up if it met the line
 * square. It gains going down and bleeds going up but never stalls, and is drawn in to the line across it.
 */
function runSteep(v: Voyager, t: Tuning, onRail: number, dt: number): void {
  const speed = Math.hypot(v.vx, v.vy, v.vz);
  const was = v.runDir ?? { x: v.vx / (speed || 1), y: v.vy / (speed || 1), z: v.vz / (speed || 1) };
  const toward = was.x * rail.tx + was.y * rail.ty + was.z * rail.tz;
  let sense = toward >= 0 ? 1 : -1;
  // Met square: up a steep line, otherwise on along the line the way it was laid.
  if (Math.abs(toward) < 0.3) sense = Math.abs(rail.ty) > 0.3 ? Math.sign(rail.ty) : 1;
  const along = v.runDir ? (v.runPace ?? speed) * sense : v.vx * rail.tx + v.vy * rail.ty + v.vz * rail.tz;
  const up = rail.ty * sense;
  const slow = rail.pace < 1;
  // Toward a line's stopping end it slows with the way left, so it glides in and steps off at a walk.
  const aim = slow ? Math.max(t.run * rail.pace, t.cruise * 0.6) : clamp(t.run - 25 * up, t.cruise * 1.5, t.run * 1.15);
  const pace = damp(Math.max(Math.abs(along), slow ? 0 : t.cruise), aim, slow ? 5 : 2, dt);
  const ex = rail.px! - v.x;
  const ey = rail.py! - v.y;
  const ez = rail.pz! - v.z;
  const off = ex * rail.tx + ey * rail.ty + ez * rail.tz;
  const pull = 20 * onRail;
  v.vx = rail.tx * sense * pace + (ex - rail.tx * off) * pull;
  v.vy = rail.ty * sense * pace + (ey - rail.ty * off) * pull;
  v.vz = rail.tz * sense * pace + (ez - rail.tz * off) * pull;
  if (Math.hypot(rail.tx, rail.tz) > 0.3) v.yaw = Math.atan2(-rail.tx * sense, -rail.tz * sense);
  v.runDir = { x: rail.tx * sense, y: rail.ty * sense, z: rail.tz * sense };
  v.runPace = pace;
}

/** A tap sends a pulse at once; held past TAP it becomes a carrier through what it touches, until let go or that changes. */
function signal(v: Voyager, held: boolean, press: boolean, dt: number, emit: (e: VoyagerEvent) => void): void {
  const s = v.signal;
  if (press) {
    s.held = 0;
    s.broken = false;
    emit({ kind: 'pulse', through: v.touching });
  }
  if (!held) {
    if (s.carrier) emit({ kind: 'carrier', on: false, through: s.carrier });
    s.carrier = null;
    s.held = 0;
    return;
  }
  s.held += dt;
  if (s.carrier && s.carrier !== v.touching) {
    emit({ kind: 'carrier', on: false, through: s.carrier });
    s.carrier = null;
    s.broken = true;
  }
  if (!s.carrier && !s.broken && s.held >= TAP) {
    s.carrier = v.touching;
    emit({ kind: 'carrier', on: true, through: s.carrier });
  }
}

/**
 * It may close on stone no faster than it could stop in 1/SHY seconds, so steering into a wall, even running, is a
 * firm lean along it that starts from nothing. What it sheds against the face, it keeps along it.
 */
function cushionStone(v: Voyager, w: World, dt: number): void {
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
      const px = v.x - Math.sin(v.yaw) * at;
      const pz = v.z - Math.cos(v.yaw) * at;
      w.solid(px, v.y, pz, hit);
      const depth = HULL.radius - hit.distance;
      if (depth <= 0) continue;
      const { nx, ny, nz } = hit;
      if (ny > 0.7) {
        v.y += depth;
        v.vy = Math.max(v.vy, 0);
        continue;
      }
      if (ny < -0.6) {
        // A ceiling: slip under it.
        v.y -= depth;
        v.vy = Math.min(v.vy, 0);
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
