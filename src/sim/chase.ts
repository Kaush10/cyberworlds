import type { Vista } from '../realms/types';
import type { Look } from './camera';
import type { Craft } from './craft';
import type { FlowSample } from './flow';
import { clamp, lerp, lerpAngle, smoothstep, spring, stepAngleSpring, stepSpring, vec, wrapAngle, type Spring } from './math';
import { newView, RAD } from './view';

/** How far from the middle of the frame a tall sight's crown and the skiff's hub may sit, so that neither loses its edge. */
const VISTA_EDGE = { top: 0.8, skiff: 0.72 };
/** Degrees the lens may open for it. */
const VISTA_OPEN = 13;

/** Third-person rig. Angles, distance and height are critically damped; position follows from them. */
export class ChaseCamera {
  /** Where the rig would put the eye, before stone and water have their say. */
  readonly view = newView();
  /** The smoothed point on the craft the rig orbits. */
  readonly anchor = vec();
  private readonly yaw: Spring;
  private readonly pitch = spring(0.13);
  private readonly distance = spring(12);
  private readonly anchorY: Spring;
  private readonly fov = spring(58);
  private readonly tilt = spring(0);
  /** The frame's roll, which leans with the skiff's bank but eases, so reversing a turn never whips the horizon. */
  private readonly horizon = spring(0);
  private readonly lead = { x: spring(0), z: spring(0) };
  private readonly pull = spring(0);
  /** The last vista the craft came near; kept after it leaves, so the pull fades out instead of cutting off. */
  private vistaAt: Vista | null = null;

  constructor(craft: Craft) {
    this.yaw = spring(craft.yaw);
    this.anchorY = spring(craft.y);
  }

  step(craft: Craft, look: Look, vistas: readonly Vista[], air: FlowSample, steady: boolean, dt: number): void {
    const lift = 1 - craft.skim;
    const speed = Math.hypot(craft.vx, craft.vz);
    const pace = smoothstep(10, 70, speed);

    let vista = 0;
    for (const v of vistas) {
      const w = 1 - smoothstep(v.radius * 0.5, v.radius, Math.hypot(craft.x - v.x, craft.z - v.z));
      if (w > vista) {
        vista = w;
        this.vistaAt = v;
      }
    }
    const calmTurn = 1 - smoothstep(0.15, 0.6, Math.abs(craft.yawRate));
    stepSpring(this.pull, vista * calmTurn, 1.1, dt);

    const travel = speed > 6 ? Math.atan2(-craft.vx, -craft.vz) : craft.yaw;
    let wantYaw = lerpAngle(craft.yaw, travel, 0.35 * smoothstep(6, 20, speed));
    const wantPitch = lerp(0.15, 0.1, pace) - craft.pitch * 0.55 * lift;
    let wantTilt = 0;
    let wantFov = lerp(56, 71, pace) + lift * 2;
    const vistaAt = this.vistaAt;
    if (vistaAt) {
      // Let go of the view smoothly as it leaves the frame, and before the craft is close enough to whip it round.
      const dx = craft.x - vistaAt.look.x;
      const dz = craft.z - vistaAt.look.z;
      const away = Math.hypot(dx, dz);
      const toward = wrapAngle(Math.atan2(dx, dz) - wantYaw);
      const ahead = 1 - smoothstep(0.9, 1.3, Math.abs(toward));
      wantYaw += clamp(toward, -0.24, 0.24) * ahead * smoothstep(40, 120, away) * this.pull.value;
      // Lift the gaze and open the lens until the whole silhouette fits above the skiff, then let both down again
      // as the craft passes beneath. Angles are taken from where the eye sits now.
      const facing = (1 - smoothstep(0.5, 1.2, Math.abs(toward))) * this.pull.value;
      if (vistaAt.top !== undefined && facing > 0) {
        const reach = this.distance.value;
        const flat = Math.cos(this.pitch.value) * reach;
        const rise = Math.sin(this.pitch.value) * reach + 2.6;
        const base = Math.atan2(1.1 - Math.sin(this.pitch.value) * (reach + 26), flat + 26 * Math.cos(this.pitch.value));
        const skiff = Math.atan2(-rise + 0.2, flat);
        const top = Math.atan2(vistaAt.top - craft.y - rise, away + flat);
        const half = (this.fov.value * RAD) / 2;
        const gaze = clamp(top - VISTA_EDGE.top * half, base, skiff + VISTA_EDGE.skiff * half);
        wantTilt += (gaze - base) * facing;
        wantFov += clamp((2 * (top - skiff)) / (VISTA_EDGE.top + VISTA_EDGE.skiff) / RAD - wantFov, 0, VISTA_OPEN) * facing;
      }
      wantFov -= this.pull.value * 2;
    }

    // Thermals and dives: open the lens and look the way the craft is going, a little, never enough to swim.
    if (!steady) {
      const climb = smoothstep(3, 22, craft.vy) * lift;
      const thermal = climb * smoothstep(0.1, 0.6, air.liftStrength);
      const dive = smoothstep(6, 36, -craft.vy) * lift;
      wantTilt += climb * 0.09 - dive * 0.11;
      wantFov += thermal * 5 + dive * 5;
    }

    // A dive or climb is fed forward, so the craft holds its place on screen instead of sinking out of frame; over
    // water the bob of the swell is left to the spring, which keeps the horizon still.
    this.anchorY.value += craft.vy * lift * dt;
    stepAngleSpring(this.yaw, wantYaw, 4.6, dt);
    stepSpring(this.pitch, wantPitch, 4.2, dt);
    stepSpring(this.anchorY, craft.y, 9, dt);
    stepSpring(this.tilt, wantTilt, 2.2, dt);
    stepSpring(this.distance, lerp(10.5, 13.5, lift) + pace * 3 + this.pull.value * (vistaAt?.pull ?? 0), 2.6, dt);
    stepSpring(this.fov, steady ? Math.min(wantFov, 64) : wantFov, 2.4, dt);
    stepSpring(this.lead.x, craft.vx * 0.2, 3.2, dt);
    stepSpring(this.lead.z, craft.vz * 0.2, 3.2, dt);

    const yaw = this.yaw.value + look.yaw;
    const pitch = clamp(this.pitch.value + look.pitch, -1.1, 1.3);
    const anchor = this.anchor;
    anchor.x = craft.x;
    anchor.y = this.anchorY.value + 1.5;
    anchor.z = craft.z;
    const reach = this.distance.value;
    const flat = Math.cos(pitch);
    const p = this.view.position;
    p.x = anchor.x + Math.sin(yaw) * flat * reach;
    p.y = anchor.y + Math.sin(pitch) * reach + 1.1;
    p.z = anchor.z + Math.cos(yaw) * flat * reach;

    // Look past the craft along the view, so the horizon and not the hull owns the frame.
    const ahead = 26;
    this.view.look.x = anchor.x - Math.sin(yaw) * flat * ahead + this.lead.x.value;
    this.view.look.y = anchor.y - Math.sin(pitch) * ahead + 2.2 + Math.tan(this.tilt.value) * (ahead + reach) * flat;
    this.view.look.z = anchor.z - Math.cos(yaw) * flat * ahead + this.lead.z.value;
    this.view.fov = this.fov.value;
    stepSpring(this.horizon, craft.roll * lerp(0.1, 0.24, lift), 3.5, dt);
    this.view.roll = this.horizon.value;
  }
}
