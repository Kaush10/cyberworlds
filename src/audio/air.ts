import { band, channel, follow, type Group } from './nodes';
import { loop, recording } from './recordings';

/** What the air of a place is made of, each 0..1. */
export interface Air {
  /** Far weight: surf on a coast, a fall, a fire. */
  low: number;
  /** Wind about the ears. */
  wind: number;
  /** Fine and close: rain, leaves, dry grain. */
  fine: number;
}

/** How the Voyager goes now. */
export interface Going {
  /** m/s. */
  speed: number;
  /** m/s upward. */
  climb: number;
  onWater: boolean;
}

/** The air of the place, the wind of going through it and the water going by underneath. All of it always runs, and only swells. */
export function createAir(ctx: BaseAudioContext, noise: AudioBuffer, out: Group) {
  const place = channel(ctx, out, 0.2);
  const low = band(ctx, noise, place, 'lowpass', 150, 0.4, 0);
  const still = band(ctx, noise, place, 'bandpass', 380, 0.5, 1.7);
  const fine = band(ctx, noise, place, 'bandpass', 2300, 0.4, 3.4);
  const wind = new GainNode(ctx, { gain: 0 });
  const rush = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 420, Q: 0.3 });
  wind.connect(rush).connect(out.dry);
  const water = new GainNode(ctx, { gain: 0 });
  const foam = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 800, Q: 0.3 });
  water.connect(foam).connect(channel(ctx, out, 0.12));
  const ready = Promise.all([[wind, 'wind', 11], [water, 'wash', 13]].map(async ([to, name, seconds]) => {
    loop(ctx, to as AudioNode, await recording(ctx, name + '.mp3'), ctx.currentTime + 0.05, 0.25, seconds as number);
  })).catch((error: unknown) => console.warn(error));

  return {
    ready,
    /** Once a frame. */
    step(air: Air, { speed, climb, onWater }: Going): void {
      const now = ctx.currentTime;
      follow(low.level, 0.3 * air.low, now, 2);
      follow(still.level, 0.13 * air.wind, now, 2);
      follow(fine.level, 0.03 * air.fine, now, 2);
      const fast = Math.min(1, speed / 95);
      const falls = Math.max(0, -climb) / 60;
      follow(wind.gain, 0.24 * Math.min(1, fast ** 1.4 + 0.3 * falls) * (onWater ? 0.35 : 1), now, 0.7);
      follow(rush.frequency, 420 * 2 ** (1.5 * fast), now, 0.7);
      follow(water.gain, onWater ? 0.06 + 0.3 * Math.sqrt(fast) : 0, now, onWater ? 0.35 : 0.9);
      follow(foam.frequency, 800 * 2 ** (1.1 * fast), now, 0.5);
    },
  };
}
