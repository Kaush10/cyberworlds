import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import manifest from '../../public/music/world-1/manifest.json';
import { Score } from '../../src/worlds/meridian/score';
import { createMeridian, meridianState } from '../../src/worlds/meridian/world';
import { FakeContext, installFakeAudio } from '../fake-audio';

let uninstall: () => void;

beforeEach(() => {
  uninstall = installFakeAudio();
  vi.stubGlobal('fetch', async (url: string) => url.endsWith('.json') ? Response.json(manifest) : new Response());
});
afterEach(() => {
  vi.unstubAllGlobals();
  uninstall();
});

function loading() {
  const ctx = new FakeContext();
  let resolve!: (buffer: AudioBuffer) => void;
  const slow = new Promise<AudioBuffer>(done => { resolve = done; });
  const buffer = ctx.createBuffer(2, 128, ctx.sampleRate) as unknown as AudioBuffer;
  const decodeAudioData = vi.fn().mockResolvedValue(buffer).mockReturnValueOnce(slow);
  const audio = Object.assign(ctx, { decodeAudioData }) as unknown as BaseAudioContext;
  const score = new Score(meridianState(createMeridian()), audio, audio.destination);
  return { ctx, score, finish: () => resolve(buffer), decodeAudioData };
}

it('waits for the slowest stem and gives all layers one future start time', async () => {
  const { ctx, score, finish, decodeAudioData } = loading();
  const count = Object.keys(manifest.stems).length;
  await vi.waitFor(() => expect(decodeAudioData).toHaveBeenCalledTimes(count));
  ctx.advance(2);
  expect(ctx.sources.size).toBe(0);
  finish();
  await score.ready;
  const starts = new Set([...ctx.sources].map(s => s.started));
  expect(ctx.sources.size).toBe(count);
  expect(starts.size).toBe(1);
  expect([...starts][0]).toBeGreaterThan(ctx.currentTime);
  score.stop();
  ctx.advance(1);
  expect(ctx.sources.size).toBe(0);
});

it('leaving during decoding cannot start an abandoned score', async () => {
  const { ctx, score, finish, decodeAudioData } = loading();
  await vi.waitFor(() => expect(decodeAudioData).toHaveBeenCalled());
  score.stop();
  finish();
  await score.ready;
  expect(ctx.sources.size).toBe(0);
});
