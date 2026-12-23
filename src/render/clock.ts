import { clamp } from '../sim/math';

/** Longest step a piece integrates in one frame. A longer gap is treated as a cut. */
export const MAX_STEP = 0.1;

/**
 * Seconds of simulated time since the previous call, read from the interpolated frame clock that also poses the craft.
 * It is smooth at any refresh rate and exactly 0 while the world is frozen.
 */
export function frameClock(): (time: number) => number {
  let last = Number.NaN;
  return (time) => {
    const dt = Number.isNaN(last) ? 0 : clamp(time - last, 0, MAX_STEP);
    last = time;
    return dt;
  };
}
