import type { RealmScore } from './contract';
import { degreeHz, initialVoicing, pitchClass, voiceLead } from './theory';
import { bowed, createChannel, createVowelBank, follow, lfo, smooth, type Rig, type Sustain, type Vowel } from './voices';

/**
 * What is always there beneath the music: a low drone on the tonic and fifth, and a choir pad that
 * hums the harmony on a closed "oo" while the realm sleeps and opens to "ah" as it wakes.
 */
export interface Bed {
  setScore(score: RealmScore, time: number): void;
  onChord(score: RealmScore, chord: readonly number[], time: number, hold: number): void;
  setAwaken(awaken: number, time: number): void;
  /** Lets every held chord go, for a composed moment to take the stage. */
  release(time: number): void;
}

/** Ratio to the tonic, beating offset in Hz, waveform and level of each drone partial. */
const DRONE: readonly (readonly [number, number, OscillatorType, number])[] = [
  [1, 0, 'sine', 0.011],
  [2, 0.13, 'sine', 0.006],
  [3, -0.11, 'triangle', 0.0035],
];

const PAD = { lo: 11, hi: 20 } as const;

export function createBed(rig: Rig, out: AudioNode): Bed {
  const { ctx } = rig;
  const droneChannel = createChannel(rig, out, 0.25);
  const droneFilter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 200, Q: 0.7 });
  const droneLevel = new GainNode(ctx, { gain: 0 });
  droneFilter.connect(droneLevel).connect(droneChannel);
  lfo(ctx, 0.043, 60, droneFilter.frequency);
  const drone = DRONE.map(([, , type, level]) => {
    const osc = new OscillatorNode(ctx, { type, frequency: 73 });
    osc.connect(new GainNode(ctx, { gain: level })).connect(droneFilter);
    osc.start();
    return osc;
  });

  const padChannel = createChannel(rig, out, 0.6);
  const padLevel = new GainNode(ctx, { gain: 0.6 });
  const padClean = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 160, Q: 0.6 });
  padLevel.connect(padClean).connect(padChannel);
  // A pad barely wavers: vibrato swept across narrow formants would pulse in the low mids.
  const pad = createVowelBank(rig, padLevel, 'oo', 2.6, 2.5);
  const bass = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 260, Q: 0.5 });
  bass.connect(padChannel);

  let voicing: number[] = [];
  let held: Sustain[] = [];
  let vowel: Vowel = 'oo';

  return {
    setScore(score, time) {
      voicing = [];
      DRONE.forEach(([ratio, offset], i) => smooth(drone[i]!.frequency, score.tonic * ratio + offset, time, 1.5));
      smooth(droneLevel.gain, 1, time, 2);
    },
    onChord(score, chord, time, hold) {
      const n = score.mode.length;
      voicing = voicing.length ? voiceLead(voicing, chord, score.mode, PAD.lo, PAD.hi) : initialVoicing(chord, n, 3, PAD.lo);
      const root = pitchClass(chord[0]!, n);
      held = voicing.map((d, i) =>
        bowed(rig, pad.input, time, degreeHz(score, d), 0.022, { attack: 2.4, hold, release: 4, detune: 5, pan: (i - 1) * 0.45, vibrato: pad.vibrato[i % 2]! }),
      );
      if (root !== 0) held.push(bowed(rig, bass, time, degreeHz(score, root), 0.014, { attack: 2.5, hold, release: 3, type: 'triangle', detune: 1 }));
    },
    setAwaken(awaken, time) {
      follow(droneFilter.frequency, 180 + 160 * awaken, time, 1.2);
      follow(padLevel.gain, 0.6 + 0.3 * awaken, time, 1.2);
      const next = awaken < 0.5 ? 'oo' : 'oh';
      if (next !== vowel) pad.setVowel((vowel = next), time, 3);
    },
    release(time) {
      held.forEach((voice) => voice.release(time, 0.8));
      held = [];
    },
  };
}
