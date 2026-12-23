import { chordLadder, isChordTone, pick, pitchClass, voiceLead, type Rng } from './theory';

/** A note relative to the start of the bar or phrase that produced it. Beats and degrees, no Hz. */
export interface NoteEvent {
  beat: number;
  dur: number;
  degree: number;
  vel: number;
}

const BEATS = 4;

export function isStrongBeat(beat: number): boolean {
  return Number.isInteger(beat) && beat % 2 === 0;
}

function nearestIndex(ladder: readonly number[], degree: number): number {
  let best = 0;
  for (let i = 1; i < ladder.length; i++) {
    if (Math.abs(ladder[i]! - degree) < Math.abs(ladder[best]! - degree)) best = i;
  }
  return best;
}

/**
 * One bar of flowing arpeggio: walks the chord ladder in a wave, lands chord tones on every beat,
 * fills a third with a stepwise passing tone now and then, and breathes on the last bar of a phrase.
 */
export function arpeggioBar(
  rng: Rng,
  chord: readonly number[],
  modeSize: number,
  lo: number,
  hi: number,
  previous: number,
  barInPhrase: number,
): { events: NoteEvent[]; last: number } {
  const ladder = chordLadder(chord, modeSize, lo, hi);
  const perBeat = rng() < 0.72 ? 4 : 2;
  const steps = barInPhrase === 3 ? perBeat * 2 + 1 : perBeat * BEATS;
  let index = nearestIndex(ladder, previous);
  let dir = ladder[index]! > (lo + hi) / 2 ? -1 : 1;
  let last = previous;
  const events: NoteEvent[] = [];
  for (let s = 0; s < steps; s++) {
    const beat = s / perBeat;
    const onBeat = s % perBeat === 0;
    if (!onBeat && rng() < 0.14) continue;
    if (onBeat && rng() < 0.12) dir = -dir;
    if (index + dir < 0 || index + dir >= ladder.length) dir = -dir;
    const next = ladder[index + dir] ?? ladder[index]!;
    let degree: number;
    if (!onBeat && Math.abs(next - last) === 2 && rng() < 0.3) {
      degree = last + Math.sign(next - last);
    } else {
      index += dir;
      degree = ladder[index]!;
    }
    const accent = s === 0 ? 1 : onBeat ? 0.82 : 0.6;
    const dur = s === steps - 1 ? 2 : 1.6 / perBeat + 0.6;
    events.push({ beat, dur, degree, vel: accent * (0.85 + rng() * 0.15) });
    last = degree;
  }
  return { events, last };
}

/** Two-bar rhythms as [beat, duration] pairs. Every one ends on a held note. */
const LEAD_RHYTHMS: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 1.5], [1.5, 0.5], [2, 2], [4, 1], [5, 1], [6, 2]],
  [[0, 3], [3, 1], [4, 1.5], [5.5, 0.5], [6, 2]],
  [[1, 1], [2, 1], [3, 1], [4, 3.5]],
  [[0, 2], [2, 0.5], [2.5, 0.5], [3, 1], [4, 4]],
  [[0.5, 0.5], [1, 1], [2, 2], [4, 2], [6, 1.5]],
];

/**
 * A two-bar singing line. Strong beats take chord tones of the bar's chord, weak beats move by step,
 * a leap is answered by a step the other way, and the phrase closes on a held chord tone
 * (on `endPitchClass` when given, which is how a response answers its call).
 */
export function leadPhrase(
  rng: Rng,
  chords: readonly (readonly number[])[],
  modeSize: number,
  lo: number,
  hi: number,
  start: number,
  endPitchClass?: number,
): NoteEvent[] {
  const rhythm = pick(rng, LEAD_RHYTHMS);
  const events: NoteEvent[] = [];
  let prev = start;
  let lastInterval = 0;
  let dir = prev > (lo + hi) / 2 ? -1 : 1;
  rhythm.forEach(([beat, dur], i) => {
    const chord = chords[Math.min(chords.length - 1, Math.floor(beat / BEATS))]!;
    const final = i === rhythm.length - 1;
    let degree: number;
    if (final || isStrongBeat(beat)) {
      let ladder = chordLadder(chord, modeSize, lo, hi);
      if (final && endPitchClass !== undefined) {
        ladder = ladder.filter((d) => pitchClass(d, modeSize) === endPitchClass);
      }
      if (Math.abs(lastInterval) > 2) {
        const contrary = ladder.filter((d) => Math.sign(d - prev) === -Math.sign(lastInterval));
        if (contrary.length > 0) ladder = contrary;
      }
      const weights = ladder.map((d) => {
        const gap = Math.abs(d - prev);
        if (final) return gap === 0 ? 0.5 : 1 / (1 + gap * gap);
        return gap === 0 ? 0.25 : gap <= 2 ? 1 : gap <= 4 ? 0.3 : 0.02;
      });
      degree = weightedPick(rng, ladder, weights);
    } else {
      if (Math.abs(lastInterval) > 2) dir = -Math.sign(lastInterval);
      else if (rng() < 0.3) dir = -dir;
      if (prev + dir < lo || prev + dir > hi) dir = -dir;
      degree = prev + dir;
    }
    const arch = 0.7 + 0.3 * Math.sin((Math.PI * (beat + dur / 2)) / (BEATS * 2));
    events.push({ beat, dur, degree, vel: arch * (isStrongBeat(beat) ? 1 : 0.85) });
    lastInterval = degree - prev;
    if (lastInterval !== 0) dir = Math.sign(lastInterval);
    prev = degree;
  });
  return events;
}

function weightedPick(rng: Rng, items: readonly number[], weights: readonly number[]): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]!;
    if (r <= 0) return items[i]!;
  }
  return items[items.length - 1]!;
}

export interface ChoirSwell {
  voices: number[];
  /** One voice may lean in from the scale step above and resolve down halfway through. */
  suspension?: { voice: number; from: number };
}

export function choirSwell(
  rng: Rng,
  previous: readonly number[],
  chord: readonly number[],
  mode: readonly number[],
  lo: number,
  hi: number,
): ChoirSwell {
  const voices = voiceLead(previous, chord, mode, lo, hi);
  if (rng() < 0.45) {
    const voice = 1 + Math.floor(rng() * (voices.length - 1));
    const from = voices[voice]! + 1;
    const above = voices[voice + 1];
    if (!isChordTone(from, chord, mode.length) && (above === undefined || from < above)) {
      return { voices, suspension: { voice, from } };
    }
  }
  return { voices };
}

/** Sparse high glints on chord tones, on eighth-note positions, never two at once. */
export function sparkles(rng: Rng, chord: readonly number[], modeSize: number, lo: number, hi: number, density: number): NoteEvent[] {
  const ladder = chordLadder(chord, modeSize, lo, hi);
  const events: NoteEvent[] = [];
  for (let s = 0; s < BEATS * 2; s++) {
    if (rng() < density) events.push({ beat: s / 2, dur: 3, degree: pick(rng, ladder), vel: 0.5 + rng() * 0.5 });
  }
  return events;
}
