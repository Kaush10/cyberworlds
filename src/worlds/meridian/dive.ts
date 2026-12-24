import { clamp, smoothstep, spring, stepSpring } from '../../sim/math';
import type { Eye } from '../../sim/world/eye';
import { add, cross, len, lerpV, norm, scale, sub, v3, wrap, type Vec3 } from '../../sim/world/space';
import type { Dive, WorldState } from '../../sim/world/types';
import type { Diving, Hands, VoyagerState } from '../../sim/world/voyager';
import { BAY, bayPoint, footNorth, uOfX } from './bay';
import { LEAN_AFTER, MULLIONS, onRing, RING, ringOf, TILT_NOW } from './ring';

/**
 * The deep under the harbour, where the people hang their dead: a line for each family, a shell for each life, its
 * lamp left burning. The newest hang highest. Folded over the water by the quay, the Voyager goes under and a current
 * takes it in below the quay, down a hall between the footings of two ribs, and out over the pit, close by the first of
 * them. From there it hangs in the water: closed it sinks along the lines, open it rises, and the way it came takes it up.
 * Here is where everything hangs and how the Voyager moves there; `deep.ts` draws it.
 */

/** The ribs' footings, from the west; between each two, a hall under the quay, and a hollow of the wall below it. */
export const ROOTS = Array.from({ length: 15 }, (_, i) => 470 + 62 * i);
export const HALL = { half: 19.5, roof: -10, mouth: 12 } as const;
/** East of these halls the ring's own rim comes down through the water: nothing hangs there and no current runs. */
export const HALLS = 12;
/** How deep a line may hang and stay clear of the rim when the ring stands up again. */
const clearTo = (x: number): number => (Math.sqrt(RING.inner ** 2 - x * x) - RING.centreY) * Math.cos(LEAN_AFTER) - 45;
/** The lines of a hollow hang from two beams, this far out from the wall's lip. */
export const CURTAINS = [58, 92] as const;
export const BOTTOM = -1100;
/** The first of them all: one line that goes on down when the others have stopped, with one lamp lit at its end. */
export const LAST = { x: 640, z: 150, top: -26, step: 13, count: 47 } as const;
/** Metres east of a hollow's western footing that the way out of its hall runs, between two lines. */
const LANE = 34.5;

export interface Shell {
  depth: number;
  /** Which way the lamp's side is turned, radians. */
  turn: number;
  size: number;
  /** How bright its lamp still is; 0 is out. */
  lit: number;
}
export interface HungLine {
  x: number;
  z: number;
  shells: Shell[];
}

const rng = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646;
};

/** Every line and shell, the same at every visit. Nothing is spaced evenly: people died when they died. */
export function hungLines(): HungLine[] {
  const r = rng(7077);
  const lines: HungLine[] = [];
  const hang = (x: number, z: number, first: number, count: number): void => {
    const shells: Shell[] = [];
    const facing = r() < 0.5 ? 0 : Math.PI;
    let depth = first;
    for (let i = 0; i < count && depth < clearTo(x); i++) {
      const out = r() < (i < 5 ? 0.12 : i < 14 ? 0.42 : 0.8);
      const away = r() < 0.09;
      shells.push({ depth, turn: facing + (r() - 0.5) * 0.7 + (away ? Math.PI * (0.6 + 0.5 * r()) : 0), size: 0.78 + 0.34 * r() ** 0.7, lit: out ? 0 : (i < 9 ? 1 : i < 18 ? 0.6 : 0.38) * (0.65 + 0.35 * r()) });
      // Now and then a line was left alone for a generation.
      depth += 9 + 8 * r() * r() + (r() < 0.06 ? 14 + 16 * r() : 0);
    }
    lines.push({ x, z, shells });
  };
  ROOTS.slice(0, HALLS).forEach((a) => {
    const old = r();
    CURTAINS.forEach((z, row) => {
      for (let c = 0; c < 7; c++) {
        const beside = c === 3 || c === 4;
        if (!beside && r() < 0.08) continue;
        const x = a + 10 + c * 7 + (beside ? (c === 3 ? -1 : 1) * r() * 0.8 : (r() - 0.5) * 4.4);
        hang(x, z + (r() - 0.5) * (beside ? 3 : 7), 26 + 6 * row + 18 * r() * (beside ? 0.6 : 1), Math.round((15 + 27 * old) * (0.7 + 0.45 * r())));
      }
    });
    // The newest line of each hollow, begun nearer the wall: a few shells, right beside the way in.
    hang(a + LANE + (r() < 0.5 ? -1 : 1) * (6 + r()), 30 + 6 * r(), 33 + 4 * r(), 2 + Math.floor(3 * r()));
  });
  lines.push({
    x: LAST.x,
    z: LAST.z,
    shells: Array.from({ length: LAST.count }, (_, i) => ({ depth: -LAST.top + LAST.step * i + (i === LAST.count - 1 ? 0 : 3 * (r() - 0.5)), turn: (r() - 0.5) * 0.8, size: 1, lit: i === LAST.count - 1 ? 1.6 : 0 })),
  });
  return lines;
}

