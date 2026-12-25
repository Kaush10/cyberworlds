import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { degreeHz, voicing } from '../src/audio/theory';
import { parseSettings } from '../src/journey/settings';
import { Sound } from '../src/journey/sound';
import { WORLDS } from '../src/journey/worlds';
import type { WorldEvent, WorldState } from '../src/sim/world/types';
import { FakeContext, installFakeAudio } from './fake-audio';

let uninstall: () => void;
beforeEach(() => {
  uninstall = installFakeAudio();
  vi.stubGlobal('fetch', async () => new Response(new Uint8Array(8)));
});
afterEach(() => {
  vi.unstubAllGlobals();
  uninstall();
});

async function sounding(settings = parseSettings(null)) {
  const ctx = new FakeContext();
  const sound = new Sound(ctx as unknown as BaseAudioContext, ctx.destination as unknown as AudioNode, settings);
  await sound.air.ready;
  sound.towards(WORLDS[0]!);
  sound.frame();
  const [volume] = [...ctx.destination.inputs] as unknown as [GainNode];
  return { ctx, sound, volume };
}
const happened = (events: WorldEvent[]) => ({ events, heard: [{ kind: 'splash', at: { x: 0, y: 0, z: 0 }, made: 0, gain: 9 }] }) as unknown as WorldState;

it('builds nothing new for a trigger, however fast it is struck, so nothing can pile up', async () => {
  const { ctx, sound } = await sounding();
  const { created } = ctx;
  for (let i = 0; i < 1200; i++) {
    ctx.advance(1 / 60);
    if (i % 3 === 0) sound.press();
    sound.hear(happened([{ kind: 'signal' }, { kind: 'answer', ear: 'a' }, { kind: 'latched', ear: 'a' }, { kind: 'touch', medium: 'water', amount: 90 }]));
    sound.frame();
  }
  expect(ctx.created).toBe(created);
});

it('lets the outgoing chord decay at its own pitch across a crossing', async () => {
  const { ctx, sound } = await sounding();
  const { created } = ctx;
  const roots = WORLDS.slice(0, 2).map(({ song }) => voicing(song, song.chords[0]!)[0]);
  ctx.advance(8);
  sound.towards(WORLDS[1]!);
  sound.frame();
  const pitches = [...ctx.sources].flatMap((node) => node instanceof OscillatorNode ? [node.frequency.value] : []);
  expect(pitches).toEqual(expect.arrayContaining(roots));
  expect(ctx.created).toBe(created);
});

it('is silent when muted and comes back as loud as it was', async () => {
  const settings = parseSettings(null);
  const { sound, volume } = await sounding(settings);
  const before = volume.gain.value;
  expect(before).toBeGreaterThan(0.5);
  settings.muted = true;
  sound.set(settings);
  expect(volume.gain.value).toBe(0);
  settings.muted = false;
  sound.set(settings);
  expect(volume.gain.value).toBe(before);
});

it('starts silent for whoever muted it on an earlier visit', async () => {
  const { volume } = await sounding(parseSettings('{"muted":true}'));
  expect(volume.gain.value).toBe(0);
});

it('plays every chord of every world in its key, on a pure fifth, low enough to be warm', () => {
  for (const { song, name } of WORLDS) {
    for (const root of song.chords) {
      const hz = voicing(song, root);
      expect(hz[2]! / hz[1]!, `${name}, chord ${root}`).toBeCloseTo(1.498, 2);
      expect(hz[0], `${name}, chord ${root}`).toBeGreaterThan(40);
      expect(hz.at(-1), `${name}, chord ${root}`).toBeLessThan(700);
    }
  }
});

it('counts the degrees of a mode through its octaves', () => {
  const lydian = { tonic: 100, mode: [0, 2, 4, 6, 7, 9, 11], chords: [0] };
  expect(degreeHz(lydian, 7)).toBeCloseTo(200, 6);
  expect(degreeHz(lydian, 4)).toBeCloseTo(149.83, 2);
  expect(degreeHz(lydian, -7)).toBeCloseTo(50, 6);
});
