import { CODA, PHRASE_STARTS, THEME, THEME_BARS, type ThemeNote } from './theme';
import { chordLadder, createRng, hashSeed, pick, pitchClass, type Rng } from './theory';

/**
 * The composer: turns a bar of the form into notes, as data. Nothing here knows about audio,
 * so the whole score can be read, tested and checked for repetition without a sound card.
 */

export type Voice = 'flute' | 'harp' | 'choir' | 'glass' | 'bell' | 'doum' | 'tak' | 'ghost';

/** The bus a note plays on: the solo voice that is always there, or the stem of the relay that brought it. */
export type Part = 'solo' | 'water' | 'resonance' | 'sky';

export interface Note {
  /** Beats from the start of the bar, rubato included. */
  beat: number;
  dur: number;
  degree: number;
  vel: number;
  voice: Voice;
  part: Part;
  pan: number;
  /** Carries the theme, so it may pass through tones outside the chord. */
  lead?: boolean;
}

/** Which relays are awake, by the stem each one brings, and whether the realm is crossing into its finale. */
export interface Ensemble {
  water: boolean;
  resonance: boolean;
  sky: boolean;
  finale: boolean;
}

/**
 * What one statement of the chord cycle does with the theme. `theme` states it, `low` sings it an octave down,
 * `answer` hands it to the newest instrument while the flute echoes from far off, `fragment` remembers two
 * phrases of it, and `rest` leaves only the harmony breathing.
 */
export type Pass = 'theme' | 'low' | 'answer' | 'fragment' | 'rest';

const PLANS: readonly (readonly Pass[])[] = [
  ['theme', 'rest', 'fragment', 'rest', 'low', 'rest'],
  ['theme', 'rest', 'answer', 'fragment'],
  ['theme', 'answer', 'rest', 'theme', 'fragment'],
  ['theme', 'answer', 'theme', 'rest', 'fragment'],
];
const FINALE: readonly Pass[] = ['theme', 'answer', 'theme', 'rest'];

function planLength(e: Ensemble): number {
  return (e.finale ? FINALE : PLANS[awakeCount(e)]!).length;
}

export function awakeCount(e: Ensemble): number {
  return Number(e.water) + Number(e.resonance) + Number(e.sky);
}

export function passAt(pass: number, e: Ensemble): Pass {
  const plan = e.finale ? FINALE : PLANS[awakeCount(e)]!;
  return plan[pass % plan.length]!;
}

export interface BarContext {
  /** Bars since the current section began. */
  bar: number;
  chord: readonly number[];
  modeSize: number;
  ensemble: Ensemble;
  seed: number;
}

const BARS_PER_CHORD = 3;

/** Bars of the theme in which the melody is silent: where the realm is allowed to answer. */
const GAPS = new Set([2, 5, 11]);

