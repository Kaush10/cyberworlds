import type { RealmDefinition } from '../realms/types';
import { clamp, damp, lerp, lerpAngle, smoothstep, spring, stepSpring, wrapAngle, type Vec3 } from './math';
import { newHit, type Solids } from './solids';
import type { GatePhase, RelayPhase } from './world';

/**
 * The tide ray: a 38 m creature that sleeps under the harbour, wakes with the first relay and keeps the pilgrim company.
 * It owns only its own path. Everything it reacts to is read from `RaySense` each step.
 */

export interface RaySense {
  time: number;
  craft: Vec3 & { vx: number; vz: number };
  relays: readonly { phase: RelayPhase }[];
  gate: GatePhase;
}

/** Moments worth a sound or a splash. */
export type RayEvent =
  | { kind: 'stir'; at: Vec3 }
  | { kind: 'breach'; at: Vec3; speed: number }
  | { kind: 'splash'; at: Vec3; speed: number }
  | { kind: 'call'; at: Vec3 };

export type RayMode = 'dormant' | 'waking' | 'swimming';

/** Closest the ray lets the craft come once awake, centre to centre. */
export const RAY_KEEP_AWAY = 30;
/** Height of the ray's centre while its back plates and shrine cut the surface. */
export const RAY_CRUISE_Y = -0.6;
/** Where it starts easing aside from the craft. */
const YIELD = 50;

const GRAVITY = 9.81;
/** Below the centre: belly, drooping wings and a margin. */
const KEEL = 2.6;
/** Half the span with room to spare: stone never gets closer than this to the centre. */
const STONE_CLEAR = 26;
const STONE_HARD = 21;
const DEN_REACH = 150;
const STIR_SECONDS = 0.8;
const LEAP = { height: 23, run: 16, swing: 0.55, rise: 11.5 };
const TURN_ACCEL = 0.35;
const CROSSING = 'crossing';
/** The fastest it swims: enough to keep up with a craft the open crossing stream has flung along. */
const MAX_SPEED = 140;
/** The slowest: a near-hover with lazy beats. */
const IDLE_SPEED = 0.8;
/** Offsets and lead in metres, the beside-or-ahead cycle in seconds, and speed allowances over the craft's own pace. */
const ESCORT = { side: 44, abreast: 40, lead: 90, cycle: 30, near: 170, far: 260, top: 60, past: 18, surge: 40 };
/** Lateral offsets tried in turn, as multiples of the preferred one. */
const SIDES = [1, -1, 1.6, -1.6, 2.3, -2.3, 0];
/** Between the gate's towers and the obelisks that flank its approach. */
const GATE_CIRCLE = { radius: 135, speed: 13 };
const SKY = { reach: 110, radius: 170, altitude: 150, speed: 21, climb: 6.5 };

interface Leap {
  den: Vec3;
  exit: Vec3;
  /** Unit horizontal direction of the leap. */
  dx: number;
  dz: number;
  run: number;
  flight: number;
  rise: number;
  side: number;
}

interface Path {
  points: readonly Vec3[];
  /** Cumulative length at each point. */
  at: number[];
  length: number;
}

interface OnPath {
  s: number;
  /** Signed distance to the left of the path. */
  lateral: number;
  distance: number;
}

const heading = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
const approach = (value: number, target: number, step: number): number => value + clamp(target - value, -step, step);

function makePath(points: readonly Vec3[]): Path {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z));
  return { points, at, length: at[at.length - 1]! };
}

function project(path: Path, x: number, z: number, out: OnPath): OnPath {
  out.distance = Infinity;
  for (let i = 0; i + 1 < path.points.length; i++) {
    const a = path.points[i]!;
    const b = path.points[i + 1]!;
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const len = Math.hypot(ex, ez);
    const t = clamp(((x - a.x) * ex + (z - a.z) * ez) / (len * len), 0, 1);
    const cx = x - a.x - ex * t;
    const cz = z - a.z - ez * t;
    const d = Math.hypot(cx, cz);
    if (d < out.distance) {
      out.distance = d;
      out.s = path.at[i]! + len * t;
      // Left of travel when facing along (ex, ez) with +Y up is (ez, -ex).
      out.lateral = (cx * ez - cz * ex) / len;
    }
  }
  return out;
}

