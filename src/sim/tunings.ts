import type { Framing } from './follow';
import type { Tuning } from './voyager';

/** How the Voyager moves and how the eye holds it, in every world. */
export const TUNING: Tuning = { skim: 30, dash: 48, fly: 34, open: 92, rise: 17, soar: 52, turn: 1.25, bite: 7, lean: 0.62 };
export const FRAMING: Framing = {
  near: { distance: 19, fov: 56 },
  fast: { distance: 25, fov: 68 },
  over: 3.4,
  down: 0.1,
  opens: [24, 90],
  falls: 6,
  banks: 0.13,
};