export function arrangeBar(c: BarContext): Note[] {
  const pass = Math.floor(c.bar / THEME_BARS);
  const bar = c.bar % THEME_BARS;
  const kind = passAt(pass, c.ensemble);
  // A statement that is not the first of its plan is varied: a descant over the melody, broken chords, a lifted climax.
  const varied = pass % planLength(c.ensemble) > 0;
  const rng = createRng(hashSeed(c.seed, c.bar, 77));
  const e = c.ensemble;
  const notes: Note[] = [];
  const ladder = (lo: number, hi: number) => chordLadder(c.chord, c.modeSize, lo, hi);
  const root = pitchClass(c.chord[0]!, c.modeSize);
  const changing = bar % BARS_PER_CHORD === 0;
  const add = (voice: Voice, part: Part, beat: number, dur: number, degree: number, vel: number, pan = 0) =>
    notes.push({ voice, part, beat, dur, degree, vel, pan });
  const lead = (voice: Voice, part: Part, beat: number, dur: number, degree: number, vel: number, pan = 0) =>
    notes.push({ voice, part, beat, dur, degree, vel, pan, lead: true });

  const melody = THEME.filter((m) => m.bar === bar);
  const sung = kind === 'theme' || kind === 'low' ? melody : [];

  if (kind === 'theme' || kind === 'low') {
    const shift = kind === 'low' ? -7 : 0;
    for (const m of melody) lead('flute', 'solo', m.beat + lean(m, rng), stretch(m), m.degree + shift, shape(m) * (kind === 'low' ? 0.85 : 1));
    // Bowed glass doubles the climax an octave up.
    if (varied && bar === 8 && kind === 'theme') add('glass', 'solo', 0.05, 5, 30, 0.35, 0.3);
  } else if (kind === 'answer') {
    const [voice, part, shift] = e.water ? (['harp', 'water', 0] as const) : e.resonance ? (['choir', 'resonance', -7] as const) : e.sky ? (['glass', 'sky', 7] as const) : (['glass', 'solo', 7] as const);
    for (const m of melody) lead(voice, part, m.beat + lean(m, rng) * 0.5, stretch(m), m.degree + shift, shape(m) * 0.85, voice === 'harp' ? 0.15 : -0.2);
    if (GAPS.has(bar)) echo(bar, notes, rng);
  } else if (kind === 'fragment') {
    if (bar <= 1 || (bar >= 6 && bar <= 8)) for (const m of melody) lead('flute', 'solo', m.beat + lean(m, rng), stretch(m) * 1.15, m.degree, shape(m) * 0.7);
    if (bar === 9 || bar === 10) for (const m of melody) lead('glass', 'solo', m.beat + 0.1, m.dur + 1, m.degree + 7, 0.3, 0.35);
  }

  if (e.water) harp(c, bar, kind, varied, sung.length === 0 && GAPS.has(bar), notes, rng, ladder);

  if (e.resonance && (kind === 'theme' || kind === 'low')) {
    for (const m of sung) {
      if (m.dur < 1) continue;
      const degree = (kind === 'low' ? -7 : 0) + (varied ? harmonyAbove(m.degree, c.chord, c.modeSize) : harmonyBelow(m.degree, c.chord, c.modeSize));
      add('choir', 'resonance', m.beat + 0.04, m.dur + 0.6, degree, 0.8, -0.25);
    }
  }

  if (e.sky) {
    if (kind !== 'rest') drums(bar, kind, notes, rng);
    if (changing && kind !== 'rest') add('bell', 'sky', 0, 6, root + 7, 0.55, rng() * 0.6 - 0.3);
    for (const m of sung) if (m.dur >= 2 && kind === 'theme') add('glass', 'sky', m.beat + 0.08, m.dur, m.degree + 7, 0.3, 0.35);
    if (kind === 'theme' && GAPS.has(bar) && (!e.water || bar === 5 || bar === 11)) {
      ladder(22, 28).reverse().slice(0, 3).forEach((d, i) => add('glass', 'sky', 1 + i, 1.5, d, 0.38 - i * 0.06, 0.45 - i * 0.2));
    }
  }
  // A resting pass is not empty: now and then a deep bell, on a chord tone and a beat of its own choosing.
  if (kind === 'rest') {
    if (changing && rng() < 0.65) add('bell', e.sky ? 'sky' : 'solo', Math.floor(rng() * 6) / 2, 6, pick(rng, ladder(7, 14)), 0.35, rng() * 0.8 - 0.4);
    if (!changing && rng() < 0.55) add('glass', 'solo', 1 + Math.floor(rng() * 4) / 2, 4, pick(rng, ladder(21, 28)), 0.22, rng() * 1.2 - 0.6);
  }

  if (e.finale && PHRASE_STARTS.includes(bar) && kind === 'theme') add('bell', 'solo', 0, 5, root + 21, 0.25, 0.4);
  return notes;
}

/** The resolution at the gate, one bar at a time: every voice, the theme walked home. */
export function arrangeCodaBar(bar: number, chord: readonly number[], modeSize: number, seed: number): Note[] {
  const rng = createRng(hashSeed(seed, bar, 91));
  const notes: Note[] = [];
  const add = (voice: Voice, part: Part, beat: number, dur: number, degree: number, vel: number, pan = 0) =>
    notes.push({ voice, part, beat, dur, degree, vel, pan });
  const root = pitchClass(chord[0]!, modeSize);
  const ladder = chordLadder(chord, modeSize, 7, 28);
  for (const m of CODA.filter((note) => note.bar === bar)) {
    notes.push({ voice: 'flute', part: 'solo', beat: m.beat + lean(m, rng), dur: stretch(m), degree: m.degree, vel: Math.min(1, shape(m) * 1.1), pan: 0, lead: true });
    if (m.dur >= 1) add('choir', 'resonance', m.beat + 0.04, m.dur + 0.8, harmonyBelow(m.degree, chord, modeSize), 0.85, -0.25);
    if (m.dur >= 2) add('glass', 'sky', m.beat + 0.08, m.dur, m.degree + 7, 0.32, 0.35);
  }
  ladder.filter((d) => d >= 7 && d <= 21).slice(0, 5).forEach((d, i) => add('harp', 'water', i * 0.09, 4, d, 0.75 - i * 0.07, (i - 2) * 0.2));
  add('bell', 'sky', 0, 6, root + 7, bar === 3 ? 0.8 : 0.45, -0.2);
  if (bar === 3) {
    add('bell', 'solo', 0.02, 8, root + 21, 0.4, 0.35);
    ladder.filter((d) => d >= 14).forEach((d, i) => add('harp', 'water', 1 + i * 0.12, 4, d, 0.55, (i % 4) * 0.25 - 0.4));
    add('doum', 'sky', 0, 1, 0, 1, -0.1);
  }
  if (bar === 2) for (let i = 0; i < 8; i++) add('ghost', 'sky', 2 + i * 0.25, 0.5, 0, 0.25 + i * 0.06, -0.1);
  return notes;
}

