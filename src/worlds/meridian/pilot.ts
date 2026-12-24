import { earAt } from '../../sim/signal/reach';
import { apply, clamp, norm, POSE0, qRot, sub, v3, wrap, type Vec3 } from '../../sim/world/space';
import type { Hands } from '../../sim/world/voyager';
import { bayPoint, RIBS, ROUTE_RIB } from './bay';
import { TILTED } from './guide';
import { overPool } from './house';
import { EYE_AT, lakeOf, LANDING_LAKE, LEAP, overLake, PINION_EYE, RAINS_UP, SEAT_AT } from './plan';
import type { MeridianState, MeridianWorld } from './world';

/**
 * A player who knows the way: it reads only what a player could see and gives only hands. It plays World I from the
 * first second to the departure, for the test that proves the world can be finished and for the film.
 */

type Phase = { name: string; run: (p: Pilot) => Hands | 'next' };

const idle = (): Hands => ({ steer: 0, throttle: 0, leap: false, signal: false });

export class Pilot {
  phase = 0;
  since = 0;
  log: { phase: string; at: number }[] = [];
  private leapWas = false;
  memo: Record<string, number> = {};
  state!: MeridianState;

  constructor(readonly world: MeridianWorld) {}

  /** Starts at a named phase, for a play restored from a save. */
  jump(name: string): void {
    const i = PHASES.findIndex((p) => p.name === name);
    if (i < 0) throw new Error(`no phase ${name}`);
    this.phase = i;
    this.since = 0;
  }

  get name(): string {
    return PHASES[this.phase]?.name ?? 'done';
  }

  hands(state: MeridianState, dt: number): Hands {
    this.state = state;
    const phase = PHASES[this.phase];
    if (!phase) return idle();
    if (this.since === 0) this.log.push({ phase: phase.name, at: state.time });
    this.since += dt;
    const out = phase.run(this);
    if (out === 'next') {
      this.phase++;
      this.since = 0;
      this.memo = {};
      return idle();
    }
    this.leapWas = out.leap;
    return out;
  }

  // What a player would do with their hands.
  ring = (local: Vec3): Vec3 => apply(this.state.poses.get('ring') ?? POSE0, local);
  on = (part: string, local: Vec3): Vec3 => apply(this.state.poses.get(part) ?? POSE0, local);
  get v() {
    return this.state.voyager;
  }
  flat(target: Vec3): number {
    return Math.hypot(target.x - this.v.at.x, target.z - this.v.at.z);
  }
  steerTo(target: Vec3, throttle = 1, extra: Partial<Hands> = {}): Hands {
    const want = Math.atan2(-(target.x - this.v.at.x), -(target.z - this.v.at.z));
    const off = wrap(want - this.v.yaw);
    return { steer: clamp(-off * 2, -1, 1), throttle: Math.abs(off) > 1.2 ? Math.min(throttle, 0.3) : throttle, leap: false, signal: false, ...extra };
  }
  facing(target: Vec3): number {
    const want = Math.atan2(-(target.x - this.v.at.x), -(target.z - this.v.at.z));
    return Math.abs(wrap(want - this.v.yaw));
  }
  /** A leap is a press: down for one step, then up. */
  press(): boolean {
    return !this.leapWas;
  }
  once(key: string): boolean {
    if (this.memo[key]) return false;
    this.memo[key] = 1;
    return true;
  }
  aimAt(target: Vec3): Vec3 {
    return norm(sub(target, this.v.at));
  }
  ear(id: string): Vec3 {
    const ear = this.world.plan.ears.find((e) => e.id === id)!;
    return earAt(this.state, ear);
  }
  /** Walks a list of points, on a surface, slowly. */
  walk(points: Vec3[], key: string, throttle = 0.5, radius = 5): Hands | 'next' {
    const i = this.memo[key] ?? 0;
    const target = points[i];
    if (!target) return 'next';
    if (this.flat(target) < radius) {
      this.memo[key] = i + 1;
      return this.walk(points, key, throttle, radius);
    }
    return this.steerTo(target, throttle);
  }
}