function pointAt(path: Path, s: number, lateral: number, out: Vec3): Vec3 {
  const d = clamp(s, 0, path.length);
  let i = 0;
  while (i + 2 < path.points.length && path.at[i + 1]! < d) i++;
  const a = path.points[i]!;
  const b = path.points[i + 1]!;
  const len = path.at[i + 1]! - path.at[i]!;
  const t = (d - path.at[i]!) / len;
  out.x = a.x + (b.x - a.x) * t + ((b.z - a.z) / len) * lateral;
  out.z = a.z + (b.z - a.z) * t - ((b.x - a.x) / len) * lateral;
  return out;
}

export class TideRay {
  mode: RayMode = 'dormant';
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  /** Facing, with the craft's convention: forward is (-sin yaw, 0, -cos yaw). */
  yaw = 0;
  yawRate = 0;
  pitch = 0;
  roll = 0;
  /** Wing phase in radians and stroke depth 0..1. */
  beat = 0;
  stroke = 0.04;
  /** 0..1 glow of its lines. */
  wake = 0;

  private clock = 0;
  private period = 11;
  /** 0..1, how hard it is driving forward; deepens and quickens the beat. */
  private effort = 0;
  private speed = 0;
  private leap: Leap | null = null;
  /** Accumulated displacement from the craft, added to the scripted leap. */
  private readonly shove = { x: 0, z: 0 };
  private readonly opener: number;
  private readonly den: Vec3;
  private readonly denYaw: number;
  private readonly reveal: Vec3;
  private readonly crossing: Path;
  private readonly sky: Vec3;
  private direction = 1;
  private side = 1;
  private met = false;
  private launched = false;
  private readonly onCraft: OnPath = { s: 0, lateral: 0, distance: 0 };
  private readonly onRay: OnPath = { s: 0, lateral: 0, distance: 0 };
  private readonly aim: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly hit = newHit();
  private readonly heave = spring(0);

  constructor(
    private readonly realm: RealmDefinition,
    private readonly solids: Solids,
    state: Pick<RaySense, 'relays' | 'gate'>,
  ) {
    const stream = realm.streams.find((s) => s.id === CROSSING)!;
    this.opener = stream.opens as number;
    this.crossing = makePath(stream.path);
    const relay = realm.relays[this.opener]!;
    this.reveal = relay.reveal;
    const ux = relay.at.x - this.reveal.x;
    const uz = relay.at.z - this.reveal.z;
    const u = Math.hypot(ux, uz);
    const dx = this.reveal.x + (ux / u) * DEN_REACH;
    const dz = this.reveal.z + (uz / u) * DEN_REACH;
    this.den = { x: dx, y: realm.ground(dx, dz) + 1.5, z: dz };
    this.denYaw = heading(ux, uz);
    const sun = Math.hypot(realm.sun.x, realm.sun.z);
    this.sky = { x: realm.gate.at.x + (realm.sun.x / sun) * SKY.reach, y: SKY.altitude, z: realm.gate.at.z + (realm.sun.z / sun) * SKY.reach };

    if (state.relays[this.opener]!.phase === 'dormant') {
      Object.assign(this, { x: this.den.x, y: this.den.y, z: this.den.z, yaw: this.denYaw });
      return;
    }
    // Resumed after the first relay: already awake and roaming.
    this.mode = 'swimming';
    this.wake = 1;
    this.stroke = 0.5;
    this.met = true;
    const flying = state.gate !== 'sealed';
    if (flying) {
      this.launched = true;
      Object.assign(this, { x: this.sky.x + SKY.radius, y: SKY.altitude, z: this.sky.z, yaw: 0, speed: SKY.speed });
    } else {
      pointAt(this.crossing, this.crossing.length / 2, 0, this.aim);
      Object.assign(this, { x: this.aim.x, y: RAY_CRUISE_Y, z: this.aim.z, yaw: 0, speed: 10 });
    }
    this.vx = -Math.sin(this.yaw) * this.speed;
    this.vz = -Math.cos(this.yaw) * this.speed;
  }

