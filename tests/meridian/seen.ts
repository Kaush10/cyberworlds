import { FEELS } from '../../src/sim/tunings';
import { bodyWorld } from '../../src/sim/world/body';
import { type Eye, WorldEye } from '../../src/sim/world/eye';
import { add, cross, DEG, dot, norm, scale, sub, v3, type Vec3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import type { Hands } from '../../src/sim/world/voyager';
import { HOUSE } from '../../src/worlds/meridian/house';
import { RING, ringOf } from '../../src/worlds/meridian/ring';
import type { MeridianState, MeridianWorld } from '../../src/worlds/meridian/world';

const WIDE = 16;
const TALL = 9;
export const RAYS = WIDE * TALL;
const ASPECT = 16 / 9;
const FAR = 9000;
/** Stone nearer than this fills the frame with nothing but itself. */
const NEAR = 25;
/** How far round the sun the sky burns, and how wide its road lies on the water, degrees. */
const BURNS = 35;
const ROAD = 14;

type Thing = 'built' | 'sun' | 'plain' | 'stone';

/** Is a place, in the ring's own measure, inside the governor's house? A room is seen from within, however near its stone. */
const housed = (p: Vec3) => Math.abs(p.x - HOUSE.mid) < HOUSE.x && Math.abs(p.z) < HOUSE.z && p.y > HOUSE.base && p.y < HOUSE.base + HOUSE.y;

/**
 * What fills a frame, as shares of it, read by the rays through it: what is worth looking at, which is the ring, its
 * stars and the bay (`built`) and the sun with its burning sky and its road over the water; and what is only sea, sky or
 * the stone just under the eye.
 */
export function seen(world: MeridianWorld, tilt: number, eye: Eye): Record<Thing, number> {
  const gaze = norm(sub(eye.look, eye.position));
  const right = norm(cross(gaze, eye.up));
  const up = cross(right, gaze);
  const tan = Math.tan((eye.fov * DEG) / 2);
  const got: Record<Thing, number> = { built: 0, sun: 0, plain: 0, stone: 0 };
  for (let k = 0; k < RAYS; k++) {
    const x = (((k % WIDE) + 0.5) / WIDE) * 2 - 1;
    const y = 1 - ((Math.floor(k / WIDE) + 0.5) / TALL) * 2;
    got[thing(world, tilt, eye.position, norm(add(gaze, add(scale(right, x * tan * ASPECT), scale(up, y * tan)))))] += 1 / RAYS;
  }
  return got;
}

/** How far up or down from the frame's middle a place stands, 1 at its edge; as far as can be when it is behind the eye. */
export function offMiddle(eye: Eye, at: Vec3): number {
  const gaze = norm(sub(eye.look, eye.position));
  const up = cross(norm(cross(gaze, eye.up)), gaze);
  const to = sub(at, eye.position);
  const ahead = dot(to, gaze);
  return ahead > 0 ? Math.abs(dot(to, up)) / ahead / Math.tan((eye.fov * DEG) / 2) : Infinity;
}

function thing(world: MeridianWorld, tilt: number, from: Vec3, dir: Vec3): Thing {
  const sea = dir.y < 0 ? -from.y / dir.y : FAR;
  const hit = world.frame.ray(from, add(from, scale(dir, Math.min(Math.max(sea, 1), FAR))));
  if (hit) {
    // Inside the rim it is glass, with stars in it however near.
    const p = ringOf(hit.point, tilt);
    return hit.t > NEAR || Math.hypot(p.x, p.y - RING.centreY) < RING.inner || housed(ringOf(from, tilt)) ? 'built' : 'stone';
  }
  // From afar it is the whole ring that is seen, with whatever sky or sea lies in its open middle.
  const [a, b] = [ringOf(from, tilt), ringOf(add(from, dir), tilt)];
  const t = a.z / (a.z - b.z);
  if (t > 300 && t < Math.min(sea, FAR) && Math.hypot(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - RING.centreY) < RING.outer) return 'built';
  const sun = world.plan.sun!;
  const off = Math.acos(Math.min(1, dir.y < 0 ? dot(norm(v3(dir.x, 0, dir.z)), norm(v3(sun.x, 0, sun.z))) : dot(dir, sun))) / DEG;
  return off < (dir.y < 0 ? ROAD : BURNS) ? 'sun' : 'plain';
}

/** Plays with `hands`, the eye following as it does in the game, and calls `at` each `every` seconds. */
export function watched(world: MeridianWorld, state: MeridianState, hands: (s: MeridianState, eye: WorldEye) => Hands, every: number, at: (eye: Eye) => boolean | void): void {
  const feel = FEELS[1]!;
  const eye = new WorldEye(state, feel.framing, feel.tuning.cruise, feel.tuning.run);
  const body = bodyWorld(world.body);
  let next = state.time + every;
  for (;;) {
    step(world, state, hands(state, eye), STEP);
    eye.step(state, world.lines, body, { yaw: 0, pitch: 0 }, STEP);
    if (state.time < next) continue;
    next += every;
    if (at(eye.view)) return;
  }
}
