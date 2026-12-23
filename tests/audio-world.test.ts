import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AudioCue, AudioFrame, Point } from '../src/audio/contract';
import { answer, phrase } from '../src/audio/creature';
import { createAudioEngine } from '../src/audio/engine';
import { hear, MAX_DELAY } from '../src/audio/space';
import { createRng } from '../src/audio/theory';
import { FakeContext, FakeNode, installFakeAudio } from './fake-audio';

const SCORE = { tonic: 73.42, mode: [0, 2, 4, 6, 7, 9, 11], chords: [[0, 2, 4, 8]], chordSeconds: 12, tempo: 63 };
const EAR = { x: 0, y: 2, z: 0, yaw: 0 };

let restore: () => void;
beforeAll(() => (restore = installFakeAudio()));
afterAll(() => restore());

describe('hearing a place', () => {
  it('makes a far sound quieter, duller, later and more of the hall than a near one', () => {
    const near = hear(EAR, { x: 0, y: 0, z: -60 }, 45);
    const far = hear(EAR, { x: 0, y: 0, z: -600 }, 45);
    expect(far.gain).toBeLessThan(near.gain / 6);
    expect(far.cutoff).toBeLessThan(near.cutoff / 3);
    expect(far.delay).toBeGreaterThan(near.delay + 1);
    expect(far.wet / far.gain).toBeGreaterThan(1);
    expect(near.wet / near.gain).toBeLessThan(0.5);
  });

  it('pans by bearing from where the listener faces, and centres what is overhead', () => {
    expect(hear(EAR, { x: 100, y: 0, z: 0 }, 45).pan).toBeGreaterThan(0.8);
    expect(hear(EAR, { x: -100, y: 0, z: 0 }, 45).pan).toBeLessThan(-0.8);
    expect(hear({ ...EAR, yaw: Math.PI / 2 }, { x: 0, y: 0, z: -100 }, 45).pan).toBeLessThan(-0.8);
    expect(Math.abs(hear(EAR, { x: 1, y: 300, z: 0 }, 45).pan)).toBeLessThan(0.01);
  });

  it('shades a sound from behind against the same sound in front', () => {
    expect(hear(EAR, { x: 0, y: 0, z: 150 }, 45).cutoff).toBeLessThan(hear(EAR, { x: 0, y: 0, z: -150 }, 45).cutoff * 0.7);
  });

  it('surrounds the listener inside a source as big as the astrolabe, and never delays past the cap', () => {
    const inside = hear(EAR, { x: 30, y: 60, z: -40 }, 140);
    expect(inside.gain).toBe(1);
    expect(inside.width).toBe(1);
    expect(hear(EAR, { x: 0, y: 0, z: -5000 }, 45).delay).toBe(MAX_DELAY);
  });
});

describe('the tide ray singing', () => {
  const ladder = [110, 138.6, 164.8, 220, 277.2, 329.6];

  it('glides only between tones of the chord, and never repeats the shape of the unit before', () => {
    for (let seed = 1; seed < 200; seed++) {
      const units = phrase(createRng(seed), ladder, 4);
      units.forEach((u, i) => {
        expect(ladder).toContain(u.from);
        expect(ladder).toContain(u.to);
        if (i > 0) expect(u.contour).not.toBe(units[i - 1]!.contour);
        if (i > 0) expect(u.at).toBeGreaterThan(units[i - 1]!.at + units[i - 1]!.dur);
      });
    }
  });

  it('never sings the same phrase twice', () => {
    const heard = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const units = phrase(createRng(seed), ladder, 2 + (seed % 3));
      heard.add(units.map((u) => `${u.contour}:${u.from}>${u.to}:${u.dur.toFixed(2)}`).join(' '));
    }
    expect(heard.size).toBe(300);
  });

  it('is answered by the calf an octave higher, shorter, taking up the end of the phrase', () => {
    for (let seed = 1; seed < 100; seed++) {
      const rng = createRng(seed);
      const mother = phrase(rng, ladder, 3);
      const calf = answer(rng, mother);
      const tail = mother.slice(-calf.length);
      expect(calf.length).toBeGreaterThan(0);
      calf.forEach((u, i) => {
        expect(u.from).toBe(tail[i]!.from * 2);
        expect(u.to).toBe(tail[i]!.to * 2);
        expect(u.dur).toBeLessThan(tail[i]!.dur);
      });
    }
  });
});

