import type { RealmScore } from './contract';
import type { At } from './scheduler';
import { chordAtBar, chordLadder, createRng, degreeHz, hashSeed, initialVoicing, pick, pitchClass, voiceLead, type Music } from './theory';
import { bell, bowed, createChannel, follow, hasRoom, lfo, smooth, type Rig } from './voices';

/** Ratio to the tonic, offset in Hz for slow beating, waveform and level of each drone partial. */
const DRONE: readonly (readonly [number, number, OscillatorType, number])[] = [
  [1, 0, 'sine', 0.014],
  [1, 0.11, 'sine', 0.007],
  [1, -0.07, 'sawtooth', 0.007],
  [2, 0.17, 'triangle', 0.011],
  [3, -0.13, 'sine', 0.0045],
];

export interface Bed {
  setScore(score: RealmScore, time: number): void;
  onBar(bar: number, time: number, music: Music, at: At): void;
  setAwaken(awaken: number, time: number): void;
}

export function createBed(rig: Rig, out: AudioNode): Bed {
  const { ctx } = rig;

  const droneChannel = createChannel(rig, out, 0.3);
  const droneFilter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 240, Q: 1.1 });
  const droneLevel = new GainNode(ctx, { gain: 0 });
  droneFilter.connect(droneLevel).connect(droneChannel);
  lfo(ctx, 0.043, 110, droneFilter.frequency);
  const drone = DRONE.map(([, , type, level]) => {
    const osc = new OscillatorNode(ctx, { type, frequency: 73 });
    osc.connect(new GainNode(ctx, { gain: level })).connect(droneFilter);
    osc.start();
    return osc;
  });

  const padChannel = createChannel(rig, out, 0.55);
  const padFilter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 850, Q: 0.6 });
  const padLevel = new GainNode(ctx, { gain: 0.6 });
  padFilter.connect(padLevel).connect(padChannel);
  lfo(ctx, 0.067, 260, padFilter.frequency);

  const bellChannel = createChannel(rig, out, 0.9, 0.25);

  let voicing: number[] = [];

  return {
    setScore(score, time) {
      voicing = [];
      DRONE.forEach(([ratio, offset], i) => smooth(drone[i]!.frequency, score.tonic * ratio + offset, time, 1.5));
      smooth(droneLevel.gain, 1, time, 2);
    },
    onBar(bar, time, { score, grid, seed }, at) {
      const n = score.mode.length;
      const chord = chordAtBar(score, grid, bar);
      if (bar % grid.barsPerChord === 0) {
        voicing = voicing.length ? voiceLead(voicing, chord, score.mode, 7, 17) : initialVoicing(chord, n, 4, 7);
        const pitches = voicing.map((d) => degreeHz(score, d));
        const bass = degreeHz(score, pitchClass(chord[0]!, n));
        const hold = grid.bar * grid.barsPerChord - 1.2;
        at(time, (t) => {
          pitches.forEach((hz, i) =>
            bowed(rig, padFilter, t, hz, 0.02, { attack: 2.6, hold, release: 4.5, detune: 6, pan: (i - 1.5) * 0.35 }),
          );
          bowed(rig, padFilter, t, bass, 0.016, { attack: 3, hold, release: 4, type: 'triangle', detune: 3 });
        });
      }
      const rng = createRng(hashSeed(seed, bar, 9));
      if (bar % 2 === 1 && rng() < 0.6) {
        const degree = pick(rng, chordLadder(chord, n, 14, 24));
        const beat = Math.floor(rng() * grid.beatsPerBar);
        const pan = rng() * 1.4 - 0.7;
        at(time + beat * grid.beat, (t) => {
          if (hasRoom(rig, 16)) bell(rig, bellChannel, t, degreeHz(score, degree), 0.03, 2.2, pan);
        });
      }
    },
    setAwaken(awaken, time) {
      follow(droneFilter.frequency, 220 + 280 * awaken, time, 1.2);
      follow(padLevel.gain, 0.55 + 0.45 * awaken, time, 1.2);
    },
  };
}
