import { describe, expect, it } from 'vitest';
import { arpeggioBar, choirSwell, isStrongBeat, leadPhrase } from '../src/audio/phrases';
import { createRng, isChordTone, pitchClass } from '../src/audio/theory';

const MODE = [0, 2, 4, 6, 7, 9, 11];
const CHORDS = [[0, 2, 4, 8], [1, 4, 6, 8], [5, 7, 9, 11], [3, 5, 7, 9]];
const N = MODE.length;

describe('arpeggioBar', () => {
  it('lands a chord tone on every beat and fills only with stepwise passing tones', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const chord = CHORDS[seed % CHORDS.length]!;
      const { events } = arpeggioBar(createRng(seed), chord, N, 14, 28, 18, seed % 4);
      expect(events.length).toBeGreaterThanOrEqual(3);
      events.forEach((e, i) => {
        if (Number.isInteger(e.beat)) expect(isChordTone(e.degree, chord, N)).toBe(true);
        if (!isChordTone(e.degree, chord, N)) {
          expect(Math.abs(e.degree - events[i - 1]!.degree)).toBe(1);
          expect(isChordTone(events[i + 1]?.degree ?? e.degree + 1, chord, N) || events[i + 1] === undefined).toBe(true);
        }
      });
    }
  });

  it('is reproducible from its seed', () => {
    const a = arpeggioBar(createRng(42), CHORDS[0]!, N, 14, 28, 18, 0);
    const b = arpeggioBar(createRng(42), CHORDS[0]!, N, 14, 28, 18, 0);
    expect(a).toEqual(b);
  });
});

describe('leadPhrase', () => {
  it('sings chord tones on strong beats, moves mostly by step and answers leaps the other way', () => {
    let steps = 0;
    let intervals = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const chords = [CHORDS[seed % 4]!, CHORDS[(seed + 1) % 4]!];
      const phrase = leadPhrase(createRng(seed), chords, N, 15, 24, 19);
      phrase.forEach((e, i) => {
        const chord = chords[Math.floor(e.beat / 4)]!;
        if (isStrongBeat(e.beat)) expect(isChordTone(e.degree, chord, N)).toBe(true);
        expect(e.degree).toBeGreaterThanOrEqual(15);
        expect(e.degree).toBeLessThanOrEqual(24);
        if (i === 0) return;
        const interval = e.degree - phrase[i - 1]!.degree;
        intervals++;
        if (Math.abs(interval) <= 2) steps++;
        const before = i > 1 ? phrase[i - 1]!.degree - phrase[i - 2]!.degree : 0;
        if (Math.abs(before) > 2 && interval !== 0) expect(Math.sign(interval)).toBe(-Math.sign(before));
      });
      const last = phrase[phrase.length - 1]!;
      expect(isChordTone(last.degree, chords[1]!, N)).toBe(true);
      expect(last.dur).toBeGreaterThanOrEqual(1.5);
    }
    expect(steps / intervals).toBeGreaterThan(0.7);
  });

  it('ends a response on the requested pitch class', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const chords = [CHORDS[2]!, CHORDS[0]!];
      const phrase = leadPhrase(createRng(seed), chords, N, 15, 24, 20, 0);
      expect(pitchClass(phrase[phrase.length - 1]!.degree, N)).toBe(0);
    }
  });
});

describe('choirSwell', () => {
  it('suspends only from a non-chord step above that resolves down to a chord tone', () => {
    let suspended = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const chord = CHORDS[seed % 4]!;
      const swell = choirSwell(createRng(seed), [8, 10, 13, 15], chord, MODE, 7, 18);
      expect(swell.voices.every((d) => isChordTone(d, chord, N))).toBe(true);
      if (swell.suspension) {
        suspended++;
        const { voice, from } = swell.suspension;
        expect(from - swell.voices[voice]!).toBe(1);
        expect(isChordTone(from, chord, N)).toBe(false);
      }
    }
    expect(suspended).toBeGreaterThan(10);
  });
});