/** The middle of the way through a hall, `z` metres south of the axle. */
export function hallWay(hall: number, z: number): Vec3 {
  const a = ROOTS[hall]!;
  const x = a + 31 + (LANE - 31) * smoothstep(-40, 30, z);
  return v3(x, -17.5 - 6 * smoothstep(-170, -40, z) - 17 * smoothstep(-40, HALL.mouth, z) - 26 * smoothstep(24, 104, z), z);
}
const nearestHall = (x: number): number => clamp(Math.round((x - ROOTS[0]! - 31) / 62), 0, HALLS - 1);
/** Where the hall opens under the quay's edge, and where the water north of it is open to the air. */
export const quayFoot = (x: number): number => -footNorth(uOfX(clamp(x, BAY.x0, BAY.x1)));

const FAST = 44;
const SLOW = 11.5;
const SINKS = 17;
const RISES = 24;
/** Depth at which idle hands let it hang among them. */
const LINGERS = -188;
const LOOSE = { x0: 330, x1: 1540, z0: 104, z1: 640, floor: LAST.top - LAST.step * LAST.count - 6 } as const;

const speedIn = (z: number): number => FAST + (SLOW - FAST) * smoothstep(-25, 22, z);

/** The ring's lower half hangs in the pit: its rim and its bare mullions turn the water, and what drifts in it, aside. */
function clearOfRing(at: Vec3, tilt: number): Vec3 {
  const p = ringOf(at, tilt);
  const rim = Math.abs(Math.hypot(p.x, p.y - RING.centreY) - (RING.inner + RING.outer) / 2) - (RING.outer - RING.inner) / 2;
  const [o, n] = [onRing(0, 0, 0, tilt), onRing(0, 0, 1, tilt)];
  const push = 26 * (p.z < 0 ? -1 : 1) * smoothstep(26, 6, Math.max(rim, Math.abs(p.z) - RING.width / 2));
  const post = MULLIONS.find((m) => Math.abs(p.x - m) < 16);
  const aside = post === undefined ? 0 : 16 * (p.x < post ? -1 : 1) * smoothstep(16, 7, Math.abs(p.x - post)) * smoothstep(14, 6, Math.abs(p.z));
  return v3(aside, push * (n.y - o.y), push * (n.z - o.z));
}

export class DeepDive implements Dive {
  /** Folded into the water off the quay, east or west, out to where the bay opens. */
  takes(at: Vec3): boolean {
    const out = BAY.r - Math.hypot(at.x - BAY.cx, at.z + BAY.mid + BAY.r);
    return at.x > BAY.x0 - 10 && at.x < BAY.x1 + 30 && out > 4 && out < 210;
  }

  enter(state: WorldState): void {
    const v = state.voyager;
    v.dive = { way: 'in', hall: nearestHall(v.at.x), open: false, steered: false, leapWas: true, turning: 0 };
    v.mode = 'dive';
    v.since = 0;
    delete v.on;
    delete v.run;
    delete v.ride;
  }

