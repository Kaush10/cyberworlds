import { kindled, swell } from '../../render/constellation';
import { smoothstep as smooth } from '../../sim/math';
import type { Moment } from './hours';

/** Seconds at which each of the six worlds answers, and how long the ending runs. */
export const ANSWERS = [9, 22, 26, 29.5, 32.5, 35] as const;
export const ENDING = 52;

export interface EndingState {
  hour: Moment;
  /** How bright each of the six is. */
  six: number[];
  /** Seconds since the first of them shone; below 0 before it. */
  since: number;
  /** How far the fires have burned down, with nobody feeding them. */
  low: number;
  /** How far the Voyager has opened, from rest to water. */
  open: number;
}

/** The end of the game at a second of its clock: before, the first light, all six, and the sky getting on toward day. */
export function ending(t: number): EndingState {
  const all = smooth(38, 44, t);
  return {
    hour: { from: 'before', to: 'after', mix: smooth(12, 46, t) },
    six: ANSWERS.map((at, i) => kindled(t - at) + all * swell(t - 40, i)),
    since: t - ANSWERS[0] - 1,
    low: smooth(16, 50, t),
    open: smooth(36, 43, t),
  };
}