  step(sense: RaySense, dt: number, emit: (e: RayEvent) => void): void {
    const wasY = this.y;
    this.clock += dt;
    if (this.mode === 'dormant') {
      if (sense.relays[this.opener]!.phase !== 'dormant') this.wakeUp(sense.craft, emit);
    } else if (this.mode === 'waking') {
      this.followLeap(dt);
    } else {
      this.swim(sense, dt, emit);
    }
    if (this.mode !== 'dormant') {
      this.keepOffStone();
      this.keepAway(sense.craft, dt);
      this.wake = approach(this.wake, 1, dt / 5);
    }
    this.flap(dt);
    this.surface(wasY, emit);
  }

  private wakeUp(craft: Vec3, emit: (e: RayEvent) => void): void {
    const ux = craft.x - this.reveal.x;
    const uz = craft.z - this.reveal.z;
    const u = Math.max(Math.hypot(ux, uz), 1);
    // Breach on the sightline between the craft and what the camera turns to, well short of the craft.
    let reach = clamp(u - 260, DEN_REACH + 45, DEN_REACH + 90);
    const exit = { x: 0, y: 0, z: 0 };
    for (; reach > DEN_REACH + 20; reach -= 5) {
      exit.x = this.reveal.x + (ux / u) * reach;
      exit.z = this.reveal.z + (uz / u) * reach;
      if (this.openWater(exit.x, exit.z)) break;
    }
    // Leap toward the craft, swung aside so the arc reads across the view: toward the crossing if it lands in open water.
    const vy = Math.sqrt(2 * GRAVITY * LEAP.height);
    const range = (LEAP.run * 2 * vy) / GRAVITY + 30;
    const start = this.crossing.points[0]!;
    const toward = heading(ux, uz);
    const preferred = wrapAngle(heading(start.x - exit.x, start.z - exit.z) - toward) >= 0 ? 1 : -1;
    const lands = (side: number) =>
      this.openWater(exit.x - Math.sin(toward + side * LEAP.swing) * range, exit.z - Math.cos(toward + side * LEAP.swing) * range);
    const side = lands(preferred) ? preferred : lands(-preferred) ? -preferred : 0;
    const yaw = toward + side * LEAP.swing;
    const run = clamp(Math.hypot(exit.x - this.den.x, exit.z - this.den.z) / 20, 3, 8);
    this.leap = {
      den: { ...this.den },
      exit,
      dx: -Math.sin(yaw),
      dz: -Math.cos(yaw),
      run,
      flight: (2 * vy) / GRAVITY,
      rise: vy,
      side: side || 1,
    };
    this.mode = 'waking';
    this.clock = 0;
    emit({ kind: 'stir', at: { x: this.x, y: this.y, z: this.z } });
  }

  private roomy(at: Vec3): boolean {
    return this.realm.ground(at.x, at.z) < RAY_CRUISE_Y - KEEL - 3 && this.solids.nearest(at.x, 0, at.z, 60, this.hit).distance > STONE_CLEAR + 10;
  }

  private openWater(x: number, z: number): boolean {
    for (const r of [0, 40]) {
      for (let k = 0; k < 6; k++) {
        const px = x + Math.cos(k) * r;
        const pz = z + Math.sin(k) * r;
        if (this.realm.ground(px, pz) > -10 || this.solids.nearest(px, 8, pz, 60, this.hit).distance < 45) return false;
      }
    }
    return true;
  }