  step(state: WorldState, hands: Hands, dt: number): void {
    const v = state.voyager;
    const d = v.dive!;
    if (hands.leap && !d.leapWas) d.open = !d.open;
    d.leapWas = hands.leap;
    const { at } = v;
    if (d.way !== 'loose') d.way = d.open ? 'out' : 'in';
    if (d.way === 'in' && at.z > 96) d.way = 'loose';
    if (d.way === 'loose' && d.open && at.y > -72 && at.z < 170) {
      d.way = 'out';
      d.hall = nearestHall(at.x);
    }
    const want = d.way === 'loose' ? add(this.loose(v, d, hands, dt), clearOfRing(at, state.angles.get('ring') ?? TILT_NOW)) : this.led(at, d);
    // Water is slow to take it and slow to let it go.
    const k = 1 - Math.exp(-(d.way === 'loose' ? 1 : 2.2) * dt);
    v.vel = add(v.vel, scale(sub(want, v.vel), k));
    v.at = add(at, scale(v.vel, dt));
    if (d.way !== 'loose') {
      const way = Math.atan2(-v.vel.x, -v.vel.z);
      d.turning = wrap(way - v.yaw) * Math.min(1, 2.4 * dt) / dt;
    }
    v.yaw = wrap(v.yaw + d.turning * dt);
    this.lie(v, d, dt);
    v.touch = { medium: 'water' };
    Object.assign(v.body, { x: v.at.x, y: v.at.y, z: v.at.z, vx: v.vel.x, vy: v.vel.y, vz: v.vel.z, yaw: v.yaw, mode: d.open ? 'lift' : 'fold', touching: 'water' });
    if (v.at.y > -0.4 && d.open) this.leave(v);
  }

  /** Under the quay: the current has it, and the hands only choose which way. */
  private led(at: Vec3, d: Diving): Vec3 {
    if (d.way === 'in') {
      const sp = speedIn(at.z);
      const to = hallWay(d.hall, at.z + Math.max(sp * 0.55, 9));
      return scale(norm(sub(to, at)), sp);
    }
    const up = quayFoot(hallWay(d.hall, -200).x) - 34;
    // Out past the quay's edge it comes up like a cork.
    if (at.z < up) return v3(0, 26, -20);
    const sp = 12 + (FAST - 12) * smoothstep(60, -20, at.z);
    return scale(norm(sub(hallWay(d.hall, at.z - Math.max(sp * 0.55, 9)), at)), sp);
  }

  private loose(v: VoyagerState, d: Diving, hands: Hands, dt: number): Vec3 {
    const { at } = v;
    if (Math.abs(hands.steer) > 0.1) d.steered = true;
    // Left alone it turns along the wall, toward the longer side of it.
    const along = at.x < 930 ? -Math.PI / 2 - 0.12 : Math.PI / 2 + 0.12;
    const turn = d.steered ? -hands.steer * 0.75 : clamp(wrap(along - v.yaw) * 0.8, -0.62, 0.62);
    d.turning += (turn - d.turning) * Math.min(1, 2.4 * dt);
    const fwd = v3(-Math.sin(v.yaw), 0, -Math.cos(v.yaw));
    const on = 5.5 + 12 * Math.max(hands.throttle, 0);
    const sinks = hands.throttle < -0.1 ? 2.1 * SINKS : at.y > LINGERS ? SINKS * (0.3 + 0.7 * smoothstep(LINGERS, LINGERS + 40, at.y)) : 0.3 * SINKS;
    const want = add(scale(fwd, on), v3(0, d.open ? RISES : -sinks * smoothstep(LOOSE.floor, LOOSE.floor + 30, at.y), 0));
    // The wall, its roots and the open water hold it in without a knock; rising, the current draws it to the nearest hall.
    if (!d.steered) want.z += clamp((108 - at.z) * 0.35, -9, 9) - want.z * (1 - Math.abs(fwd.x));
    want.z += 14 * smoothstep(LOOSE.z0 + 14, LOOSE.z0 - 6, at.z) - 20 * smoothstep(LOOSE.z1 - 40, LOOSE.z1, at.z);
    want.x += 20 * smoothstep(LOOSE.x0 + 40, LOOSE.x0, at.x) - 20 * smoothstep(LOOSE.x1 - 40, LOOSE.x1, at.x);
    if (d.open && at.z < 330) {
      const near = smoothstep(-330, -110, at.y);
      const mouth = hallWay(nearestHall(at.x), 110);
      want.x += (clamp((mouth.x - at.x) * 0.5, -12, 12) - want.x) * near;
      want.z += (clamp((122 - at.z) * 0.5, -22, 12) - want.z) * near;
    }
    return want;
  }

  private lie(v: VoyagerState, d: Diving, dt: number): void {
    const speed = len(v.vel);
    const flat = v3(-Math.sin(v.yaw), 0, -Math.cos(v.yaw));
    const fwd = speed > 1 ? norm(add(flat, v3(0, clamp(v.vel.y / Math.max(speed, 8), -0.55, 0.55), 0))) : flat;
    const right = norm(cross(fwd, v3(0, 1, 0)));
    const up = norm(add(cross(right, fwd), scale(right, clamp(-d.turning * 0.5, -0.35, 0.35))));
    const k = 1 - Math.exp(-4 * dt);
    v.lie.fwd = norm(add(scale(v.lie.fwd, 1 - k), scale(fwd, k)));
    v.lie.up = norm(add(scale(v.lie.up, 1 - k), scale(up, k)));
  }

