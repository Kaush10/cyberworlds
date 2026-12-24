import { earAt } from '../../sim/signal/reach';
import { apply, clamp, DEG, dist, POSE0, v3, type Vec3 } from '../../sim/world/space';
import { sound } from '../../sim/world/step';
import type { WorldPlan, WorldState } from '../../sim/world/types';
import { bayPoint, RIBS, ribHead, ROUTE_RIB } from './bay';
import { onRing } from './ring';
import { LAKES, onLake, waterOf } from './panes';
import { lakeOf, LEAP, overLake, RAINS_UP, TEAR_MIDDLE } from './plan';

/**
 * How the world shows the way without a word or a marker. There is always one next thing. While the player gets nearer
 * to it nothing happens; after a while of getting no nearer the Voyager turns its light to it, the eye goes round to see
 * it, and it calls, softly, with a light and a note of its own.
 */

/** What is worth going to next: where to look, and where to go if that is somewhere else; the organ there, if it has one. */
export interface Next {
  id: string;
  at: Vec3;
  ear?: string;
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
/** Metres from which the next organ glows at the Voyager, and from which it breathes. */
const GLOWS = 170;
const CLOSE = 50;
/** On the first still water nothing is asked for this long. */
const PEACE = 14;

/** A shard in its shoe has been tilted once it stands this far up. */
export const TILTED = 30 * DEG;

/** The one next thing, by what has happened and where the Voyager is; nothing while the world itself is speaking. */
export function next(plan: WorldPlan, state: WorldState): Next | undefined {
  const { beats } = state.story;
  const v = state.voyager;
  const ear = (id: string): Next => ({ id, ear: id, at: earAt(state, plan.ears.find((e) => e.id === id)!) });
  const ring = state.poses.get('ring') ?? POSE0;
  if (v.mode === 'adrift') return undefined;
  if (beats.has('beam')) return undefined;
  if (state.ears.get('governor')?.latched) return beats.has('risen') ? ear('sender') : undefined;
  if (v.seat) return ear('governor');
  if (state.inside.has('house')) return { id: 'seat', at: apply(state.poses.get('governor') ?? POSE0, plan.seats[0]!.at) };
  if (!beats.has('shards') && !beats.has('descendants')) {
    // Through the tear, or round by the rim, to the light on the water.
    const through = v.at.z < TEAR_MIDDLE.z + 40 || v.at.x < 200 || (v.at.y < 100 && v.at.z < -200);
    return through ? { id: 'water', at: v3(260, 4, -500) } : { id: 'tear', at: TEAR_MIDDLE };
  }
  if (!beats.has('drive-broke')) {
    // The shard in its shoe throws the sun on the drive; whoever is at the drive already needs no telling.
    const [ramp, drive] = [ear('ramp'), ear('drive')];
    return (state.angles.get('ramp') ?? 0) < TILTED && v.at.y < 60 && dist(v.at, ramp.at) < dist(v.at, drive.at) ? ramp : drive;
  }
  if (v.at.y < 60 || !beats.has('wound')) {
    const u = RIBS[ROUTE_RIB]!;
    const off = dist(v.at, bayPoint(u, 24, 6));
    return state.swells.length > 0 ? undefined : { id: 'rib', at: off > 60 ? ribHead(ROUTE_RIB) : bayPoint(u, 6, 30) };
  }
  if (v.at.x > 1250 && v.at.y < 480) return state.story.since < PEACE ? undefined : { id: 'street', at: onRing(1225, 584, 16) };
  if (v.at.y < 470 && v.at.x > 280) {
    // Up the stair: the thread that falls to the lake it is on, and off the last one by its lit curb.
    const lake = LAKES.filter((l) => l.slat && v.at.x > l.x0 - 20 && v.at.x < l.x1 + 20 && v.at.y > waterOf(l) - 4).sort((a, b) => b.s - a.s)[0];
    if (lake && lake.s >= LEAP.row) {
      const curb = overLake(lakeOf(LEAP.row, LEAP.x1 - 4), LEAP.x1 - 4, -9, 3);
      return { id: 'leap', at: apply(ring, curb) };
    }
    const row = (lake?.s ?? LAKES[0]!.s) + 32;
    const up = RAINS_UP.get(row)!;
    const foot = onLake(lakeOf(row, up), up, -16.4);
    return { id: `rain-${row}`, at: v3(up, foot.y - 9, foot.z + 2.5) };
  }
  return { id: 'crown', at: apply(ring, v3(0, 2030, 40)) };
}

/** The work of the few organs that want a held call. */
const HELD: ReadonlySet<string> = new Set(['ramp', 'drive', 'restart', 'send']);

/** How much an organ still asks for a held call, 0..1: once touched it goes on glowing and breathing until it has it. */
export function asks(plan: WorldPlan, state: WorldState, touched: ReadonlySet<string>, ear: WorldPlan['ears'][number]): number {
  const st = state.ears.get(ear.id);
  if (!HELD.has(ear.job) || !st || st.latched || st.hearing) return 0;
  const here = next(plan, state)?.ear === ear.id;
  const open: Record<string, boolean> = {
    ramp: !state.story.beats.has('drive-broke') && (state.angles.get('ramp') ?? 0) < TILTED,
    drive: !state.story.beats.has('drive-broke'),
    // The governor's glass glows at whoever comes into the room, and breathes once they are in the seat.
    restart: here || state.inside.has('house'),
    send: here,
  };
  if (!open[ear.job]) return 0;
  // The next one glows at whoever comes near it, and breathes once it has been touched or shown, or stands close by.
  const near = dist(state.voyager.at, earAt(state, ear));
  if (here && (touched.has(ear.id) || state.heed !== undefined || ear.seat !== undefined || near < CLOSE)) return 1;
  return touched.has(ear.id) || ear.job === 'restart' || (here && near < GLOWS) ? 0.45 : 0;
}

/** One step of it: counts how long the player has come no nearer, and lets the Voyager say so. */
export function guide(plan: WorldPlan, state: WorldState, g: Guide, dt: number): void {
  const to = next(plan, state);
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
  // Within the house there is one thing to look at, and it is looked at from the door.
  g.pull = clamp(g.pull + (calls || to.id === 'seat' ? dt / 1.5 : -dt / 2.5), 0, 1);
  state.heed = g.pull > 0 ? { at: to.at, pull: g.pull } : undefined;
  if (calls && state.time - g.called > CALLS) {
    g.called = state.time;
    const tone = to.ear ? plan.ears.find((e) => e.id === to.ear)?.tone : undefined;
    sound(state, 'answer', to.at, tone ?? 392, 0.5);
    if (to.ear) state.ears.get(to.ear)!.lit = state.time;
  }
}
