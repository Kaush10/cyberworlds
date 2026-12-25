import { type Pose, qAxis, qConj, qMul, v3, type Vec3 } from '../../sim/world/space';

/** How things move here of themselves: the towns in the wind, and the one that is let go. The picture and the world read the same. */

/** A town hangs a neck below its arm's end: its size is 1 for a great one. */
export const NECK = 130;

/** The nth town's swing in the wind about its mouth: a pendulum in a plane of its own, `L` metres long. jolt is how much harder it swings. */
export const swingAxis = (n: number): Vec3 => v3(Math.cos(n * 2.4), 0, Math.sin(n * 2.4));
export function swing(n: number, L: number, time: number, jolt: number): number {
  // A pendulum of that length would take longer still; the wind holds it to this.
  const w = (time * Math.PI * 2) / (8 + L / 260) + ((n * 0.618) % 1) * 40;
  return (1.7 / L) * (1 + jolt) * (Math.sin(w) + 0.35 * Math.sin(w * 0.37 + 1));
}
/** Letting go of a town sets all the others swinging: lot is seconds since. */
export const jolted = (lot: number): number => (lot < 0 ? 0 : 5 * Math.min(lot / 2, 1) * Math.exp(-lot / 30));

/** When a town let go touches the cloud, seconds after its mouth opens, and when nothing of it is left to see. */
export const TOUCH = 23.75;
export const GONE = TOUCH + 12;

/** The fall of a town from `rest`: it drops as anything drops, and leans over toward `leans` and on past it. */
export function fallen(rest: Pose, leans: Pose['q'], seconds: number): Pose {
  const t = Math.max(seconds, 0);
  const lean = t < 8.33 ? (t / 8.33) ** 2 : 1 + 0.9 * (1 - Math.exp(-(t - 8.33) / 11));
  const by = qMul(qConj(rest.q), leans), half = Math.hypot(by.x, by.y, by.z), angle = 2 * Math.atan2(half, by.w);
  const q = half < 1e-6 ? rest.q : qMul(rest.q, qAxis(v3(by.x, by.y, by.z), angle * lean));
  // Air holds a town of this size back only near the end.
  return { p: v3(rest.p.x, rest.p.y - 0.5 * 9.81 * t * t, rest.p.z), q };
}
