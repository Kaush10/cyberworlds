import type { FlowSample } from './flow';
import { clamp, damp, lerp, smoothstep, wrapAngle, type Vec3 } from './math';
import type { Hit } from './solids';

/** What the pilot asks for, whatever device it came from. */
export interface Intent {
  /** -1 left, 1 right. */
  steer: number;
  /** -1 brake, 1 full ahead. */
  throttle: number;
  /** 0..1. */
  ascend: number;
  /** 0..1. Dives in the air, tucks low for speed on the water. */
  dive: number;
}

export interface Craft extends Vec3 {
  vx: number;
  vy: number;
  vz: number;
  /** 0 faces -Z. Positive turns left. */
  yaw: number;
  yawRate: number;
  pitch: number;
  /** Positive banks left. */
  roll: number;
  /** 0 wings folded, 1 fully spread. */
  unfurl: number;
  unfurlRate: number;
  /** 1 while the hull rides its supporting surface, 0 in the air. */
  skim: number;
  height: number;
  airTime: number;
  /** Smoothed climb command, so a key press never steps the acceleration. */
  climb: number;
  /** Recent peak sink rate, spent as speed and spray on touchdown. */
  plunge: number;
}

/** The world as the hull feels it at this instant. */
export interface Surroundings {
  support(x: number, z: number): number;
  flow: FlowSample;
  /** Nearest stone, already measured at the craft's position. */
  stone: Hit;
}

export type CraftEvent = { kind: 'launch'; amount: number } | { kind: 'splash'; amount: number };

export const HULL_RADIUS = 2.6;
export const RIDE_HEIGHT = 0.42;

const SKIM = { cruise: 36, tuck: 50, grip: 2.7, turnSlow: 1.35, turnFast: 0.95 };
const SOAR = { glide: 27, cruise: 44, brake: 17, grip: 1.9, turn: 0.92, climb: 15, dive: 30, sink: 1.8 };
const SUSPENSION = 62;
const FLARE = 1.75;
const HULL_REACH = 3;
/** The foil lifts off the water below it. Past this height only warm air climbs. */
const FOIL_CEILING = { fade: 48, end: 92 };

export function newCraft(x: number, y: number, z: number, yaw: number): Craft {
  return {
    x, y, z, yaw,
    vx: 0, vy: 0, vz: 0,
    yawRate: 0, pitch: 0, roll: 0,
    unfurl: 0, unfurlRate: 0,
    skim: 1, height: RIDE_HEIGHT, airTime: 0, climb: 0, plunge: 0,
  };
}

