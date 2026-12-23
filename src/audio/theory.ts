import type { RealmScore } from './contract';

/** Seeded PRNG (mulberry32). Every generative choice flows through one of these. */
export type Rng = () => number;

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(...parts: number[]): number {
  let h = 2166136261;
  for (const part of parts) {
    h ^= Math.round(part * 1000) | 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function scoreSeed(score: RealmScore): number {
  return hashSeed(score.tonic, score.tempo, ...score.mode, ...score.chords.flat());
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]!;
}

export function pitchClass(degree: number, modeSize: number): number {
  return ((degree % modeSize) + modeSize) % modeSize;
}

export function degreeSemitones(mode: readonly number[], degree: number): number {
  const octave = Math.floor(degree / mode.length);
  return mode[degree - octave * mode.length]! + 12 * octave;
}

export function degreeHz(score: Pick<RealmScore, 'tonic' | 'mode'>, degree: number): number {
  return score.tonic * 2 ** (degreeSemitones(score.mode, degree) / 12);
}

export function isChordTone(degree: number, chord: readonly number[], modeSize: number): boolean {
  const pc = pitchClass(degree, modeSize);
  return chord.some((c) => pitchClass(c, modeSize) === pc);
}

/** Every chord tone between lo and hi inclusive, ascending. */
export function chordLadder(chord: readonly number[], modeSize: number, lo: number, hi: number): number[] {
  const ladder: number[] = [];
  for (let d = lo; d <= hi; d++) if (isChordTone(d, chord, modeSize)) ladder.push(d);
  return ladder;
}

/** What every musical layer reads about the realm that is playing. */
export interface Music {
  score: RealmScore;
  grid: Grid;
  seed: number;
}

/** Bars and beats every stem shares, so all of them stay in time. */
export interface Grid {
  beat: number;
  beatsPerBar: number;
  bar: number;
  barsPerChord: number;
}

export function gridFor(score: RealmScore): Grid {
  const beat = 60 / score.tempo;
  const beatsPerBar = 4;
  const bar = beat * beatsPerBar;
  // A chord holds a whole number of bars so harmony and pulse never drift apart; chordSeconds is rounded to fit.
  return { beat, beatsPerBar, bar, barsPerChord: Math.max(1, Math.round(score.chordSeconds / bar)) };
}

export function chordIndexAtBar(score: RealmScore, grid: Grid, bar: number): number {
  return Math.floor(bar / grid.barsPerChord) % score.chords.length;
}

export function chordAtBar(score: RealmScore, grid: Grid, bar: number): readonly number[] {
  return score.chords[chordIndexAtBar(score, grid, bar)]!;
}

/** Places a chord's literal degrees as one close voicing whose lowest note sits at or above lo. */
export function initialVoicing(chord: readonly number[], modeSize: number, voices: number, lo: number): number[] {
  const sorted = [...chord].sort((a, b) => a - b);
  const shift = Math.ceil((lo - sorted[0]!) / modeSize) * modeSize;
  const out: number[] = [];
  for (let i = 0; i < voices; i++) {
    const octave = Math.floor(i / sorted.length);
    out.push(sorted[i % sorted.length]! + shift + octave * modeSize);
  }
  return out;
}

/**
 * Moves each voice to a tone of the next chord so the total distance travelled, in semitones,
 * is as small as possible while voices stay ordered and every chord tone is covered when there are enough voices.
 */
export function voiceLead(
  previous: readonly number[],
  chord: readonly number[],
  mode: readonly number[],
  lo: number,
  hi: number,
): number[] {
  const n = mode.length;
  const pcs = [...new Set(chord.map((c) => pitchClass(c, n)))];
  const needed = Math.min(pcs.length, previous.length);
  const candidates = previous.map((p) => {
    const from = degreeSemitones(mode, p);
    return chordLadder(chord, n, lo, hi)
      .map((d) => ({ d, cost: Math.abs(degreeSemitones(mode, d) - from) }))
      .sort((a, b) => a.cost - b.cost)
      .slice(0, 5);
  });

  let best: number[] = [];
  let bestCost = Infinity;
  const current: number[] = [];
  const search = (voice: number, cost: number): void => {
    if (cost >= bestCost) return;
    if (voice === previous.length) {
      const covered = new Set(current.map((d) => pitchClass(d, n))).size;
      const total = cost + (needed - Math.min(covered, needed)) * 24;
      if (total < bestCost) {
        bestCost = total;
        best = [...current];
      }
      return;
    }
    for (const c of candidates[voice]!) {
      if (voice > 0 && c.d <= current[voice - 1]!) continue;
      current.push(c.d);
      search(voice + 1, cost + c.cost);
      current.pop();
    }
  };
  search(0, 0);
  return best.length === previous.length ? best : initialVoicing(chord, n, previous.length, lo);
}
