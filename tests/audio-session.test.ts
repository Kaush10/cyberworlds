import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AudioCue, AudioFrame } from '../src/audio/contract';
import { createAudioEngine } from '../src/audio/engine';
import { FakeContext, installFakeAudio } from './fake-audio';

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

let restore: () => void;
beforeAll(() => (restore = installFakeAudio()));
afterAll(() => restore());

/** Ten minutes of play: skimming, soaring and diving in a loop, pulses, three relays, the gate, the crossing, the epilogue. */
function session(minutes: number, onSample: (t: number, live: number) => void) {
  const ctx = new FakeContext();
  const engine = createAudioEngine(ctx as unknown as BaseAudioContext, ctx.destination as unknown as AudioNode);
  engine.setScore(SCORE);
  const step = 0.05;
  const cues: [number, AudioCue][] = [
    [120, { kind: 'relay', index: 0 }],
    [240, { kind: 'relay', index: 1 }],
    [360, { kind: 'relay', index: 2 }],
    [366, { kind: 'gate-open' }],
    [470, { kind: 'gate-cross' }],
  ];
  let awake = 0;
  for (let i = 0; i * step < minutes * 60; i++) {
    const t = i * step;
    const lap = t % 40;
    const flying = lap > 20 && lap < 32;
    const frame: AudioFrame = {
      dt: step,
      scene: t < 30 ? 'title' : t > 480 ? 'finale' : 'play',
      speed: 30 + 20 * Math.sin(t / 7),
      altitude: flying ? 40 * Math.sin(((lap - 20) / 12) * Math.PI) : 0,
      skim: flying ? 0 : 1,
      unfurl: flying ? 1 : 0,
      turn: Math.sin(t / 3),
      lift: flying ? 0.5 : 0,
      current: lap < 6 ? 0.7 : 0,
      awaken: awake / 3,
      relayNear: lap < 10 ? 0.6 : 0,
    };
    for (const [at, cue] of cues) if (Math.abs(at - t) < step / 2) {
      engine.cue(cue);
      if (cue.kind === 'relay') awake++;
    }
    if (Math.abs(lap - 32) < step / 2) engine.cue({ kind: 'splash', amount: 0.8 });
    if (Math.abs(lap - 20) < step / 2) engine.cue({ kind: 'launch', amount: 0.7 });
    if (Math.abs(lap - 5) < step / 2) engine.cue({ kind: 'pulse' });
    engine.setStems([0, 1, 2].map((r) => (r < awake ? 1 : 0)));
    engine.update(frame);
    engine.pump();
    ctx.advance(step);
    if (i % 200 === 0) onSample(t, ctx.live);
  }
  return ctx;
}

describe('a ten-minute session', () => {
  it('never leaks nodes: the live graph stays bounded and flat once the epilogue settles', () => {
    const samples: [number, number][] = [];
    const ctx = session(10, (t, live) => samples.push([t, live]));
    const peak = Math.max(...samples.map(([, live]) => live));
    console.log(JSON.stringify(samples.filter((_, i) => i % 3 === 0)), ctx.created);
    const epilogue = samples.filter(([t]) => t >= 510).map(([, live]) => live);
    expect(peak).toBeLessThan(900);
    expect(Math.max(...epilogue) - Math.min(...epilogue)).toBeLessThan(250);
    // Thousands of voices came and went; nearly all of them were collected.
    expect(ctx.created).toBeGreaterThan(5 * peak);
  }, 60000);
});
