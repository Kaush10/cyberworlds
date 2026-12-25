import { describe, expect, it } from 'vitest';
import { CHORDS } from '../src/audio/theme';
import { degreeHz, degreeSemitones, initialVoicing, isChordTone, minorThird, nearestDegree, pitchClass, rising, type Song, voiceLead } from '../src/audio/theory';
import { WORLDS } from '../src/journey/worlds';

const LYDIAN: Song = {
  tonic: 73.42,
  mode: [0, 2, 4, 6, 7, 9, 11],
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

describe('voiceLead', () => {
  it('moves each voice a little to a full statement of the next chord', () => {
    const n = LYDIAN.mode.length;
    let voices = initialVoicing(CHORDS[0]!, n, 4, 7);
    for (let i = 1; i <= 12; i++) {
      const chord = CHORDS[i % CHORDS.length]!;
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

describe('what rings over the music', () => {
  it('climbs a ring run by the same steps in all seven worlds: tonic, ninth, fifth, octave', () => {
    for (const { song } of WORLDS) {
      const semitones = [0, 1, 2, 3, 4].map((step) => Math.round(12 * Math.log2(degreeHz(song, rising(step)) / (4 * song.tonic))));
      expect(semitones).toEqual([0, 2, 7, 12, 14]);
    }
  });

  it('sets a pitch from a plan on the nearest note of the song', () => {
    const cMinor = WORLDS[3]!.song;
    expect(degreeHz(cMinor, nearestDegree(cMinor, 392))).toBeCloseTo(392, 0);  // its fifth, G
    expect(degreeHz(cMinor, nearestDegree(cMinor, 440))).toBeCloseTo(415.3, 0);  // A is not in it: A flat is
    expect(degreeHz(cMinor, nearestDegree(cMinor, 516))).toBeCloseTo(523.3, 0);  // across the octave
  });

  it('gives a bell the third its own degree has in the mode', () => {
    expect(minorThird(LYDIAN, 0)).toBe(false);
    expect(minorThird(LYDIAN, 5)).toBe(true);
    expect(minorThird(WORLDS[3]!.song, 0)).toBe(true);
  });
});