  /** The scripted wake: stir on the floor, run along the bottom, then one ballistic leap. */
  private followLeap(dt: number): void {
    const l = this.leap!;
    const t = this.clock - STIR_SECONDS;
    const vh = LEAP.run;
    let x: number;
    let y: number;
    let z: number;
    if (t < l.run) {
      // A quadratic curve walked at w = u², so it leaves the den from rest and reaches the exit at the leap's speed.
      const w = clamp(t / l.run, 0, 1) ** 2;
      const bx = l.exit.x - (l.dx * vh * l.run) / 4;
      const bz = l.exit.z - (l.dz * vh * l.run) / 4;
      x = (1 - w) * (1 - w) * l.den.x + 2 * (1 - w) * w * bx + w * w * l.exit.x;
      z = (1 - w) * (1 - w) * l.den.z + 2 * (1 - w) * w * bz + w * w * l.exit.z;
      // Ease up off the floor, then accelerate steadily to the leap's vertical speed at the surface.
      const accel = (l.rise * l.rise) / (2 * LEAP.rise);
      const kick = l.run - l.rise / accel;
      y = t < kick ? lerp(l.den.y, -LEAP.rise, smoothstep(0, kick, Math.max(t, 0))) : -LEAP.rise + 0.5 * accel * (t - kick) ** 2;
    } else {
      const f = t - l.run;
      x = l.exit.x + l.dx * vh * f;
      z = l.exit.z + l.dz * vh * f;
      y = l.rise * f - 0.5 * GRAVITY * f * f;
      this.roll = 0.32 * l.side * Math.sin((Math.PI * clamp(f / l.flight, 0, 1)));
    }
    x += this.shove.x;
    z += this.shove.z;
    this.vx = (x - this.x) / dt;
    this.vy = (y - this.y) / dt;
    this.vz = (z - this.z) / dt;
    this.x = x;
    this.y = y;
    this.z = z;
    const flat = Math.hypot(this.vx, this.vz);
    this.yaw = lerpAngle(this.denYaw, heading(this.vx, this.vz), smoothstep(0.5, 14, flat));
    this.pitch = t > 0 ? Math.atan2(this.vy, Math.max(flat, 1)) * smoothstep(0, 1.5, t) : 0;
    this.speed = flat;
    if (t >= l.run + l.flight) {
      this.mode = 'swimming';
      this.clock = 0;
      this.yaw = heading(l.dx, l.dz);
      this.speed = vh;
    }
  }

  private swim(sense: RaySense, dt: number, emit: (e: RayEvent) => void): void {
    const target = this.goal(sense, emit);
    let off = wrapAngle(heading(this.aim.x - this.x, this.aim.z - this.z) - this.yaw);
    // Turning about: commit to the way it is already turning rather than dithering.
    if (Math.abs(off) > 2.4 && this.yawRate * off < 0) off = Math.sign(this.yawRate) * (2 * Math.PI - Math.abs(off));
    const ahead = this.danger(this.yaw);
    // Slow, it pivots gently; fast, it holds a wide banked curve so it can follow the stream's bends.
    const maxTurn = this.y > 2 ? clamp(3.4 / this.speed, 0.1, 0.25) : clamp(Math.max(8 / this.speed, this.speed / 140), 0.2, 0.55);
    const turn = clamp(off * 0.55 + this.avoid(sense.craft, ahead), -maxTurn, maxTurn);
    this.yawRate = approach(this.yawRate, turn, TURN_ACCEL * dt);
    this.yaw = wrapAngle(this.yaw + this.yawRate * dt);
    // A heavy body slows to turn and to feel its way past stone and shallows.
    const want = clamp(target.speed, IDLE_SPEED, MAX_SPEED) * lerp(0.06, 1, smoothstep(0.3, 0.95, Math.cos(off))) * (1 - 0.85 * ahead);
    const surge = want > this.speed ? lerp(2.2, 30, smoothstep(5, 50, want - this.speed)) : 0;
    this.speed = approach(this.speed, Math.max(want, IDLE_SPEED), (surge > 0 ? surge : lerp(4.5, 12, ahead)) * dt);
    this.effort = smoothstep(2.2, 30, surge);
    this.vx = -Math.sin(this.yaw) * this.speed;
    this.vz = -Math.cos(this.yaw) * this.speed;
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    const goalY = Math.max(target.y, this.realm.ground(this.x, this.z) + KEEL + 1);
    if (target.y < 0) {
      this.heave.value = this.y;
      this.heave.velocity = this.vy;
      stepSpring(this.heave, goalY, 0.75, dt);
      this.y = this.heave.value;
      this.vy = this.heave.velocity;
    } else {
      this.vy = damp(this.vy, clamp((goalY - this.y) * 0.45, -4, target.climb), this.y < 0 ? 1.5 : 0.9, dt);
      this.y += this.vy * dt;
    }
    this.keepOffShallows();
    this.pitch = damp(this.pitch, Math.atan2(this.vy, Math.max(this.speed, 4)) * 0.85, 1.6, dt);
    this.roll = damp(this.roll, clamp(this.yawRate * this.speed * 0.09, -0.5, 0.5), 1.2, dt);
  }

