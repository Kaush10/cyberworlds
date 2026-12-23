import { Follow } from '../../src/sim/follow';
import { STEP } from '../../src/sim/game';
import { lerp, lerpAngle, type Vec3 } from '../../src/sim/math';
import { gust, newSkiff, stepSkiff, type Helm, type Skiff, type SkiffEvent, type Waters } from '../../src/sim/skiff';
import { FEELS, type Feel } from '../../src/sim/tunings';
import { copyView, newView, blendView, type View } from '../../src/sim/view';
import { buildCourse, threads, watersOf, type Course } from './course';

export type RunEvent = SkiffEvent | { kind: 'ring'; index: number } | { kind: 'light'; index: number };

/** What the renderer draws for one frame, blended between the last two steps. */
export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  roll: number;
  pitch: number;
  glide: number;
  stroke: number;
  spray: number;
  rush: number;
  surging: number;
  lean: number;
  look: number;
  crouch: number;
  speed: number;
  air: number;
}

const poseOf = (s: Skiff, out: Pose): Pose => {
  out.x = s.x;
  out.y = s.y;
  out.z = s.z;
  out.yaw = s.yaw;
  out.roll = s.roll.value;
  out.pitch = s.pitch.value;
  out.glide = s.glide.value;
  out.stroke = Math.min(s.stroke, 1);
  out.spray = s.spray;
  out.rush = s.rush;
  out.surging = s.surging > 0 ? 1 : 0;
  out.lean = s.pilot.lean.value;
  out.look = s.pilot.look.value;
  out.crouch = s.pilot.crouch.value;
  out.speed = Math.hypot(s.vx, s.vz);
  out.air = s.air;
  return out;
};
const newPose = (): Pose => ({ x: 0, y: 0, z: 0, yaw: 0, roll: 0, pitch: 0, glide: 0, stroke: 1, spray: 0, rush: 0, surging: 0, lean: 0, look: 0, crouch: 0, speed: 0, air: 0 });

export const helmAtRest = (): Helm => ({ steer: 0, throttle: 0, leap: false, surge: false });

/** The feel course on the game's fixed clock: boat, camera, rings and lights. Pure; no DOM. */
export class FeelRun {
  readonly course: Course;
  readonly waters: Waters;
  skiff!: Skiff;
  camera!: Follow;
  feel: Feel;
  time = 0;
  /** Seconds each light stays dark after it is taken. */
  readonly taken: number[];
  readonly events: RunEvent[] = [];
  private debt = 0;
  private readonly before = newPose();
  private readonly after = newPose();
  private readonly frame = newPose();
  private readonly viewBefore = newView();
  private readonly viewFrame = newView();
  private readonly last: Vec3 = { x: 0, y: 0, z: 0 };

  constructor(feel = 1, course = buildCourse()) {
    this.course = course;
    this.waters = watersOf(course);
    this.feel = FEELS[feel]!;
    this.taken = course.lights.map(() => 0);
    this.reset();
  }

  reset(at = this.course.spawn): void {
    this.skiff = newSkiff(at.x, at.z, at.yaw);
    this.camera = new Follow(this.skiff, this.feel.framing, this.feel.tuning.cruise);
    poseOf(this.skiff, this.after);
    poseOf(this.skiff, this.before);
    copyView(this.camera.view, this.viewBefore);
    this.debt = 0;
  }

  /** Switches feel in place, without a cut. */
  choose(feel: number): void {
    this.feel = FEELS[feel]!;
    this.camera.retune(this.feel.framing, this.feel.tuning.cruise);
  }

  advance(elapsed: number, helm: Helm): readonly RunEvent[] {
    this.events.length = 0;
    this.debt += Math.min(elapsed, 0.1);
    while (this.debt >= STEP) {
      this.debt -= STEP;
      this.step(helm);
    }
    return this.events;
  }

  step(helm: Helm): void {
    const s = this.skiff;
    poseOf(s, this.before);
    copyView(this.camera.view, this.viewBefore);
    this.time += STEP;
    this.last.x = s.x;
    this.last.y = s.y;
    this.last.z = s.z;
    stepSkiff(s, helm, this.waters, this.feel.tuning, STEP, (e) => this.events.push(e));
    this.course.rings.forEach((r, index) => {
      if (!threads(r, this.last, s)) return;
      gust(s, r.dx, r.dy, r.dz, r.speed, r.up);
      this.events.push({ kind: 'ring', index });
    });
    this.course.lights.forEach((l, index) => {
      if (this.taken[index]! > this.time) return;
      if (Math.hypot(l.x - s.x, l.y - s.y - 0.8, l.z - s.z) > 2.6) return;
      this.taken[index] = this.time + 25;
      // A light is a small breath of way: following them is flying well, never a chore.
      const speed = Math.hypot(s.vx, s.vz);
      const cap = this.feel.tuning.rhythmCruise + 2;
      if (speed > 1 && speed < cap) {
        const k = Math.min(speed + 0.5, cap) / speed;
        s.vx *= k;
        s.vz *= k;
      }
      this.events.push({ kind: 'light', index });
    });
    this.camera.step(s, this.waters, STEP);
    poseOf(s, this.after);
  }

  sample(): { pose: Pose; view: View } {
    const t = this.debt / STEP;
    const a = this.before;
    const b = this.after;
    const f = this.frame;
    for (const k of Object.keys(b) as (keyof Pose)[]) f[k] = lerp(a[k], b[k], t);
    f.yaw = lerpAngle(a.yaw, b.yaw, t);
    blendView(this.viewBefore, this.camera.view, t, this.viewFrame);
    return { pose: f, view: this.viewFrame };
  }
}

/** Open, still water with nothing in it: for measuring the boat alone. */
export const openWater: Waters = {
  water: () => 0,
  solid: (_x, _y, _z, out) => ((out.distance = 1e9), out),
  floor: () => 0,
  lift: () => 0,
  current: (_x, _z, out) => ((out.x = 0), (out.z = 0), out),
};
