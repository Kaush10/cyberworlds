import { clamp, damp, lerpAngle, spring, stepAngleSpring, stepSpring, type Spring } from '../../src/sim/math';
import { newHit, type Hit } from '../../src/sim/solids';
import { newView } from '../../src/sim/view';

/**
 * The camera of the boat that came before the Voyager, kept unchanged as the measure: the new camera must pull in
 * near walls with half its jolt. It follows anything shaped like that boat.
 */
export interface Skiff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  yawRate: number;
  air: number;
  rush: number;
  roll: { value: number };
}
export interface Waters {
  water(x: number, z: number): number;
  solid(x: number, y: number, z: number, out: Hit): Hit;
}

/** How the camera holds the boat: close and low, leading the turn, breathing with speed, opening up in a rush. */
export interface Framing {
  /** Metres behind and above the boat at cruise, and the lens in degrees. */
  distance: number;
  height: number;
  fov: number;
  /** Seconds of turn the gaze looks ahead into it. */
  lead: number;
  /** Metres ahead of the boat the gaze rests, and how far above the water. */
  ahead: number;
  lookUp: number;
  /** Share of the boat's lean the horizon takes. */
  roll: number;
  /** Per m/s above cruise: metres back, degrees wider. */
  breathe: { distance: number; fov: number };
  /** In a rush at full: metres back, degrees wider, metres further ahead. */
  rush: { distance: number; fov: number; ahead: number };
}

const EYE = 0.45;
/** How briskly the camera swings round after the boat, 1/s. */
const YAW_OMEGA = 3.2;
const hit = newHit();

/** The chase for the small boat. Every quantity is a critically damped spring, so nothing the eye sees ever steps. */
export class FollowBefore {
  readonly view = newView();
  private readonly yaw: Spring;
  private readonly lead = spring(0);
  private readonly distance: Spring;
  private readonly clear = spring(1);
  /** What stone allows, itself eased, so a wall coming into view never starts the eye with a kick. */
  private readonly allowed = spring(1);
  private readonly eye: Spring;
  private readonly gazeY: Spring;
  private readonly fov: Spring;
  private readonly roll = spring(0);
  /** The boat as the eye follows it: its velocity fed forward, so it never lags, and any kick in it eased out. */
  private readonly at = { x: spring(0), z: spring(0), vx: spring(0), vz: spring(0), vy: spring(0), y: spring(0), fy: spring(0) };
  private readonly ahead: Spring;
  private readonly turning = spring(0);
  private pace: number;

  constructor(s: Skiff, private framing: Framing, private cruise: number) {
    this.yaw = spring(s.yaw);
    this.distance = spring(framing.distance);
    this.eye = spring(s.y + framing.height);
    this.gazeY = spring(s.y + framing.lookUp);
    this.fov = spring(framing.fov);
    this.ahead = spring(framing.ahead);
    this.pace = cruise;
    this.at.x.value = s.x;
    this.at.z.value = s.z;
    this.at.vx.value = s.vx;
    this.at.y.value = s.y;
    this.at.vz.value = s.vz;
    this.place();
  }

  /** Changes the feel without a cut: every spring eases to the new framing. */
  retune(framing: Framing, cruise: number): void {
    this.framing = framing;
    this.cruise = cruise;
  }

  step(s: Skiff, w: Waters, dt: number): void {
    const f = this.framing;
    const speed = Math.hypot(s.vx, s.vz);
    this.pace = damp(this.pace, speed, 1.1, dt);
    const over = this.pace - this.cruise;
    const air = clamp(s.air * 3, 0, 1);
    stepSpring(this.at.vx, s.vx, 12, dt);
    stepSpring(this.at.vz, s.vz, 12, dt);
    this.at.x.value += this.at.vx.value * dt;
    this.at.z.value += this.at.vz.value * dt;
    stepSpring(this.at.x, s.x, 6, dt);
    stepSpring(this.at.z, s.z, 6, dt);
    stepSpring(this.at.fy, s.vy, 12, dt);
    this.at.y.value += this.at.fy.value * dt;
    stepSpring(this.at.y, s.y, 6, dt);
    const y = this.at.y.value;

    // Heading: where the boat points, drawn toward where it is going when it slides. A critically damped spring trails a
    // steady turn by 2/omega seconds of it, so it is aimed most of that far round: the camera keeps up with a held turn
    // and, because the aim falls back as the turn unwinds, comes out of it without swinging past. The gaze looks further in.
    const travel = speed > 3 ? Math.atan2(-s.vx, -s.vz) : s.yaw;
    const heading = lerpAngle(s.yaw, travel, 0.25);
    stepSpring(this.turning, s.yawRate, 8, dt);
    stepAngleSpring(this.yaw, heading + (this.turning.value * 1.7) / YAW_OMEGA, YAW_OMEGA, dt);
    stepSpring(this.lead, clamp(this.turning.value * f.lead, -0.5, 0.5), 2.5, dt);

    stepSpring(this.distance, clamp(f.distance + f.breathe.distance * over + f.rush.distance * s.rush + air * 1.6, f.distance * 0.8, f.distance * 1.8), 1.6, dt);
    stepSpring(this.fov, f.fov + clamp(f.breathe.fov * over, -4, 9) + f.rush.fov * s.rush + air * 3, 1.4, dt);
    stepSpring(this.ahead, f.ahead + f.rush.ahead * s.rush, 1.2, dt);
    // In the air the eye is fed the climb so the boat holds its place in frame, and rises a little to see the landing.
    stepSpring(this.at.vy, s.vy * air, 6, dt);
    this.eye.value += this.at.vy.value * 0.85 * dt;
    this.gazeY.value += this.at.vy.value * 0.85 * dt;
    stepSpring(this.eye, y + f.height + air * 1.4, 2.8, dt);
    stepSpring(this.gazeY, y + f.lookUp - air * 0.6, 3.2, dt);
    stepSpring(this.roll, s.roll.value * f.roll, 3, dt);

    // Stone between the boat and the eye, now or a moment from now, draws the eye in; it lets go slowly.
    const free = Math.min(this.reachable(s, 0, w), this.reachable(s, 0.35, w), this.reachable(s, 0.7, w));
    stepSpring(this.allowed, free, free < this.allowed.value ? 10 : 2, dt);
    stepSpring(this.clear, this.allowed.value, this.allowed.value < this.clear.value ? 6 : 1.5, dt);
    this.place(w);
  }

