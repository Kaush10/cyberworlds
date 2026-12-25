import type { Group } from './nodes';
import { createReverb } from './reverb';

export interface Master {
  /** The pad, the wind and the water. */
  ambience: Group;
  /** What answers the player. */
  effects: Group;
  /** The three sliders, as gains. */
  volumes: { master: AudioParam; ambience: AudioParam; effects: AudioParam };
}

/**
 * Two groups with a slider each, a hall they share, then a limiter, a soft ceiling at about -2.7 dBFS and the master
 * slider. A slider takes a group's hall down with it.
 */
export function createMaster(ctx: BaseAudioContext, destination: AudioNode, seed: number): Master {
  const sum = ctx.createGain();
  const reverb = createReverb(ctx, seed);
  reverb.output.connect(sum);
  const group = (): Group & { volume: AudioParam } => {
    const [dry, send, slider] = [ctx.createGain(), ctx.createGain(), ctx.createConstantSource()];
    // One value moves both paths.
    slider.offset.value = 1;
    dry.gain.value = send.gain.value = 0;
    slider.connect(dry.gain);
    slider.connect(send.gain);
    slider.start();
    dry.connect(sum);
    send.connect(reverb.input);
    return { dry, send, volume: slider.offset };
  };
  const [ambience, effects] = [group(), group()];
  const highpass = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 60, Q: 0.6 });
  // Nothing in the mix needs the top octave, and this keeps every sound soft at its edge.
  const soft = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 7500, Q: 0.4 });
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 6, ratio: 12, attack: 0.004, release: 0.25 });
  const ceiling = new WaveShaperNode(ctx, { curve: ceilingCurve() });
  const volume = new GainNode(ctx, { gain: 0 });
  sum.connect(highpass).connect(soft).connect(limiter).connect(ceiling).connect(volume).connect(destination);
  return { ambience, effects, volumes: { master: volume.gain, ambience: ambience.volume, effects: effects.volume } };
}

function ceilingCurve(): Float32Array<ArrayBuffer> {
  const size = 4096;
  const curve = new Float32Array(size);
  const knee = 0.55;
  const room = 0.18;
  for (let i = 0; i < size; i++) {
    const x = (i / (size - 1)) * 2 - 1;
    const m = Math.abs(x);
    curve[i] = Math.sign(x) * (m <= knee ? m : knee + room * Math.tanh((m - knee) / room));
  }
  return curve;
}