export function stepCraft(c: Craft, intent: Intent, world: Surroundings, dt: number, emit: (e: CraftEvent) => void): void {
  const { flow, stone } = world;
  let fx = -Math.sin(c.yaw);
  let fz = -Math.cos(c.yaw);
  const speed = Math.hypot(c.vx, c.vz);

  // Surface under bow and stern gives height, slope and how fast it moves beneath a travelling hull.
  const bow = world.support(c.x + fx * HULL_REACH, c.z + fz * HULL_REACH);
  const stern = world.support(c.x - fx * HULL_REACH, c.z - fz * HULL_REACH);
  const port = world.support(c.x + fz * 1.8, c.z - fx * 1.8);
  const starboard = world.support(c.x - fz * 1.8, c.z + fx * 1.8);
  const surface = (bow + stern) / 2;
  const slope = (bow - stern) / (2 * HULL_REACH);
  const surfaceRise = slope * (c.vx * fx + c.vz * fz);
  c.height = c.y - surface;
  const gap = c.height - RIDE_HEIGHT;
  const wasSkimming = c.skim > 0.5;

  stepVertical(c, intent, flow, gap, surfaceRise, dt);

  const riding = gap < 0.9 && c.vy - surfaceRise < 3.5;
  c.airTime = riding ? 0 : c.airTime + dt;
  c.skim = damp(c.skim, riding ? 1 : 0, riding ? 14 : 8, dt);
  c.plunge = Math.max(c.plunge * Math.exp(-0.9 * dt), -c.vy);
  if (!wasSkimming && c.skim > 0.5) {
    const amount = clamp(c.plunge / SOAR.dive, 0.08, 1);
    c.vx += fx * c.plunge * 0.32;
    c.vz += fz * c.plunge * 0.32;
    c.plunge = 0;
    emit({ kind: 'splash', amount });
  } else if (wasSkimming && c.skim <= 0.5) {
    emit({ kind: 'launch', amount: clamp(c.vy / 12, 0.2, 1) });
  }

  stepHeading(c, intent, flow, stone, speed, dt);
  fx = -Math.sin(c.yaw);
  fz = -Math.cos(c.yaw);
  stepSpeed(c, intent, flow, fx, fz, dt);

  if (flow.liftStrength > 0) c.vy += (flow.lift - c.vy) * Math.min(1, 2.2 * flow.liftStrength * dt) * (intent.dive > 0.2 ? 0 : 1);
  if (flow.edge > 0) {
    c.vx += flow.homeX * flow.edge * 34 * dt;
    c.vz += flow.homeZ * flow.edge * 34 * dt;
  }

  slideAlongStone(c, stone);
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  c.z += c.vz * dt;

  const forward = Math.max(c.vx * fx + c.vz * fz, 14);
  const bank = clamp((c.yawRate * forward) / 42, -1, 1) * lerp(0.98, 0.5, c.skim);
  const swellRoll = Math.atan2(starboard - port, 3.6) * c.skim;
  c.roll = damp(c.roll, bank + swellRoll, 5.5, dt);
  c.pitch = damp(c.pitch, Math.atan2(c.vy, forward) * 0.82 * (1 - c.skim) + Math.atan(slope) * c.skim, 6, dt);

  const spread = c.airTime > 0.12 || (intent.ascend > 0.3 && !riding) ? 1 : 0;
  const pull = 3.4;
  c.unfurlRate += (pull * pull * (spread - c.unfurl) - 2 * pull * c.unfurlRate) * dt;
  c.unfurl += c.unfurlRate * dt;
}

function stepVertical(c: Craft, intent: Intent, flow: FlowSample, gap: number, surfaceRise: number, dt: number): void {
  const authority = 1 - smoothstep(FOIL_CEILING.fade, FOIL_CEILING.end, c.y);
  const lifted = flow.liftStrength > 0.05;
  const rise = intent.ascend * SOAR.climb * authority;
  const sink = -SOAR.sink * (lifted ? 0 : 1) * (1 - intent.ascend * 0.7);
  const wanted = intent.dive > intent.ascend ? -SOAR.dive * intent.dive : intent.ascend > 0 ? rise + sink * (1 - authority) : sink;
  c.climb = damp(c.climb, wanted, 5.5, dt);

  if (gap < 0 && !(intent.ascend > 0 && c.vy > surfaceRise)) {
    // Critically damped against the moving surface: the hull settles without a bounce.
    c.vy += (-SUSPENSION * gap - 2 * Math.sqrt(SUSPENSION) * (c.vy - surfaceRise)) * dt;
    if (intent.ascend > 0) c.vy += intent.ascend * 30 * dt;
    return;
  }
  // Close to the surface the sink rate is bounded by the height left, which turns every dive into a swoop.
  const flare = surfaceRise - gap * FLARE - 0.7;
  const hugging = intent.ascend === 0 && gap < 3.5 && !lifted;
  const wish = hugging ? Math.min(c.climb, surfaceRise - gap * 3) : c.climb;
  // While flaring, follow the shrinking bound exactly, or the hull would arrive faster than it asks for.
  const follow = flare > wish ? -FLARE * (c.vy - surfaceRise) : 0;
  c.vy += clamp((Math.max(wish, flare) - c.vy) * 3.6 + follow, -15 - 22 * intent.dive, 60) * dt;
}

