import type { Framing } from './follow';
import type { Tuning } from './voyager';

export interface Feel {
  tuning: Tuning;
  framing: Framing;
}

/** Three feels, all meant to be good, for the owner to choose between with their own hands. */
export const FEELS: readonly Feel[] = [
  {
    tuning: {
      name: 'calm', cruise: 14, run: 62, engage: 2.4, turn: 1.25, bite: 11, lean: 0.2, grip: 4.5, accel: 11, coast: 0.55,
      leap: 8, sink: 2.2, climb: 11, glideFloor: 15,
    },
    framing: {
      close: { distance: 23, height: 3.8, fov: 52, ahead: 18, lookUp: 1.6 },
      run: { distance: 19.5, height: 3.6, fov: 62, ahead: 40, lookUp: 1.4 },
      lead: 0.45, tipUp: 0.24,
    },
  },
  {
    tuning: {
      name: 'lively', cruise: 17, run: 75, engage: 2, turn: 1.5, bite: 13, lean: 0.25, grip: 5, accel: 14, coast: 0.5,
      leap: 9, sink: 2.6, climb: 13, glideFloor: 18,
    },
    framing: {
      close: { distance: 22.5, height: 3.6, fov: 54, ahead: 20, lookUp: 1.5 },
      run: { distance: 19, height: 3.4, fov: 65, ahead: 45, lookUp: 1.3 },
      lead: 0.55, tipUp: 0.26,
    },
  },
  {
    tuning: {
      name: 'daring', cruise: 20, run: 88, engage: 1.6, turn: 1.75, bite: 15, lean: 0.3, grip: 5.5, accel: 17, coast: 0.45,
      leap: 10, sink: 3, climb: 15, glideFloor: 21,
    },
    framing: {
      close: { distance: 22, height: 3.4, fov: 56, ahead: 22, lookUp: 1.4 },
      run: { distance: 18.5, height: 3.2, fov: 68, ahead: 50, lookUp: 1.2 },
      lead: 0.65, tipUp: 0.28,
    },
  },
];
