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

/** Minutes of play: skimming, soaring and diving in a loop, pulses, three relays, the gate, the crossing, the epilogue. */
function session(minutes: number, onSample: (t: number, live: number) => void) {
  const ctx = new FakeContext();
  const engine = createAudioEngine(ctx as unknown as BaseAudioContext, ctx.destination as unknown as AudioNode);
  engine.setScore(SCORE);
  const step = 0.05;
  const ray = (moment: 'stir' | 'breach' | 'splash' | 'call', x: number, z: number, amount = 1): AudioCue => ({ kind: 'ray', moment, at: { x, y: 0, z }, amount });
  const cues: [number, AudioCue][] = [
    [120, { kind: 'relay', index: 0, at: { x: 0, y: 135, z: -470 } }],
    [120, ray('stir', 60, -250, 0.6)],
    [125.8, ray('breach', -40, -110)],
    [130.1, ray('splash', -50, -170)],
    [160, ray('call', 30, -30)],
    [175, ray('breach', 25, -40, 0.7)],
    [177.3, ray('splash', 30, -70, 0.75)],
    [240, { kind: 'relay', index: 1, at: { x: 250, y: 120, z: -300 } }],
    [360, { kind: 'relay', index: 2, at: { x: -120, y: 130, z: -60 } }],
    [366, { kind: 'gate-open', at: { x: 0, y: 56, z: -760 } }],
    [366, ray('call', 90, -900)],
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
      listener: { x: 0, y: 2, z: 0, yaw: t / 9 },
      pace: Math.abs(t - 470) < 0.6 ? 0.4 : 1,
      ray: t > 125 ? { x: 30 * Math.sin(t / 5), y: -0.6, z: -40 } : null,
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
    if (i % 100 === 0) onSample(t, ctx.live);
  }
  return ctx;
}

/** Least-squares slope of live nodes against seconds. */
function slope(samples: [number, number][]): number {
  const n = samples.length;
  const mt = samples.reduce((a, [t]) => a + t, 0) / n;
  const ml = samples.reduce((a, [, l]) => a + l, 0) / n;
  const cov = samples.reduce((a, [t, l]) => a + (t - mt) * (l - ml), 0);
  const varT = samples.reduce((a, [t]) => a + (t - mt) ** 2, 0);
  return cov / varT;
}

describe('a long session', () => {
  it('never leaks nodes: ten minutes through the whole journey, then the epilogue holds level', () => {
    const samples: [number, number][] = [];
    const ctx = session(16, (t, live) => samples.push([t, live]));
    const peak = Math.max(...samples.map(([, live]) => live));
    const epilogue = samples.filter(([t]) => t >= 510);
    expect(peak).toBeLessThan(900);
    // A voice that leaves even one node behind grows the graph by most of a node a second.
    expect(Math.abs(slope(epilogue))).toBeLessThan(0.08);
    expect(ctx.created).toBeGreaterThan(10 * peak);
  }, 120000);
});
