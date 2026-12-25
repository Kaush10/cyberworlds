import { createRng } from './theory';

/**
 * Struck and plucked instruments rendered once into buffers by modal synthesis, so a note at run time
 * is one buffer source and a gain: real decay for the cost of playback. All pure, all seeded.
 */

type Samples = Float32Array<ArrayBuffer>;

/** Buffers are rendered at this rate and resampled by the context; no partial goes above 9 kHz. */
export const BANK_RATE = 24000;

interface Mode {
  hz: number;
  level: number;
  /** Seconds for the partial to fall by 1/e. */
  tau: number;
  /** Hz the partial glides down from over the first 40 ms, as a skin's tension settles. */
  bend?: number;
}

/** Sums decaying sines by complex rotation, cheaper than calling sin per sample. */
function render(modes: readonly Mode[], seconds: number, attack = 0.0015): Samples {
  const length = Math.round(BANK_RATE * seconds);
  const out = new Float32Array(length);
  const rise = Math.max(1, Math.round(attack * BANK_RATE));
  for (const m of modes) {
    if (m.hz >= 9000) continue;
    const decay = Math.exp(-1 / (m.tau * BANK_RATE));
    let re = 0;
    let im = m.level;
    let env = 1;
    let c = Math.cos((2 * Math.PI * m.hz) / BANK_RATE);
    let s = Math.sin((2 * Math.PI * m.hz) / BANK_RATE);
    for (let i = 0; i < length; i++) {
      if (m.bend && i % 16 === 0) {
        const w = (2 * Math.PI * (m.hz + m.bend * Math.exp(-i / (0.04 * BANK_RATE)))) / BANK_RATE;
        c = Math.cos(w);
        s = Math.sin(w);
      }
      const nre = re * c - im * s;
      im = re * s + im * c;
      re = nre;
      out[i]! += im * env * (i < rise ? i / rise : 1);
      env *= decay;
      if (env < 1e-5) break;
    }
  }
  return out;
}

/** A short burst of filtered noise: the finger, mallet or hand meeting the instrument. */
function addStrike(out: Samples, seed: number, level: number, tau: number, smoothing: number): void {
  const rng = createRng(seed);
  let y = 0;
  const n = Math.min(out.length, Math.round(tau * 8 * BANK_RATE));
  for (let i = 0; i < n; i++) {
    y += smoothing * ((rng() * 2 - 1) - y);
    out[i]! += y * level * Math.exp(-i / (tau * BANK_RATE));
  }
}

function finish(out: Samples, peak: number): Samples {
  let mean = 0;
  for (const x of out) mean += x;
  mean /= out.length;
  let max = 0;
  for (let i = 0; i < out.length; i++) {
    out[i]! -= mean;
    max = Math.max(max, Math.abs(out[i]!));
  }
  const fade = Math.round(0.05 * BANK_RATE);
  for (let i = 0; i < fade; i++) out[out.length - 1 - i]! *= i / fade;
  const scale = peak / (max || 1);
  for (let i = 0; i < out.length; i++) out[i]! *= scale;
  return out;
}

/**
 * A plucked gut string, harp or kora: partials shaped by where the finger pulls, the stiffness of the string
 * stretching the upper ones sharp, and the upper ones dying first so the note mellows as it rings.
 */
export function pluckSamples(hz: number, seed: number): Samples {
  const seconds = Math.min(5, Math.max(2, 4.2 * Math.sqrt(300 / hz)));
  const modes: Mode[] = [];
  const position = 0.16;
  for (let n = 1; n <= 20; n++) {
    const level = Math.abs(Math.sin(n * Math.PI * position)) / n ** 1.05;
    const stretch = Math.sqrt(1 + 0.00012 * n * n);
    const tau = (seconds / 5.5) / (1 + 0.09 * (n - 1) ** 1.5);
    modes.push({ hz: hz * n * stretch, level, tau });
    if (n <= 3) modes.push({ hz: hz * n * stretch + 0.35 * n, level: level * 0.3, tau: tau * 0.8 });
  }
  const out = render(modes, seconds, 0.002);
  addStrike(out, seed, 0.06, 0.004, 0.35);
  return finish(out, 0.9);
}

/**
 * A deep bronze bell. Its tierce, the third it carries over its own note, is major or minor as the mode asks. Every
 * partial is a slowly beating pair, as in a real casting, and the hum note outlives the strike.
 */
