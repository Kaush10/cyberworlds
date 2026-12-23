import { describe, expect, it } from 'vitest';
import type { RealmScore } from '../src/audio/contract';
import { chordAtBar, degreeHz, degreeSemitones, gridFor, initialVoicing, isChordTone, pitchClass, voiceLead } from '../src/audio/theory';

const LYDIAN: RealmScore = {
  tonic: 73.42,
  mode: [0, 2, 4, 6, 7, 9, 11],
  chords: [[0, 2, 4, 8], [1, 4, 6, 8], [5, 7, 9, 11], [3, 5, 7, 9]],
  chordSeconds: 12,
  tempo: 63,
};

const MODES = [LYDIAN.mode, [0, 2, 3, 5, 7, 8, 10], [0, 1, 3, 5, 6, 8, 10], [0, 2, 4, 7, 9]];

describe('degreeHz', () => {
  it('only ever produces equal-tempered pitches that belong to the mode', () => {
    for (const mode of MODES) {
      for (let degree = -10; degree <= 35; degree++) {
        const semitones = 12 * Math.log2(degreeHz({ tonic: 61.7, mode }, degree) / 61.7);
        expect(Math.abs(semitones - Math.round(semitones))).toBeLessThan(1e-9);
        expect(mode).toContain(((Math.round(semitones) % 12) + 12) % 12);
      }
    }
  });

  it('wraps a whole mode to exactly one octave', () => {
    expect(degreeHz(LYDIAN, 7)).toBeCloseTo(2 * LYDIAN.tonic, 9);
    expect(degreeHz(LYDIAN, 3)).toBeCloseTo(LYDIAN.tonic * 2 ** (6 / 12), 9);
    expect(degreeHz({ tonic: 100, mode: [0, 2, 4, 7, 9] }, -5)).toBeCloseTo(50, 9);
  });
});

describe('gridFor', () => {
  it('holds each chord for whole bars close to chordSeconds', () => {
    const grid = gridFor(LYDIAN);
    expect(Math.abs(grid.bar * grid.barsPerChord - LYDIAN.chordSeconds)).toBeLessThanOrEqual(grid.bar / 2);
    expect(chordAtBar(LYDIAN, grid, grid.barsPerChord)).toBe(LYDIAN.chords[1]);
  });
});

describe('voiceLead', () => {
  it('moves each voice a little to a full statement of the next chord', () => {
    const n = LYDIAN.mode.length;
    let voices = initialVoicing(LYDIAN.chords[0]!, n, 4, 7);
    for (let i = 1; i <= 12; i++) {
      const chord = LYDIAN.chords[i % LYDIAN.chords.length]!;
      const next = voiceLead(voices, chord, LYDIAN.mode, 7, 17);

      expect(next.every((d) => isChordTone(d, chord, n))).toBe(true);
      expect(new Set(next.map((d) => pitchClass(d, n))).size).toBe(new Set(chord.map((d) => pitchClass(d, n))).size);
      expect([...next].sort((a, b) => a - b)).toEqual(next);

      const moves = next.map((d, v) => Math.abs(degreeSemitones(LYDIAN.mode, d) - degreeSemitones(LYDIAN.mode, voices[v]!)));
      const blockMoves = initialVoicing(chord, n, 4, 7).map((d, v) => Math.abs(degreeSemitones(LYDIAN.mode, d) - degreeSemitones(LYDIAN.mode, voices[v]!)));
      expect(Math.max(...moves)).toBeLessThanOrEqual(5);
      expect(moves.reduce((a, b) => a + b)).toBeLessThanOrEqual(blockMoves.reduce((a, b) => a + b));
      voices = next;
    }
  });
});