const RIB_U = RIBS[ROUTE_RIB]!;
/** Off the landing on the water, square to the route's rib, with room to come up to speed. */
const OFF_LANDING = bayPoint(RIB_U, 110, 1.5);
const RIB_FOOT = bayPoint(RIB_U, 0, 1.5);
/** By the shard in its shoe, and by the drive's ear. */
const RAMP_SIDE = v3(306, 1.5, -478);
const DRIVE_WATER = v3(372, 1.5, -390);
const slow = (p: Pilot, under = 2) => Math.hypot(p.v.vel.x, p.v.vel.z) < under;
const still = (x: number) => overLake(LANDING_LAKE, x, 7);

/** Up the thread of rain onto the lake in `row`: to its foot, then up it, and off onto the water. */
const upTheRain = (row: number): Phase => ({
  name: `up the rain ${row}`,
  run: (p) => {
    const x = RAINS_UP.get(row)!;
    const foot = p.ring(overLake(lakeOf(row - 32, x), x, 5));
    const up = p.ring(overLake(lakeOf(row, x), x, -4));
    if (p.v.at.y > up.y - 3 && !p.v.run && p.v.touch.medium === 'structure') return 'next';
    if (p.v.run?.line === `rain-${row}`) return { ...idle(), throttle: 1 };
    // Come at it square, from the south.
    const stand = v3(foot.x, foot.y, foot.z + 9);
    if (Math.abs(p.v.at.x - x) < 6) p.once('square');
    return p.steerTo(p.memo.square ? up : stand, 0.5);
  },
});

