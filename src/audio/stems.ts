import type { Note, Part } from './arrange';
import type { RealmScore } from './contract';
import { degreeHz } from './theory';
import { bowed, createChannel, createFlute, createVowelBank, drum, glassBow, hasRoom, smooth, struck, type Rig } from './voices';

/**
 * The band: plays arranged notes on physical-sounding instruments. The solo flute is always present;
 * each relay's stem is a bus that fades in when the relay wakes and carries the instruments it brought.
 */
export interface Band {
  setLevels(levels: readonly number[], time: number): void;
  play(note: Note, time: number, beat: number, score: RealmScore): void;
  /** 0..1: how high the skiff soars. Above the water the flute is shadowed by bowed glass an octave up. */
  soar: number;
  /** While the music holds its breath in a dive, the drum is silent. */
  breathless: boolean;
}

const TRIM = 0.8;

export function createBand(rig: Rig, out: AudioNode): Band {
  const { ctx } = rig;
  const solo = createChannel(rig, out, 0.42);
  const stems = [0.45, 0.6, 0.5].map((wet) => {
    const gain = new GainNode(ctx, { gain: 0 });
    gain.connect(createChannel(rig, out, wet));
    return gain;
  });
  const bus: Record<Part, AudioNode> = { solo, water: stems[0]!, resonance: stems[1]!, sky: stems[2]! };
  const flute = createFlute(rig, solo);
  const choir = createVowelBank(rig, bus.resonance, 'oh', 2.4);

  const band: Band = {
    soar: 0,
    breathless: false,
    setLevels(levels, time) {
      stems.forEach((gain, i) => smooth(gain.gain, Math.max(0, Math.min(1, levels[i] ?? 0)) * TRIM, time, 1.4));
    },
    play(n, t, beat, score) {
      const hz = degreeHz(score, n.degree);
      const seconds = n.dur * beat;
      const to = bus[n.part];
      switch (n.voice) {
        case 'flute':
          flute.note(t, hz, seconds, 0.13 * n.vel, n.vel);
          if (band.soar > 0.25 && seconds >= beat && hasRoom(rig, 12)) glassBow(rig, solo, t + 0.06, hz * 2, 0.018 * band.soar * n.vel, seconds, 0.3);
          break;
        case 'harp':
          if (hasRoom(rig, 6)) struck(rig, to, t, 'pluck', hz, 0.2 * n.vel, n.pan);
          break;
        case 'bell':
          if (hasRoom(rig, 4)) struck(rig, to, t, 'bell', hz, 0.2 * n.vel, n.pan);
          break;
        case 'glass':
          if (hasRoom(rig, 10)) glassBow(rig, to, t, hz, 0.05 * n.vel, seconds, n.pan);
          break;
        case 'choir':
          choir.setVowel(seconds > 3 * beat ? 'ah' : 'oh', t, 0.6);
          bowed(rig, choir.input, t, hz, 0.026 * n.vel, { attack: 0.5, hold: Math.max(0.2, seconds - 0.5), release: 1.6, detune: 8, pan: n.pan, vibrato: choir.vibrato[n.degree % 2]! });
          break;
        case 'doum':
        case 'tak':
        case 'ghost':
          if (!band.breathless && hasRoom(rig, 4)) drum(rig, to, t, n.voice, score.tonic, (n.voice === 'doum' ? 0.26 : 0.2) * n.vel, n.pan);
          break;
      }
    },
  };
  return band;
}
