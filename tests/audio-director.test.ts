import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudioDirector } from '../src/audio/director';
import { FakeContext, installFakeAudio } from './fake-audio';

class FakeRealtime extends FakeContext {
  static made: FakeRealtime[] = [];
  state: 'running' | 'suspended' = 'running';
  constructor() {
    super();
    FakeRealtime.made.push(this);
  }
  async resume() {
    this.state = 'running';
  }
  async suspend() {
    this.state = 'suspended';
  }
}

const page = { hidden: false, listeners: [] as (() => void)[] };
const frame = {
  dt: 0.016,
  scene: 'title',
  speed: 0,
  altitude: 0,
  skim: 1,
  unfurl: 0,
  turn: 0,
  lift: 0,
  current: 0,
  awaken: 0,
  relayNear: 0,
  listener: { x: 0, y: 2, z: 0, yaw: 0 },
  pace: 1,
  ray: null,
} as const;
const score = { tonic: 73.42, mode: [0, 2, 4, 6, 7, 9, 11], chords: [[0, 2, 4]], chordSeconds: 12, tempo: 63 };

let restore: () => void;
beforeEach(() => {
  restore = installFakeAudio();
  FakeRealtime.made = [];
  page.hidden = false;
  page.listeners = [];
  vi.useFakeTimers();
  vi.stubGlobal('AudioContext', FakeRealtime);
  vi.stubGlobal('document', {
    get hidden() {
      return page.hidden;
    },
    addEventListener: (_: string, fn: () => void) => page.listeners.push(fn),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  restore();
});

const flush = async () => {
  await vi.advanceTimersByTimeAsync(400);
};

describe('the audio director', () => {
  it('makes no sound and builds no context before a user gesture', () => {
    const director = createAudioDirector();
    director.setScore(score);
    director.setStems([1, 0, 0]);
    director.update(frame);
    director.cue({ kind: 'pulse' });
    director.setVolume(0.7);
    expect(FakeRealtime.made).toHaveLength(0);
  });

  it('suspends while the page is hidden and resumes when it returns', async () => {
    const director = createAudioDirector();
    await director.unlock();
    const ctx = FakeRealtime.made[0]!;
    page.hidden = true;
    page.listeners.forEach((fn) => fn());
    await flush();
    expect(ctx.state).toBe('suspended');
    page.hidden = false;
    page.listeners.forEach((fn) => fn());
    await flush();
    expect(ctx.state).toBe('running');
  });

  it('mutes honestly: at zero volume the context sleeps, and a cue cannot wake it', async () => {
    const director = createAudioDirector();
    await director.unlock();
    const ctx = FakeRealtime.made[0]!;
    director.setVolume(0);
    await flush();
    expect(ctx.state).toBe('suspended');
    const before = ctx.created;
    director.cue({ kind: 'relay', index: 0, at: { x: 0, y: 135, z: -400 } });
    director.cue({ kind: 'ray', moment: 'splash', at: { x: 40, y: 0, z: -60 }, amount: 1 });
    expect(ctx.created).toBe(before);
    director.setVolume(0.4);
    await flush();
    expect(ctx.state).toBe('running');
  });
});