function stepHeading(c: Craft, intent: Intent, flow: FlowSample, stone: Hit, speed: number, dt: number): void {
  const water = lerp(SKIM.turnSlow, SKIM.turnFast, smoothstep(8, 45, speed));
  const authority = lerp(SOAR.turn, water, c.skim) * smoothstep(-4, 6, speed);
  let rate = -intent.steer * authority;

  // Lean the nose along approaching stone about half a second before the hull arrives.
  const near = 1 - smoothstep(HULL_RADIUS, HULL_RADIUS + 5 + speed * 0.5, stone.distance);
  if (near > 0) {
    const fx = -Math.sin(c.yaw);
    const fz = -Math.cos(c.yaw);
    const into = -(fx * stone.nx + fz * stone.nz);
    if (into > 0) {
      const side = Math.sign(fz * stone.nx - fx * stone.nz) || 1;
      rate += side * into * near * 2.1;
    }
  }
  if (flow.edge > 0) {
    const home = Math.atan2(-flow.homeX, -flow.homeZ);
    rate += clamp(wrapAngle(home - c.yaw), -1, 1) * flow.edge * 1.1;
  }
  if (flow.current > 0) {
    const along = Math.atan2(-flow.dir.x, -flow.dir.z);
    const off = wrapAngle(along - c.yaw);
    if (Math.abs(off) < 1.2) rate += off * flow.current * 0.75 * (1 - Math.abs(intent.steer) * 0.7);
  }
  c.yawRate = damp(c.yawRate, rate, 5, dt);
  c.yaw = wrapAngle(c.yaw + c.yawRate * dt);
}

function stepSpeed(c: Craft, intent: Intent, flow: FlowSample, fx: number, fz: number, dt: number): void {
  let ahead = c.vx * fx + c.vz * fz;
  let side = c.vx * -fz + c.vz * fx;

  const drive = clamp(intent.throttle, 0, 1);
  const brake = clamp(-intent.throttle, 0, 1);
  const water = drive * lerp(SKIM.cruise, SKIM.tuck, intent.dive);
  const air = lerp(lerp(SOAR.glide, SOAR.cruise, drive), SOAR.brake, brake);
  const target = lerp(air, water, c.skim) + flow.push * (1 - brake);
  const thrust = ahead < target ? clamp((target - ahead) * 1.1, 0, 21) : (target - ahead) * lerp(0.16, 0.34 + brake * 1.6, c.skim);
  ahead += thrust * dt;
  // Diving trades height for speed, climbing pays a little back.
  ahead += -c.vy * (c.vy < 0 ? 0.42 : 0.16) * (1 - c.skim) * dt;

  // Carving turns sideways slip into forward speed instead of scrubbing it off.
  const kept = side * Math.exp(-lerp(SOAR.grip, SKIM.grip, c.skim) * dt);
  ahead = Math.sign(ahead) * Math.sqrt(ahead * ahead + (side * side - kept * kept) * 0.82);
  side = kept;

  c.vx = fx * ahead - fz * side;
  c.vz = fz * ahead + fx * side;
  if (flow.current > 0) {
    const pace = 26 * flow.current * dt * (1 - brake);
    c.vx += flow.dir.x * pace * 0.4;
    c.vz += flow.dir.z * pace * 0.4;
    c.vy += (flow.dir.y * Math.max(ahead, 0) - c.vy) * Math.min(1, flow.current * 1.6 * dt) * (1 - c.skim) * (intent.dive > 0.2 ? 0 : 1);
  }
}

function slideAlongStone(c: Craft, stone: Hit): void {
  const depth = HULL_RADIUS - stone.distance;
  if (depth <= 0) return;
  c.x += stone.nx * depth;
  c.y += stone.ny * depth;
  c.z += stone.nz * depth;
  const into = c.vx * stone.nx + c.vy * stone.ny + c.vz * stone.nz;
  if (into >= 0) return;
  const before = Math.hypot(c.vx, c.vy, c.vz);
  c.vx -= stone.nx * into;
  c.vy -= stone.ny * into;
  c.vz -= stone.nz * into;
  const after = Math.hypot(c.vx, c.vy, c.vz);
  // Glancing contact keeps nearly all speed. A square hit keeps only its slide.
  const keep = after > 1 ? Math.min(before * lerp(0.6, 0.995, after / before), after * 1.35) / after : 1;
  c.vx *= keep;
  c.vz *= keep;
}
