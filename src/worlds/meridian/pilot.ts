import { earAt } from '../../sim/signal/reach';
import { apply, clamp, DEG, norm, POSE0, qRot, sub, v3, wrap, type Vec3 } from '../../sim/world/space';
import type { Hands } from '../../sim/world/voyager';
import { bayPoint, RIBS, ROUTE_RIB } from './bay';
import { overPool } from './house';
import { EYE_AT, KEY, PINION_EYE, SEAT_AT, SET_ANGLE, stationTop, STATION } from './plan';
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
  private memo: Record<string, number> = {};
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

const SHARDS_WAIT = v3(600, 1.5, -700);
const RAMP_SIDE = v3(585, 1.5, -470);
const DRIVE_WATER = v3(1600, 1.5, -300);
const RIB_U = RIBS[ROUTE_RIB]!;
/** Off the landing on the water, square to the route's rib, with room to come up to speed. */
const OFF_LANDING = bayPoint(RIB_U, 110, 1.5);
const RIB_FOOT = bayPoint(RIB_U, 0, 1.5);
const KEY_ID = `slat-${KEY.row}-c900`;

const PHASES: Phase[] = [
  { name: 'fall', run: (p) => (p.v.mode === 'seed' ? idle() : 'next') },
  {
    name: 'glide in',
    run: (p) => {
      const v = p.v;
      if (v.mode === 'skim' && v.touch.medium === 'water') return 'next';
      const d = p.flat(SHARDS_WAIT);
      // Too high for the distance left: fold and drop; low enough: spread and glide.
      const tooHigh = v.at.y > 50 && v.at.y > d / 7 + 30;
      const folded = v.mode === 'fold';
      const leap = (tooHigh !== folded || (folded && v.at.y < 80)) && p.press() && (v.mode === 'lift' || v.mode === 'fold');
      return p.steerTo(SHARDS_WAIT, 1, { leap });
    },
  },
  {
    name: 'tap the water',
    run: (p) => {
      if (p.since < 1.5) return p.steerTo(SHARDS_WAIT, 0);
      if (p.since < 1.6) return { ...idle(), signal: true };
      return p.since > 5 ? 'next' : idle();
    },
  },
  { name: 'to the shoe', run: (p) => (p.flat(RAMP_SIDE) < 12 ? (Math.hypot(p.v.vel.x, p.v.vel.z) < 2 ? 'next' : idle()) : p.steerTo(RAMP_SIDE, 0.7)) },
  {
    name: 'tilt the shard',
    run: (p) => {
      const angle = p.state.angles.get('ramp') ?? 0;
      if (angle >= 30 * DEG) return p.since > 0.2 ? 'next' : idle();
      return { ...idle(), signal: true, aim: p.aimAt(p.ear('ramp')) };
    },
  },
  // Into the bay, onto the landing among the people, then out past the lit lamps to the drive on the horn.
  { name: 'to the harbour', run: (p) => p.walk([v3(900, 0, -430), v3(1200, 0, -330), bayPoint(RIB_U + 40, 40, 0), bayPoint(RIB_U - 10, 30, 0)], 'harbour', 0.8, 8) },
  { name: 'to the drive', run: (p) => p.walk([bayPoint(RIB_U + 40, 90, 0), v3(1440, 0, -330), v3(1500, 0, -300), DRIVE_WATER], 'drive', 0.9, 8) },
  {
    name: 'hold the drive',
    run: (p) => {
      if (p.state.story.beats.has('drive-broke')) return p.since > 14 ? 'next' : idle();
      if (p.since > 15) return 'next';
      return { ...idle(), signal: true, aim: p.aimAt(PINION_EYE) };
    },
  },
  { name: 'back to the landing', run: (p) => p.walk([v3(1500, 0, -330), OFF_LANDING], 'back', 0.9, 8) },
  { name: 'face the rib', run: (p) => (p.facing(RIB_FOOT) < 0.04 ? 'next' : p.steerTo(RIB_FOOT, 0.1)) },
  {
    name: 'up the rib',
    run: (p) => {
      const v = p.v;
      if (p.state.inside.has('wound') && !v.run && v.since > 0.5 && Math.hypot(v.vel.x, v.vel.z) < 3) return 'next';
      if (v.run) return { ...idle(), throttle: 1 };
      // Stepped off onto the station: brake to a stop.
      if (p.state.inside.has('wound')) return { ...idle(), throttle: Math.hypot(v.vel.x, v.vel.z) > 1 ? -1 : 0 };
      if (v.at.y > 20) return idle();
      if (p.since > 60) return 'next';
      return p.steerTo(RIB_FOOT, 1);
    },
  },
  { name: 'to the west end', run: (p) => (p.flat(p.ring(stationTop(STATION.x0 + 14))) < 4 ? 'next' : p.steerTo(p.ring(stationTop(STATION.x0 + 14)), 0.35)) },
  {
    name: 'set the key blade',
    run: (p) => {
      const angle = (((p.state.angles.get(KEY_ID) ?? 0) % Math.PI) + Math.PI) % Math.PI;
      if (Math.abs(angle - SET_ANGLE) < 6 * DEG) return p.since > 0.3 ? 'next' : idle();
      return { ...idle(), signal: true, aim: p.aimAt(p.ear(`${KEY_ID}-e`)) };
    },
  },
  { name: 'to the east end', run: (p) => (p.flat(p.ring(stationTop(STATION.x1 - 6))) < 4 ? 'next' : p.steerTo(p.ring(stationTop(STATION.x1 - 6)), 0.4)) },
  { name: 'face west', run: (p) => (p.facing(p.ring(stationTop(STATION.x0))) < 0.04 ? 'next' : p.steerTo(p.ring(stationTop(STATION.x0)), 0.05)) },
  {
    name: 'the kick',
    run: (p) => {
      const v = p.v;
      if (v.run?.line === 'm900') return 'next';
      if (p.since > 30) return 'next';
      return { ...idle(), throttle: 1 };
    },
  },
  {
    name: 'up the mullion',
    run: (p) => {
      const v = p.v;
      if (v.run?.line === 'rim') return 'next';
      if (p.since > 60) return 'next';
      const up = qRot((p.state.poses.get('ring') ?? POSE0).q, v3(0, 1, 0));
      // Past the key blade's reach (its shoes answer from 120 m), so only the jam far above hears the signal.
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
      if (p.state.ears.get('governor')?.latched) return p.since > 0.2 && p.state.said.has('view-back') ? 'next' : idle();
      return { ...idle(), signal: true, aim: p.aimAt(p.on('governor', EYE_AT)) };
    },
  },
  { name: 'depart', run: (p) => (p.state.story.beats.has('departed') ? 'next' : p.since < 42 ? idle() : { ...idle(), leap: p.press() }) },
];
