import { describe, expect, it } from 'vitest';
import { arrangeBar, arrangeCodaBar, passAt, type Ensemble, type Note } from '../src/audio/arrange';
import { CODA, CODA_CHORDS, THEME, THEME_BARS } from '../src/audio/theme';
import { chordAtBar, gridFor, isChordTone, scoreSeed } from '../src/audio/theory';

const SCORE = {
  tonic: 73.42,
  mode: [0, 2, 4, 6, 7, 9, 11],
  chords: [
    [0, 2, 4, 8],
    [1, 4, 6, 8],
    [5, 7, 9, 11],
    [3, 5, 7, 9],
  ],
  chordSeconds: 12,
  tempo: 63,
};
const grid = gridFor(SCORE);
const seed = scoreSeed(SCORE);
const N = SCORE.mode.length;

const ENSEMBLES: Ensemble[] = [
  { water: false, resonance: false, sky: false, finale: false },
  { water: true, resonance: false, sky: false, finale: false },
  { water: false, resonance: true, sky: false, finale: false },
  { water: true, resonance: true, sky: false, finale: false },
  { water: true, resonance: true, sky: true, finale: false },
  { water: true, resonance: true, sky: true, finale: true },
];

const bar = (b: number, ensemble: Ensemble) => arrangeBar({ bar: b, chord: chordAtBar(SCORE, grid, b), modeSize: N, ensemble, seed });
const pass = (p: number, ensemble: Ensemble) => Array.from({ length: THEME_BARS }, (_, b) => bar(p * THEME_BARS + b, ensemble)).flat();
const signature = (notes: Note[]) => notes.map((n) => `${n.voice}:${Math.round(n.beat * 4)}:${n.degree}`).sort().join(' ');

describe('the theme', () => {
  it('fits the realm: three bars to a chord, four chords to a statement', () => {
    expect(grid.barsPerChord * SCORE.chords.length).toBe(THEME_BARS);
  });

  it('puts a tone of the chord under every held note but the two that lean by design', () => {
    // B over A/E is the ninth of A; E over Bm7 is a suspended fourth that rises to F# in the next bar.
    const leaning = new Set(['4:19', '7:22']);
    for (const note of THEME.filter((n) => n.dur >= 2)) {
      const chord = chordAtBar(SCORE, grid, note.bar);
      expect(isChordTone(note.degree, chord, N) || leaning.has(`${note.bar}:${note.degree}`), `bar ${note.bar}`).toBe(true);
    }
  });

  it('is stated whole, by the lone flute, the first time the sleeping realm plays', () => {
    const flute = pass(0, ENSEMBLES[0]!).filter((n) => n.voice === 'flute');
    expect(flute.map((n) => n.degree)).toEqual(THEME.map((n) => n.degree));
  });

  it('gains a harmony under the melody once the choir has woken, and every harmony note is a chord tone', () => {
    const choir = Array.from({ length: THEME_BARS }, (_, b) => bar(b, ENSEMBLES[2]!).filter((n) => n.voice === 'choir').map((n) => [b, n] as const)).flat();
    expect(choir.length).toBeGreaterThan(6);
    for (const [b, n] of choir) expect(isChordTone(n.degree, chordAtBar(SCORE, grid, b), N)).toBe(true);
  });

  it('keeps every harp and bell stroke in the chord of its bar', () => {
    for (const ensemble of ENSEMBLES) {
      for (let b = 0; b < THEME_BARS * 6; b++) {
        const chord = chordAtBar(SCORE, grid, b);
        for (const n of bar(b, ensemble).filter((n) => !n.lead && (n.voice === 'harp' || n.voice === 'bell'))) {
          expect(isChordTone(n.degree, chord, N), `${n.voice} ${n.degree} in bar ${b}`).toBe(true);
        }
      }
    }
  });

  it('never plays the same pass twice within two minutes, at any stage of the waking', () => {
    const passSeconds = THEME_BARS * grid.bar;
    const reach = Math.floor(120 / passSeconds);
    for (const ensemble of ENSEMBLES) {
      for (let p = 0; p < 12; p++) {
        for (let q = p + 1; q <= p + reach; q++) {
          expect(signature(pass(p, ensemble)), `${passAt(p, ensemble)} ${p} vs ${passAt(q, ensemble)} ${q}`).not.toBe(signature(pass(q, ensemble)));
        }
      }
    }
  });

  it('rests: the sleeping realm leaves whole passes to the harmony alone', () => {
    const plan = Array.from({ length: 6 }, (_, p) => passAt(p, ENSEMBLES[0]!));
    expect(plan.filter((p) => p === 'rest').length).toBeGreaterThanOrEqual(2);
    expect(pass(1, ENSEMBLES[0]!).filter((n) => n.voice === 'flute')).toHaveLength(0);
  });
});

describe('the coda at the gate', () => {
  it('walks the theme home: a held leading note over the dominant, then the tonic over the tonic chord', () => {
    const last = CODA.at(-1)!;
    const before = CODA.at(-2)!;
    expect(last.degree % N).toBe(0);
    expect(CODA_CHORDS[last.bar]![0]! % N).toBe(0);
    expect(SCORE.mode[before.degree % N]! - 12).toBe(SCORE.mode[last.degree % N]! - 1);
    const flute = CODA_CHORDS.flatMap((chord, b) => arrangeCodaBar(b, chord, N, seed)).filter((n) => n.voice === 'flute');
    expect(flute.map((n) => n.degree)).toEqual(CODA.map((n) => n.degree));
  });
});
