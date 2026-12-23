import { earAt } from '../../sim/signal/reach';
import { apply, clamp, DEG, norm, POSE0, qRot, sub, v3, wrap, type Vec3 } from '../../sim/world/space';
import type { Hands } from '../../sim/world/voyager';
import { BAY_ROWS, EYE_AT, PINION_EYE, SEAT_AT, STAIR } from './plan';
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

const SHARDS_WAIT = v3(260, 1.5, -360);
const RAMP_SIDE = v3(290, 1.5, -300);
const LAUNCH = v3(330 + 14 * Math.cos(20 * DEG), 0, -262 - 14 * Math.sin(20 * DEG));
/** The ramp rises toward the east-south-east. */
const LAUNCH_DIR = v3(Math.cos(20 * DEG), 0, Math.sin(20 * DEG));
const RAMP_START = v3(LAUNCH.x - LAUNCH_DIR.x * 140, 1.5, LAUNCH.z - LAUNCH_DIR.z * 140);
const DRIVE_WATER = v3(1728, 1.5, -150);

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
  // Out along the north face of the cradle to its horn, where the drive turns under the water.
  { name: 'to the drive', run: (p) => p.walk([v3(520, 0, -300), v3(1430, 0, -262), v3(1430, 0, -150), v3(1560, 0, -246), v3(1745, 0, -268), DRIVE_WATER], 'drive', 0.9, 8) },
  {
    name: 'hold the drive',
    run: (p) => {
      if (p.state.story.beats.has('drive-broke')) return p.since > 14 ? 'next' : idle();
      if (p.since > 15) return 'next';
      return { ...idle(), signal: true, aim: p.aimAt(PINION_EYE) };
    },
  },
  { name: 'back to the shards', run: (p) => p.walk([v3(1745, 0, -268), v3(700, 0, -280), RAMP_SIDE], 'back', 0.9, 10) },
  { name: 'line up', run: (p) => (p.flat(RAMP_START) < 10 ? 'next' : p.steerTo(RAMP_START, 0.8)) },
  {
    name: 'face the ramp',
    run: (p) => (p.facing(LAUNCH) < 0.06 ? 'next' : { ...p.steerTo(LAUNCH, 0.15) }),
  },
  {
    name: 'ramp and lip',
    run: (p) => {
      const v = p.v;
      if (v.run?.line === 'lip') return 'next';
      if (p.since > 30) return 'next';
      if (v.mode === 'skim' && p.since < 12) return p.steerTo(add(LAUNCH, scaleV(LAUNCH_DIR, 200)), 1);
      // In the air: down onto the lip, along it.
      const target = v3(Math.max(v.at.x + 60, 520), 4, -219);
      const leap = v.mode === 'lift' && v.at.y > 12 && p.press() ? false : v.mode === 'fold' && v.at.y < 9 && p.press();
      return p.steerTo(target, 1, { leap });
    },
  },
  {
    name: 'the climb',
    run: (p) => {
      const v = p.v;
      if (p.state.inside.has('wound') && !v.run && v.since > 1 && Math.hypot(v.vel.x, v.vel.z) < 3) return 'next';
      if (v.run) return { ...idle(), throttle: 1 };
      // Stepped off onto the station: brake to a stop.
      if (p.state.inside.has('wound')) return { ...idle(), throttle: Math.hypot(v.vel.x, v.vel.z) > 1 ? -1 : 0 };
      if (v.at.y > 20) return idle();
      if (p.since > 90) return 'next';
      return p.steerTo(v3(v.at.x + 200, 0, -229), 1);
    },
  },
  ...BAY_ROWS.map(
    (row, i): Phase => ({
      name: `set row ${row}`,
      run: (p) => {
        const id = p.world.plan.slats.find((s) => s.row === row && s.x0 > 1200)!.id;
        const angle = (((p.state.angles.get(id) ?? 0) % Math.PI) + Math.PI) % Math.PI;
        const want = STAIR[i]!;
        if (Math.abs(angle - want) < 6 * DEG) return p.since > 0.3 ? 'next' : idle();
        return { ...idle(), signal: true, aim: p.aimAt(p.ear(`${id}-e`)) };
      },
    }),
  ),
  { name: 'to the kicker', run: (p) => (p.flat(p.ring(v3(1330, 701.5, 46))) < 4 ? 'next' : p.steerTo(p.ring(v3(1330, 701.5, 46)), 0.4)) },
  { name: 'face north', run: (p) => (p.facing(p.ring(v3(1330, 701.5, 0))) < 0.05 ? 'next' : p.steerTo(p.ring(v3(1330, 701.5, 0)), 0.05)) },
  {
    name: 'the ladder',
    run: (p) => {
      const v = p.v;
      if (v.run) return { ...idle(), throttle: 1 };
      if (p.since > 20) return 'next';
      return p.since > 3 && v.mode === 'lift' ? 'next' : { ...idle(), throttle: 1 };
    },
  },
  {
    name: 'glide to the mullion',
    run: (p) => {
      const v = p.v;
      if (v.run?.line === 'm900') return 'next';
      if (p.since > 60) return 'next';
      // North of the hanging mullion and the open blades, then in to the groove.
      const lane = p.ring(v3(Math.max(900, v.at.x - 80), v.at.y, v.at.x > 960 ? -14 : -6.2));
      return p.steerTo(lane, 1);
    },
  },
  {
    name: 'up the mullion',
    run: (p) => {
      const v = p.v;
      if (v.run?.line === 'rim') return 'next';
      if (p.since > 60) return 'next';
      const up = qRot((p.state.poses.get('ring') ?? POSE0).q, v3(0, 1, 0));
      const holding = v.run?.line === 'm900';
      return { ...idle(), throttle: 1, signal: holding, ...(holding ? { aim: up } : {}) };
    },
  },
  { name: 'the inner rim', run: (p) => (p.v.run ? idle() : p.v.since > 0.5 ? 'next' : idle()) },
  {
    name: 'into the house',
    run: (p) => {
      if (p.v.mode === 'seat') return 'next';
      return p.walk([p.ring(v3(64, 2001.5, 0)), p.ring(v3(30, 2001.5, 0)), p.ring(v3(SEAT_AT.x, SEAT_AT.y, SEAT_AT.z))], 'house', 0.35, 4);
    },
  },
  {
    name: 'the restart',
    run: (p) => {
      if (p.state.ears.get('governor')?.latched) return p.since > 0.2 && p.state.said.has('view-back') ? 'next' : idle();
      return { ...idle(), signal: true, aim: p.aimAt(p.on('governor', EYE_AT)) };
    },
  },
  { name: 'depart', run: (p) => (p.state.story.beats.has('departed') ? 'next' : { ...idle(), leap: p.press() }) },
];

function add(a: Vec3, b: Vec3): Vec3 {
  return v3(a.x + b.x, a.y + b.y, a.z + b.z);
}
function scaleV(a: Vec3, s: number): Vec3 {
  return v3(a.x * s, a.y * s, a.z * s);
}
