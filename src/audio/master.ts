import { createReverb } from './reverb';

/** A group's dry path and its send into the shared hall. */
interface Group {
  dry: GainNode;
  send: GainNode;
}

interface Master {
  music: Group;
  /** All that a world and the Voyager sound like. */
  foley: Group;
  /** Over everything: closed down when the ears are under water. */
  tone: AudioParam;
  colour: AudioParam;
  volume: AudioParam;
  travel: AudioParam;
}

export const LEVEL = 0.7;
/** A low-pass here passes everything that matters. */
export const OPEN = 20000;

/**
 * Groups → tone → limiter → soft ceiling → volume. There is no glue compressor: the browser's compressor adds its own
 * makeup gain, and a calm score wants its dynamics, not a louder floor. The ceiling curve tops out at 0.8 (about
 * -1.9 dBFS), so even the peaks between samples stay under -1.5 dBTP.
 */
export function createMaster(ctx: BaseAudioContext, destination: AudioNode, seed: number): Master {
  // A minute anywhere stands near -20 LUFS, measured by scripts/listen.mjs, and leaves room for what is loud.
  const sum = new GainNode(ctx, { gain: LEVEL });
  const reverb = createReverb(ctx, seed);
  reverb.output.connect(sum);
  const group = (destination: AudioNode): Group => {
    const [dry, send] = [ctx.createGain(), ctx.createGain()];
    dry.connect(destination);
    send.connect(reverb.input);
    return { dry, send };
  };
  const colour = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3900, Q: 0.35 });
  const warmth = new BiquadFilterNode(ctx, { type: 'lowshelf', frequency: 340, gain: 1.6 });
  const music = group(warmth);
  warmth.connect(colour).connect(sum);
  const highpass = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 28, Q: 0.5 });
  const lowpass = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: OPEN, Q: 0.5 });
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -5, knee: 0, ratio: 20, attack: 0.002, release: 0.2 });
  const ceiling = new WaveShaperNode(ctx, { curve: ceilingCurve() });
  const volume = ctx.createGain();
  sum.connect(highpass).connect(lowpass).connect(limiter).connect(ceiling).connect(volume).connect(destination);
  return { music, travel: sum.gain, colour: colour.frequency, foley: group(sum), tone: lowpass.frequency, volume: volume.gain };
}

function ceilingCurve(): Float32Array<ArrayBuffer> {
  const size = 4096;
  const curve = new Float32Array(size);
  const knee = 0.55;
  const room = 0.25;
  for (let i = 0; i < size; i++) {
    const x = (i / (size - 1)) * 2 - 1;
    const m = Math.abs(x);
    curve[i] = Math.sign(x) * (m <= knee ? m : knee + room * Math.tanh((m - knee) / room));
  }
  return curve;
}
