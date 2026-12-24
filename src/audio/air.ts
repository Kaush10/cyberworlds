import { createChannel, follow, lfo, noiseSource, type Rig } from './voices';

/** What the air of a place is made of, each 0..1. */
export interface Air {
  /** Far weight: surf on a coast, a fall, a fire. */
  low: number;
  /** Wind about the ears. */
  wind: number;
  /** Fine and close: rain, leaves, dry grain. */
  fine: number;
}

/** The three bands: how each is cut from the one noise, how loud it is at 1, and how it wanders. */
const BANDS = {
  low: { type: 'lowpass', frequency: 170, Q: 0.4, gain: 0.26, drifts: [0.061, 60] },
  wind: { type: 'bandpass', frequency: 460, Q: 0.8, gain: 0.16, drifts: [0.083, 190] },
  fine: { type: 'highpass', frequency: 3200, Q: 0.4, gain: 0.05, drifts: [0.047, 700] },
} as const;

/** The air of the place one is in: three bands of one noise, never still. */
export function createAir(rig: Rig, out: AudioNode): (air: Air, time: number) => void {
  const { ctx } = rig;
  const channel = createChannel(rig, out, 0.12);
  const levels = Object.values(BANDS).map(({ type, frequency, Q, drifts }, i) => {
    const noise = noiseSource(rig);
    const cut = new BiquadFilterNode(ctx, { type, frequency, Q });
    lfo(ctx, drifts[0], drifts[1], cut.frequency);
    const swell = new GainNode(ctx, { gain: 0.8 });
    lfo(ctx, 0.11 + 0.037 * i, 0.2, swell.gain);
    const level = new GainNode(ctx, { gain: 0 });
    noise.connect(cut).connect(swell).connect(level).connect(channel);
    noise.start(0, i * 1.7);
    return level.gain;
  });
  return (air, time) => (['low', 'wind', 'fine'] as const).forEach((band, i) => follow(levels[i]!, air[band] * BANDS[band].gain, time, 1.6));
}
