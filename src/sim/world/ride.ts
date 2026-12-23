import { along, nearestOnLine, rideAt } from './lines';
import { add, clamp, cross, dot, norm, scale, sub, type Pose, type Vec3 } from './space';
import type { RunLine } from './types';

/**
 * A ride: a run on a line that knows which way is out from its stone. The hands carve it. On a face the Voyager swings
 * from side to side across the stone; on a beam it swings round it like a weight on a string. Swinging, and being thrown
 * round a curl, both quicken it. The swing always comes back to the middle and never passes the edge: only a leap leaves.
 */
export interface Ride {
  line: string;
  /** Metres along the line, and which way along it: 1 the way it was laid. */
  s: number;
  sense: 1 | -1;
  /** Where in its swing it is, -1 full left .. 1 full right, and how fast that changes, 1/s. */
  swing: number;
  rate: number;
  /** Metres a second it has gained over a plain run. */
  quick: number;
  /** The way it goes and the way out from the stone it rides, in the world. */
  fwd: Vec3;
  up: Vec3;
}

/** The swing as a weight on a spring: how stiff, how lightly damped. */
const SWING = { stiff: 11, damping: 3.6 };
/** The pace a ride makes with idle hands, for a tuning's run: slower than a plain run, so what the hands add is what makes it fly. */
export const RIDE_RUN = 57;
/** Metres a second gained for each radian the line curls over it, and for each whole swing; how fast it fades; the most. */
export const QUICK = { curl: 9, swing: 4.5, fade: 0.2, most: 22 };

export function newRide(line: RunLine, pose: Pose, s: number, vel: Vec3): Ride {
  const { dir } = along(line, pose, s);
  const sense = dot(dir, vel) >= 0 ? 1 : -1;
  const fwd = scale(dir, sense);
  return { line: line.id, s, sense, swing: 0, rate: 0, quick: 0, fwd, up: rideAt(line, pose, s).up };
}

/** Where the swing holds the Voyager at `s`: off the line's own middle, and the way out from the stone there. */
export function swung(line: RunLine, pose: Pose, s: number, sense: number, swing: number): { off: Vec3; up: Vec3 } {
  const { dir } = along(line, pose, s);
  const { up, sway, hub } = rideAt(line, pose, s);
  const side = norm(cross(scale(dir, sense), up));
  const reach = swing * sway;
  if (hub < 1e-4) return { off: scale(side, reach), up };
  // Round a hub, the same reach is an arc about it.
  const a = reach * hub;
  return { off: add(scale(side, Math.sin(a) / hub), scale(up, (Math.cos(a) - 1) / hub)), up: norm(add(scale(up, Math.cos(a)), scale(side, Math.sin(a)))) };
}

/** Before the body moves: the hands push the swing, and the swing and the curl quicken it. */
export function steerRide(r: Ride, line: RunLine, steer: number, dt: number): void {
  r.rate += (SWING.stiff * (clamp(steer, -1, 1) - r.swing) - SWING.damping * r.rate) * dt;
  r.swing += r.rate * dt;
  if (Math.abs(r.swing) > 1) {
    r.swing = Math.sign(r.swing);
    r.rate = 0;
  }
  const room = rideAt(line, undefined, r.s).sway > 1 ? 1 : 0;
  r.quick = Math.min(QUICK.most, r.quick + QUICK.swing * Math.abs(r.rate) * room * dt);
  r.quick *= Math.exp(-QUICK.fade * dt);
}

/** After the body moved: where it is on the line now, how far the line threw it over, and how it lies. */
export function followRide(r: Ride, line: RunLine, pose: Pose, at: Vec3, dt: number): void {
  r.s = nearestOnLine(line, pose, at).s;
  const { dir } = along(line, pose, r.s);
  if (dot(dir, r.fwd) * r.sense < -0.2) r.sense = r.sense === 1 ? -1 : 1;
  const way = scale(dir, r.sense);
  const hold = swung(line, pose, r.s, r.sense, r.swing);
  // The line bending toward its own out side is a curl closing over the Voyager: it is thrown round it, and goes faster.
  const { sway } = rideAt(line, pose, r.s);
  const over = dot(sub(way, r.fwd), r.up);
  if (over > 0 && sway > 1) r.quick = Math.min(QUICK.most, r.quick + QUICK.curl * over);
  const side = cross(way, hold.up);
  // It points where it slides and banks into it.
  const slide = clamp((r.rate * sway) / 60, -0.45, 0.45);
  const k = 1 - Math.exp(-14 * dt);
  r.fwd = norm(add(scale(r.fwd, 1 - k), scale(norm(add(way, scale(side, slide))), k)));
  r.up = norm(add(scale(r.up, 1 - k), scale(norm(add(hold.up, scale(side, slide * 0.9))), k)));
}

