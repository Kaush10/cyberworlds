import { BoxGeometry, CatmullRomCurve3, Group, Mesh, PerspectiveCamera, SphereGeometry, Vector3 } from 'three';
import { solidMaterial, type Shared } from './surface';

/**
 * A pale stand-in for the Voyager on the water: a core and three long plates closed under it into a hull. It flies a
 * closed loop on its own, never planned around the camera, speeding between 15 and 70 m/s, and a chase camera
 * follows it the way a player's would.
 */
export class Craft {
  readonly group = new Group();
  readonly camera: PerspectiveCamera;
  private curve: CatmullRomCurve3;
  private length: number;
  private s = 0;
  speed = 15;
  heading = 0;
  readonly position = new Vector3();
  private camPos = new Vector3();
  private camLook = new Vector3();
  private bank = 0;
  private started = false;

  constructor(
    shared: Shared,
    route: [number, number][],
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
    this.curve = new CatmullRomCurve3(
      route.map(([x, z]) => new Vector3(x, 0, z)),
      true,
      'centripetal',
    );
    this.length = this.curve.getLength();
    this.camera = new PerspectiveCamera(52, aspect, 0.5, 120000);
  }

  /** Speed swells and falls on its own clock, never tuned to a shot. */
  private targetSpeed(t: number) {
    return 42.5 + 27.5 * Math.sin(t * 0.21 + 0.6) * Math.cos(t * 0.083);
  }

  update(t: number, dt: number) {
    const target = this.targetSpeed(t);
    this.speed += (target - this.speed) * Math.min(1, dt * 0.6);
    this.s = (this.s + (this.speed * dt) / this.length) % 1;
    const p = this.curve.getPointAt(this.s);
    const ahead = this.curve.getPointAt((this.s + 30 / this.length) % 1);
    const tangent = ahead.clone().sub(p).normalize();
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
    // The chase camera trails behind and above, lagging the turns like a player's.
    const back = new Vector3(Math.cos(heading), 0, Math.sin(heading));
    const wantPos = this.position.clone().addScaledVector(back, -11).add(new Vector3(0, 3.2, 0));
    const wantLook = this.position.clone().addScaledVector(back, 40).add(new Vector3(0, 4.5, 0));
    if (!this.started) {
      this.camPos.copy(wantPos);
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
