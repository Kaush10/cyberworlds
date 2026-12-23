import { clamp, lerp, lerpAngle, vec, type Vec3 } from './math';

/** What the renderer needs. Everything here is safe to interpolate. */
export interface View {
  position: Vec3;
  look: Vec3;
  /** Vertical field of view in degrees. */
  fov: number;
  roll: number;
}

export const RAD = Math.PI / 180;
/** An assumed landscape frame, for fitting the realm across it. */
export const ASPECT = 1.6;

export const newView = (): View => ({ position: vec(), look: vec(), fov: 58, roll: 0 });

export const smootherstep = (t: number): number => {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/**
 * A view described about a centre: where the eye sits (bearing, reach, rise) and where it gazes (heading, elevation,
 * distance). Blending in these terms swings round the craft instead of cutting through it, and turns the gaze
 * instead of sliding its target point across the world.
 */
export interface Pose {
  bearing: number;
  reach: number;
  rise: number;
  heading: number;
  elevation: number;
  distance: number;
  fov: number;
  roll: number;
}

export const newPose = (): Pose => ({ bearing: 0, reach: 1, rise: 0, heading: 0, elevation: 0, distance: 1, fov: 58, roll: 0 });

export function toPose(v: View, c: Vec3, out: Pose): Pose {
  const px = v.position.x - c.x;
  const pz = v.position.z - c.z;
  const gx = v.look.x - v.position.x;
  const gy = v.look.y - v.position.y;
  const gz = v.look.z - v.position.z;
  const flat = Math.hypot(gx, gz);
  out.bearing = Math.atan2(px, pz);
  out.reach = Math.hypot(px, pz);
  out.rise = v.position.y - c.y;
  out.heading = Math.atan2(gx, gz);
  out.elevation = Math.atan2(gy, flat);
  out.distance = Math.hypot(flat, gy);
  out.fov = v.fov;
  out.roll = v.roll;
  return out;
}

export function fromPose(p: Pose, c: Vec3, out: View): View {
  out.position.x = c.x + Math.sin(p.bearing) * p.reach;
  out.position.y = c.y + p.rise;
  out.position.z = c.z + Math.cos(p.bearing) * p.reach;
  const flat = Math.cos(p.elevation) * p.distance;
  out.look.x = out.position.x + Math.sin(p.heading) * flat;
  out.look.y = out.position.y + Math.sin(p.elevation) * p.distance;
  out.look.z = out.position.z + Math.cos(p.heading) * flat;
  out.fov = p.fov;
  out.roll = p.roll;
  return out;
}

/** Mixes two poses by `w`, turning the eye round the centre and the gaze with it. `out` may be `a`. */
export function mixPose(a: Pose, b: Pose, w: number, out: Pose): Pose {
  const off = lerpAngle(a.heading - a.bearing, b.heading - b.bearing, w);
  out.bearing = lerpAngle(a.bearing, b.bearing, w);
  out.heading = out.bearing + off;
  out.reach = lerp(a.reach, b.reach, w);
  out.rise = lerp(a.rise, b.rise, w);
  out.elevation = lerp(a.elevation, b.elevation, w);
  out.distance = lerp(a.distance, b.distance, w);
  out.fov = lerp(a.fov, b.fov, w);
  out.roll = lerp(a.roll, b.roll, w);
  return out;
}

/** Sets a view from an eye, a gaze heading and elevation, and a lens. */
export function aimView(out: View, x: number, y: number, z: number, heading: number, elevation: number, fov: number): void {
  out.position.x = x;
  out.position.y = y;
  out.position.z = z;
  out.look.x = x + Math.sin(heading) * Math.cos(elevation) * 60;
  out.look.y = y + Math.sin(elevation) * 60;
  out.look.z = z + Math.cos(heading) * Math.cos(elevation) * 60;
  out.fov = fov;
  out.roll = 0;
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