  /** Back in the air, petals open, with the way it had. */
  private leave(v: VoyagerState): void {
    v.vel = v3(v.vel.x, Math.max(v.vel.y, 15), v.vel.z);
    Object.assign(v.body, { y: 0.5, vx: v.vel.x, vy: v.vel.y, vz: v.vel.z, mode: 'lift', touching: 'air', air: 1 });
    v.body.last.leap = true;
    delete v.dive;
    v.mode = 'lift';
    v.since = 0;
  }
}

/**
 * The eye below: close behind it in the hall, further back where the lines hang, so that they go by on both sides. It
 * takes over from the eye above as the Voyager goes under, and hands back as it comes up.
 */
export class DiveEye {
  private readonly under = spring(0);
  private at = v3();
  private gaze = v3(0, 0, -1);
  private back = 12;
  private look = { yaw: 0, pitch: 0, idle: 9 };

  /** What to draw from, given what the eye above sees. */
  step(state: WorldState, above: Eye, glance: { yaw: number; pitch: number }, dt: number): Eye {
    const v = state.voyager;
    const diving = v.mode === 'dive';
    if (diving && this.under.value < 0.01) {
      this.at = sub(above.position, v.at);
      this.gaze = norm(sub(above.look, above.position));
      this.back = 12;
    }
    stepSpring(this.under, diving ? 1 : 0, diving ? 5 : 2.4, dt);
    if (!diving && this.under.value < 0.01) return above;
    if (Math.abs(glance.yaw) + Math.abs(glance.pitch) > 1e-5) this.look.idle = 0;
    else this.look.idle += dt;
    this.look.yaw = clamp(this.look.yaw + glance.yaw, -2.6, 2.6);
    this.look.pitch = clamp(this.look.pitch + glance.pitch, -1.1, 1.1);
    if (this.look.idle > 2) {
      this.look.yaw *= Math.exp(-1.2 * dt);
      this.look.pitch *= Math.exp(-1.2 * dt);
    }
    const loose = v.dive?.way === 'loose';
    this.back += ((loose ? 23 : 12.5) - this.back) * Math.min(1, 0.5 * dt);
    // Going under off the quay it turns to the mouth of the hall at once, before the Voyager has come about.
    const mouth = v.dive?.way === 'in' ? smoothstep(-170, -195, v.at.z) : 0;
    const to = sub(hallWay(v.dive?.hall ?? 0, -150), v.at);
    const yaw = v.yaw + wrap(Math.atan2(-to.x, -to.z) - v.yaw) * mouth + this.look.yaw;
    const flat = v3(-Math.sin(yaw), 0, -Math.cos(yaw));
    // Loose, it looks a little toward the wall and its lines, level, so that they run away down the frame.
    const wall = loose && this.look.idle > 2 ? 0.1 * Math.sign(-flat.x) : 0;
    const want = add(scale(flat, -this.back), v3(0, loose ? 4.5 : 2.6, loose ? 2.5 : 0));
    this.at = add(this.at, scale(sub(want, this.at), 1 - Math.exp(-(diving ? 3.2 + 2 * mouth : 1.5) * dt)));
    const pitch = this.look.pitch + (loose ? 0 : clamp(v.vel.y / 60, -0.3, 0.3));
    const way = norm(v3(Math.cos(wall) * flat.x + Math.sin(wall) * flat.z, Math.tan(clamp(pitch, -1.2, 1.2)), Math.cos(wall) * flat.z - Math.sin(wall) * flat.x));
    this.gaze = norm(add(this.gaze, scale(sub(way, this.gaze), 1 - Math.exp(-(2.6 + 3 * mouth) * dt))));
    const w = clamp(this.under.value, 0, 1);
    const position = add(v.at, this.at);
    const place = lerpV(above.position, position, w);
    const gaze = norm(lerpV(norm(sub(above.look, above.position)), this.gaze, w));
    return { position: place, look: add(place, scale(gaze, 60)), up: norm(lerpV(above.up, v3(0, 1, 0), w)), fov: above.fov + (60 - above.fov) * w };
  }
}

/** Off the landing, over deep enough water: where a dive can be shown from. */
export const DIVES_FROM = bayPoint(uOfX(655), 60, 22);
