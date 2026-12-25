import { createBank, type Bank, type DrumStroke, type Pitched } from './bank';
import { createRng, degreeHz, minorThird, type Song } from './theory';

/** Shared synthesis resources, and where this group's reverb send goes. */
export interface Rig {
  ctx: BaseAudioContext;
  noise: AudioBuffer;
  glassWave: PeriodicWave;
  fluteWave: PeriodicWave;
  bank: Bank;
  reverbIn: AudioNode;
  voices: Voices;
}

/** Shared by every group: sounding voices against one budget, and a walk through the noise buffer. */
interface Voices {
  active: number;
  grain: number;
}

/** The same rig sending its reverb into another group's send. */
export function withSend(rig: Rig, reverbIn: AudioNode): Rig {
  return { ...rig, reverbIn };
}

const VOICE_BUDGET = 72;
const NOISE_SEAM = 0.05;

export function createRig(ctx: BaseAudioContext, reverbIn: AudioNode, seed: number): Rig {
  const wave = (imag: number[]) => ctx.createPeriodicWave(new Float32Array(imag.length), new Float32Array(imag), { disableNormalization: true });
  return {
    ctx,
    noise: pinkNoise(ctx, 6, seed),
    glassWave: wave([0, 0, 0.5, 0.16, 0.07, 0.03]),
    // A wooden flute: a strong fundamental, a little octave and twelfth, almost nothing above.
    fluteWave: wave([0, 1, 0.24, 0.1, 0.035, 0.015]),
    bank: createBank(ctx, seed),
    reverbIn,
    voices: { active: 0, grain: 0 },
  };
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
    // The tail is crossfaded into the head, and sources loop back to just after the head, so a loop never clicks.
    const fade = Math.round(ctx.sampleRate * NOISE_SEAM);
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      data[data.length - fade + i] = data[data.length - fade + i]! * (1 - k) + data[i]! * k;
    }
  }
  return buffer;
}

export function noiseSource(rig: Rig): AudioBufferSourceNode {
  return new AudioBufferSourceNode(rig.ctx, { buffer: rig.noise, loop: true, loopStart: NOISE_SEAM, loopEnd: rig.noise.duration });
}

function grain(rig: Rig): number {
  rig.voices.grain = (rig.voices.grain + 1.37) % (rig.noise.duration - 0.1);
  return rig.voices.grain;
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
  return rig.voices.active < VOICE_BUDGET - reserve;
}

/** Disconnects a voice's nodes once its last source stops, and keeps the voice count honest. */
export function retire(rig: Rig, sources: AudioScheduledSourceNode[], nodes: AudioNode[], end: number): void {
  rig.voices.active++;
  sources.forEach((s) => s.stop(end));
  sources[0]!.onended = () => {
    for (const node of [...sources, ...nodes]) node.disconnect();
    rig.voices.active--;
  };
}

export function panner(rig: Rig, pan: number): StereoPannerNode {
  return new StereoPannerNode(rig.ctx, { pan: Math.max(-1, Math.min(1, pan)) });
}

/** One rendered note from the bank: harp, bell or steel. The buffer carries its own attack and decay. */
export function struck(rig: Rig, out: AudioNode, t: number, kind: Pitched, hz: number, vel: number, pan = 0): void {
  const { buffer, rate } = rig.bank.pitched(kind, hz);
  play(rig, out, t, buffer, rate, vel, pan);
}

/** Which bell a degree of a song asks for: its tierce is the song's own third. */
export const bellOn = (song: Song, degree: number): Pitched => (minorThird(song, degree) ? 'knell' : 'bell');

/** A bell on a degree of a song. */
export function toll(rig: Rig, out: AudioNode, t: number, song: Song, degree: number, vel: number, pan = 0): void {
  struck(rig, out, t, bellOn(song, degree), degreeHz(song, degree), vel, pan);
}

export function drum(rig: Rig, out: AudioNode, t: number, stroke: DrumStroke, hz: number, vel: number, pan = 0): void {
  play(rig, out, t, rig.bank.drum(stroke, hz), 1, vel, pan);
}

function play(rig: Rig, out: AudioNode, t: number, buffer: AudioBuffer, rate: number, vel: number, pan: number): void {
  const src = new AudioBufferSourceNode(rig.ctx, { buffer, playbackRate: rate });
  const amp = new GainNode(rig.ctx, { gain: vel });
  const p = panner(rig, pan);
  src.connect(amp).connect(p).connect(out);
  src.start(t);
  retire(rig, [src], [amp, p], t + buffer.duration / rate);
}