/** Highest chord tone a third to a sixth below the melody, or a plain third if none fits. */
export function harmonyBelow(degree: number, chord: readonly number[], modeSize: number): number {
  const options = chordLadder(chord, modeSize, degree - 5, degree - 2);
  return options.at(-1) ?? degree - 2;
}

/** Lowest chord tone a third to a fifth above the melody: a descant. */
export function harmonyAbove(degree: number, chord: readonly number[], modeSize: number): number {
  return chordLadder(chord, modeSize, degree + 2, degree + 4)[0] ?? degree + 2;
}

/** Rubato: the note after a leap leans in late, the last note of a phrase arrives later still, and nothing is exact. */
function lean(m: ThemeNote, rng: Rng): number {
  const i = THEME.indexOf(m);
  const before = i > 0 ? THEME[i - 1] : undefined;
  const leap = before && before.bar === m.bar && Math.abs(m.degree - before.degree) >= 4 ? 0.06 : 0;
  const settle = m.dur >= 3 ? 0.07 : 0;
  return leap + settle + (rng() - 0.5) * 0.05;
}

function stretch(m: ThemeNote): number {
  return m.dur >= 2 ? m.dur * 1.04 : m.dur * 0.94;
}

/** Long and leaping notes sing out; quick passing notes are lighter. */
function shape(m: ThemeNote): number {
  return m.dur >= 2 ? 0.95 : m.dur >= 1 ? 0.85 : 0.68;
}

/** In a gap, the flute calls back the tail of the phrase it just sang, from further away. */
function echo(bar: number, notes: Note[], rng: Rng): void {
  const tail = THEME.filter((m) => m.bar === bar - 2 && m.beat >= 3).concat(THEME.filter((m) => m.bar === bar - 1));
  let beat = 1;
  for (const m of tail.slice(-3)) {
    notes.push({ voice: 'flute', part: 'solo', beat: beat + (rng() - 0.5) * 0.04, dur: Math.min(m.dur, 2), degree: m.degree, vel: 0.5, pan: -0.15 });
    beat += Math.min(m.dur, 2);
  }
}

/**
 * The harp: a rolled chord when the harmony changes, a soft answer in the middle bar,
 * and a falling figure in a gap of the melody. In a resting pass it only rolls the chords.
 */
function harp(c: BarContext, bar: number, kind: Pass, broken: boolean, gap: boolean, notes: Note[], rng: Rng, ladder: (lo: number, hi: number) => number[]): void {
  const at = bar % BARS_PER_CHORD;
  const push = (beat: number, dur: number, degree: number, vel: number) =>
    notes.push({ voice: 'harp', part: 'water', beat, dur, degree, vel, pan: Math.max(-0.6, Math.min(0.6, (degree - 17) * 0.06)) });
  if (at === 0) {
    const bass = pitchClass(c.chord[0]!, c.modeSize) + 7;
    const upper = ladder(14, 21).slice(0, 3);
    const roll = rng() < 0.5 ? [bass, ...upper] : [bass, ...upper.reverse()];
    const spacing = broken && kind !== 'rest' ? 0.5 : 0.09;
    roll.forEach((d, i) => push(i * spacing + (rng() - 0.5) * 0.02, 3, d, (kind === 'rest' ? 0.55 : 0.75) - i * 0.07));
    return;
  }
  if (kind === 'rest') return;
  if (gap && (!c.ensemble.sky || bar === 2)) {
    const top = ladder(19, 27).reverse();
    const shape = rng() < 0.5 ? [0, 1, 2, 3] : [0, 2, 1, 3];
    [1, 1.5, 2, 3].forEach((beat, i) => push(beat, 2, top[shape[i]!] ?? top[0]!, 0.6 - i * 0.07));
  } else if (at === 1) {
    const mid = ladder(12, 19);
    push(1.5, 2, mid[0]!, 0.45);
    push(2, 2, mid[Math.min(mid.length - 1, 2)]!, 0.4);
  }
}

/** A frame drum under the hand, breathing with the phrases: full in the first bar, lighter in the second, one stroke in the third. */
function drums(bar: number, kind: Pass, notes: Note[], rng: Rng): void {
  const push = (voice: Voice, beat: number, vel: number) => notes.push({ voice, part: 'sky', beat, dur: 1, degree: 0, vel, pan: -0.15 });
  const at = bar % BARS_PER_CHORD;
  if (kind === 'answer' || kind === 'fragment') {
    if (at === 0) push('doum', 0, 0.6);
    if (at === 1) push('tak', 2, 0.35);
    return;
  }
  if (at === 0) {
    push('doum', 0, 0.85);
    push('ghost', 1.5, 0.35);
    push('tak', 2, 0.5);
    if (rng() < 0.6) push('ghost', 3.5, 0.3);
  } else if (at === 1) {
    push('doum', 0, 0.65);
    push('tak', 2, 0.42);
    push('doum', 2.5, rng() < 0.5 ? 0.45 : 0.35);
    if (rng() < 0.3) push('ghost', 3.75, 0.25);
  } else {
    push('doum', 0, 0.55);
  }
}
