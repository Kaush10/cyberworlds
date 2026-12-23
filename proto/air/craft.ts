import { BoxGeometry, CatmullRomCurve3, Group, Mesh, PerspectiveCamera, SphereGeometry, Vector3 } from 'three';
import { solidMaterial, type Shared } from './surface';

/**
 * A point of a route: x and z at the water, then optionally the speed there (m/s), how far the eye looks up, and how far
 * it turns from the way ahead toward the subject (degrees, positive from +x toward +z).
 */
export type Waypoint = readonly [number, number, number?, number?, number?];

/**
 * A pale stand-in for the Voyager on the water: a core and three long plates closed under it into a hull. A route with
 * speeds is a run: it starts far off, passes close under the structure and comes out beyond, then begins again. One
 * without speeds is a loop flown at a speed that swells and falls on its own clock. A chase camera follows it the way a
 * player's would, lifting its gaze where the route says.
 */
export class Craft {
  readonly group = new Group();
  readonly camera: PerspectiveCamera;
  private curve: CatmullRomCurve3;
  private length: number;
  private speeds: number[] | null;
  private pitches: number[];
  private yaws: number[];
  private s = 0;
  speed = 15;
  heading = 0;
  readonly position = new Vector3();
  private camPos = new Vector3();
  private camLook = new Vector3();
  private bank = 0;
  private pitch = 0;
  private yaw = 0;
  private started = false;

  constructor(
    shared: Shared,
    route: readonly Waypoint[],
    private hover: number,
    aspect: number,
  ) {
    const core = new Mesh(new SphereGeometry(0.55, 24, 12), solidMaterial(shared, [0.8, 0.79, 0.75], { emit: [0.03, 0.032, 0.035] }));
    core.position.y = 0.5;
    this.group.add(core);
    const plate = new BoxGeometry(0.5, 0.12, 3.6);
    for (const [x, y, rz] of [
      [-0.55, 0.15, 0.5],
      [0.55, 0.15, -0.5],
      [0, -0.1, 0],
    ] as const) {
      const m = new Mesh(plate, solidMaterial(shared, [0.7, 0.69, 0.66]));
      m.position.set(x, y + 0.2, -0.2);
      m.rotation.z = rz;
      this.group.add(m);
    }
    const run = route.every((w) => w[2] !== undefined);
    this.speeds = run ? route.map((w) => w[2]!) : null;
    this.pitches = route.map((w) => w[3] ?? 2);
    this.yaws = route.map((w) => w[4] ?? 0);
    this.curve = new CatmullRomCurve3(
      route.map(([x, z]) => new Vector3(x, 0, z)),
      !run,
      'centripetal',
    );
    this.length = this.curve.getLength();
    this.camera = new PerspectiveCamera(52, aspect, 0.5, 120000);
  }

  /** A value given at each waypoint, at the share s of the way along: linear between the nearest two. */
  private along(values: number[], s: number) {
    const n = values.length - (this.speeds ? 1 : 0);
    const f = s * n;
    const i = Math.min(Math.floor(f), n - 1);
    const t = f - i;
    return values[i]! * (1 - t) + values[(i + 1) % values.length]! * t;
  }

  /** On a loop, speed swells and falls on its own clock, never tuned to a shot. */
  private targetSpeed(t: number) {
    if (this.speeds) return this.along(this.speeds, this.curve.getUtoTmapping(this.s, 0));
    return 42.5 + 27.5 * Math.sin(t * 0.21 + 0.6) * Math.cos(t * 0.083);
  }

  /** Seconds one pass of a run takes. */
  get duration() {
    if (!this.speeds) return Infinity;
    let t = 0;
    const steps = 400;
    for (let i = 0; i < steps; i++) t += this.length / steps / this.along(this.speeds, this.curve.getUtoTmapping((i + 0.5) / steps, 0));
    return t;
  }

  update(t: number, dt: number) {
    const target = this.targetSpeed(t);
    this.speed += (target - this.speed) * Math.min(1, dt * (this.speeds ? 2 : 0.6));
    if (!this.started && this.speeds) this.speed = target;
    let next = this.s + (this.speed * dt) / this.length;
    if (next >= 1) {
      next %= 1;
      if (this.speeds) this.started = false;
    }
    this.s = next;
    const p = this.curve.getPointAt(this.s);
    const ahead = this.curve.getPointAt(Math.min(this.s + 30 / this.length, 1) % (this.speeds ? 1.0001 : 1));
    const tangent = ahead.clone().sub(p);
    if (tangent.lengthSq() < 1e-6) tangent.copy(this.curve.getTangentAt(this.s));
    tangent.normalize();
    const heading = Math.atan2(tangent.z, tangent.x);
    let turn = heading - this.heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    this.heading = heading;
    this.bank += ((-turn / Math.max(dt, 1e-3)) * 0.35 - this.bank) * Math.min(1, dt * 3);
    this.bank = Math.max(-0.5, Math.min(0.5, this.bank));
    this.position.set(p.x, this.hover + 0.12 * Math.sin(t * 2.1), p.z);
    this.group.position.copy(this.position);
    this.group.rotation.set(0, -heading + Math.PI / 2, 0, 'YXZ');
    this.group.rotateZ(this.bank);
    const u = this.curve.getUtoTmapping(this.s, 0);
    const wantPitch = (this.along(this.pitches, u) * Math.PI) / 180;
    const wantYaw = (this.along(this.yaws, u) * Math.PI) / 180;
    // The chase camera trails behind and above, lagging the turns like a player's.
    const back = new Vector3(Math.cos(heading), 0, Math.sin(heading));
    const wantPos = this.position.clone().addScaledVector(back, -11).add(new Vector3(0, 3.2, 0));
    if (!this.started) {
      this.camPos.copy(wantPos);
      this.pitch = wantPitch;
      this.yaw = wantYaw;
    }
    this.pitch += (wantPitch - this.pitch) * Math.min(1, dt * 1.5);
    this.yaw += (wantYaw - this.yaw) * Math.min(1, dt * 1.5);
    const gaze = new Vector3(Math.cos(heading + this.yaw), 0, Math.sin(heading + this.yaw));
    const wantLook = wantPos.clone().addScaledVector(gaze, 50).add(new Vector3(0, 50 * Math.tan(this.pitch) + 1.3, 0));
    if (!this.started) {
      this.camLook.copy(wantLook);
      this.started = true;
    }
    const k = 1 - Math.exp(-dt * 4);
    this.camPos.lerp(wantPos, k);
    this.camLook.lerp(wantLook, 1 - Math.exp(-dt * 6));
    this.camera.position.copy(this.camPos);
    this.camera.position.y = Math.max(this.camera.position.y, this.hover + 1.2);
    this.camera.lookAt(this.camLook);
  }

  get onWater() {
    return true;
  }
}
