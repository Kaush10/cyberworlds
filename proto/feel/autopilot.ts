import { wrapAngle, type Vec3 } from '../../src/sim/math';
import { handsAtRest, speedOf, type Hands } from '../../src/sim/voyager';
import { CHANNEL, SHAFT } from './course';
import type { FeelRun } from './run';

/**
 * A scripted player for the filmed runs, on keyboard hands: skims the open water with one leap and a pulse, through
 * the gap past the fallen block, runs the channel holding a carrier, lifts up the shaft of light, out over the top,
 * runs the cable, jumps off and folds into the deep water by the mooring, skims home and is left alone.
 */

export type Stage = 'open' | 'gap' | 'channel' | 'shaft' | 'top' | 'cable' | 'drop' | 'home' | 'rest';

export const FILM_START = { x: 0, z: 250, yaw: 0 };

const OPEN = [{ x: 4, z: 220 }, { x: 12, z: 160 }, { x: 16, z: 110 }];
const GAP = [{ x: 17, z: 70 }, { x: 15, z: 30 }, { x: 12, z: -10 }, { x: 24, z: -38 }, { x: 60, z: -40 }];

export class Autopilot {
  stage: Stage = 'open';
  private leg = 0;
  private steer = 0;
  private since = 0;
  private start = Number.NaN;
  readonly hands: Hands = handsAtRest();

  restart(): void {
    this.stage = 'open';
    this.leg = 0;
    this.steer = 0;
    this.since = 0;
    this.start = Number.NaN;
  }

  private to(stage: Stage): void {
    this.stage = stage;
    this.leg = 0;
    this.since = 0;
    this.start = Number.NaN;
  }

  /** Keys toward a point, with a little hysteresis: press past 3 degrees off, let go inside 1. */
  private aim(run: FeelRun, at: { x: number; z: number }, lag = 0.18): void {
    const v = run.voyager;
    const off = wrapAngle(Math.atan2(v.x - at.x, v.z - at.z) - v.yaw - v.yawRate * lag);
    this.steer = off > 0.05 ? -1 : off < -0.05 ? 1 : Math.abs(off) < 0.018 ? 0 : this.steer;
    this.hands.steer = Math.abs(off) < 0.12 ? this.steer * Math.min(1, Math.abs(off) / 0.12 + 0.35) : this.steer;
  }

  private follow(run: FeelRun, line: { x: number; z: number }[], reach: number): boolean {
    const v = run.voyager;
    while (this.leg < line.length - 1 && Math.hypot(line[this.leg]!.x - v.x, line[this.leg]!.z - v.z) < reach) this.leg++;
    this.aim(run, line[this.leg]!);
    return this.leg === line.length - 1 && Math.hypot(line[this.leg]!.x - v.x, line[this.leg]!.z - v.z) < reach;
  }

  read(run: FeelRun): Hands {
    const v = run.voyager;
    const h = this.hands;
    if (Number.isNaN(this.start)) this.start = run.time;
    this.since = run.time - this.start;
    const speed = speedOf(v);
    const toShaft = Math.hypot(v.x - SHAFT.x, v.z - SHAFT.z);
    h.leap = false;
    h.signal = false;
    switch (this.stage) {
      case 'open': {
        // Skim, with one leap and glide over the open water, and a pulse sent through it.
        h.throttle = 1;
        h.leap = v.z < 226 && v.z > 223;
        h.signal = v.z < 270 && v.z > 268;
        if (this.follow(run, OPEN, 10 + speed * 0.4)) this.to('gap');
        break;
      }
      case 'gap': {
        h.throttle = 1;
        if (this.follow(run, GAP, 8 + speed * 0.35) || v.x > 45) this.to('channel');
        break;
      }
      case 'channel': {
        // The run takes it at the portal and holds its own speed; the hands steer, and hold the carrier for a while.
        h.throttle = 1;
        h.signal = v.mode === 'run' && v.x > 200 && v.x < 520;
        const ahead = aheadOn(CHANNEL.points, v.x, v.z, 30 + speed * 1.1);
        const near = run.course.pillars.reduce((best, p) => (Math.hypot(p.x - ahead.x, p.z - ahead.z) < Math.hypot(best.x - ahead.x, best.z - ahead.z) ? p : best));
        const d = Math.hypot(near.x - ahead.x, near.z - ahead.z);
        const push = d < 60 ? (1 - d / 60) * 9 : 0;
        this.aim(run, { x: ahead.x + ((ahead.x - near.x) / (d || 1)) * push, z: ahead.z + ((ahead.z - near.z) / (d || 1)) * push }, 0.25);
        if (toShaft < SHAFT.r + 4) this.to('shaft');
        break;
      }
      case 'shaft': {
        // The rising air lifts it; it circles up the drum along its wall.
        h.throttle = 1;
        const a = Math.atan2(v.z - SHAFT.z, v.x - SHAFT.x) - 0.9;
        this.aim(run, { x: SHAFT.x + Math.cos(a) * 15, z: SHAFT.z + Math.sin(a) * 15 }, 0.1);
        if (v.y > SHAFT.top - 2) this.to('top');
        break;
      }
      case 'top': {
        // Out over the top, gliding to the cable; it runs the cable on meeting it.
        h.throttle = 1;
        this.aim(run, run.course.cable[3]!);
        if (v.mode === 'run') this.to('cable');
        break;
      }
      case 'cable': {
        h.throttle = 1;
        const m = run.course.mooring;
        this.aim(run, aheadOn(run.course.cable, v.x, v.z, 60 + speed * 0.8), 0.25);
        // Jump off short of the mooring, then fold and drop into the deep water.
        if (Math.hypot(v.x - m.x, v.z - m.z) < 55) {
          h.leap = true;
          this.to('drop');
        }
        break;
      }
      case 'drop': {
        // Away from the mooring, then fold.
        h.throttle = 0;
        this.aim(run, { x: run.course.home.x, z: run.course.mooring.z - 30 });
        h.leap = this.since > 0.45 && this.since < 0.5;
        if (this.since > 1 && v.mode === 'skim') this.to('home');
        break;
      }
      case 'home': {
        const home = run.course.home;
        const d = Math.hypot(v.x - home.x, v.z - (home.z - 14));
        this.aim(run, { x: home.x, z: home.z - 14 });
        h.throttle = d > 40 ? 1 : 0;
        if (d < 40) this.to('rest');
        break;
      }
      case 'rest':
        h.throttle = h.steer = 0;
        break;
    }
    return h;
  }
}

/** The point `ahead` metres down a line from the nearest point on it to (x, z). */
function aheadOn(points: readonly (Vec3 | { x: number; z: number })[], x: number, z: number, ahead: number): { x: number; z: number } {
  let best = Infinity;
  let at = { k: 0, t: 0 };
  for (let k = 0; k < points.length - 1; k++) {
    const a = points[k]!;
    const b = points[k + 1]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d < best) {
      best = d;
      at = { k, t };
    }
  }
  let left = ahead;
  let k = at.k;
  let t = at.t;
  while (k < points.length - 1) {
    const a = points[k]!;
    const b = points[k + 1]!;
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    const rest = l * (1 - t);
    if (rest >= left) {
      const s = t + left / l;
      return { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s };
    }
    left -= rest;
    k++;
    t = 0;
  }
  return points[points.length - 1]!;
}
