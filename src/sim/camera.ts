import type { Vista } from '../realms/types';
import type { Craft } from './craft';
import { clamp, lerp, lerpAngle, smoothstep, spring, stepAngleSpring, stepSpring, vec, wrapAngle, type Spring, type Vec3 } from './math';
import { newHit, type Hit, type Solids } from './solids';

/** What the renderer needs. Everything here is safe to interpolate. */
export interface View {
  position: Vec3;
  look: Vec3;
  /** Vertical field of view in degrees. */
  fov: number;
  roll: number;
}

export interface Look {
  /** Player's free look, radians, eased back to zero when released. */
  yaw: number;
  pitch: number;
}

export interface Focus {
  at: Vec3;
  /** Seconds left. */
  left: number;
  total: number;
}

const CAMERA_RADIUS = 1.3;
const WATER_CLEARANCE = 1.1;
/** How far above the floor the camera starts to be held off it. */
const FLOOR_SOFTNESS = 0.6;

export const newView = (): View => ({ position: vec(), look: vec(), fov: 58, roll: 0 });

/** Third-person rig. Angles, distance and height are critically damped; position follows from them. */
export class ChaseCamera {
  readonly view = newView();
  private readonly yaw: Spring;
  private readonly pitch = spring(0.13);
  private readonly distance = spring(12);
  private readonly anchorY: Spring;
  private readonly fov = spring(58);
  private readonly lead = { x: spring(0), z: spring(0) };
  private readonly pull = spring(0);
  private readonly clear = spring(1);
  private readonly floor: Spring;
  /** Focus bearing relative to the chase heading, unwrapped so a target straight behind never flips sides. */
  private focusTurn = 0;
  /** The last vista the craft came near; kept after it leaves, so the pull fades out instead of cutting off. */
  private vistaAt: Vista | null = null;
  private readonly hit: Hit = newHit();

  constructor(craft: Craft) {
    this.yaw = spring(craft.yaw);
    this.anchorY = spring(craft.y);
    this.floor = spring(craft.y - 1);
  }

  step(craft: Craft, look: Look, focus: Focus | null, vistas: readonly Vista[], solids: Solids, floor: number, dt: number): void {
    const air = 1 - craft.skim;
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
    let wantPitch = lerp(0.15, 0.1, pace) - craft.pitch * 0.55 * air;
    const vistaAt = this.vistaAt;
    if (vistaAt) {
      // Let go of the view smoothly as it leaves the frame, and before the craft is close enough to whip it round.
      const dx = craft.x - vistaAt.look.x;
      const dz = craft.z - vistaAt.look.z;
      const toward = wrapAngle(Math.atan2(dx, dz) - wantYaw);
      const hold = (1 - smoothstep(0.9, 1.3, Math.abs(toward))) * smoothstep(40, 120, Math.hypot(dx, dz));
      wantYaw += clamp(toward, -0.24, 0.24) * hold * this.pull.value;
    }
    let attention = 0;
    if (focus) {
      const age = focus.total - focus.left;
      attention = smoothstep(0, 1.6, age) * smoothstep(0, 2, focus.left);
      const dx = focus.at.x - craft.x;
      const dz = focus.at.z - craft.z;
      this.focusTurn += wrapAngle(Math.atan2(-dx, -dz) - wantYaw - this.focusTurn);
      wantYaw += this.focusTurn * attention;
      wantPitch = lerp(wantPitch, clamp(-Math.atan2(focus.at.y - craft.y, Math.hypot(dx, dz)) * 0.75, -0.42, 0.5), attention);
    } else {
      this.focusTurn = 0;
    }

    // A dive or climb is fed forward, so the craft holds its place on screen instead of sinking out of frame; over
    // water the bob of the swell is left to the spring, which keeps the horizon still.
    this.anchorY.value += craft.vy * air * dt;
    stepAngleSpring(this.yaw, wantYaw, lerp(4.6, 2.2, attention), dt);
    stepSpring(this.pitch, wantPitch, lerp(4.2, 2.2, attention), dt);
    stepSpring(this.anchorY, craft.y, 9, dt);
    stepSpring(this.floor, floor, 8, dt);
    stepSpring(this.distance, lerp(10.5, 13.5, air) + pace * 3 + this.pull.value * (vistaAt?.pull ?? 0) + attention * 7, 2.6, dt);
    stepSpring(this.fov, lerp(56, 71, pace) + air * 2 - this.pull.value * 2 - attention * 5, 2.4, dt);
    stepSpring(this.lead.x, craft.vx * 0.2, 3.2, dt);
    stepSpring(this.lead.z, craft.vz * 0.2, 3.2, dt);

    const yaw = this.yaw.value + look.yaw;
    const pitch = clamp(this.pitch.value + look.pitch, -1.1, 1.3);
    const anchor = vec(craft.x, this.anchorY.value + 1.5, craft.z);
    const reach = this.distance.value;
    const flat = Math.cos(pitch);
    const wanted = vec(
      anchor.x + Math.sin(yaw) * flat * reach,
      anchor.y + Math.sin(pitch) * reach + 1.1,
      anchor.z + Math.cos(yaw) * flat * reach,
    );

    // Tuck in briskly when stone comes between and ease back out slowly; both on a spring, so the view never pops.
    // Whatever the spring has not yet caught up on, the stone itself pushes the camera clear of.
    const open = solids.clearFraction(anchor, wanted, CAMERA_RADIUS);
    stepSpring(this.clear, open, open < this.clear.value ? 12 : 2.4, dt);
    const along = clamp(this.clear.value, 0, 1);
    const p = this.view.position;
    p.x = lerp(anchor.x, wanted.x, along);
    p.y = lerp(anchor.y, wanted.y, along);
    p.z = lerp(anchor.z, wanted.z, along);
    solids.nearest(p.x, p.y, p.z, CAMERA_RADIUS, this.hit);
    const inside = CAMERA_RADIUS - this.hit.distance;
    if (inside > 0) {
      p.x += this.hit.nx * inside;
      p.y += this.hit.ny * inside;
      p.z += this.hit.nz * inside;
    }
    const lowest = this.floor.value + WATER_CLEARANCE;
    const above = (p.y - lowest) / FLOOR_SOFTNESS;
    p.y = lowest + FLOOR_SOFTNESS * (Math.max(above, 0) + Math.log1p(Math.exp(-Math.abs(above))));

    // Look past the craft along the view, so the horizon and not the hull owns the frame.
    const ahead = 26;
    this.view.look.x = anchor.x - Math.sin(yaw) * flat * ahead + this.lead.x.value;
    this.view.look.y = anchor.y - Math.sin(pitch) * ahead + 2.2;
    this.view.look.z = anchor.z - Math.cos(yaw) * flat * ahead + this.lead.z.value;
    this.view.fov = this.fov.value;
    this.view.roll = craft.roll * lerp(0.1, 0.24, air);
  }
}

export function blendView(a: View, b: View, t: number, out: View): View {
  for (const key of ['position', 'look'] as const) {
    out[key].x = lerp(a[key].x, b[key].x, t);
    out[key].y = lerp(a[key].y, b[key].y, t);
    out[key].z = lerp(a[key].z, b[key].z, t);
  }
  out.fov = lerp(a.fov, b.fov, t);
  out.roll = lerp(a.roll, b.roll, t);
  return out;
}

export const copyView = (from: View, to: View): View => blendView(from, from, 0, to);
