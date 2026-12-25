import { degreeHz, type Rng, type Song } from './theory';
import { createChannel, follow, glass, hasRoom, noiseSource, noiseSweep, thump, type Rig } from './voices';
import { drop } from './water';

/** How the Voyager goes now. */
export interface Going {
  /** m/s. */
  speed: number;
  on: 'air' | 'water' | 'line' | 'ground' | 'under';
  /** Its held signal, 0..1 as it comes up. */
  calls: number;
  /** How hard the air goes by, 0..1: its speed, and more in a fall. */
  rush: number;
}

/** The Voyager as it is heard: the air past it, the water under it, the line it runs, and its two ways of speaking. */
export interface Body {
  /** Once a frame. */
  goes(going: Going, song: Song, time: number): void;
  /** One short word. */
  speaks(song: Song, time: number): void;
  /** `hard` 0..1. */
  lands(on: 'water' | 'ground', hard: number, time: number): void;
}

/** The degree its held signal is on, an octave over middle C's tonic for a word. */
const CALLS = 14;
/** What the line under it sings as it gathers speed: always a note of the tonic's fifth. */
const CLIMBS = [7, 11, 14];

export function createBody(rig: Rig, out: AudioNode, rng: Rng): Body {
  const { ctx } = rig;
  const near = createChannel(rig, out, 0.16);
  const far = createChannel(rig, out, 0.68, 0.8);
  const band = (type: BiquadFilterType, frequency: number, Q: number, from: number, to: AudioNode = near) => {
    const noise = noiseSource(rig);
    const cut = new BiquadFilterNode(ctx, { type, frequency, Q });
    const level = new GainNode(ctx, { gain: 0 });
    noise.connect(cut).connect(level).connect(to);
    noise.start(0, from);
    return { tone: cut.frequency, level: level.gain };
  };
  const wind = band('bandpass', 180, 0.6, 0.4);
  // The slots of the vanes are reeds: a fast wind finds the tonic and the fifth in them.
  const reeds = [0, 4].map((over, i) => ({ over, ...band('bandpass', 300, 24, 1.1 + i, far) }));
  const wake = band('lowpass', 180, 0.5, 3.3);
  const voice = (partials: readonly (readonly [number, number])[], type: OscillatorType, from: number) => {
    const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: from, Q: 0.4 });
    const level = new GainNode(ctx, { gain: 0 });
    tone.connect(level).connect(far);
    const sings = partials.map(([ratio, gain]) => {
      const osc = new OscillatorNode(ctx, { type, frequency: 200 * ratio });
      osc.connect(new GainNode(ctx, { gain })).connect(tone);
      osc.start();
      return { ratio, hz: osc.frequency };
    });
    return { sings, tone: tone.frequency, level: level.gain };
  };
  const line = voice([[1, 1], [1.5, 0.4], [2.004, 0.16]], 'triangle', 260);
  const call = voice([[1, 1], [1.003, 0.7], [1.5, 0.22], [2, 0.12]], 'sine', 1400);
  let was: Going['on'] = 'air';
  let next = 0;

  return {
    goes({ speed, on, calls, rush }, song, time) {
      const fast = Math.min(speed / 90, 1);
      const tau = 0.14;
      const dry = on !== 'under';
      follow(wind.tone, 180 * 2 ** (1.9 * rush), time, tau);
      follow(wind.level, dry ? 0.05 * rush ** 1.6 : 0, time, tau);
      for (const { over, tone, level } of reeds) {
        follow(tone, degreeHz(song, CALLS + over), time, 0.3);
        follow(level, dry && on === 'air' ? 0.16 * Math.max(0, rush - 0.3) : 0, time, 0.5);
      }
      follow(wake.tone, 170 * 2 ** (1.5 * fast), time, tau);
      follow(wake.level, on === 'water' ? 0.085 * fast ** 0.7 : on === 'under' ? 0.1 + 0.2 * fast : 0, time, tau);
      follow(line.level, on === 'line' ? 0.045 * Math.min(1, fast * 2) : 0, time, 0.2);
      follow(line.tone, 260 * 2 ** (2 * fast), time, 0.3);
      const sung = degreeHz(song, CLIMBS[Math.min(2, Math.floor(fast * 3.4))]!);
      for (const { ratio, hz } of line.sings) follow(hz, sung * ratio, time, 0.09);
      const called = degreeHz(song, CALLS);
      for (const { ratio, hz } of call.sings) follow(hz, called * ratio, time, 0.05);
      follow(call.level, 0.04 * calls, time, calls ? 0.14 : 0.35);
      // Water let go of by the wings falls back in ones and twos.
      if (on === 'water' && fast > 0.12 && time >= next && hasRoom(rig, 28)) {
        drop(rig, near, time + 0.02, 240 + 420 * rng(), 0.02 * fast * (0.5 + rng()), 1.6 * rng() - 0.8, { rise: 1.35, glide: 0.09, tau: 0.045 });
        next = time + 0.09 + (0.22 * rng()) / fast;
      }
      if (was === 'under' && on !== 'under') {
        noiseSweep(rig, near, time, { type: 'lowpass', from: 240, to: 1250, q: 0.4, attack: 0.16, hold: 0.08, release: 1.1, gain: 0.2 });
        falls(time + 0.25, 7, 0.028, 0.9);
      }
      was = on;
    },
    speaks(song, time) {
      glass(rig, far, time, degreeHz(song, CALLS + 7), 0.05, { attack: 0.02, decay: 0.6, bright: 0.14 });
      glass(rig, far, time + 0.1, degreeHz(song, CALLS + 11), 0.022, { attack: 0.026, decay: 0.75, bright: 0.1 });
    },
    lands(on, hard, time) {
      if (on === 'ground') {
        thump(rig, near, time, 74, 0.3 * hard, 0.09);
        return noiseSweep(rig, near, time, { type: 'lowpass', from: 760, to: 190, q: 0.4, attack: 0.007, hold: 0.03, release: 0.24, gain: 0.2 * hard });
      }
      // The water opens, low and round; the foam closes over it, and the last of it comes down as drops.
      thump(rig, near, time, 56, 0.3 * hard, 0.19);
      noiseSweep(rig, near, time, { type: 'lowpass', from: 980, to: 170, q: 0.4, attack: 0.018, hold: 0.13, release: 0.95, gain: 0.42 * hard });
      noiseSweep(rig, near, time + 0.05, { type: 'bandpass', from: 1700, to: 560, q: 0.45, attack: 0.1, hold: 0.24, release: 2.1, gain: 0.15 * hard });
      falls(time + 0.16, 11 * hard, 0.034 * hard, 1.2);
    },
  };

  /** So many drops coming down over so long, the low ones first. */
  function falls(from: number, count: number, gain: number, seconds: number) {
    for (let i = 0; i < count && hasRoom(rig, 24); i++) {
      const u = rng();
      drop(rig, near, from + seconds * u, 230 + 520 * u + 240 * rng(), gain * (1 - 0.6 * u), 1.4 * rng() - 0.7, { rise: 1.4, glide: 0.08, tau: 0.04 });
    }
  }
}
