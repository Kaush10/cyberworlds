import { Follow, type Glance } from '../../src/sim/follow';
import { STEP } from '../../src/sim/world/step';
import { lerp, lerpAngle } from '../../src/sim/math';
import { FORMS, newShell, PARTS, stepShell, type Shell, type ShellPose } from '../../src/sim/shell';
import { newVoyager, speedOf, stepVoyager, type Hands, type Medium, type Mode, type Voyager, type VoyagerEvent, type World } from '../../src/sim/voyager';
import { FEELS, type Feel } from '../../src/sim/tunings';
import { blendView, copyView, newView, type View } from '../../src/sim/view';
import { buildCourse, worldOf, type Course } from './course';

/** What the renderer draws of the body for one frame, blended between the last two steps. */
export interface Body {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  air: number;
  engage: number;
  support: number;
  mode: Mode;
  touching: Medium;
  carrier: boolean;
}

const bodyOf = (v: Voyager, out: Body): Body => {
  out.x = v.x;
  out.y = v.y;
  out.z = v.z;
  out.yaw = v.yaw;
  out.pitch = v.pitch.value;
  out.roll = v.roll.value;
  out.speed = speedOf(v);
  out.air = v.air;
  out.engage = v.engage.value;
  out.support = v.support;
  out.mode = v.mode;
  out.touching = v.touching;
  out.carrier = v.signal.carrier !== null;
  return out;
};
const newBody = (): Body => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, speed: 0, air: 0, engage: 0, support: 1, mode: 'skim', touching: 'water', carrier: false });
const copyShell = (s: ShellPose, out: ShellPose): ShellPose => {
  Object.assign(out.form, s.form);
  for (const p of PARTS) Object.assign(out.offsets[p], s.offsets[p]);
  Object.assign(out.slit, s.slit);
  out.mood = s.mood;
  return out;
};
const newShellPose = (): ShellPose => structuredClone(newShell().pose);

/** Blends two shell poses, part by part. */
function blendShell(a: ShellPose, b: ShellPose, t: number, out: ShellPose): ShellPose {
  for (const f of FORMS) out.form[f] = lerp(a.form[f], b.form[f], t);
  for (const p of PARTS) for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'roll'] as const) out.offsets[p][k] = lerp(a.offsets[p][k], b.offsets[p][k], t);
  for (const k of ['yaw', 'pitch', 'width', 'glow'] as const) out.slit[k] = lerp(a.slit[k], b.slit[k], t);
  out.mood = b.mood;
  return out;
}

const still: Glance = { yaw: 0, pitch: 0 };

/** The course on the game's fixed clock: the Voyager, its shell and the camera. Pure; no DOM. */
export class FeelRun {
  readonly course: Course;
  readonly world: World;
  voyager!: Voyager;
  shell!: Shell;
  camera!: Follow;
  feel: Feel;
  time = 0;
  readonly events: VoyagerEvent[] = [];
  private debt = 0;
  private readonly glance: Glance = { yaw: 0, pitch: 0 };
  private readonly before = { body: newBody(), shell: newShellPose(), view: newView() };
  private readonly frame = { body: newBody(), shell: newShellPose(), view: newView() };

  constructor(feel = 1, course = buildCourse()) {
    this.course = course;
    this.world = worldOf(course);
    this.feel = FEELS[feel]!;
    this.reset();
  }

  reset(at = this.course.spawn, speed = 0): void {
    this.voyager = newVoyager(at.x, at.z, at.yaw, this.world.floor(at.x, at.z, 1e4));
    this.voyager.vx = -Math.sin(at.yaw) * speed;
    this.voyager.vz = -Math.cos(at.yaw) * speed;
    this.shell = newShell();
    this.camera = new Follow(this.voyager, this.feel.framing, this.feel.tuning.cruise, this.feel.tuning.run);
    bodyOf(this.voyager, this.before.body);
    copyShell(this.shell.pose, this.before.shell);
    copyView(this.camera.view, this.before.view);
    this.debt = 0;
  }

  /** Switches feel in place, without a cut. */
  choose(feel: number): void {
    this.feel = FEELS[feel]!;
    this.camera.retune(this.feel.framing, this.feel.tuning.cruise, this.feel.tuning.run);
  }

  /** Runs whole steps for the time elapsed. The hand's glance is spent on the first of them. */
  advance(elapsed: number, hands: Hands, glance: Glance = still): readonly VoyagerEvent[] {
    this.events.length = 0;
    this.glance.yaw += glance.yaw;
    this.glance.pitch += glance.pitch;
    this.debt += Math.min(elapsed, 0.1);
    while (this.debt >= STEP) {
      this.debt -= STEP;
      this.step(hands, this.glance);
      this.glance.yaw = this.glance.pitch = 0;
    }
    return this.events;
  }

  step(hands: Hands, glance: Glance = still): void {
    const v = this.voyager;
    bodyOf(v, this.before.body);
    copyShell(this.shell.pose, this.before.shell);
    copyView(this.camera.view, this.before.view);
    this.time += STEP;
    stepVoyager(v, hands, this.world, this.feel.tuning, STEP, (e) => this.events.push(e));
    this.camera.step(v, this.world, glance, STEP);
    stepShell(this.shell, v, hands.steer, this.course.sights, this.camera.towering, STEP);
  }

  sample(): { body: Body; shell: ShellPose; view: View } {
    const t = this.debt / STEP;
    const f = this.frame;
    const a = this.before;
    const b = bodyOf(this.voyager, newBody());
    for (const k of ['x', 'y', 'z', 'pitch', 'roll', 'speed', 'air', 'engage', 'support'] as const) f.body[k] = lerp(a.body[k], b[k], t);
    f.body.yaw = lerpAngle(a.body.yaw, b.yaw, t);
    f.body.mode = b.mode;
    f.body.touching = b.touching;
    f.body.carrier = b.carrier;
    blendShell(a.shell, this.shell.pose, t, f.shell);
    blendView(a.view, this.camera.view, t, f.view);
    return f;
  }
}
