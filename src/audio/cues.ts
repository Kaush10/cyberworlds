import type { AudioCue, RealmScore } from './contract';
import { chordLadder, degreeHz, initialVoicing, pitchClass, voiceLead } from './theory';
import { bell, bowed, createChannel, glass, noiseSweep, thump, transient, type Rig } from './voices';

export interface CueHarmony {
  score: RealmScore;
  chord: readonly number[];
  /** Start of the next beat, so the musical part of a big cue lands in time. */
  nextBeat(time: number): number;
}

export interface Cues {
  play(cue: AudioCue, time: number, harmony: CueHarmony): void;
}

export function createCues(rig: Rig, out: AudioNode): Cues {
  const { ctx } = rig;
  const near = createChannel(rig, out, 0.45);
  const hall = createChannel(rig, out, 0.95, 0.8);
  const ui = createChannel(rig, out, 0.12);
  const warm = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1700, Q: 0.5 });
  warm.connect(hall);
  const sung = createVowel(ctx, hall);

  return {
    play(cue, t, { score, chord, nextBeat }) {
      const n = score.mode.length;
      const hz = (degree: number) => degreeHz(score, degree);
      const ladder = (lo: number, hi: number) => chordLadder(chord, n, lo, hi);
      const root = pitchClass(chord[0]!, n);

      switch (cue.kind) {
        case 'pulse': {
          ladder(21, 28).slice(0, 3).forEach((d, i) => glass(rig, near, t + i * 0.018, hz(d), 0.06, { decay: 1.6, pan: (i - 1) * 0.4, bright: 0.9 }));
          bell(rig, hall, t, hz(root + 21) * 2, 0.012, 2.4, 0.2);
          bloom(rig, hall, t, hz(root + 7), 0.12, 0.25, 2.2);
          bloom(rig, hall, t + 0.05, hz(root), 0.1, 0.4, 2.6);
          break;
        }
        case 'splash': {
          const a = Math.max(0, Math.min(1, cue.amount));
          noiseSweep(rig, near, t, { type: 'bandpass', from: 1500, to: 320, q: 0.8, attack: 0.008, hold: 0.06, release: 0.3 + 0.6 * a, gain: 0.08 + 0.3 * a });
          noiseSweep(rig, near, t + 0.03, { type: 'lowpass', from: 900, to: 200, q: 0.5, attack: 0.02, hold: 0.1, release: 0.6 + 0.6 * a, gain: 0.1 + 0.25 * a });
          const drops = 2 + Math.round(4 * a);
          for (let i = 0; i < drops; i++) {
            droplet(rig, near, t + 0.06 + ((i * 0.618) % 1) * 0.5, 520 + ((i * 377) % 700), 0.035 * (0.4 + a), ((i * 0.37) % 1) * 1.2 - 0.6);
          }
          break;
        }
        case 'launch': {
          const a = Math.max(0, Math.min(1, cue.amount));
          noiseSweep(rig, near, t, { type: 'bandpass', from: 260, to: 1600, q: 1.1, attack: 0.35, hold: 0.25, release: 0.8, gain: 0.12 + 0.18 * a });
          flutter(rig, near, t, 0.06 + 0.08 * a);
          ladder(14, 21).slice(0, 2).forEach((d, i) => glass(rig, hall, t + 0.35 + i * 0.12, hz(d), 0.03, { attack: 0.03, decay: 1.2 }));
          break;
        }
        case 'conduit': {
          const steps = ladder(14, 35);
          const from = Math.min(steps.length - 3, Math.max(0, cue.index) * 2);
          steps.slice(from, from + 3).forEach((d, i) => glass(rig, near, t + i * 0.12, hz(d), 0.065, { decay: i === 2 ? 2 : 1.1, pan: (i - 1) * 0.3 }));
          bell(rig, hall, t + 0.24, hz(steps[from + 2]!), 0.02, 2.5);
          break;
        }
        case 'relay': {
          relayCue(cue.index, t, nextBeat(t + 0.08));
          break;
        }
        case 'echo': {
          const tones = ladder(21, 26).slice(0, 3);
          [...tones, tones[0]! + 1].forEach((d, i) => glass(rig, near, t + [0, 0.045, 0.1, 0.17][i]!, hz(d), 0.026, { decay: 1.1, bright: 0.5, pan: i * 0.25 - 0.35 }));
          noiseSweep(rig, near, t, { type: 'bandpass', from: 2000, to: 1300, q: 0.8, attack: 0.04, hold: 0.06, release: 0.25, gain: 0.02 });
          break;
        }
        case 'gate-open': {
          const sweep = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 160, Q: 4 });
          sweep.frequency.setTargetAtTime(1300, t, 0.9);
          sweep.connect(hall);
          const end = t + 9;
          const input = transient(rig, sweep, end, [sweep]);
          [0, 4, 7].forEach((d, i) => bowed(rig, input, t, hz(d), 0.07, { attack: 1.4, hold: 1.4, release: 2.4, detune: 10, pan: (i - 1) * 0.4 }));
          bell(rig, hall, t + 1.2, hz(11), 0.04, 3.2, -0.2);
          thump(rig, near, t, score.tonic, 0.3);
          break;
        }
        case 'gate-cross': {
          noiseSweep(rig, hall, t, { type: 'bandpass', from: 180, to: 1900, q: 1.2, attack: 2.6, hold: 0.3, release: 1.8, gain: 0.09 });
          [0, 4, 7].forEach((d, i) =>
            bowed(rig, warm, t, hz(d), 0.05, { attack: 2, hold: 1.2, release: 1.8, type: 'triangle', detune: 4, pan: (i - 1) * 0.5, glide: { at: 0.2, hz: hz(d + 7), tau: 0.9 } }),
          );
          const b = nextBeat(t + 2.9);
          const open = [0, 4, 7, 8, 9, 11, 14, 16];
          open.forEach((d, i) => bowed(rig, warm, b, hz(d), 0.025, { attack: 1.2, hold: 3, release: 5, detune: 8, pan: ((i % 4) - 1.5) * 0.4 }));
          bowed(rig, warm, b, hz(0), 0.06, { attack: 1.5, hold: 3, release: 4.5, type: 'triangle', detune: 2 });
          bell(rig, hall, b, hz(14), 0.05, 4);
          bell(rig, hall, b + 0.5, hz(18), 0.035, 4, 0.4);
          chordLadder(open, n, 14, 30).forEach((d, i) => glass(rig, hall, b + 0.3 + i * 0.07, hz(d), 0.035, { decay: 1.6, pan: i * 0.12 - 0.5 }));
          break;
        }
        case 'ui': {
          const tones = ladder(21, 28);
          const top = tones[tones.length - 1]!;
          if (cue.tone === 'hover') glass(rig, ui, t, hz(top), 0.016, { decay: 0.22, bright: 0.5 });
          else {
            const pair = cue.tone === 'select' ? [tones[1]!, top] : [top, tones[1]!];
            pair.forEach((d, i) => glass(rig, ui, t + i * 0.07, hz(d), 0.028, { decay: 0.35, bright: 0.6 }));
          }
          break;
        }
      }

      function relayCue(index: number, t0: number, b: number): void {
        const chords = score.chords;
        const approach = chords[(index + 1) % chords.length]!;
        const home = chords[0]!;
        const lift = index >= 3 ? n : 0;
        bell(rig, hall, t0, hz(root + 7), 0.11, 4.5);
        thump(rig, near, t0, score.tonic, 0.25);
        bloom(rig, hall, t0, hz(root), 0.12, 0.6, 3.5);

        const first = initialVoicing(approach, n, 5, 7);
        first.forEach((d, i) => bowed(rig, warm, b, hz(d), 0.024, { attack: 0.8, hold: 0.9, release: 1.6, detune: 8, pan: (i - 2) * 0.3 }));
        const resolve = b + 1.6;
        const second = voiceLead(first, home, score.mode, 7, 21);
        const voices = index % 3 === 1 ? sung : warm;
        [...second, second[second.length - 1]! + n].forEach((d, i) =>
          bowed(rig, voices, resolve, hz(d), index % 3 === 1 ? 0.038 : 0.026, { attack: 1.1, hold: 2.4, release: 4.5, detune: 9, pan: (i - 2.5) * 0.3 }),
        );
        bowed(rig, warm, resolve, hz(pitchClass(home[0]!, n)), 0.065, { attack: 1.2, hold: 2.4, release: 4, type: 'triangle', detune: 2 });
        bell(rig, hall, resolve, hz(pitchClass(home[0]!, n) + 14 + lift), 0.06, 4, -0.3);

        const homeLadder = chordLadder(home, n, 14 + lift, 32 + lift);
        if (index % 3 === 0) {
          homeLadder.forEach((d, i) => glass(rig, hall, resolve - 0.6 + i * 0.055, hz(d), 0.045, { decay: 1.4, pan: i / homeLadder.length - 0.5 }));
        } else if (index % 3 === 2) {
          [0, 2, 1, 3].forEach((k, i) => glass(rig, hall, resolve + i * 0.45, hz(homeLadder[k]!), 0.07, { attack: 0.04, decay: 1.8, bright: 0.7 }));
          homeLadder.slice(-6).reverse().forEach((d, i) => glass(rig, hall, resolve + 2 + i * 0.16, hz(d), 0.02, { decay: 1.6, pan: 0.6 - i * 0.2, bright: 0.5 }));
        }
      }
    },
  };
}

