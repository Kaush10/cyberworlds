import type { Rng } from './theory';
import { hasRoom, noiseSource, noiseSweep, panner, retire, type Rig } from './voices';

/**
 * Water at every scale, shared by the hull, the tide ray and the monuments the sea lets go of.
 * Optional grains keep this many voices free for the music.
 */
const MUSIC_RESERVE = 24;

export interface DropOptions {
  /** How far the pitch leaps as the bubble collapses. */
  rise?: number;
  /** Seconds for the leap. */
  glide?: number;
  /** Seconds for the ring to fall by 1/e. */
  tau?: number;
}

/** A drop or a bubble: a short sine whose pitch leaps up as the bubble collapses. */
export function drop(rig: Rig, out: AudioNode, t: number, hz: number, vel: number, pan = 0, o: DropOptions = {}): void {
  const { ctx } = rig;
  const tau = o.tau ?? 0.025;
  const osc = new OscillatorNode(ctx, { frequency: hz });
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(hz * (o.rise ?? 1.8), t + (o.glide ?? 0.07));
  const amp = new GainNode(ctx, { gain: 0 });
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(vel, t + 0.004);
  amp.gain.setTargetAtTime(0, t + 0.004, tau);
  const p = panner(rig, pan);
  osc.connect(amp).connect(p).connect(out);
  osc.start(t);
  retire(rig, [osc], [amp, p], t + 0.05 + tau * 10);
}

export interface RainOptions {
  seconds: number;
  gain: number;
  /** Spread of the drops across the stereo field. */
  width: number;
  /** Most drops heard distinctly over the hiss. */
  drops: number;
  /** Lowest drop pitch: big drops falling far sound lower. */
  low?: number;
}

/**
 * Water falling back: a hiss that thins as the shower passes and drops heard distinctly above it, most of them early.
 * The hiss is the shared pink noise, so its two channels are already uncorrelated and the shower is wide.
 */
export function rain(rig: Rig, out: AudioNode, t: number, rng: Rng, o: RainOptions): void {
  noiseSweep(rig, out, t, { type: 'highpass', from: 2400, to: 1100, q: 0.5, attack: 0.25, hold: Math.max(0.1, o.seconds * 0.45), release: o.seconds * 0.55, gain: o.gain });
  noiseSweep(rig, out, t + 0.1, { type: 'bandpass', from: 5200, to: 3600, q: 0.6, attack: 0.3, hold: o.seconds * 0.3, release: o.seconds * 0.5, gain: o.gain * 0.6 });
  const low = o.low ?? 900;
  for (let i = 0; i < o.drops && hasRoom(rig, MUSIC_RESERVE); i++) {
    const at = t + rng() ** 1.4 * o.seconds;
    drop(rig, out, at, low + rng() * low * 2.2, o.gain * (0.25 + 0.3 * rng()) * (1 - (at - t) / (o.seconds * 1.3)), (rng() * 2 - 1) * o.width, { tau: 0.018 });
  }
}

/**
 * The churn left where something huge went under: low water bubbling and boiling, loud at first and settling,
 * with big bubbles breaking the surface through it.
 */
export function boil(rig: Rig, out: AudioNode, t: number, rng: Rng, o: { seconds: number; gain: number; width: number; bubbles: number }): void {
  const { ctx } = rig;
  const src = noiseSource(rig);
  const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 420, Q: 1.3 });
  band.frequency.setValueAtTime(520, t);
  band.frequency.exponentialRampToValueAtTime(240, t + o.seconds);
  // Two unrelated flutters on the level make it churn rather than hiss.
  const churn = new GainNode(ctx, { gain: 0.55 });
  const depths: GainNode[] = [];
  const flutters = [6.3, 10.7].map((hz) => {
    const osc = new OscillatorNode(ctx, { frequency: hz, type: 'triangle' });
    const depth = new GainNode(ctx, { gain: 0.25 });
    osc.connect(depth).connect(churn.gain);
    depths.push(depth);
    osc.start(t);
    return osc;
  });
  const amp = new GainNode(ctx, { gain: 0 });
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(o.gain, t + 0.25);
  amp.gain.setTargetAtTime(0, t + 0.25, o.seconds / 3.5);
  src.connect(band).connect(churn).connect(amp).connect(out);
  src.start(t, rng() * 4);
  retire(rig, [src, ...flutters], [...depths, band, churn, amp], t + o.seconds * 1.4);
  for (let i = 0; i < o.bubbles && hasRoom(rig, MUSIC_RESERVE); i++) {
    const at = t + 0.15 + rng() ** 1.8 * o.seconds;
    const fade = 1 - (at - t) / (o.seconds * 1.2);
    drop(rig, out, at, 140 + rng() * 360, o.gain * (0.5 + 0.5 * rng()) * fade, (rng() * 2 - 1) * o.width, { rise: 1.5, glide: 0.12, tau: 0.06 });
  }
}
