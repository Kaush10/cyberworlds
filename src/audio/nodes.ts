import { createRng } from './theory';

/**
 * Glides a param to `value`. The glide is pinned to its target after six time constants because
 * an open-ended setTargetAtTime keeps the param on the per-sample path forever, which is costly for filters.
 */
export function smooth(param: AudioParam, value: number, at: number, tau: number): void {
  param.cancelScheduledValues(at);
  param.setTargetAtTime(value, at, tau);
  param.setValueAtTime(value, at + tau * 6);
}

const followed = new WeakMap<AudioParam, number>();
/** `smooth` for continuous controls: skips writes that would not change the target audibly. */
export function follow(param: AudioParam, value: number, at: number, tau: number): void {
  const last = followed.get(param);
  if (last !== undefined && Math.abs(value - last) <= Math.abs(last) * 0.004 + 1e-5) return;
  followed.set(param, value);
  smooth(param, value, at, tau);
}

/** A free-running sine added onto `param`. */
export function lfo(ctx: BaseAudioContext, hz: number, depth: number, param: AudioParam): void {
  const osc = new OscillatorNode(ctx, { frequency: hz });
  osc.connect(new GainNode(ctx, { gain: depth })).connect(param);
  osc.start();
}

/** An input heard dry at one level and in the hall at another. */
export function channel(ctx: BaseAudioContext, { dry, send }: Group, wet: number, straight = 1): GainNode {
  const input = ctx.createGain();
  input.connect(new GainNode(ctx, { gain: straight })).connect(dry);
  input.connect(new GainNode(ctx, { gain: wet })).connect(send);
  return input;
}

/** A group's dry path and its send into the shared hall. */
export interface Group {
  dry: GainNode;
  send: GainNode;
}

const SEAM = 0.05;
/** Six seconds of soft noise in two unrelated channels, whose end runs into its beginning. */
export function pinkNoise(ctx: BaseAudioContext, seed: number): AudioBuffer {
  const buffer = ctx.createBuffer(2, ctx.sampleRate * 6, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const rng = createRng(seed + 101 * ch);
    const data = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0;
    for (let i = 0; i < data.length; i++) {
      const w = rng() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      data[i] = (b0 + b1 + b2 + b3 + b4) * 0.11;
    }
    const fade = Math.round(ctx.sampleRate * SEAM);
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      data[data.length - fade + i] = data[data.length - fade + i]! * (1 - k) + data[i]! * k;
    }
  }
  return buffer;
}

/** A band of that noise that always runs; only its level and its colour ever change. */
export function band(ctx: BaseAudioContext, noise: AudioBuffer, to: AudioNode, type: BiquadFilterType, frequency: number, Q: number, from: number) {
  const source = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true, loopStart: SEAM, loopEnd: noise.duration });
  const cut = new BiquadFilterNode(ctx, { type, frequency, Q });
  const level = new GainNode(ctx, { gain: 0 });
  source.connect(cut).connect(level).connect(to);
  source.start(0, from);
  return { tone: cut.frequency, level: level.gain };
}