interface GlassOptions {
  attack?: number;
  decay?: number;
  pan?: number;
  bright?: number;
}

/**
 * Struck glass: a sine body plus a wave of soft overtones that dies away three times faster,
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

/**
 * Bowed glass, a rim rubbed with a wet finger: two almost-equal sines that beat slowly, a faint octave,
 * a slow swell in and a long fade out.
 */
export function glassBow(rig: Rig, out: AudioNode, t: number, hz: number, vel: number, hold: number, pan = 0): void {
  const { ctx } = rig;
  const amp = new GainNode(ctx, { gain: 0 });
  const p = panner(rig, pan);
  const levels: GainNode[] = [];
  const sources = [
    [hz, 1],
    [hz * 1.0021, 0.8],
    [hz * 2.003, 0.12],
  ].map(([f, level]) => {
    const osc = new OscillatorNode(ctx, { frequency: f! });
    const gain = new GainNode(ctx, { gain: level! });
    osc.connect(gain).connect(amp);
    levels.push(gain);
    osc.start(t);
    return osc;
  });
  amp.gain.setValueAtTime(0, t);
  amp.gain.setTargetAtTime(vel, t, 0.14);
  amp.gain.setTargetAtTime(0, t + hold, 0.45);
  amp.connect(p).connect(out);
  retire(rig, sources, [...levels, amp, p], t + hold + 3);
}

interface BowedOptions {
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

/** A held voice that can be let go early, when the music is interrupted by a composed moment. */
export interface Sustain {
  release(time: number, tau: number): void;
}

/** Sustained detuned voice that swells in and out. Filtering is left to the bus it feeds. */
export function bowed(rig: Rig, out: AudioNode, t: number, hz: number, vel: number, o: BowedOptions): Sustain {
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
  rig.voices.active++;
  let stop = end + o.release * 1.8;
  sources.forEach((s) => s.stop(stop));
  sources[0]!.onended = () => {
    sources.forEach((s) => {
      if (o.vibrato) o.vibrato.disconnect(s.detune);
      s.disconnect();
    });
    amp.disconnect();
    p.disconnect();
    rig.voices.active--;
  };
  return {
    release(time, tau) {
      if (time >= stop) return;
      amp.gain.cancelScheduledValues(time);
      amp.gain.setTargetAtTime(0, time, tau);
      stop = Math.min(stop, time + tau * 7);
      sources.forEach((s) => s.stop(stop));
    },
  };
}

/** Soft low drum: a sine that falls in pitch, like a heart or a padded mallet on a big skin. */
export function thump(rig: Rig, out: AudioNode, t: number, hz: number, vel: number, tau = 0.11): void {
  const { ctx } = rig;
  const osc = new OscillatorNode(ctx, { frequency: hz * 1.8 });
  osc.frequency.setTargetAtTime(hz, t, 0.03);
  const amp = new GainNode(ctx, { gain: 0 });
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(vel, t + 0.012);
  amp.gain.setTargetAtTime(0, t + 0.012, tau);
  osc.connect(amp).connect(out);
  osc.start(t);
  retire(rig, [osc], [amp], t + 0.05 + tau * 8);
}

interface NoiseSweepOptions {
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
  const src = noiseSource(rig);
  const filter = new BiquadFilterNode(ctx, { type: o.type, frequency: o.from, Q: o.q });
  filter.frequency.setValueAtTime(o.from, t);
  filter.frequency.exponentialRampToValueAtTime(o.to, t + o.attack + o.hold);
  const amp = new GainNode(ctx, { gain: 0 });
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(o.gain, t + Math.max(0.004, o.attack));
  amp.gain.setTargetAtTime(0, t + o.attack + o.hold, o.release / 3);
  const p = panner(rig, o.pan ?? 0);
  src.connect(filter).connect(amp).connect(p).connect(out);
  src.start(t, grain(rig));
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

/** Formants of the vowels the choir moves between: oo, oh, ah, eh. */
export const VOWELS = {
  oo: [320, 800, 2300],
  oh: [480, 860, 2400],
  ah: [730, 1090, 2440],
  eh: [530, 1700, 2450],
} as const satisfies Record<string, readonly [number, number, number]>;

export type Vowel = keyof typeof VOWELS;

interface VowelBank {
  input: GainNode;
  vibrato: [AudioNode, AudioNode];
  setVowel(vowel: Vowel, time: number, tau: number): void;
}

/** One shared formant filter bank turns every detuned-saw voice that enters it into a sung vowel. */
export function createVowelBank(rig: Rig, out: AudioNode, vowel: Vowel, gain: number, vibratoCents = 7): VowelBank {
  const { ctx } = rig;
  const input = ctx.createGain();
  const pre = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3200, Q: 0.5 });
  const sum = new GainNode(ctx, { gain });
  input.connect(pre);
  const filters = [1, 0.5, 0.09].map((level, i) => {
    const filter = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: VOWELS[vowel][i]!, Q: [3.5, 6, 9][i]! });
    pre.connect(filter).connect(new GainNode(ctx, { gain: level })).connect(sum);
    return filter;
  });
  sum.connect(out);
  const vibrato = [4.6, 5.3].map((hz) => {
    const depth = new GainNode(ctx, { gain: vibratoCents });
    const osc = new OscillatorNode(ctx, { frequency: hz });
    osc.connect(depth);
    osc.start();
    return depth;
  }) as [GainNode, GainNode];
  return {
    input,
    vibrato,
    setVowel(next, time, tau) {
      filters.forEach((f, i) => smooth(f.frequency, VOWELS[next][i]!, time, tau));
    },
  };
}

