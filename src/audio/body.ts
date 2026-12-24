import { drop } from './water';
import { createChannel, follow, glass, hasRoom, noiseSource, noiseSweep, thump, type Rig } from './voices';
import type { Rng } from './theory';

/** How the Voyager goes now. */
export interface Going {
  /** m/s. */
  speed: number;
  on: 'air' | 'water' | 'line' | 'ground' | 'under';
  /** Its held signal, 0..1 as it comes up. */
  calls: number;
}

/** The Voyager as it is heard: the air past it, the water under it, the line it runs, and its two ways of speaking. */
export interface Body {
  /** Once a frame. */
  goes(going: Going, time: number): void;
  /** The pitch its signal has in this world. */
  tune(hz: number, time: number): void;
  /** One short word. */
  speaks(hz: number, time: number): void;
  /** `hard` 0..1. */
  lands(on: 'water' | 'ground', hard: number, time: number): void;
}

export function createBody(rig: Rig, out: AudioNode, rng: Rng): Body {
  const { ctx } = rig;
  const near = createChannel(rig, out, 0.08);
  const far = createChannel(rig, out, 0.5);
  const band = (type: BiquadFilterType, frequency: number, Q: number, from: number) => {
    const noise = noiseSource(rig);
    const cut = new BiquadFilterNode(ctx, { type, frequency, Q });
    const level = new GainNode(ctx, { gain: 0 });
    noise.connect(cut).connect(level).connect(near);
    noise.start(0, from);
    return { tone: cut.frequency, level: level.gain };
  };
  const wind = band('bandpass', 400, 0.7, 0.4);
  const spray = band('highpass', 2200, 0.5, 2.1);
  const wake = band('bandpass', 260, 0.9, 3.3);
  // What it runs on sings under it: a fifth, rising as it goes faster.
  const sings = new GainNode(ctx, { gain: 0 });
  sings.connect(far);
  const line = [1, 1.5].map((ratio, i) => {
    const osc = new OscillatorNode(ctx, { type: 'triangle', frequency: 200 });
    osc.connect(new GainNode(ctx, { gain: i ? 0.4 : 1 })).connect(sings);
    osc.start();
    return { ratio, hz: osc.frequency };
  });
  const call = new GainNode(ctx, { gain: 0 });
  call.connect(far);
  const calling = [[1, 1], [1.004, 0.7], [2, 0.16], [3, 0.07]].map(([ratio, gain]) => {
    const osc = new OscillatorNode(ctx, { frequency: 330 });
    osc.connect(new GainNode(ctx, { gain: gain! })).connect(call);
    osc.start();
    return { ratio: ratio!, hz: osc.frequency };
  });
  let pitch = 293;

  return {
    goes({ speed, on, calls }, time) {
      const fast = Math.min(speed / 90, 1);
      const tau = 0.12;
      follow(wind.tone, 260 + 1100 * fast, time, tau);
      follow(wind.level, on === 'under' ? 0 : 0.15 * fast ** 1.5, time, tau);
      follow(spray.level, on === 'water' ? 0.06 * fast ** 0.8 : 0, time, tau);
      follow(wake.tone, 200 + 260 * fast, time, tau);
      follow(wake.level, on === 'water' ? 0.16 * fast ** 0.7 : on === 'under' ? 0.1 + 0.2 * fast : 0, time, tau);
      follow(sings.gain, on === 'line' ? 0.035 * Math.min(1, fast * 2) : 0, time, tau);
      for (const { ratio, hz } of line) follow(hz, pitch * 0.5 * ratio * (1 + 0.5 * fast), time, 0.3);
      follow(call.gain, 0.06 * calls, time, calls ? 0.09 : 0.25);
    },
    tune(hz, time) {
      pitch = hz;
      for (const c of calling) follow(c.hz, hz * c.ratio, time, 0.05);
    },
    speaks(hz, time) {
      glass(rig, far, time, hz, 0.09, { attack: 0.004, decay: 0.32, bright: 0.8 });
      glass(rig, far, time + 0.09, hz * 1.5, 0.045, { attack: 0.004, decay: 0.4, bright: 0.5 });
    },
    lands(on, hard, time) {
      thump(rig, near, time, on === 'water' ? 62 : 84, 0.3 * hard, on === 'water' ? 0.14 : 0.07);
      if (on === 'ground') return noiseSweep(rig, near, time, { type: 'bandpass', from: 1500, to: 500, q: 0.7, attack: 0.004, hold: 0.02, release: 0.14, gain: 0.12 * hard });
      noiseSweep(rig, near, time, { type: 'bandpass', from: 2600, to: 700, q: 0.5, attack: 0.02, hold: 0.08, release: 0.7, gain: 0.3 * hard });
      for (let i = 0; i < 9 * hard && hasRoom(rig, 24); i++) drop(rig, near, time + 0.12 + 0.7 * rng(), 700 + 1500 * rng(), 0.03 * hard, 1.4 * rng() - 0.7);
    },
  };
}
