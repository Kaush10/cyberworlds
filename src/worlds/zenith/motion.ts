import { clamp, POSE0, type Pose, qAxis, qConj, qMul, qRot, sub, v3, type Vec3 } from '../../sim/world/space';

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

/**
 * The city as a balance. It turns on a bead on its thread, high over the crown, and leans toward its heavier side. Eight
 * wells, one at the end of each great arm, take water; what they hold runs back to the middle by itself.
 */
export const BEAD = v3(0, 9200, 0);
export const WELLS = 8;
export interface Balance {
  /** Water in each well, 0..1. */
  water: number[];
  /** How far it leans, radians: down in the east, down in the south; and how fast that changes. */
  east: number;
  south: number;
  rates: [number, number];
}
export const level = (): Balance => ({ water: Array.from({ length: WELLS }, () => 0), east: 0, south: 0, rates: [0, 0] });
const DEG = Math.PI / 180;
/** One full well leans it this far, and it never goes further than the most. */
const EACH = 1.2 * DEG, MOST = 3 * DEG;
/** Seconds to fill a well and to empty it; the stiffness and the damping of the balance, for a swing of forty seconds. */
const FILLS = 7, DRAINS = 70, STIFF = (Math.PI * 2 / 40) ** 2, DAMP = 0.16;

/** Moves the balance on. ways are the wells' directions from the thread; filling is the one being filled, if any. */
export function weigh(b: Balance, ways: readonly Vec3[], filling: number | undefined, dt: number): void {
  let e = 0, s = 0;
  b.water.forEach((w, i) => {
    b.water[i] = clamp(w + dt * (i === filling ? 1 / FILLS : -1 / DRAINS), 0, 1);
    e += ways[i]!.x * b.water[i]! * EACH;
    s += ways[i]!.z * b.water[i]! * EACH;
  });
  const most = Math.max(1, Math.hypot(e, s) / MOST);
  b.rates[0] += (STIFF * (e / most - b.east) - DAMP * b.rates[0]) * dt;
  b.rates[1] += (STIFF * (s / most - b.south) - DAMP * b.rates[1]) * dt;
  b.east += b.rates[0] * dt;
  b.south += b.rates[1] * dt;
}
/** The two turns about the bead, in the order the parts carry them: first about x, then about z. */
export const LEANS = { south: v3(1, 0, 0), east: v3(0, 0, -1) } as const;
export function leaned({ east, south }: Pick<Balance, 'east' | 'south'>): Pose {
  if (Math.abs(east) + Math.abs(south) < 1e-7) return POSE0;
  const q = qMul(qAxis(LEANS.south, south), qAxis(LEANS.east, east));
  return { p: sub(BEAD, qRot(q, BEAD)), q };
}
