import { describe, expect, it } from 'vitest';
import { BANK_RATE, bellSamples, createBank, drumSamples, pluckSamples, steelSamples } from '../src/audio/bank';
import { FakeContext } from './fake-audio';

const rms = (data: Float32Array, from: number, to: number) => {
  let e = 0;
  for (let i = Math.floor(from * data.length); i < Math.floor(to * data.length); i++) e += data[i]! * data[i]!;
  return Math.sqrt(e / ((to - from) * data.length));
};
const mean = (data: Float32Array) => data.reduce((a, b) => a + b, 0) / data.length;

/** Pitch by autocorrelation between 200 and 400 Hz, over a window after the strike has passed. */
const pitch = (data: Float32Array) => {
  const from = Math.round(0.3 * BANK_RATE);
  const span = Math.round(0.4 * BANK_RATE);
  let best = 0;
  let bestScore = -Infinity;
  for (let lag = Math.floor(BANK_RATE / 400); lag <= Math.ceil(BANK_RATE / 200); lag++) {
    let score = 0;
    for (let i = from; i < from + span; i++) score += data[i]! * data[i + lag]!;
    if (score > bestScore) [best, bestScore] = [lag, score];
  }
  return BANK_RATE / best;
};

describe('the instrument bank', () => {
  it('plucks a string that sounds its pitch and rings down to silence, with no offset and no clipping', () => {
    const string = pluckSamples(293.66, 1);
    expect(pitch(string)).toBeGreaterThan(290);
    expect(pitch(string)).toBeLessThan(298);
    expect(rms(string, 0.9, 1)).toBeLessThan(rms(string, 0, 0.1) / 30);
    expect(Math.abs(mean(string))).toBeLessThan(1e-4);
    expect(Math.max(...string.map(Math.abs))).toBeLessThanOrEqual(0.9 + 1e-6);
  });

  it('sounds a steel bowl at its pitch, softly struck and long in dying', () => {
    const bowl = steelSamples(293.66, 1);
    expect(pitch(bowl)).toBeGreaterThan(290);
    expect(pitch(bowl)).toBeLessThan(298);
    expect(rms(bowl, 0.3, 0.4)).toBeGreaterThan(rms(bowl, 0, 0.1) / 30);
    expect(Math.max(...bowl.map(Math.abs))).toBeLessThanOrEqual(0.9 + 1e-6);
  });

  it('strikes a bell whose hum outlasts its strike', () => {
    const bell = bellSamples(146.8, 2);
    expect(rms(bell, 0.6, 0.7)).toBeLessThan(rms(bell, 0, 0.05) / 4);
    expect(rms(bell, 0.6, 0.7)).toBeGreaterThan(0);
    expect(Math.abs(mean(bell))).toBeLessThan(1e-4);
  });

  it('keeps the brushed ghost stroke well under the open centre stroke', () => {
    expect(Math.max(...drumSamples('ghost', 73.4, 3).map(Math.abs))).toBeLessThan(Math.max(...drumSamples('doum', 73.4, 3).map(Math.abs)) / 2);
  });

  it('renders one octave per instrument and reaches the others by playback rate', () => {
    const bank = createBank(new FakeContext() as unknown as BaseAudioContext, 1);
    const low = bank.pitched('pluck', 220);
    const high = bank.pitched('pluck', 880);
    expect(low.rate).toBe(0.5);
    expect(high.rate).toBe(2);
    expect(bank.pitched('pluck', 440).buffer).toBe(low.buffer);
  });
});