/** A low tone whose filter opens as it swells: the sense of something large waking up. */
function bloom(rig: Rig, out: AudioNode, t: number, hz: number, vel: number, attack: number, release: number): void {
  const filter = new BiquadFilterNode(rig.ctx, { type: 'lowpass', frequency: hz * 1.2, Q: 1.5 });
  filter.frequency.setTargetAtTime(hz * 6, t, attack);
  filter.frequency.setTargetAtTime(hz * 1.5, t + attack * 2, release / 2);
  filter.connect(out);
  const input = transient(rig, filter, t + attack + release * 3, [filter]);
  bowed(rig, input, t, hz, vel, { attack, hold: attack, release, type: 'triangle', detune: 3 });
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

/** Wing fabric catching air: band-passed noise chopped by a slowing flutter. */
function flutter(rig: Rig, out: AudioNode, t: number, vel: number): void {
  const { ctx } = rig;
  const src = new AudioBufferSourceNode(ctx, { buffer: rig.noise, loop: true });
  const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 750, Q: 1.8 });
  const chop = new GainNode(ctx, { gain: 0.5 });
  const rate = new OscillatorNode(ctx, { type: 'triangle', frequency: 26 });
  rate.frequency.setTargetAtTime(8, t, 0.35);
  const depth = new GainNode(ctx, { gain: 0.5 });
  rate.connect(depth).connect(chop.gain);
  const amp = new GainNode(ctx, { gain: 0 });
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(vel, t + 0.08);
  amp.gain.setTargetAtTime(0, t + 0.5, 0.25);
  src.connect(band).connect(chop).connect(amp).connect(out);
  src.start(t, 1.1);
  rate.start(t);
  const end = t + 2;
  src.stop(end);
  rate.stop(end);
  src.onended = () => [src, band, chop, rate, depth, amp].forEach((node) => node.disconnect());
}

/** A persistent "ah" formant pair for the sung relay chord. */
function createVowel(ctx: BaseAudioContext, out: AudioNode): AudioNode {
  const input = ctx.createGain();
  const sum = new GainNode(ctx, { gain: 2 });
  [
    [750, 7, 1],
    [1150, 9, 0.45],
    [2500, 12, 0.08],
  ].forEach(([f, q, g]) => {
    input.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: f!, Q: q! })).connect(new GainNode(ctx, { gain: g! })).connect(sum);
  });
  sum.connect(out);
  return input;
}
