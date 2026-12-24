import { add, cross, lerpV, norm, scale, sub, v3, type Vec3 } from './space';
import type { Shot } from './types';

/** How a story holds the eye. */

/** 1/s: how fast one shot goes over into the next. */
const GOES = 1.7;

/** One shot goes over into the next with a soft start and a soft end: two followers, each after the one before. A shot of
 * something that moves goes `along` with it, metres this step, or it would be left behind. */
export function eased(kept: { shots?: [Shot, Shot] }, want: Shot, dt: number, along = v3()): Shot {
  const k = 1 - Math.exp(-dt * GOES);
  const after = (a: Shot, b: Shot): Shot => ({ position: lerpV(add(a.position, along), b.position, k), gaze: norm(lerpV(a.gaze, b.gaze, k)), fov: a.fov + (b.fov - a.fov) * k });
  const first = after(kept.shots?.[0] ?? want, want);
  kept.shots = [first, after(kept.shots?.[1] ?? want, first)];
  return kept.shots[1];
}

/** Over the Voyager's shoulder, at something far greater than it. */
export function toward(at: Vec3, what: Vec3, back: number, up: number, fov: number): Shot {
  const flat = norm(v3(what.x - at.x, 0, what.z - at.z));
  const position = add(at, add(scale(flat, -back), add(scale(cross(flat, v3(0, 1, 0)), back * 0.3), v3(0, up, 0))));
  return { position, gaze: norm(sub(what, position)), fov };
}