  /** Share of the wanted distance the eye can sit at, looking from the boat `ahead` seconds from now. */
  private reachable(s: Skiff, ahead: number, w: Waters): number {
    const yaw = this.yaw.value - this.lead.value * 0.25;
    const ax = this.at.x.value + s.vx * ahead;
    const az = this.at.z.value + s.vz * ahead;
    // Felt from above the pilot's head, so buoys and posts the boat slips past never draw the eye in.
    const ay = this.at.y.value + 2.2;
    const d = this.distance.value;
    const ex = Math.sin(yaw) * d;
    const ez = Math.cos(yaw) * d;
    const ey = this.eye.value - ay;
    const len = Math.hypot(ex, ey, ez);
    let t = 0.08;
    while (t < 1) {
      w.solid(ax + ex * t, ay + ey * t, az + ez * t, hit);
      if (hit.distance < EYE) return clamp(t - (EYE * 1.5) / len, 0.25, 1);
      t += Math.max(hit.distance - EYE, 0.15) / len;
    }
    return 1;
  }

  private place(w?: Waters): void {
    const yaw = this.yaw.value - this.lead.value * 0.25;
    const d = this.distance.value * this.clear.value;
    const p = this.view.position;
    const bx = this.at.x.value;
    const bz = this.at.z.value;
    p.x = bx + Math.sin(yaw) * d;
    p.z = bz + Math.cos(yaw) * d;
    const anchor = this.at.y.value + 1.4;
    p.y = anchor + (this.eye.value - anchor) * (0.4 + 0.6 * this.clear.value);
    if (w) {
      p.y = Math.max(p.y, w.water(p.x, p.z) + 0.7);
      // Last guard: the eye never sits inside stone, whatever the springs are doing.
      w.solid(p.x, p.y, p.z, hit);
      if (hit.distance < EYE) {
        p.x += hit.nx * (EYE - hit.distance);
        p.y += hit.ny * (EYE - hit.distance);
        p.z += hit.nz * (EYE - hit.distance);
      }
    }
    const gaze = this.yaw.value + this.lead.value;
    const ahead = this.ahead.value;
    this.view.look.x = bx - Math.sin(gaze) * ahead;
    this.view.look.z = bz - Math.cos(gaze) * ahead;
    this.view.look.y = this.gazeY.value;
    this.view.fov = this.fov.value;
    this.view.roll = this.roll.value;
  }
}

/** The three framings this camera shipped with, for flying it beside the new one. */
export const BEFORE_FRAMINGS: readonly Framing[] = [
  { distance: 12, height: 2.6, fov: 50, lead: 0.5, ahead: 16, lookUp: 1.9, roll: 0, breathe: { distance: 0.1, fov: 0.45 }, rush: { distance: 1.6, fov: 8, ahead: 8 } },
  { distance: 11, height: 2.3, fov: 52, lead: 0.6, ahead: 17, lookUp: 1.8, roll: 0.03, breathe: { distance: 0.12, fov: 0.55 }, rush: { distance: 2, fov: 10, ahead: 10 } },
  { distance: 10, height: 2.0, fov: 54, lead: 0.7, ahead: 19, lookUp: 1.7, roll: 0.05, breathe: { distance: 0.14, fov: 0.65 }, rush: { distance: 2.4, fov: 12, ahead: 12 } },
];
