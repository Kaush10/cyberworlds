/**
 * The theme of the whole journey, written against four chords at three bars each, in scale degrees, so that every world
 * sings it in its own mode (degree 0 is the tonic two octaves below the melody: 14 is the D above middle C where the
 * tonic is World I's). The intervals named here are those of World I, which is lydian.
 *
 * Each phrase is one gesture: a leap of a sixth, a fall by step, a held note, then silence. The first three
 * phrases climb (A–F#, E–C#, F#–D) and the fourth, from its high F#, sinks to the raised fourth and leaves it
 * hanging, so the loop never quite comes home. The coda, heard only as a world is left, finally walks it home.
 */
export interface ThemeNote {
  bar: number;
  beat: number;
  dur: number;
  degree: number;
}

const n = (bar: number, beat: number, dur: number, degree: number): ThemeNote => ({ bar, beat, dur, degree });

export const BEATS_PER_BAR = 4;
export const BARS_PER_CHORD = 3;
/** I with its ninth, V over its fifth, vi7, IV. */
export const CHORDS: readonly (readonly number[])[] = [
  [0, 2, 4, 8],
  [1, 4, 6, 8],
  [5, 7, 9, 11],
  [3, 5, 7, 9],
];
/** Bars in one statement: the whole chord cycle. */
export const THEME_BARS = CHORDS.length * BARS_PER_CHORD;

export const chordAtBar = (bar: number): readonly number[] => CHORDS[Math.floor(bar / BARS_PER_CHORD) % CHORDS.length]!;

export const THEME: readonly ThemeNote[] = [
  n(0, 0, 1, 18), n(0, 1, 2, 23), n(0, 3, 0.5, 22), n(0, 3.5, 0.5, 21),
  n(1, 0, 3, 22),
  n(3, 0, 1, 15), n(3, 1, 2, 20), n(3, 3, 0.5, 19), n(3, 3.5, 0.5, 18),
  n(4, 0, 3, 19),
  n(6, 0, 1, 16), n(6, 1, 2, 21), n(6, 3, 0.5, 20), n(6, 3.5, 0.5, 19),
  n(7, 0, 1.5, 20), n(7, 1.5, 0.5, 21), n(7, 2, 2, 22),
  n(8, 0, 5, 23),
  n(9, 1, 1, 22), n(9, 2, 1, 21), n(9, 3, 1, 19),
  n(10, 0, 3, 17),
];

/** The resolution: the opening gesture over the sixth chord, a held leading note over the fifth, then home. */
export const CODA: readonly ThemeNote[] = [
  n(0, 0, 1, 18), n(0, 1, 2, 23), n(0, 3, 0.5, 22), n(0, 3.5, 0.5, 21),
  n(1, 0, 2, 22), n(1, 2, 1, 21), n(1, 3, 1, 19),
  n(2, 0, 4, 20),
  n(3, 0, 7.5, 21),
];

/** One chord per coda bar: vi7, V over its fifth, V, then I held for two bars. */
export const CODA_CHORDS: readonly (readonly number[])[] = [
  [5, 7, 9, 11],
  [1, 4, 6, 8],
  [4, 6, 8, 11],
  [0, 2, 4, 7],
  [0, 2, 4, 7],
];

/** First bar of each phrase. */
export const PHRASE_STARTS: readonly number[] = [0, 3, 6, 9];
