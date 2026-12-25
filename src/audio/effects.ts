import { band, channel, type Group } from './nodes';

/** Seconds a swell takes to come up, to stand and to go, as 1/e times but for the stand. */
const SWELL = { comes: 0.11, stands: 0.32, goes: 0.75 };

/**
 * What answers the player. There is one voice of each kind and it never stops: a new press only lifts it again from
 * wherever it had sunk to. However fast a key is struck nothing stacks, nothing clips and nothing is cut off.
 */
export function createEffects(ctx: BaseAudioContext, noise: AudioBuffer, out: Group) {
  const lift = (level: AudioParam, to: number, { comes, stands, goes } = SWELL) => {
    const now = ctx.currentTime;
    level.cancelScheduledValues(now);
    level.setTargetAtTime(to, now, comes);
    level.setTargetAtTime(0, now + stands, goes);
  };

  const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900, Q: 0.3 });
  const chord = new GainNode(ctx, { gain: 0 });
  tone.connect(chord).connect(channel(ctx, out, 0.7, 0.8));
  const voices = [0.16, 0.18, 0.18, 0.15].map((gain, i) => {
    const osc = new OscillatorNode(ctx, { type: i ? 'triangle' : 'sine' });
    osc.connect(new GainNode(ctx, { gain })).connect(new StereoPannerNode(ctx, { pan: [0, -0.3, 0.3, 0][i]! })).connect(tone);
    osc.start();
    return osc.frequency;
  });
  const deep = band(ctx, noise, channel(ctx, out, 0.35), 'lowpass', 120, 0.4, 0.9);
  const spray = band(ctx, noise, channel(ctx, out, 0.3), 'lowpass', 1500, 0.3, 2.6);

  return {
    /** A soft swell of the chord that is sounding: a breath for a press, more of it for an answer, all of it for a thing done. */
    swell(hz: readonly number[], how: 'press' | 'answer' | 'done'): void {
      const now = ctx.currentTime;
      const [level, bright, stands] = { press: [0.13, 850, 0.3], answer: [0.155, 1200, 0.9], done: [0.18, 1600, 1.8] }[how] as [number, number, number];
      // The octave, fifth, third and fifth of the bed's own chord, so a swell is always in tune with it.
      voices.forEach((f, i) => f.setTargetAtTime(hz[i + 1]!, now, 0.03));
      tone.frequency.setTargetAtTime(bright, now, 0.2);
      lift(chord.gain, level, { ...SWELL, stands });
    },
    /** A world wakes: the whole chord opens over several seconds and rings on in the hall. */
    wake(hz: readonly number[]): void {
      const now = ctx.currentTime;
      voices.forEach((f, i) => f.setTargetAtTime(hz[i + 1]!, now, 0.03));
      tone.frequency.setTargetAtTime(1500, now, 1.6);
      lift(chord.gain, 0.2, { comes: 1.3, stands: 5, goes: 3.2 });
    },
    /** Something very large moves, a long way off. */
    rumble(level: number): void {
      lift(deep.level, 0.2 * Math.min(1, level), { comes: 0.7, stands: 2.4, goes: 1.8 });
    },
    /** Water: a wing touching down, or a sea falling back. */
    splash(level: number, long = 0): void {
      lift(spray.level, 0.22 * Math.min(1, level), { comes: 0.06 + 0.5 * long, stands: 0.18 + 2 * long, goes: 0.4 + 1.6 * long });
    },
  };
}
