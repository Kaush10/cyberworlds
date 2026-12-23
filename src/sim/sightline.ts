import { vec, type Vec3 } from './math';
import type { Solids } from './solids';

/** Stone keeps this far from the eye. */
export const CAMERA_RADIUS = 1.3;
/** Where the eye stands to watch a reveal: metres behind the skiff, and above it. */
export const REVEAL_REACH = 20;
export const REVEAL_RISE = 0.6;
/** Radians the eye may stand off the line from the subject through the skiff, tried from the first on either side. */
const SIDES = [0.26, 0.5, 0.75, 1, 1.3] as const;
export const NEAREST_SIDE: number = SIDES[0];
/** Clear width a subject needs round the line of sight: to choose a side, so that stone does not crowd it either, and to keep one. */
const CHOOSE_RADIUS = 3;
const KEEP_RADIUS = 0.8;
/** The subject's own stone, rings and all, reaches this far out from its middle, and never counts as in the way. */
export const SUBJECT_RADIUS = 100;
/** Seconds of its present speed a skiff left alone still covers. */
const GLIDE = 2.8;

/** Where the skiff will have come to by the time a subject is revealed. */
export const glideFrom = (at: Vec3, craft: { vx: number; vz: number }): Vec3 => vec(at.x + craft.vx * GLIDE, at.y, at.z + craft.vz * GLIDE);

/** The eye watching `subject` past a skiff at `anchor`, `side` radians off the line between them. */
export function standOff(anchor: Vec3, subject: Vec3, side: number, out: Vec3): Vec3 {
  const bearing = Math.atan2(anchor.x - subject.x, anchor.z - subject.z) + side;
  out.x = anchor.x + Math.sin(bearing) * REVEAL_REACH;
  out.y = anchor.y + REVEAL_RISE;
  out.z = anchor.z + Math.cos(bearing) * REVEAL_REACH;
  return out;
}

const eye = vec();

function sees(anchor: Vec3, subject: Vec3, side: number, radius: number, solids: Solids, own: number): boolean {
  standOff(anchor, subject, side, eye);
  if (solids.clearFraction(anchor, eye, CAMERA_RADIUS) < 1) return false;
  const length = Math.hypot(subject.x - eye.x, subject.y - eye.y, subject.z - eye.z);
  return solids.clearFraction(eye, subject, radius) * length > length - own - radius;
}

/** Whether a side already taken still shows the subject, whose own stone reaches `own` metres out. */
export const stillSees = (anchor: Vec3, subject: Vec3, side: number, solids: Solids, own = SUBJECT_RADIUS): boolean =>
  sees(anchor, subject, side, KEEP_RADIUS, solids, own);

/** The side nearest the line with a clear sight of the subject, on the hand of `current` first; `current` when there is none. */
export function clearSide(anchor: Vec3, subject: Vec3, current: number, solids: Solids, own = SUBJECT_RADIUS): number {
  const hand = Math.sign(current);
  for (const side of SIDES) {
    if (sees(anchor, subject, side * hand, CHOOSE_RADIUS, solids, own)) return side * hand;
    if (sees(anchor, subject, -side * hand, CHOOSE_RADIUS, solids, own)) return -side * hand;
  }
  return current;
}
