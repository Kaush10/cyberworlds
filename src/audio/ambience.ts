import type { AudioFrame, RealmScore } from './contract';
import { chordLadder, createRng, degreeHz, pick, pitchClass } from './theory';
import { createChannel, follow, glass, lfo, noiseSource, noiseSweep, struck, transient, type Rig } from './voices';

/**
 * The world around the skiff. Continuous layers all read one shared noise source through their own filters:
 * the sea, the hull's hiss and the chop slapping it, wind over the wings and the whistle of the foil's edge,
 * the hum of thermals near the spires and the singing of a current. Event layers sit on top: the foil unfurling
 * in cloth and brass, distant gulls and the small bells of lanterns once the realm is awake.
 */
export interface Ambience {
  update(frame: AudioFrame, time: number): void;
  setHarmony(score: RealmScore, chord: readonly number[], time: number): void;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export function createAmbience(rig: Rig, out: AudioNode, seed: number): Ambience {
  const { ctx } = rig;
  const noise = noiseSource(rig);
  noise.start();
  /** A gain whose value wobbles around `base` by `depth` at `hz`. */
  const wobble = (base: number, depth: number, hz: number) => {
    const gain = new GainNode(ctx, { gain: base });
    lfo(ctx, hz, depth, gain.gain);
    return gain;
  };
  /**
   * level, then the chain, into a channel. The level sits first so that while it is at zero
   * the filters after it receive silence, which the browser skips rendering.
   */
  const layer = (wet: number, source: AudioNode, ...chain: AudioNode[]) => {
    const level = new GainNode(ctx, { gain: 0 });
    [source, level, ...chain].reduce((from, to) => from.connect(to));
    (chain.at(-1) ?? level).connect(createChannel(rig, out, wet));
    return level;
  };
  const filter = (type: BiquadFilterType, frequency: number, Q: number) => new BiquadFilterNode(ctx, { type, frequency, Q });

  const tides = [
    [560, 0.081, -0.6],
    [420, 0.119, 0.6],
  ].map(([cutoff, hz, pan]) => layer(0.25, noise, filter('highpass', 180, 0.5), filter('lowpass', cutoff!, 0.5), wobble(0.5, 0.45, hz!), new StereoPannerNode(ctx, { pan: pan! })));

  const hissBand = filter('bandpass', 1800, 0.6);
  const hissPan = new StereoPannerNode(ctx);
  const hiss = layer(0.12, noise, hissBand, hissPan);

  const chopBeat = new GainNode(ctx, { gain: 0.5 });
  const chopRates = [2.1, 3.3].map((hz) => {
    const osc = new OscillatorNode(ctx, { frequency: hz });
    osc.connect(new GainNode(ctx, { gain: 0.3 })).connect(chopBeat.gain);
    osc.start();
    return osc;
  });
  const chop = layer(0.15, noise, filter('bandpass', 650, 1.1), chopBeat);

  const windBand = filter('bandpass', 400, 0.8);
  lfo(ctx, 0.17, 70, windBand.frequency);
  const wind = layer(0.2, noise, windBand, wobble(0.75, 0.25, 0.23));
  const whistleBand = filter('bandpass', 900, 16);
  const whistle = layer(0.35, noise, whistleBand, wobble(0.7, 0.3, 0.37));

  const humMix = ctx.createGain();
  const humOscs = [0, 1].map((i) => {
    const osc = new OscillatorNode(ctx, { frequency: 147 * (i + 1) });
    osc.connect(new GainNode(ctx, { gain: i ? 0.5 : 1 })).connect(humMix);
    osc.start();
    return osc;
  });
  const airBand = filter('bandpass', 520, 2.2);
  noise.connect(airBand).connect(new GainNode(ctx, { gain: 2.5 })).connect(humMix);
  const hum = layer(0.55, humMix, wobble(0.7, 0.3, 2.7));

  // A current sings: noise rings three narrow resonators on chord tones, and only they are heard.
  const ringing = wobble(0.6, 0.4, 0.61);
  const current = new GainNode(ctx, { gain: 0 });
  noise.connect(current);
  const shimmer = [0, 1, 2].map(() => {
    const band = filter('bandpass', 800, 45);
    current.connect(band).connect(ringing);
    return band;
  });
  ringing.connect(createChannel(rig, out, 0.6));

  // Gulls are far away: mostly reverb.
  const distant = createChannel(rig, out, 0.9, 0.35);
  const rng = createRng(seed ^ 0xa1b1e);
  let harmony: { score: RealmScore; chord: readonly number[] } | null = null;
  let unfurled = false;
  let nextGull = 20;
  let nextLantern = 8;

  return {
    update(f, t) {
      const speed = clamp01(f.speed / 80);
      const high = clamp01(f.altitude / 120);
      const air = 1 - f.skim;
      const turn = Math.abs(f.turn);
      const tide = 0.045 * (1 - 0.35 * f.awaken) * (0.5 + 0.5 * f.skim + 0.3 * (1 - high));
      tides.forEach((level) => follow(level.gain, tide, t, 0.8));
      const wet = f.skim * clamp01(f.speed / 30);
      follow(hiss.gain, 0.02 * wet * (0.6 + speed) * (1 + 0.6 * turn), t, 0.12);
      follow(hissBand.frequency, 1300 + 900 * speed + 700 * turn, t, 0.15);
      follow(hissPan.pan, -0.45 * f.turn, t, 0.2);
      follow(chop.gain, 0.07 * wet, t, 0.2);
      chopRates.forEach((osc, i) => follow(osc.frequency, (1.6 + 3.2 * speed) * (i ? 1.57 : 1), t, 0.4));
      follow(wind.gain, (0.2 * speed ** 1.5 + 0.08 * high) * (0.6 + 0.4 * f.unfurl) * (1 - 0.4 * f.skim), t, 0.3);
      follow(windBand.frequency, 260 + 800 * speed + 260 * high, t, 0.3);
      follow(whistle.gain, 0.18 * air * f.unfurl * speed ** 2, t, 0.25);
      follow(whistleBand.frequency, 640 + 900 * speed, t, 0.3);
      follow(hum.gain, 0.03 * Math.max(0.8 * clamp01(f.lift), clamp01(f.relayNear) ** 2), t, 0.5);
      follow(current.gain, 3 * clamp01(f.current), t, 0.5);

      if (f.scene === 'title' || f.scene === 'paused') return;
      if (f.unfurl > 0.12 !== unfurled && harmony) {
        unfurled = !unfurled;
        const latch = chordLadder(harmony.chord, harmony.score.mode.length, 24, 28)[0]!;
        foil(rig, out, t + 0.02, unfurled, degreeHz(harmony.score, latch));
      }
      const waking = clamp01((f.awaken - 0.15) / 0.6);
      if (t > nextGull) {
        nextGull = t + 14 + rng() * 26;
        if (waking > 0) gull(rig, distant, t + 0.05, rng, 0.5 + 0.5 * waking);
      }
      if (t > nextLantern && harmony) {
        nextLantern = t + (5 + rng() * 9) / (0.3 + waking);
        if (waking > 0.1) {
          const { score, chord } = harmony;
          const degree = pick(rng, chordLadder(chord, score.mode.length, 28, 35));
          struck(rig, out, t + 0.05, 'chime', degreeHz(score, degree), 0.02 + 0.015 * waking, rng() * 1.6 - 0.8);
        }
      }
    },
    setHarmony(score, chord, t) {
      harmony = { score, chord };
      const n = score.mode.length;
      const ladder = chordLadder(chord, n, 14, 24);
      shimmer.forEach((band, i) => follow(band.frequency, degreeHz(score, ladder[(i * 2) % ladder.length]!), t, 1));
      const root = pitchClass(chord[0]!, n);
      humOscs.forEach((osc, i) => follow(osc.frequency, degreeHz(score, root + 7 + i * 4) * (1 + i * 0.0015), t, 1.5));
    },
  };
}

/**
 * The foil opening: canvas snapping taut in three quick flaps, filling with a soft whump, and a little brass
 * ratchet clicking home under it. Folding is the ratchet and a rustle.
 */
function foil(rig: Rig, out: AudioNode, t: number, open: boolean, latch: number): void {
  if (open) {
    [0, 0.11, 0.2].forEach((dt, i) =>
      noiseSweep(rig, out, t + dt, { type: 'bandpass', from: 1300 - i * 200, to: 700, q: 0.9, attack: 0.008, hold: 0.03, release: 0.14, gain: 0.07 - i * 0.015, pan: 0.25 * (i - 1) }),
    );
    noiseSweep(rig, out, t + 0.3, { type: 'lowpass', from: 380, to: 160, q: 0.7, attack: 0.05, hold: 0.05, release: 0.4, gain: 0.09 });
  } else {
    noiseSweep(rig, out, t, { type: 'bandpass', from: 900, to: 1500, q: 0.7, attack: 0.2, hold: 0.1, release: 0.25, gain: 0.03 });
  }
  for (let i = 0; i < 5; i++) glass(rig, out, t + 0.03 + i * (open ? 0.055 : 0.07), 1850 + ((i * 263) % 520), 0.008, { decay: 0.025, bright: 0.6, pan: 0.15 });
  struck(rig, out, t + (open ? 0.34 : 0.4), 'chime', latch, 0.03, 0.15);
}

/** A few gulls far off over the water: a rising then falling cry, nasal and softened by distance. */
function gull(rig: Rig, out: AudioNode, t: number, rng: () => number, level: number): void {
  const { ctx } = rig;
  const calls = 2 + Math.floor(rng() * 3);
  const pitch = 0.85 + rng() * 0.3;
  const end = t + calls * 0.55 + 0.6;
  const nasal = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2000 * pitch, Q: 1.6 });
  const far = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3000, Q: 0.5 });
  const pan = new StereoPannerNode(ctx, { pan: rng() * 1.6 - 0.8 });
  nasal.connect(far).connect(pan);
  pan.connect(transient(rig, out, end, [nasal, far, pan]));
  for (let k = 0; k < calls; k++) {
    const s = t + k * (0.42 + rng() * 0.2);
    const top = 2200 * pitch * (k === calls - 1 ? 0.9 : 1);
    const osc = new OscillatorNode(ctx, { type: 'triangle', frequency: 1500 * pitch });
    osc.frequency.setValueAtTime(1450 * pitch, s);
    osc.frequency.linearRampToValueAtTime(top, s + 0.07);
    osc.frequency.exponentialRampToValueAtTime(1100 * pitch, s + 0.4);
    const amp = new GainNode(ctx, { gain: 0 });
    amp.gain.setValueAtTime(0, s);
    amp.gain.linearRampToValueAtTime(0.03 * level, s + 0.03);
    amp.gain.setTargetAtTime(0, s + 0.3, 0.05);
    osc.connect(amp).connect(nasal);
    osc.start(s);
    osc.stop(s + 0.6);
    osc.onended = () => [osc, amp].forEach((node) => node.disconnect());
  }
}
