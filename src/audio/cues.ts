import type { AudioCue, RealmScore } from './contract';
import { chordLadder, createRng, degreeHz, initialVoicing, pitchClass, voiceLead } from './theory';
import { bowed, createChannel, createVowelBank, drum, glass, glassBow, noiseSweep, struck, thump, transient, type Rig } from './voices';

export interface CueHarmony {
  score: RealmScore;
  chord: readonly number[];
  /** When a composed moment arrives, on the downbeat the music restarts from. */
  arrival: number;
}

export interface Cues {
  play(cue: AudioCue, time: number, harmony: CueHarmony): void;
}

/** Seconds from a relay's waking to its petals standing open; the moment is composed to land there. */
export const RELAY_ARRIVAL = 6;
/** Seconds from crossing the gate to the downbeat of the coda. */
export const CROSSING_ARRIVAL = 3.2;

/** The chord each relay's moment leans on before it resolves home: the realm's own cadence. */
const APPROACH = [3, 5, 7, 9];

export function createCues(rig: Rig, out: AudioNode): Cues {
  const near = createChannel(rig, out, 0.3);
  const hall = createChannel(rig, out, 0.9, 0.8);
  const ui = createChannel(rig, out, 0.12);
  const choir = createVowelBank(rig, hall, 'oo', 2.4);

  return {
    play(cue, t, { score, chord, arrival }) {
      const n = score.mode.length;
      const hz = (degree: number) => degreeHz(score, degree);
      const ladder = (lo: number, hi: number) => chordLadder(chord, n, lo, hi);
      const root = pitchClass(chord[0]!, n);

      switch (cue.kind) {
        case 'pulse': {
          ladder(21, 28).slice(0, 3).forEach((d, i) => struck(rig, near, t + i * 0.045, 'pluck', hz(d), 0.12 - i * 0.02, (i - 1) * 0.35));
          glassBow(rig, hall, t + 0.05, hz(root + 21), 0.03, 0.5, 0.2);
          struck(rig, hall, t, 'bell', hz(root + 7), 0.14, -0.2);
          break;
        }
        case 'splash':
          splash(rig, near, t, clamp01(cue.amount));
          break;
        case 'launch': {
          const a = clamp01(cue.amount);
          noiseSweep(rig, near, t, { type: 'bandpass', from: 1700, to: 650, q: 0.8, attack: 0.02, hold: 0.25, release: 0.5, gain: 0.05 + 0.07 * a });
          noiseSweep(rig, near, t + 0.1, { type: 'bandpass', from: 280, to: 1100, q: 0.9, attack: 0.6, hold: 0.2, release: 0.9, gain: 0.04 + 0.06 * a, pan: 0.2 });
          for (let i = 0; i < 4; i++) droplet(rig, near, t + 0.25 + i * 0.17 + (i % 2) * 0.05, 600 + ((i * 331) % 500), 0.02, (i % 2) * 0.8 - 0.4);
          break;
        }
        case 'conduit': {
          const steps = ladder(14, 35);
          const from = Math.min(steps.length - 3, Math.max(0, cue.index) * 2);
          steps.slice(from, from + 3).forEach((d, i) => struck(rig, near, t + i * 0.16, 'pluck', hz(d), 0.15, (i - 1) * 0.3));
          struck(rig, hall, t + 0.32, 'chime', hz(steps[from + 2]! + 7), 0.06, 0.3);
          break;
        }
        case 'relay':
          relay(cue.index, t, arrival);
          break;
        case 'echo': {
          const tones = ladder(21, 26).slice(0, 3);
          [...tones, tones[0]! + 1].forEach((d, i) => glass(rig, near, t + [0, 0.045, 0.1, 0.17][i]!, hz(d), 0.022, { decay: 1.1, bright: 0.4, pan: i * 0.25 - 0.35 }));
          break;
        }
        case 'gate-open':
          gateOpen(t);
          break;
        case 'gate-cross':
          crossing(t, arrival);
          break;
        case 'ui': {
          const tones = ladder(21, 28);
          const top = tones[tones.length - 1]!;
          if (cue.tone === 'hover') glass(rig, ui, t, hz(top), 0.014, { decay: 0.22, bright: 0.4 });
          else {
            const pair = cue.tone === 'select' ? [tones[1]!, top] : [top, tones[1]!];
            pair.forEach((d, i) => glass(rig, ui, t + i * 0.07, hz(d), 0.024, { decay: 0.35, bright: 0.5 }));
          }
          break;
        }
      }

      /**
       * A relay waking, composed to its six seconds: a low bell as the realm hears the pulse, a choir swelling
       * on the realm's leaning chord while the structure the relay belongs to rises, the new instrument's own
       * entrance in the last breath, and on the downbeat the home chord with the theme starting again.
       */
      function relay(index: number, t0: number, a: number): void {
        struck(rig, hall, t0, 'bell', hz(7), 0.24, -0.15);
        thump(rig, near, t0, score.tonic * 2, 0.08, 0.2);
        const lean = initialVoicing(APPROACH, n, 4, 10);
        choir.setVowel('oo', t0, 0.5);
        choir.setVowel('ah', t0 + 2, 1.8);
        lean.forEach((d, i) =>
          bowed(rig, choir.input, t0 + 0.3 + i * 0.25, hz(d), 0.024, { attack: a - t0 - 1.2, hold: 0.9, release: 1.4, detune: 9, pan: (i - 1.5) * 0.4, vibrato: choir.vibrato[i % 2]! }),
        );
        const home = voiceLead(lean, score.chords[0]!, score.mode, 10, 21);
        home.forEach((d, i) => bowed(rig, choir.input, a, hz(d), 0.022, { attack: 0.5, hold: 2.5, release: 4, detune: 9, pan: (i - 1.5) * 0.4, vibrato: choir.vibrato[i % 2]! }));

        if (index === 0) {
          // A harp glissando, every string of the mode, rushing up into the downbeat.
          for (let d = 10, k = 0; d <= 27; d++, k++) struck(rig, near, a - 1.5 + 1.5 * Math.sqrt(k / 17), 'pluck', hz(d), 0.07 + k * 0.004, (d - 18) * 0.06);
          groan(rig, hall, t0 + 0.4, 13.5, score.tonic);
        } else if (index === 1) {
          chordLadder(score.chords[0]!, n, 21, 30).forEach((d, i) => glassBow(rig, hall, a - 2.2 + i * 0.3, hz(d), 0.022, 3.5, (i % 2) * 0.8 - 0.4));
          grind(rig, hall, t0 + 0.6, 5, 0.6, score.tonic);
        } else {
          for (let i = 0; i < 14; i++) drum(rig, near, a - 1.75 + i * 0.125, 'ghost', score.tonic, 0.08 + i * 0.012, -0.1);
          grind(rig, hall, t0 + 0.6, 5, -0.6, score.tonic);
        }
        struck(rig, hall, a, 'bell', hz(7), 0.26, -0.1);
        struck(rig, hall, a + 0.01, 'bell', hz(21), 0.16, 0.35);
        drum(rig, near, a, 'doum', score.tonic, 0.18, -0.1);
        chordLadder(score.chords[0]!, n, 7, 21).forEach((d, i) => struck(rig, near, a + i * 0.06, 'pluck', hz(d), 0.13 - i * 0.008, (i - 3) * 0.15));
      }

      /** The ring kindles: light runs round it in a chain of chimes, then the iris blooms over a held major chord. */
      function gateOpen(t0: number): void {
        const run = chordLadder([0, 2, 4], n, 21, 35);
        for (let i = 0; i < 20; i++) struck(rig, hall, t0 + 2.7 * (i / 20) ** 0.8, 'chime', hz(run[i % run.length]!), 0.045, -0.8 + 1.6 * (i / 19));
        initialVoicing([0, 2, 4], n, 5, 7).forEach((d, i) =>
          bowed(rig, choir.input, t0 + 2.4, hz(d), 0.02, { attack: 4, hold: 2.5, release: 4, detune: 9, pan: (i - 2) * 0.35, vibrato: choir.vibrato[i % 2]! }),
        );
        chordLadder([0, 2, 4], n, 21, 28).forEach((d, i) => glassBow(rig, hall, t0 + 3 + i * 0.6, hz(d), 0.02, 5, i * 0.3 - 0.5));
        struck(rig, hall, t0 + 9, 'bell', hz(7), 0.42);
        struck(rig, hall, t0 + 9.02, 'bell', hz(14), 0.2, 0.3);
        drum(rig, near, t0 + 9, 'doum', score.tonic, 0.3);
      }

      /** Through the membrane: a rising rush and the realm's dominant swelling, deceptively, into the coda. */
      function crossing(t0: number, a: number): void {
        noiseSweep(rig, hall, t0, { type: 'bandpass', from: 180, to: 2000, q: 1.1, attack: a - t0 - 0.3, hold: 0.3, release: 1.6, gain: 0.07 });
        initialVoicing([4, 6, 8], n, 4, 9).forEach((d, i) =>
          bowed(rig, choir.input, t0, hz(d), 0.024, { attack: a - t0 - 0.4, hold: 0.4, release: 1.2, detune: 9, pan: (i - 1.5) * 0.45, vibrato: choir.vibrato[i % 2]! }),
        );
        chordLadder([4, 6, 8], n, 18, 28).forEach((d, i) => glassBow(rig, hall, t0 + 0.4 + i * 0.35, hz(d), 0.018, a - t0 - 0.4 - i * 0.35, (i % 2) * 0.7 - 0.35));
        for (let i = 0; i < 10; i++) drum(rig, near, a - 1.25 + i * 0.125, 'ghost', score.tonic, 0.06 + i * 0.014, -0.1);
      }
    },
  };
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/**
 * The hull landing: a low body for the weight of it, the burst of displaced water, a spray that hangs and
 * falls, and drops pattering back down for a second after.
 */
function splash(rig: Rig, out: AudioNode, t: number, a: number): void {
  thump(rig, out, t, 62, 0.1 + 0.22 * a, 0.08 + 0.08 * a);
  noiseSweep(rig, out, t, { type: 'lowpass', from: 700, to: 160, q: 0.6, attack: 0.006, hold: 0.05, release: 0.35 + 0.5 * a, gain: 0.12 + 0.3 * a });
  noiseSweep(rig, out, t + 0.02, { type: 'bandpass', from: 1500, to: 520, q: 0.7, attack: 0.012, hold: 0.08, release: 0.5 + 0.9 * a, gain: 0.05 + 0.16 * a });
  const rng = createRng(Math.round(t * 1000));
  const drops = 3 + Math.round(9 * a);
  for (let i = 0; i < drops; i++) {
    droplet(rig, out, t + 0.15 + rng() ** 1.6 * (0.6 + 0.8 * a), 480 + rng() * 800, (0.012 + 0.02 * a) * (1 - i / (drops * 1.4)), rng() * 1.4 - 0.7);
  }
}

/** A water drop: a short sine whose pitch leaps up as the bubble collapses. */
function droplet(rig: Rig, out: AudioNode, t: number, hz: number, vel: number, pan: number): void {
  const { ctx } = rig;
  const osc = new OscillatorNode(ctx, { frequency: hz });
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(hz * 1.8, t + 0.07);
  const amp = new GainNode(ctx, { gain: 0 });
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(vel, t + 0.004);
  amp.gain.setTargetAtTime(0, t + 0.004, 0.025);
  const p = new StereoPannerNode(ctx, { pan });
  osc.connect(amp).connect(p).connect(out);
  osc.start(t);
  osc.stop(t + 0.3);
  osc.onended = () => [osc, amp, p].forEach((node) => node.disconnect());
}

/**
 * The sunken astrolabe groaning up out of the sea: bronze bearings sticking and slipping (a slow, wandering
 * pulse train ringing a handful of metal body modes), a low strain beneath, water pouring off its rings as they
 * clear the surface, and two gears catching on the way up.
 */
function groan(rig: Rig, out: AudioNode, t: number, seconds: number, tonic: number): void {
  const { ctx } = rig;
  const rng = createRng(Math.round(t * 977));
  const end = t + seconds;
  const level = new GainNode(ctx, { gain: 0 });
  level.gain.setValueAtTime(0, t);
  level.gain.setTargetAtTime(1, t, 1.2);
  level.gain.setTargetAtTime(0, end - 3, 1);
  const sink = transient(rig, out, end + 2, [level]);
  level.connect(sink);

  const stick = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 11 });
  const wander = new Float32Array(24).map(() => 6 + rng() * 10);
  stick.frequency.setValueCurveAtTime(wander, t, seconds);
  const bank = [150, 330, 565, 910].map((f, i) => {
    const filter = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: f, Q: 9 });
    const g = new GainNode(ctx, { gain: [0.5, 0.35, 0.22, 0.1][i]! });
    stick.connect(filter).connect(g).connect(level);
    return [filter, g];
  });
  const strain = new OscillatorNode(ctx, { type: 'triangle', frequency: 66 });
  strain.frequency.setTargetAtTime(57, t, seconds / 2);
  const strainGain = new GainNode(ctx, { gain: 0.04 });
  strain.connect(strainGain).connect(level);
  [stick, strain].forEach((osc) => {
    osc.start(t);
    osc.stop(end + 1);
  });
  stick.onended = () => [stick, strain, strainGain, ...bank.flat()].forEach((node) => node.disconnect());

  noiseSweep(rig, out, t + 2.5, { type: 'bandpass', from: 700, to: 1300, q: 0.6, attack: 4, hold: 2.5, release: 4, gain: 0.05, pan: 0.15 });
  // The gears ring on the fifth and the sixth of the realm, so even the machinery is in key.
  struck(rig, out, t + 3.6, 'bell', tonic * 1.5, 0.1, -0.3);
  struck(rig, out, t + 8.4, 'bell', tonic * 2 ** (9 / 12), 0.09, 0.25);
}

/** Stone and bronze settling as a structure wakes: a slow grinding rumble and one deep knock at the end. */
function grind(rig: Rig, out: AudioNode, t: number, seconds: number, pan: number, tonic: number): void {
  noiseSweep(rig, out, t, { type: 'lowpass', from: 140, to: 320, q: 2, attack: seconds * 0.4, hold: seconds * 0.4, release: seconds * 0.4, gain: 0.12, pan });
  struck(rig, out, t + seconds * 0.85, 'bell', tonic * 1.5, 0.08, pan);
}
