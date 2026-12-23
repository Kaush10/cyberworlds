import { createRng } from './theory';

/** Shared synthesis resources. `active` counts sounding voices so every layer can respect one budget. */
export interface Rig {
  ctx: BaseAudioContext;
  noise: AudioBuffer;
  glassWave: PeriodicWave;
  reverbIn: AudioNode;
  active: number;
}

const VOICE_BUDGET = 72;

export function createRig(ctx: BaseAudioContext, reverbIn: AudioNode, seed: number): Rig {
  const glassWave = ctx.createPeriodicWave(
    new Float32Array([0, 0, 0, 0, 0, 0]),
    new Float32Array([0, 0, 0.5, 0.16, 0.07, 0.03]),
    { disableNormalization: true },
  );
  return { ctx, noise: pinkNoise(ctx, 6, seed), glassWave, reverbIn, active: 0 };
}

function pinkNoise(ctx: BaseAudioContext, seconds: number, seed: number): AudioBuffer {
  const buffer = ctx.createBuffer(2, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const rng = createRng(seed + 101 * ch);
    const data = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < data.length; i++) {
      const w = rng() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  }
  return buffer;
}

/** An input with a dry path and a reverb send, so each layer sets its own depth. */
export function createChannel(rig: Rig, destination: AudioNode, wet: number, dry = 1): GainNode {
  const input = rig.ctx.createGain();
  input.connect(new GainNode(rig.ctx, { gain: dry })).connect(destination);
  input.connect(new GainNode(rig.ctx, { gain: wet })).connect(rig.reverbIn);
  return input;
}

/** A free-running sine LFO added onto `param`. */
export function lfo(ctx: BaseAudioContext, hz: number, depth: number, param: AudioParam): void {
  const osc = new OscillatorNode(ctx, { frequency: hz });
  osc.connect(new GainNode(ctx, { gain: depth })).connect(param);
  osc.start();
}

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

export function hasRoom(rig: Rig, reserve = 0): boolean {
  return rig.active < VOICE_BUDGET - reserve;
}

/** Disconnects a voice's nodes once its last source stops, and keeps the voice count honest. */
function retire(rig: Rig, sources: AudioScheduledSourceNode[], nodes: AudioNode[], end: number): void {
  rig.active++;
  sources.forEach((s) => s.stop(end));
  sources[0]!.onended = () => {
    for (const node of [...sources, ...nodes]) node.disconnect();
    rig.active--;
  };
}

function panner(rig: Rig, pan: number): StereoPannerNode {
  return new StereoPannerNode(rig.ctx, { pan: Math.max(-1, Math.min(1, pan)) });
}

export interface GlassOptions {
  attack?: number;
  decay?: number;
  pan?: number;
  bright?: number;
}

/**
 * Glass or harp tone: a sine body plus a wave of soft overtones that dies away three times faster,
 * so the note starts bright and settles into a pure tone without needing a filter.
 */
export function glass(rig: Rig, out: AudioNode, t: number, hz: number, vel: number, o: GlassOptions = {}): void {
  const { ctx } = rig;
  const attack = o.attack ?? 0.006;
  const decay = o.decay ?? 0.9;
  const bright = (o.bright ?? 1) * (hz > 1100 ? 0.5 : 1);
  const pan = panner(rig, o.pan ?? 0);
  const voice = (osc: OscillatorNode, level: number, tau: number) => {
    const amp = new GainNode(ctx, { gain: 0 });
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(level, t + attack);
    amp.gain.setTargetAtTime(0, t + attack, tau);
    osc.connect(amp).connect(pan);
    osc.start(t);
    return amp;
  };
  const body = new OscillatorNode(ctx, { frequency: hz });
  const sheen = new OscillatorNode(ctx, { frequency: hz });
  sheen.setPeriodicWave(rig.glassWave);
  const amps = [voice(body, vel, decay), voice(sheen, vel * bright, decay * 0.3)];
  pan.connect(out);
  retire(rig, [body, sheen], [...amps, pan], t + attack + decay * 5);
}

const BELL_PARTIALS = [
  [1, 1, 1],
  [2.01, 0.45, 0.6],
  [2.76, 0.3, 0.42],
  [5.4, 0.12, 0.2],
  [8.93, 0.05, 0.11],
] as const;

/** Struck bronze: inharmonic partials, the higher ones dying first. */
export function bell(rig: Rig, out: AudioNode, t: number, hz: number, vel: number, decay: number, pan = 0): void {
  const { ctx } = rig;
  const p = panner(rig, pan);
  const sources: OscillatorNode[] = [];
  const nodes: AudioNode[] = [p];
  for (const [ratio, level, life] of BELL_PARTIALS) {
    if (hz * ratio > 6000) continue;
    const osc = new OscillatorNode(ctx, { frequency: hz * ratio });
    const amp = new GainNode(ctx, { gain: 0 });
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vel * level, t + 0.004);
    amp.gain.setTargetAtTime(0, t + 0.004, decay * life);
    osc.connect(amp).connect(p);
    osc.start(t);
    sources.push(osc);
    nodes.push(amp);
  }
  p.connect(out);
  retire(rig, sources, nodes, t + decay * 5);
}

