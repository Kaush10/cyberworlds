import { createReverb } from './reverb';

/**
 * Groups → scene filters → limiter → soft ceiling → volume. There is no glue compressor: the browser's
 * compressor adds its own makeup gain, and a calm score wants its dynamics, not a louder floor.
 * The ceiling curve tops out at 0.8 (about -1.9 dBFS), so even the peaks between samples stay under -1.5 dBTP.
 */
/** A group's dry path and its send into the shared hall, scaled together so a group can be faded whole. */
export interface Group {
  dry: GainNode;
  send: GainNode;
}

export interface Master {
  music: Group;
  foley: Group;
  cues: Group;
  /** Makes room in the score, dry and hall together, for a voice from the world. 1 is no ducking. */
  duck: AudioParam[];
  /** A low-pass on the world alone, for time slowing at the crossing. */
  foleyTone: BiquadFilterNode;
  reverbReturn: GainNode;
  highpass: BiquadFilterNode;
  lowpass: BiquadFilterNode;
  volume: GainNode;
}

/** A low-pass here passes everything that matters. */
export const OPEN = 22000;

export function createMaster(ctx: BaseAudioContext, destination: AudioNode, seed: number): Master {
  // Sets the whole score near -18 LUFS integrated, measured by scripts/listen.mjs.
  const sum = new GainNode(ctx, { gain: 1.2 });
  const reverb = createReverb(ctx, seed);
  const reverbReturn = ctx.createGain();
  reverb.output.connect(reverbReturn).connect(sum);
  const group = (dryTo: AudioNode = sum, sendTo: AudioNode = reverb.input): Group => {
    const dry = ctx.createGain();
    const send = ctx.createGain();
    dry.connect(dryTo);
    send.connect(sendTo);
    return { dry, send };
  };
  const duckDry = ctx.createGain();
  const duckSend = ctx.createGain();
  duckDry.connect(sum);
  duckSend.connect(reverb.input);
  const foleyTone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: OPEN, Q: Math.SQRT1_2 });
  foleyTone.connect(sum);
  const [music, foley, cues] = [group(duckDry, duckSend), group(foleyTone), group()] as const;

  const highpass = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 20, Q: 0.5 });
  const lowpass = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 20000, Q: 0.5 });
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -5, knee: 0, ratio: 20, attack: 0.002, release: 0.2 });
  const ceiling = new WaveShaperNode(ctx, { curve: ceilingCurve() });
  const volume = ctx.createGain();
  sum.connect(highpass).connect(lowpass).connect(limiter).connect(ceiling).connect(volume);
  volume.connect(destination);

  return { music, foley, cues, duck: [duckDry.gain, duckSend.gain], foleyTone, reverbReturn, highpass, lowpass, volume };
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
