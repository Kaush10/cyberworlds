/** The barges of the Cut, creeping both ways, and the one place that says where each is: its picture and its solid ask here. */

/** Metres of the canals they work, from out in the low city to past the first bridge. */
const RUN = { from: 1400, to: 3420 } as const;
const LONG = RUN.to - RUN.from;
/** They keep to their right and leave the middle free: a line of slow ones there, and an outer one. */
const LANES = [18, 30] as const;

export interface Barge {
  x: number;
  /** Where along the run it was at the start of the clock, and how fast it goes, forward or back, m/s. */
  z: number;
  speed: number;
  yaw: number;
  /** Metres long; the shape is drawn 26. */
  length: number;
}

/** The design's own boats, put in their lanes. */
export const barges = (list: readonly (readonly number[])[]): Barge[] =>
  list.map(([x, , z, yaw, length]) => {
    const go = Math.sin(yaw!) > 0 ? -1 : 1;
    const outer = Math.abs(x!) > 23;
    return { x: go * LANES[outer ? 1 : 0], z: z!, speed: go * (outer ? 3.6 : 2.6), yaw: yaw!, length: length! };
  });

/** Where one is at a moment: along the canal, its size as it comes out of the haze at either end, and how it turns and floats. */
export function bargeAt(b: Barge, t: number): { z: number; y: number; yaw: number; grown: number } {
  const z = (((b.z + b.speed * t - RUN.from) % LONG) + LONG) % LONG + RUN.from;
  const grow = (d: number) => ((v) => v * v * (3 - 2 * v))(Math.min(1, Math.max(0, d / 12)));
  return { z, y: Math.sin(t * 0.6 + b.z) * 0.07, yaw: b.yaw + Math.sin(t * 0.07 + b.x) * 0.05, grown: grow(z - RUN.from) * grow(RUN.to - z) };
}