export interface BowedOptions {
  attack: number;
  hold: number;
  release: number;
  type?: OscillatorType;
  detune?: number;
  pan?: number;
  /** Glide to a new pitch partway through, for suspensions resolving. */
  glide?: { at: number; hz: number; tau?: number };
  vibrato?: AudioNode;
}

/** Sustained detuned voice that swells in and out. Filtering is left to the bus it feeds. */
export function bowed(rig: Rig, out: AudioNode, t: number, hz: number, vel: number, o: BowedOptions): void {
  const { ctx } = rig;
  const amp = new GainNode(ctx, { gain: 0 });
  const p = panner(rig, o.pan ?? 0);
  const spread = o.detune ?? 7;
  const sources = [-spread, spread * 0.6].map((cents) => {
    const osc = new OscillatorNode(ctx, { type: o.type ?? 'sawtooth', frequency: hz, detune: cents });
    if (o.glide) osc.frequency.setTargetAtTime(o.glide.hz, t + o.glide.at, o.glide.tau ?? 0.12);
    o.vibrato?.connect(osc.detune);
    osc.connect(amp);
    osc.start(t);
    return osc;
  });
  const end = t + o.attack + o.hold;
  amp.gain.setValueAtTime(0, t);
  amp.gain.setTargetAtTime(vel, t, o.attack / 3);
  amp.gain.setTargetAtTime(0, end, o.release / 3);
  amp.connect(p).connect(out);
  rig.active++;
  sources.forEach((s) => s.stop(end + o.release * 1.8));
  sources[0]!.onended = () => {
    sources.forEach((s) => {
      if (o.vibrato) o.vibrato.disconnect(s.detune);
      s.disconnect();
    });
    amp.disconnect();
    p.disconnect();
    rig.active--;
  };
}

/** Soft low drum: a sine that falls in pitch, like a heart or a padded mallet on a big skin. */
export function thump(rig: Rig, out: AudioNode, t: number, hz: number, vel: number): void {
  const { ctx } = rig;
  const osc = new OscillatorNode(ctx, { frequency: hz * 1.8 });
  osc.frequency.setTargetAtTime(hz, t, 0.03);
  const amp = new GainNode(ctx, { gain: 0 });
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(vel, t + 0.012);
  amp.gain.setTargetAtTime(0, t + 0.012, 0.11);
  osc.connect(amp).connect(out);
  osc.start(t);
  retire(rig, [osc], [amp], t + 1);
}

export interface NoiseSweepOptions {
  type: BiquadFilterType;
  from: number;
  to: number;
  q: number;
  attack: number;
  hold: number;
  release: number;
  gain: number;
  pan?: number;
}

/** Filtered noise gesture: whooshes, splashes, rustles. */
export function noiseSweep(rig: Rig, out: AudioNode, t: number, o: NoiseSweepOptions): void {
  const { ctx } = rig;
  const src = new AudioBufferSourceNode(ctx, { buffer: rig.noise, loop: true });
  const filter = new BiquadFilterNode(ctx, { type: o.type, frequency: o.from, Q: o.q });
  filter.frequency.setValueAtTime(o.from, t);
  filter.frequency.exponentialRampToValueAtTime(o.to, t + o.attack + o.hold);
  const amp = new GainNode(ctx, { gain: 0 });
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(o.gain, t + o.attack);
  amp.gain.setTargetAtTime(0, t + o.attack + o.hold, o.release / 3);
  const p = panner(rig, o.pan ?? 0);
  src.connect(filter).connect(amp).connect(p).connect(out);
  src.start(t, Math.random() * 4);
  retire(rig, [src], [filter, amp, p], t + o.attack + o.hold + o.release * 1.8);
}

/**
 * A gain that feeds `out` until `end`, then disconnects itself and `extra`.
 * Gives one-shot filters a lifetime tied to audio time rather than to timers.
 */
export function transient(rig: Rig, out: AudioNode, end: number, extra: AudioNode[] = []): GainNode {
  const input = rig.ctx.createGain();
  const clock = new ConstantSourceNode(rig.ctx, { offset: 0 });
  clock.connect(input);
  clock.start();
  clock.stop(end);
  clock.onended = () => {
    clock.disconnect();
    input.disconnect();
    extra.forEach((node) => node.disconnect());
  };
  input.connect(out);
  return input;
}