const PHASES: Phase[] = [
  // It wakes flying; the wind has it, and the player leans into the light.
  { name: 'the way in', run: (p) => (p.v.mode === 'skim' && p.v.touch.medium === 'water' ? 'next' : { ...idle(), throttle: 1 }) },
  {
    name: 'tap the water',
    run: (p) => {
      if (p.since < 0.8) return { ...idle(), throttle: 0.4 };
      return p.since < 0.9 ? { ...idle(), signal: true } : 'next';
    },
  },
  { name: 'to the shoe', run: (p) => (p.flat(RAMP_SIDE) < 34 ? 'next' : p.steerTo(RAMP_SIDE, 0.8)) },
  {
    name: 'tilt the shard',
    run: (p) => {
      if ((p.state.angles.get('ramp') ?? 0) >= TILTED) return p.since > 0.2 ? 'next' : idle();
      return { ...idle(), signal: true, aim: p.aimAt(p.ear('ramp')) };
    },
  },
  { name: 'to the drive', run: (p) => (p.flat(DRIVE_WATER) < 18 ? 'next' : p.steerTo(DRIVE_WATER, 0.9)) },
  {
    name: 'hold the drive',
    run: (p) => {
      if (p.state.story.beats.has('drive-broke') || p.since > 15) return 'next';
      return { ...idle(), signal: true, aim: p.aimAt(PINION_EYE) };
    },
  },
  {
    name: 'the swell',
    run: (p) => {
      const off = p.flat(RIB_FOOT);
      if (p.v.run || (p.state.swells.length === 0 && p.since > 14)) return 'next';
      // Turned to the bay while it comes; then it only stands on it, and leans to the rib at the end.
      if (p.v.vel.x > 20 && off > 260) return { ...idle(), throttle: 1 };
      return off > 260 ? { ...p.steerTo(v3(520, 0, -330), 0), throttle: 0 } : p.steerTo(RIB_FOOT, 1);
    },
  },
  // Set down before it, it goes straight on; else out over the water, to come at the rib square.
  { name: 'back to the landing', run: (p) => (p.v.run || (p.memo.back === undefined && p.flat(RIB_FOOT) > 40 && p.facing(RIB_FOOT) < 0.6) ? 'next' : p.walk([OFF_LANDING], 'back', 0.9, 14)) },
  { name: 'face the rib', run: (p) => (p.v.run || p.facing(RIB_FOOT) < 0.04 ? 'next' : p.steerTo(RIB_FOOT, 0.1)) },
  {
    name: 'up the rib',
    run: (p) => {
      const v = p.v;
      if (p.state.inside.has('wound') && !v.run && v.since > 0.3 && slow(p, 3)) return 'next';
      if (v.run) return { ...idle(), throttle: 1 };
      // Set down on the still water: it lets itself come to rest.
      if (p.state.inside.has('wound')) return { ...idle(), throttle: slow(p, 1) ? 0 : -1 };
      if (v.at.y > 20) return idle();
      if (p.since > 60) return 'next';
      return p.steerTo(RIB_FOOT, 1);
    },
  },
  { name: 'the still water', run: (p) => (p.since > 9 ? 'next' : idle()) },
  { name: 'face the street', run: (p) => (p.facing(p.ring(still(1290))) < 0.04 ? 'next' : p.steerTo(p.ring(still(1290)), 0.05)) },
  {
    name: 'the street',
    run: (p) => {
      if (p.v.at.x < 900 && !p.v.run && slow(p, 3)) return 'next';
      return p.v.at.x < 900 && !p.v.run ? { ...idle(), throttle: -1 } : { ...idle(), throttle: 1 };
    },
  },
  upTheRain(562),
  upTheRain(594),
  { name: 'to the curb', run: (p) => {
    const at = p.ring(overLake(lakeOf(LEAP.row, LEAP.x0), LEAP.x0 + 6, -8));
    return p.v.run?.line === 'm900' ? 'next' : p.flat(at) < 6 ? 'next' : p.steerTo(at, 0.45);
  } },
  { name: 'face the wind', run: (p) => {
    const at = p.ring(overLake(lakeOf(LEAP.row, LEAP.x1), LEAP.x1 - 8, -9));
    return p.v.run?.line === 'm900' || p.facing(at) < 0.05 ? 'next' : p.steerTo(at, 0.1);
  } },
  { name: 'the leap', run: (p) => (p.v.run?.line === 'm900' && p.v.at.y > 400 ? 'next' : p.since > 30 ? 'next' : { ...idle(), throttle: 1 }) },
  {
    name: 'up the mullion',
    run: (p) => {
      const v = p.v;
      if (v.run?.line === 'rim' || p.since > 60) return 'next';
      const up = qRot((p.state.poses.get('ring') ?? POSE0).q, v3(0, 1, 0));
      const holding = v.run?.line === 'm900' && v.at.y > 560;
      return { ...idle(), throttle: 1, signal: holding, ...(holding ? { aim: up } : {}) };
    },
  },
  { name: 'the rim', run: (p) => (p.v.run ? { ...idle(), throttle: 1 } : p.v.since > 0.5 ? 'next' : idle()) },
  // In over the still water, and from it straight up to the seat.
  { name: 'into the house', run: (p) => p.walk([p.on('governor', overPool(2, -9))], 'pool', 0.4, 3) },
  {
    name: 'up to the seat',
    run: (p) => {
      if (p.v.mode === 'seat' || p.since > 40) return 'next';
      return p.v.run?.line === 'to-the-seat' ? { ...idle(), throttle: 1 } : p.steerTo(p.on('governor', SEAT_AT), 1);
    },
  },
  {
    name: 'the restart',
    run: (p) => {
      if (p.state.ears.get('governor')?.latched) return p.state.story.beats.has('risen') && p.since > 0.2 ? 'next' : idle();
      return { ...idle(), signal: true, aim: p.aimAt(p.on('governor', EYE_AT)) };
    },
  },
  {
    name: 'the last call',
    run: (p) => (p.state.scene.sent !== undefined ? 'next' : p.since < 2.5 ? idle() : { ...idle(), signal: true, aim: p.aimAt(p.on('governor', EYE_AT)) }),
  },
  { name: 'depart', run: (p) => (p.state.story.beats.has('departed') ? 'next' : p.since < 18 ? idle() : { ...idle(), leap: p.press() }) },
];