interface Flute {
  /** `dur` in seconds, `gain` linear, `expression` 0..1 for how much the note sings out. Notes that follow on within a breath are slurred. */
  note(time: number, hz: number, dur: number, gain: number, expression: number): void;
}

/**
 * A warm wooden flute, one always-running voice: a breathy chiff as each phrase begins, slurred steps,
 * a slight scoop up into a fresh note, vibrato that only blooms on held notes, and an audible breath taken
 * before a phrase that follows a rest.
 */
export function createFlute(rig: Rig, out: AudioNode): Flute {
  const { ctx } = rig;
  const osc = new OscillatorNode(ctx, { frequency: 440 });
  osc.setPeriodicWave(rig.fluteWave);
  const amp = new GainNode(ctx, { gain: 0 });
  const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2400, Q: 0.4 });
  const vibratoDepth = new GainNode(ctx, { gain: 0 });
  const vibrato = new OscillatorNode(ctx, { frequency: 5.1 });
  vibrato.connect(vibratoDepth).connect(osc.detune);
  osc.connect(amp).connect(tone).connect(out);
  const breath = noiseSource(rig);
  const breathBand = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1600, Q: 0.9 });
  const breathAmp = new GainNode(ctx, { gain: 0 });
  breath.connect(breathBand).connect(breathAmp).connect(tone);
  osc.start();
  vibrato.start();
  breath.start();

  let lastEnd = -Infinity;
  const at = (param: AudioParam, t: number) => {
    param.cancelScheduledValues(t);
    return param;
  };
  return {
    note(t, hz, dur, vel, expression) {
      const slurred = t - lastEnd < 0.12;
      const end = t + Math.max(0.1, dur - 0.04);
      if (!slurred && t - lastEnd > 1.2 && t - 0.42 > ctx.currentTime) {
        noiseSweep(rig, out, t - 0.42, { type: 'bandpass', from: 650, to: 1050, q: 1.2, attack: 0.3, hold: 0.02, release: 0.12, gain: 0.05 * vel });
      }
      const f = at(osc.frequency, t);
      if (slurred) f.setTargetAtTime(hz, t, 0.022);
      else {
        f.setValueAtTime(hz * 0.986, t);
        f.setTargetAtTime(hz, t, 0.045);
      }
      const a = at(amp.gain, t);
      if (slurred) {
        a.setTargetAtTime(vel * 0.82, t, 0.012);
        a.setTargetAtTime(vel, t + 0.04, 0.06);
      } else a.setTargetAtTime(vel, t, 0.03);
      if (dur > 1.2) a.setTargetAtTime(vel * 1.1, t + 0.25, dur * 0.35);
      a.setTargetAtTime(0, end, 0.075);
      const b = at(breathAmp.gain, t);
      b.setTargetAtTime(vel * (slurred ? 0.2 : 0.55), t, 0.006);
      b.setTargetAtTime(vel * 0.075, t + 0.035, 0.05);
      b.setTargetAtTime(0, end, 0.05);
      smooth(breathBand.frequency, Math.min(2600, hz * 2.6), t, 0.03);
      smooth(tone.frequency, Math.min(7000, hz * (4 + 6 * expression)), t, 0.05);
      const v = at(vibratoDepth.gain, t);
      v.setTargetAtTime(0, t, 0.04);
      if (dur > 0.7) v.setTargetAtTime(11, t + 0.38, 0.32);
      lastEnd = end;
    },
  };
}
