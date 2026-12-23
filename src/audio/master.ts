import { createReverb } from './reverb';

/**
 * Groups → scene filters → glue compressor → limiter → soft ceiling → volume.
 * The ceiling curve tops out at 0.88 (about -1.1 dBFS), so nothing past it can clip.
 */
export interface Master {
  music: GainNode;
  foley: GainNode;
  cues: GainNode;
  reverbIn: GainNode;
  reverbReturn: GainNode;
  highpass: BiquadFilterNode;
  lowpass: BiquadFilterNode;
  volume: GainNode;
}

export function createMaster(ctx: BaseAudioContext, destination: AudioNode, seed: number): Master {
  const sum = ctx.createGain();
  const music = ctx.createGain();
  const foley = ctx.createGain();
  const cues = new GainNode(ctx, { gain: 0.8 });
  const reverb = createReverb(ctx, seed);
  const reverbReturn = ctx.createGain();
  for (const group of [music, foley, cues]) group.connect(sum);
  reverb.output.connect(reverbReturn).connect(sum);

  const highpass = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 20, Q: 0.5 });
  const lowpass = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 20000, Q: 0.5 });
  const glue = new DynamicsCompressorNode(ctx, { threshold: -20, knee: 12, ratio: 2.2, attack: 0.04, release: 0.4 });
  const makeup = new GainNode(ctx, { gain: 1.25 });
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -4, knee: 0, ratio: 20, attack: 0.002, release: 0.15 });
  const ceiling = new WaveShaperNode(ctx, { curve: ceilingCurve() });
  const volume = ctx.createGain();
  sum.connect(highpass).connect(lowpass).connect(glue).connect(makeup).connect(limiter).connect(ceiling).connect(volume);
  volume.connect(destination);

  return { music, foley, cues, reverbIn: reverb.input, reverbReturn, highpass, lowpass, volume };
}

function ceilingCurve(): Float32Array<ArrayBuffer> {
  const size = 4096;
  const curve = new Float32Array(size);
  const knee = 0.6;
  const room = 0.28;
  for (let i = 0; i < size; i++) {
    const x = (i / (size - 1)) * 2 - 1;
    const m = Math.abs(x);
    curve[i] = Math.sign(x) * (m <= knee ? m : knee + room * Math.tanh((m - knee) / room));
  }
  return curve;
}
