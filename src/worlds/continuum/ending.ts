import type { Moment } from './hours';

/** Seconds at which each of the six worlds answers, and how long the ending runs. */
export const ANSWERS = [9, 22, 26, 29.5, 32.5, 35] as const;
export const ENDING = 52;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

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
    six: ANSWERS.map((at, i) => {
      const up = smooth(at, at + 3.2, t);
      // It comes up past itself and settles; then they take turns, one slow swell at a time.
      const flare = 0.5 * Math.exp(-(((t - at - 3) / 1.3) ** 2));
      const turn = Math.max(0, Math.cos(((t - 40) / 9 - i / 6) * 2 * Math.PI)) ** 6;
      return up * (1 + flare + 0.55 * all * turn);
    }),
    since: t - ANSWERS[0] - 1,
    low: smooth(16, 50, t),
    open: smooth(36, 43, t),
  };
}