export function bellSamples(hz: number, seed: number, minor = false): Samples {
  const rng = createRng(seed);
  const seconds = Math.min(8, Math.max(2.5, 6.5 * Math.sqrt(160 / hz)));
  const scale = seconds / 6.5;
  const partials: readonly (readonly [number, number, number])[] = [
    [0.5, 0.55, 2.6],
    [1, 0.8, 1.7],
    [minor ? 1.2 : 1.25, 0.35, 1.15],
    [1.5, 0.3, 0.95],
    [2, 0.42, 0.8],
    [minor ? 2.4 : 2.5, 0.16, 0.5],
    [3, 0.12, 0.36],
    [4.2, 0.06, 0.2],
  ];
  const modes: Mode[] = [];
  for (const [ratio, level, tau] of partials) {
    const beat = 0.2 + rng() * 0.9;
    modes.push({ hz: hz * ratio, level, tau: tau * scale });
    modes.push({ hz: hz * ratio + beat, level: level * 0.55, tau: tau * scale * 0.9 });
  }
  const out = render(modes, seconds, 0.003);
  addStrike(out, seed + 1, 0.04, 0.003, 0.25);
  return finish(out, 0.9);
}

/**
 * A bowl of thin steel under a soft hand. The skin is tuned as a hang's is, its octave and twelfth true to its note, so it
 * is warm and at rest in any key.
 */
export function steelSamples(hz: number, seed: number): Samples {
  const seconds = Math.min(6, Math.max(2.2, 4.6 * Math.sqrt(260 / hz)));
  const scale = seconds / 4.6;
  const modes: Mode[] = [];
  for (const [ratio, level, tau] of [[1, 1, 1], [2, 0.34, 0.62], [3, 0.13, 0.4], [4.02, 0.035, 0.2], [5.05, 0.018, 0.12]] as const) {
    modes.push({ hz: hz * ratio, level, tau: tau * scale });
    modes.push({ hz: hz * ratio + 0.45 * ratio, level: level * 0.4, tau: tau * scale * 0.85 });
  }
  const out = render(modes, seconds, 0.007);
  addStrike(out, seed, 0.05, 0.007, 0.08);
  return finish(out, 0.9);
}

export type DrumStroke = 'doum' | 'tak' | 'ghost';

/** Ratios of a stretched circular skin's first modes. */
const MEMBRANE = [1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501];

/** A frame drum under the hand: the open centre stroke, the bright edge stroke, and a brushed ghost note. */
export function drumSamples(stroke: DrumStroke, hz: number, seed: number): Samples {
  const centre = stroke === 'doum';
  const modes = MEMBRANE.map((ratio, i) => ({
    hz: hz * ratio,
    level: centre ? (i === 0 ? 1 : 0.35 / (i + 1)) : i === 0 ? 0.12 : 0.5 / Math.sqrt(i),
    tau: centre ? (i === 0 ? 0.32 : 0.12) : 0.07,
    bend: centre ? hz * ratio * 0.06 : 0,
  }));
  const out = render(modes, centre ? 1.4 : 0.6, 0.002);
  addStrike(out, seed, centre ? 0.12 : stroke === 'tak' ? 0.5 : 0.35, centre ? 0.006 : 0.012, centre ? 0.08 : 0.3);
  return finish(out, stroke === 'ghost' ? 0.35 : 0.9);
}

/**
 * Renders buffers on first use and keeps them. A pitch is folded into the one octave each kind renders
 * and played back at a power-of-two rate, so a whole range costs seven buffers.
 */
export interface Bank {
  /** The buffer and playback rate for a pitched instrument. */
  pitched(kind: Pitched, hz: number): { buffer: AudioBuffer; rate: number };
  drum(stroke: DrumStroke, hz: number): AudioBuffer;
}

/** Lowest pitch of the rendered octave. */
const BASE = { pluck: 250, bell: 130, knell: 130, steel: 220 } as const;
/** A knell is a bell with a minor tierce. */
export type Pitched = keyof typeof BASE;
const MAKE: Record<Pitched, (hz: number, seed: number) => Samples> = {
  pluck: pluckSamples, bell: (hz, seed) => bellSamples(hz, seed), knell: (hz, seed) => bellSamples(hz, seed, true), steel: steelSamples,
};

export function createBank(ctx: BaseAudioContext, seed: number): Bank {
  const cache = new Map<string, AudioBuffer>();
  const buffer = (key: string, make: () => Samples) => {
    let b = cache.get(key);
    if (!b) {
      const data = make();
      b = ctx.createBuffer(1, data.length, BANK_RATE);
      b.copyToChannel(data, 0);
      cache.set(key, b);
    }
    return b;
  };
  return {
    pitched(kind, hz) {
      const octave = Math.floor(Math.log2(hz / BASE[kind]));
      const base = hz / 2 ** octave;
      return { buffer: buffer(`${kind}:${base.toFixed(2)}`, () => MAKE[kind](base, seed + Math.round(base))), rate: 2 ** octave };
    },
    drum(stroke, hz) {
      return buffer(`drum:${stroke}:${hz.toFixed(2)}`, () => drumSamples(stroke, hz, seed + stroke.length));
    },
  };
}
