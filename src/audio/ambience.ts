import type { AudioFrame, RealmScore } from './contract';
import { chordLadder, degreeHz } from './theory';
import { createChannel, follow, lfo, type Rig } from './voices';

export interface Ambience {
  update(frame: AudioFrame, time: number): void;
  setHarmony(score: RealmScore, chord: readonly number[], time: number): void;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export function createAmbience(rig: Rig, out: AudioNode): Ambience {
  const { ctx } = rig;
  let offset = 0;
  const noise = () => {
    const src = new AudioBufferSourceNode(ctx, { buffer: rig.noise, loop: true });
    src.start(0, (offset += 1.37) % rig.noise.duration);
    return src;
  };
  /** A gain whose value wobbles around `base` by `depth` at `hz`. */
  const wobble = (base: number, depth: number, hz: number) => {
    const gain = new GainNode(ctx, { gain: base });
    lfo(ctx, hz, depth, gain.gain);
    return gain;
  };
  /**
   * source, level, then the chain, into a channel. The level sits first so that while it is at zero
   * the filters after it receive silence, which the browser skips rendering.
   */
  const layer = (source: AudioNode, wet: number, ...chain: AudioNode[]) => {
    const level = new GainNode(ctx, { gain: 0 });
    [source, level, ...chain].reduce((from, to) => from.connect(to));
    (chain.at(-1) ?? level).connect(createChannel(rig, out, wet));
    return level;
  };
  const filter = (type: BiquadFilterType, frequency: number, Q: number) => new BiquadFilterNode(ctx, { type, frequency, Q });

  const tides = [
    [720, 0.081, -0.55],
    [460, 0.119, 0.55],
  ].map(([cutoff, hz, pan]) =>
    layer(noise(), 0.25, filter('highpass', 150, 0.5), filter('lowpass', cutoff!, 0.5), wobble(0.5, 0.45, hz!), new StereoPannerNode(ctx, { pan: pan! })),
  );

  const windFilter = filter('bandpass', 400, 0.7);
  lfo(ctx, 0.17, 90, windFilter.frequency);
  const wind = layer(noise(), 0.2, windFilter, wobble(0.75, 0.25, 0.23));

  const wakeFilter = filter('bandpass', 1400, 0.9);
  const wakePan = new StereoPannerNode(ctx);
  const wake = layer(noise(), 0.15, wakeFilter, wakePan);
  const wash = layer(noise(), 0.2, filter('bandpass', 300, 0.6), wobble(0.8, 0.2, 0.7));

  const breath = layer(noise(), 0.35, filter('bandpass', 650, 1.6), wobble(0.55, 0.45, 0.27));

  const flutter = wobble(0.6, 0.4, 0.61);
  const current = layer(noise(), 0.6, flutter);
  current.disconnect(flutter);
  const shimmer = [0, 1, 2].map(() => {
    const band = filter('bandpass', 800, 45);
    current.connect(band).connect(flutter);
    return band;
  });

  const humMix = ctx.createGain();
  const hum = layer(humMix, 0.5, wobble(0.7, 0.3, 3.3));
  const humOscs = [0, 1].map(() => {
    const osc = new OscillatorNode(ctx, { frequency: 294 });
    osc.connect(humMix);
    osc.start();
    return osc;
  });

  return {
    update(f, t) {
      const speed = clamp01(f.speed / 80);
      const high = clamp01(f.altitude / 120);
      const turn = Math.abs(f.turn);
      const tide = 0.09 * (1 - 0.35 * f.awaken) * (0.5 + 0.5 * f.skim + 0.3 * (1 - high));
      tides.forEach((level) => follow(level.gain, tide, t, 0.8));
      follow(wind.gain, (0.4 * speed ** 1.5 + 0.18 * high) * (0.65 + 0.35 * f.unfurl) * (1 - 0.3 * f.skim), t, 0.3);
      follow(windFilter.frequency, 280 + 900 * speed + 300 * high, t, 0.3);
      follow(wake.gain, 0.09 * f.skim * clamp01(f.speed / 35) * (1 + 0.6 * turn), t, 0.12);
      follow(wakeFilter.frequency, 1100 + 1100 * turn + 500 * speed, t, 0.15);
      follow(wakePan.pan, -0.4 * f.turn, t, 0.2);
      follow(wash.gain, 0.25 * f.skim * speed, t, 0.2);
      follow(breath.gain, 0.4 * clamp01(f.lift), t, 0.4);
      follow(current.gain, 3.2 * clamp01(f.current), t, 0.5);
      follow(hum.gain, 0.05 * clamp01(f.relayNear) ** 2, t, 0.4);
    },
    setHarmony(score, chord, t) {
      const ladder = chordLadder(chord, score.mode.length, 14, 24);
      shimmer.forEach((band, i) => follow(band.frequency, degreeHz(score, ladder[(i * 2) % ladder.length]!), t, 1));
      humOscs.forEach((osc, i) => follow(osc.frequency, degreeHz(score, 14 + i * 4) * (1 + i * 0.0015), t, 1));
    },
  };
}