  /** Water too shallow for the body pushes it downhill, never up onto the beach. */
  private keepOffShallows(): void {
    if (this.y > 2) return;
    const g = this.realm.ground;
    const limit = Math.min(this.y, RAY_CRUISE_Y) - KEEL;
    const excess = g(this.x, this.z) - limit;
    if (excess > 0) {
      const gx = (g(this.x + 2, this.z) - g(this.x - 2, this.z)) / 4;
      const gz = (g(this.x, this.z + 2) - g(this.x, this.z - 2)) / 4;
      const slope = Math.max(Math.hypot(gx, gz), 1e-3);
      const push = Math.min((0.06 * excess) / Math.max(slope, 0.1), 0.6);
      this.nudge((-gx / slope) * push, (-gz / slope) * push);
    }
    this.y = Math.max(this.y, g(this.x, this.z) + KEEL);
  }

  /** Where it wants to be: beside the craft on the crossing, round the gate, or circling in the sky. */
  private goal(s: RaySense, emit: (e: RayEvent) => void): { speed: number; y: number; climb: number } {
    if (s.gate !== 'sealed') {
      if (!this.launched) {
        this.launched = true;
        emit({ kind: 'call', at: { x: this.x, y: this.y, z: this.z } });
      }
      this.circle(this.sky.x, this.sky.z, SKY.radius);
      return { speed: SKY.speed, y: SKY.altitude + 10 * Math.sin(s.time * 0.13), climb: SKY.climb };
    }
    if (s.relays.every((r) => r.phase !== 'dormant')) {
      const { x, z } = this.realm.gate.at;
      this.circle(x, z, GATE_CIRCLE.radius);
      const far = Math.hypot(this.x - x, this.z - z) - GATE_CIRCLE.radius;
      return { speed: GATE_CIRCLE.speed + clamp((far - 40) * 0.1, 0, 12), y: this.cruiseDepth(s.time), climb: 3 };
    }
    return this.escort(s, emit);
  }

  private circle(cx: number, cz: number, radius: number): void {
    const angle = Math.atan2(this.z - cz, this.x - cx) + 0.42;
    this.aim.x = cx + Math.cos(angle) * radius;
    this.aim.z = cz + Math.sin(angle) * radius;
  }

  /** Back plates at the surface, with a slow dive now and then. */
  private cruiseDepth(time: number): number {
    return RAY_CRUISE_Y - 6 * smoothstep(0.55, 0.95, Math.sin(time * ((2 * Math.PI) / 37) + 1));
  }

