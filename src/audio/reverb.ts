import { createRng } from './theory';

type Samples = Float32Array<ArrayBuffer>;

/**
 * A stereo hall tail: decorrelated noise per channel, decaying exponentially to -60 dB at `seconds`,
 * through a one-pole low-pass whose cutoff falls over time so the tail darkens as it fades.
 * Sparse early reflections sit in the first 90 ms. Each channel is scaled to unit energy.
 */
export function buildImpulse(sampleRate: number, seconds: number, seed: number): [Samples, Samples] {
  const length = Math.round(sampleRate * seconds);
  const channels: [Samples, Samples] = [new Float32Array(length), new Float32Array(length)];
  channels.forEach((data, ch) => {
    const rng = createRng(seed + ch * 7919);
    const fadeIn = Math.round(sampleRate * 0.012);
    let y = 0;
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const cutoff = 600 + 8000 * Math.exp(-t / 1.1);
      const a = Math.exp((-2 * Math.PI * cutoff) / sampleRate);
      y = (1 - a) * (rng() * 2 - 1) + a * y;
      const envelope = Math.exp((-6.9 * t) / seconds) * (i < fadeIn ? 0.5 - 0.5 * Math.cos((Math.PI * i) / fadeIn) : 1);
      data[i] = y * envelope;
    }
    for (let r = 0; r < 9; r++) {
      const at = Math.floor(sampleRate * (0.008 + rng() * 0.082));
      data[at] = (data[at] ?? 0) + (rng() < 0.5 ? -1 : 1) * (0.25 + rng() * 0.25) * (1 - at / (sampleRate * 0.1));
    }
    let energy = 0;
    for (let i = 0; i < length; i++) energy += data[i]! * data[i]!;
    const scale = 1 / Math.sqrt(energy);
    for (let i = 0; i < length; i++) data[i]! *= scale;
  });
  return channels;
}

export interface Reverb {
  input: GainNode;
  output: GainNode;
}

export function createReverb(ctx: BaseAudioContext, seed: number): Reverb {
  const input = ctx.createGain();
  // Low end stays out of the tail so long decays never turn to mud.
  const highpass = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 220, Q: 0.6 });
  const preDelay = new DelayNode(ctx, { delayTime: 0.038, maxDelayTime: 0.1 });
  const [left, right] = buildImpulse(ctx.sampleRate, 5, seed);
  const buffer = ctx.createBuffer(2, left.length, ctx.sampleRate);
  buffer.copyToChannel(left, 0);
  buffer.copyToChannel(right, 1);
  const convolver = new ConvolverNode(ctx, { disableNormalization: true });
  convolver.buffer = buffer;
  const output = ctx.createGain();
  input.connect(highpass).connect(preDelay).connect(convolver).connect(output);
  return { input, output };
}