/** A fresh engine with the listener at the origin, and helpers to drive it. */
function stage(lean = false) {
  const ctx = new FakeContext();
  const engine = createAudioEngine(ctx as unknown as BaseAudioContext, ctx.destination as unknown as AudioNode);
  engine.setScore(SCORE);
  engine.setLean(lean);
  const frame = (ray: Point | null = null): AudioFrame => ({
    dt: 0.05,
    scene: 'play',
    speed: 10,
    altitude: 0,
    skim: 1,
    unfurl: 0,
    turn: 0,
    lift: 0,
    current: 0,
    awaken: 0.3,
    relayNear: 0,
    listener: EAR,
    pace: 1,
    ray,
  });
  const run = (seconds: number, ray: Point | null = null) => {
    for (let i = 0; i < seconds / 0.05; i++) {
      engine.update(frame(ray));
      engine.pump();
      ctx.advance(0.05);
    }
  };
  run(1);
  const delays = () => [...ctx.nodes].filter((n) => 'delayTime' in n && n.connected) as unknown as { delayTime: { value: number } }[];
  return { ctx, engine, run, delays };
}

const ray = (moment: 'stir' | 'breach' | 'splash' | 'call', at: Point, amount = 1): AudioCue => ({ kind: 'ray', moment, at, amount });

describe('the world speaking through the engine', () => {
  it('hears a splash from 250 m away the time sound takes to cross it later', () => {
    const { engine, delays } = stage();
    const before = delays().length;
    engine.cue(ray('splash', { x: 0, y: 2, z: -250 }));
    const placed = delays().slice(before);
    expect(placed.map((d) => d.delayTime.value)).toContainEqual(expect.closeTo(250 / 343, 3));
  });

  it('places the astrolabe where the relay says the realm answers, and the gate where it stands', () => {
    const { engine, delays } = stage();
    const before = delays().length;
    engine.cue({ kind: 'relay', index: 0, at: { x: 0, y: 2, z: -340 } });
    engine.cue({ kind: 'gate-open', at: { x: 0, y: 2, z: -100 } });
    const times = delays().slice(before).map((d) => d.delayTime.value);
    expect(times).toContainEqual(expect.closeTo(340 / 343, 3));
    expect(times).toContainEqual(expect.closeTo(100 / 343, 3));
  });

  it('makes room in the score while the ray calls, and gives it back after', () => {
    const { ctx, engine, run } = stage();
    const gains = [...ctx.nodes].filter((n): n is FakeNode & { gain: { value: number } } => 'gain' in n && !('frequency' in n) && (n as { gain: { value: number } }).gain.value === 1);
    const ducked = () => gains.filter((n) => n.gain.value < 0.6).length;
    engine.cue(ray('call', { x: 20, y: 0, z: -30 }));
    run(1);
    expect(ducked()).toBe(2);
    run(30);
    expect(ducked()).toBe(0);
  });

  it('plays the sleeping realm again when a journey begins anew after the crossing', () => {
    const played = ({ ctx, run }: ReturnType<typeof stage>) => {
      const before = ctx.nodes.size;
      run(60);
      return ctx.nodes.size - before;
    };
    const anew = stage();
    anew.engine.cue({ kind: 'gate-cross' });
    anew.run(40);
    const finale = played(anew);
    anew.engine.setScore(SCORE);
    anew.run(1);
    const asleep = played(stage());
    expect(finale).toBeGreaterThan(asleep * 2);
    expect(played(anew)).toBeLessThan(asleep * 1.2);
  });

  it('builds no calf and fewer grains when lean', () => {
    const count = (lean: boolean) => {
      const { ctx, engine, delays } = stage(lean);
      const created = ctx.created;
      engine.cue(ray('splash', { x: 0, y: 0, z: -60 }));
      const splash = ctx.created - created;
      let calves = 0;
      for (let i = 0; i < 12; i++) {
        const before = delays().length;
        engine.cue(ray('call', { x: 10 + i, y: 0, z: -40 }));
        calves += delays().length - before - 1;
      }
      return { splash, calves };
    };
    const full = count(false);
    const lean = count(true);
    expect(full.calves).toBeGreaterThan(0);
    expect(lean.calves).toBe(0);
    expect(lean.splash).toBeLessThan(full.splash);
  });

  it('runs nothing for the ray while it sleeps or is far, and lets its wash go once it has gone', () => {
    // The same seeded score plays in both; only the ray differs.
    const asleep = stage();
    const near = stage();
    const both = (seconds: number, ray: Point | null) => {
      asleep.run(seconds);
      near.run(seconds, ray);
    };
    both(5, { x: 2000, y: -0.6, z: 0 });
    expect(near.ctx.live).toBe(asleep.ctx.live);
    both(3, { x: 20, y: -0.6, z: -30 });
    expect(near.ctx.live).toBeGreaterThan(asleep.ctx.live);
    both(8, null);
    expect(near.ctx.live).toBe(asleep.ctx.live);
  });
});