  private escort(s: RaySense, emit: (e: RayEvent) => void): { speed: number; y: number; climb: number } {
    const path = this.crossing;
    const c = s.craft;
    const onCraft = project(path, c.x, c.z, this.onCraft);
    const onRay = project(path, this.x, this.z, this.onRay);
    const near = 1 - smoothstep(ESCORT.near, ESCORT.far, onCraft.distance);
    let i = 0;
    while (i + 2 < path.points.length && path.at[i + 1]! < onCraft.s) i++;
    const a = path.points[i]!;
    const b = path.points[i + 1]!;
    const pace = (c.vx * (b.x - a.x) + c.vz * (b.z - a.z)) / (path.at[i + 1]! - path.at[i]!);
    // Under way it alternates between swimming beside the craft and leading it; for a craft at rest it waits ahead.
    const cycle = smoothstep(-0.35, 0.35, Math.sin((s.time * 2 * Math.PI) / ESCORT.cycle));
    const ahead = Math.max(cycle, 1 - smoothstep(4, 12, pace));
    const patrol = path.length * (0.5 - 0.5 * Math.cos((s.time * 2 * Math.PI * 9) / (2 * path.length)));
    const lead = clamp(onCraft.s + lerp(ESCORT.abreast, ESCORT.lead, ahead), 0, path.length) - onCraft.s;
    const sTarget = lerp(patrol, onCraft.s + lead, near);
    // Wherever the lead runs out at the stream's ends, stand off to the side instead.
    const offset = Math.max(lerp(ESCORT.side, 34, ahead), Math.sqrt(Math.max(0, ESCORT.side ** 2 - lead * lead)));

    const gap = sTarget - onRay.s;
    // Overshot, it turns back to a craft at rest; ahead of a craft under way it idles and lets it come up.
    if (this.direction > 0 && gap < (pace > 8 ? -150 : -120)) this.direction = -1;
    else if (this.direction < 0 && gap > -20) this.direction = 1;
    // Keep to this side of the craft while there is room, else the other side, further out if need be.
    // Fast, it aims further along so it leans into bends early.
    const along = onRay.s + this.direction * Math.max(50, 1.3 * this.speed);
    for (const k of SIDES) {
      pointAt(path, along, near * clamp(onCraft.lateral + this.side * offset * k, -110, 110), this.aim);
      if (this.roomy(this.aim)) {
        if (k < 0) this.side = -this.side;
        break;
      }
    }
    // It keeps the craft's pace however the stream speeds it; far behind, it runs deep and fast to come up beside it again.
    const behind = smoothstep(100, 250, gap * this.direction);
    const speed = Math.min(near * pace * this.direction + clamp(0.25 * gap * this.direction, -15, 40) + 9 * (1 - near), Math.max(ESCORT.top, pace + lerp(ESCORT.past, ESCORT.surge, behind)));

    if (!this.met && Math.hypot(c.x - this.x, c.z - this.z) < 130) {
      this.met = true;
      emit({ kind: 'call', at: { x: this.x, y: this.y, z: this.z } });
    }
    return { speed, y: lerp(this.cruiseDepth(s.time), -9, behind), climb: 3 };
  }

  /** Turn bias away from shallows, stone and the craft, from probes ahead and to either side. */
  private avoid(craft: Vec3, ahead: number): number {
    const left = this.danger(this.yaw + 0.6);
    const right = this.danger(this.yaw - 0.6);
    let bias = (right - left) * 1.4 + ahead * (right > left ? 1.6 : -1.6);
    // Already close to stone: turn to face away from it.
    const close = 1 - smoothstep(STONE_HARD, STONE_CLEAR + 8, this.stone(this.x, this.z));
    if (close > 0) bias += close * 2 * Math.sign(wrapAngle(heading(this.hit.nx, this.hit.nz) - this.yaw));
    // The craft in the way: pass it on the side the aim lies.
    const d = Math.hypot(craft.x - this.x, craft.z - this.z);
    const toCraft = wrapAngle(heading(craft.x - this.x, craft.z - this.z) - this.yaw);
    if (d < 60 && Math.abs(toCraft) < 1.37) {
      const toAim = wrapAngle(heading(this.aim.x - this.x, this.aim.z - this.z) - this.yaw);
      bias += (1 - smoothstep(35, 60, d)) * (toAim > toCraft ? 0.9 : -0.9);
    }
    return bias;
  }

