import type { Framing } from './follow';
import type { Tuning } from './skiff';

export interface Feel {
  tuning: Tuning;
  framing: Framing;
}

/** Three feels, all meant to be good, for the owner to choose between with their own hands. */
export const FEELS: readonly Feel[] = [
  {
    tuning: {
      name: 'calm', cruise: 11, rhythmCruise: 13, surge: 20, surgeSeconds: 1.7, stroke: 1.05, pulse: 0.3,
      turn: 0.95, lockTurn: 1.55, bite: 9, lean: 0.15, lockLean: 0.3, grip: 4, edgeGrip: 7, digIn: 0.7,
      drag: { linear: 0.24, quad: 0.012, still: 0.4 }, leap: 6.5, sink: 1.2, glideFloor: 10,
    },
    framing: {
      distance: 12, height: 2.6, fov: 50, lead: 0.5, ahead: 16, lookUp: 1.9, roll: 0,
      breathe: { distance: 0.1, fov: 0.45 }, rush: { distance: 1.6, fov: 8, ahead: 8 },
    },
  },
  {
    tuning: {
      name: 'lively', cruise: 13, rhythmCruise: 15.5, surge: 23, surgeSeconds: 1.5, stroke: 0.9, pulse: 0.45,
      turn: 1.2, lockTurn: 2.0, bite: 11, lean: 0.19, lockLean: 0.38, grip: 4.5, edgeGrip: 8, digIn: 0.55,
      drag: { linear: 0.22, quad: 0.011, still: 0.35 }, leap: 7.2, sink: 1.5, glideFloor: 12,
    },
    framing: {
      distance: 11, height: 2.3, fov: 52, lead: 0.6, ahead: 17, lookUp: 1.8, roll: 0.03,
      breathe: { distance: 0.12, fov: 0.55 }, rush: { distance: 2, fov: 10, ahead: 10 },
    },
  },
  {
    tuning: {
      name: 'daring', cruise: 15, rhythmCruise: 16.5, surge: 25, surgeSeconds: 1.4, stroke: 0.8, pulse: 0.55,
      turn: 1.4, lockTurn: 2.45, bite: 14, lean: 0.24, lockLean: 0.48, grip: 5, edgeGrip: 9.5, digIn: 0.45,
      drag: { linear: 0.2, quad: 0.01, still: 0.3 }, leap: 8, sink: 1.9, glideFloor: 14,
    },
    framing: {
      distance: 10, height: 2.0, fov: 54, lead: 0.7, ahead: 19, lookUp: 1.7, roll: 0.05,
      breathe: { distance: 0.14, fov: 0.65 }, rush: { distance: 2.4, fov: 12, ahead: 12 },
    },
  },
];
