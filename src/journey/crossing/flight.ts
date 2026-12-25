import { clamp, damp, spring, stepSpring, wrapAngle } from '../../sim/math';
import { newShell, stepShell } from '../../sim/shell';
import { FRAMING, TUNING } from '../../sim/tunings';
import { asksToMove, newVoyager } from '../../sim/voyager';
import { RESTS } from '../../sim/world/signal';
import type { Hands } from '../../sim/world/voyager';

const DRIFT = 38;
const PACE = { slow: 22, fast: 74 };
/** Metres up and down carry it, for as long as they are held. */
const STRAYS = 30;

/**
 * The Voyager on its way between two worlds: a glide with nothing under it, which answers the hands as it does in a
 * world and, let go, turns back to the light ahead (yaw 0, toward -z). It has no floor and no end.
 */
export class Flight {
  readonly body = newVoyager(0, 0, 0);
  readonly shell = newShell();
  /** The signal it last gave: where, and how long ago. */
  readonly spoke = { x: 0, y: 0, z: 0, ago: 99 };
  readonly eye = { x: 0, y: 0, z: 0, yaw: 0, fov: FRAMING.near.fov };
  private speed = DRIFT;
  private readonly height = spring(0);
  private spoken = false;

  constructor() {
    Object.assign(this.body, { mode: 'lift', touching: 'air', support: 0, y: 0 });
    this.body.glide.value = 1;
    this.follow(1e3);
  }

  step(hands: Hands, dt: number): void {
    const { body: v, spoke } = this;
    const before = { x: v.vx, y: v.vy, z: v.vz };
    v.time += dt;
    v.idle = asksToMove(hands) || hands.signal ? 0 : v.idle + dt;
    const home = v.idle > 1.5 ? clamp(-wrapAngle(v.yaw) * 0.6, -0.3, 0.3) : 0;
    v.yawRate = damp(v.yawRate, -hands.steer * TUNING.turn * 0.55 + home, 3.5, dt);
    v.yaw = wrapAngle(v.yaw + v.yawRate * dt);
    const pace = hands.throttle > 0 ? PACE.fast : hands.throttle < 0 ? PACE.slow : DRIFT;
    this.speed = damp(this.speed, pace, 1.1, dt);
    const strays = (hands.rise ? STRAYS : 0) - (hands.sink ? STRAYS : 0);
    stepSpring(this.height, strays + 3 * Math.sin(v.time * 0.42), strays ? 1.3 : 0.7, dt);
    v.vx = -Math.sin(v.yaw) * this.speed;
    v.vz = -Math.cos(v.yaw) * this.speed;
    v.vy = this.height.velocity;
    v.x += v.vx * dt;
    v.z += v.vz * dt;
    v.y = this.height.value;
    v.ax = (v.vx - before.x) / dt;
    v.ay = (v.vy - before.y) / dt;
    v.az = (v.vz - before.z) / dt;
    stepSpring(v.roll, v.yawRate * 0.62, 5, dt);
    stepSpring(v.pitch, Math.atan2(v.vy, this.speed) * 0.8, 4, dt);
    spoke.ago += dt;
    if (hands.signal && !this.spoken && spoke.ago > RESTS) Object.assign(spoke, { x: v.x, y: v.y, z: v.z, ago: 0 });
    this.spoken = hands.signal;
    stepShell(this.shell, v, hands.steer, [], 0, dt);
    this.follow(dt);
  }

  /** The eye keeps where it keeps in a world: behind and a little over, swinging round after the turn. */
  private follow(dt: number): void {
    const { eye, body: v } = this;
    const fast = clamp((this.speed - DRIFT) / (PACE.fast - DRIFT), 0, 1);
    const { near: { distance, fov }, over: height } = FRAMING;
    eye.yaw = wrapAngle(eye.yaw + wrapAngle(v.yaw - eye.yaw) * (1 - Math.exp(-2.6 * dt)));
    eye.x = v.x + Math.sin(eye.yaw) * distance;
    eye.z = v.z + Math.cos(eye.yaw) * distance;
    eye.y = damp(eye.y, v.y + height, 3, dt);
    eye.fov = damp(eye.fov, fov + 7 * fast, 1.5, dt);
  }
}
