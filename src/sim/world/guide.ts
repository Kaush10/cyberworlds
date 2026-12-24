import { clamp, dist, type Vec3 } from './space';
import { sound } from './step';
import type { WorldPlan, WorldState } from './types';

/**
 * How a world shows the way without a word or a marker. There is always one next thing. While the player gets nearer
 * to it nothing happens; after a while of getting no nearer the Voyager turns its light to it, the eye goes round to see
 * it, and it calls, softly, with a light and a note of its own.
 */

/** What is worth going to next: where to look, and where to go if that is somewhere else; the organ there, if it has one. */
export interface Next {
  id: string;
  at: Vec3;
  ear?: string;
  /** There is nothing else to look at here: it is looked at from the first. */
  plain?: boolean;
}

export interface Guide {
  id: string;
  /** The nearest the Voyager has come to it, and seconds since it last came nearer. */
  best: number;
  lost: number;
  pull: number;
  called: number;
}
export const newGuide = (): Guide => ({ id: '', best: Infinity, lost: 0, pull: 0, called: -Infinity });

/** Seconds without coming nearer before the Voyager looks; seconds between calls; metres that count as nearer. */
const PATIENCE = 8;
const CALLS = 4;
const NEARER = 4;
/** Metres off its nearest from which coming back counts as coming nearer. */
const AWAY = 30;

/** One step of it: counts how long the player has come no nearer to `to`, and lets the Voyager say so. */
export function lead(plan: WorldPlan, state: WorldState, g: Guide, to: Next | undefined, dt: number): void {
  if (to?.id !== g.id) Object.assign(g, { id: to?.id ?? '', best: Infinity, lost: 0, called: -Infinity });
  if (!to) {
    g.pull = Math.max(0, g.pull - dt);
    if (g.pull <= 0) state.heed = undefined;
    return;
  }
  const d = dist(state.voyager.at, to.at);
  const heard = to.ear !== undefined && state.ears.get(to.ear)?.hearing;
  // On a run or in a wind that carries it there is no being lost.
  if (d < g.best - NEARER || heard || state.voyager.run) {
    g.best = Math.min(g.best, d);
    g.lost = 0;
  } else g.lost += dt;
  // Gone far off, it may be come back to: that is getting nearer too.
  if (d > g.best + AWAY) g.best = d;
  const calls = g.lost > PATIENCE;
  g.pull = clamp(g.pull + (calls || to.plain ? dt / 1.5 : -dt / 2.5), 0, 1);
  state.heed = g.pull > 0 ? { at: to.at, pull: g.pull } : undefined;
  if (calls && state.time - g.called > CALLS) {
    g.called = state.time;
    const tone = to.ear ? plan.ears.find((e) => e.id === to.ear)?.tone : undefined;
    sound(state, 'answer', to.at, tone ?? 392, 0.5);
    if (to.ear) state.ears.get(to.ear)!.lit = state.time;
  }
}
