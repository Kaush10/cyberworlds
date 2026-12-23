import type { View } from './camera';
import { clamp, type Vec3 } from './math';

/** Photo Mode's free orbit. The world is frozen around it. */
export interface PhotoRig {
  yaw: number;
  pitch: number;
  distance: number;
  /** Vertical field of view in degrees. */
  lens: number;
  /** Height of the subject point above the craft. */
  lift: number;
}

export function photoRigFrom(view: View, subject: Vec3): PhotoRig {
  const dx = view.position.x - subject.x;
  const dy = view.position.y - subject.y - 1;
  const dz = view.position.z - subject.z;
  const distance = Math.hypot(dx, dy, dz);
  return { yaw: Math.atan2(dx, dz), pitch: Math.asin(dy / distance), distance, lens: view.fov, lift: 1 };
}

export function movePhoto(rig: PhotoRig, by: { yaw: number; pitch: number; zoom: number; lens: number; lift: number }): void {
  rig.yaw += by.yaw;
  rig.pitch = clamp(rig.pitch + by.pitch, -0.35, 1.45);
  rig.distance = clamp(rig.distance * Math.exp(by.zoom), 5, 260);
  rig.lens = clamp(rig.lens + by.lens, 14, 95);
  rig.lift = clamp(rig.lift + by.lift, -4, 60);
}

export function photoView(rig: PhotoRig, subject: Vec3, floor: (x: number, z: number) => number, out: View): View {
  const flat = Math.cos(rig.pitch) * rig.distance;
  out.look.x = subject.x;
  out.look.y = subject.y + rig.lift;
  out.look.z = subject.z;
  out.position.x = subject.x + Math.sin(rig.yaw) * flat;
  out.position.z = subject.z + Math.cos(rig.yaw) * flat;
  const low = floor(out.position.x, out.position.z) + 0.7;
  out.position.y = Math.max(low, subject.y + rig.lift + Math.sin(rig.pitch) * rig.distance);
  out.fov = rig.lens;
  out.roll = 0;
  return out;
}

/** Half the height of a full-frame sensor, for turning a vertical field of view into a focal length. */
const HALF_FRAME_MM = 12;

export const focalLength = (fovDegrees: number): number => HALF_FRAME_MM / Math.tan((fovDegrees * Math.PI) / 360);

/** Sharp at the craft. A long lens close in throws the distance out of focus, a wide or far one keeps it all. */
export function photoFocus(rig: PhotoRig): { distance: number; strength: number } {
  return { distance: rig.distance, strength: clamp((0.13 * focalLength(rig.lens)) / rig.distance, 0, 1) };
}