  /** 0..1, how bad it would be to swim on along `yaw`. */
  private danger(yaw: number): number {
    const swimming = this.y < 4;
    const need = swimming ? KEEL + 1.5 : 30;
    // In water what matters is whether it could swim on at cruising depth, not how deep it is now.
    const level = swimming ? RAY_CRUISE_Y : this.y;
    let worst = 0;
    for (let k = 1; k <= 2; k++) {
      // Looks further ahead the faster it goes: about a second, then two.
      const reach = Math.max(32, this.speed) * k;
      const px = this.x - Math.sin(yaw) * reach;
      const pz = this.z - Math.cos(yaw) * reach;
      const ground = 1 - smoothstep(need, need + 6, level - this.realm.ground(px, pz));
      const stone = 1 - smoothstep(STONE_CLEAR, STONE_CLEAR + 14, this.stone(px, pz));
      worst = Math.max(worst, Math.max(ground, stone) * (k === 1 ? 1 : 0.7));
    }
    return worst;
  }

  /** Yields sideways, gently from 50 m and firmly at 30 m: the craft never moves the ray up or down. */
  private keepAway(craft: Vec3, dt: number): void {
    const dx = this.x - craft.x;
    const dy = this.y - craft.y;
    const dz = this.z - craft.z;
    const d = Math.hypot(dx, dy, dz);
    if (d >= YIELD) return;
    const flat = Math.max(Math.hypot(dx, dz), 1e-3);
    const ease = (1 - smoothstep(RAY_KEEP_AWAY, YIELD, d)) ** 2 * 20 * dt;
    const hard = d < RAY_KEEP_AWAY ? Math.sqrt(RAY_KEEP_AWAY * RAY_KEEP_AWAY - dy * dy) - flat : 0;
    this.nudge((dx / flat) * Math.max(ease, hard), (dz / flat) * Math.max(ease, hard));
  }

  /** Pushes out along the gradient of the stone's distance field, which stays steady even between two pillars. */
  private keepOffStone(): void {
    const d = this.stone(this.x, this.z);
    if (d >= STONE_HARD) return;
    const gx = this.stone(this.x + 1, this.z) - this.stone(this.x - 1, this.z);
    const gz = this.stone(this.x, this.z + 1) - this.stone(this.x, this.z - 1);
    const g = Math.hypot(gx, gz);
    if (g < 0.2) return;
    this.nudge((gx / g) * (STONE_HARD - d), (gz / g) * (STONE_HARD - d));
  }

  private stone(x: number, z: number): number {
    return this.solids.nearest(x, this.y, z, STONE_CLEAR + 14, this.hit).distance;
  }

  private nudge(x: number, z: number): void {
    this.x += x;
    this.z += z;
    if (this.mode === 'waking') {
      this.shove.x += x;
      this.shove.z += z;
    }
  }

  private flap(dt: number): void {
    const air = this.y > 1;
    const scripted = this.mode === 'waking';
    const [period, depth] =
      this.mode === 'dormant' ? [11, 0.04] : scripted && this.y < 0 ? [3.4, 0.95] : air ? [this.launched ? 4.2 : 4.8, this.launched ? 0.8 : 1] : [lerp(4.6, 3.8, this.effort), lerp(0.5, 0.95, this.effort)];
    this.period = damp(this.period, period, 0.8, dt);
    this.stroke = damp(this.stroke, depth, 0.7, dt);
    this.beat += ((2 * Math.PI) / this.period) * dt;
  }

  /** The centre crossing the surface is a breach going up and a splash coming down. */
  private surface(wasY: number, emit: (e: RayEvent) => void): void {
    if ((wasY < 0) === (this.y < 0) || this.mode === 'dormant') return;
    const at = { x: this.x, y: 0, z: this.z };
    const speed = Math.hypot(this.vx, this.vy, this.vz);
    emit(this.y >= 0 ? { kind: 'breach', at, speed } : { kind: 'splash', at, speed });
  }
}
