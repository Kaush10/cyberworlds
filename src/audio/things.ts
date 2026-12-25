import { degreeHz, nearestDegree, rising, type Rng, type Song } from './theory';
import { bowed, glass, noiseSweep, struck, thump, toll, transient, type Rig } from './voices';
import { boil, rain } from './water';

/** A noise some thing in a world makes, at the Voyager's ear. `gain` counts how far it came. */
export interface Noise {
  kind: string;
  pitch: number | undefined;
  gain: number;
  pan: number;
}

/** What each kind of thing sounds like. One that is not here is struck, and rings on the note of the song nearest its pitch. */
const THINGS: Record<string, (rig: Rig, out: AudioNode, t: number, n: Noise, rng: Rng, song: Song) => void> = {
  // A great bar of stone or iron: a hum under the strike, and its own second note over it.
  rib(rig, out, t, { pitch = 220, gain, pan }, _, song) {
    const degree = nearestDegree(song, pitch);
    toll(rig, out, t, song, degree, 0.5 * gain, pan);
    glass(rig, out, t, degreeHz(song, degree + 11), 0.035 * gain, { attack: 0.02, decay: 1.6, bright: 0.3, pan });
    thump(rig, out, t, degreeHz(song, degree - 14), 0.3 * gain, 0.4);
  },
  groan(rig, out, t, { pitch = 50, gain, pan }) {
    const dull = new BiquadFilterNode(rig.ctx, { type: 'lowpass', frequency: 420, Q: 2.4 });
    dull.connect(out);
    const into = transient(rig, dull, t + 9, [dull]);
    for (const [ratio, vel] of [[1, 0.2], [1.51, 0.1]] as const) bowed(rig, into, t, pitch * ratio, vel * gain, { attack: 0.9, hold: 1.4, release: 2.4, detune: 14, pan, glide: { at: 0.7, hz: pitch * ratio * 0.84, tau: 0.9 } });
    noiseSweep(rig, out, t, { type: 'lowpass', from: 240, to: 90, q: 1, attack: 0.6, hold: 1.4, release: 1.6, gain: 0.3 * gain, pan });
  },
  creak(rig, out, t, { gain, pan }, rng) {
    for (let i = 0; i < 7; i++) noiseSweep(rig, out, t + i * (0.07 + 0.05 * rng()), { type: 'bandpass', from: 700 + 260 * i, to: 640 + 240 * i, q: 14, attack: 0.004, hold: 0.012, release: 0.06, gain: 0.5 * gain, pan });
  },
  tear(rig, out, t, { gain, pan }) {
    noiseSweep(rig, out, t, { type: 'bandpass', from: 1700, to: 210, q: 0.7, attack: 0.05, hold: 1.3, release: 1.8, gain: 0.4 * gain, pan });
    noiseSweep(rig, out, t, { type: 'lowpass', from: 300, to: 70, q: 0.6, attack: 0.05, hold: 1.2, release: 2, gain: 0.55 * gain, pan });
  },
  clunk(rig, out, t, { pitch = 60, gain, pan }) {
    thump(rig, out, t, pitch, 0.55 * gain, 0.16);
    noiseSweep(rig, out, t, { type: 'bandpass', from: 620, to: 220, q: 1, attack: 0.006, hold: 0.02, release: 0.16, gain: 0.3 * gain, pan });
  },
  click(rig, out, t, { gain, pan }) {
    noiseSweep(rig, out, t, { type: 'bandpass', from: 1150, to: 760, q: 2.2, attack: 0.004, hold: 0.008, release: 0.07, gain: 0.45 * gain, pan });
  },
  clack(rig, out, t, { gain, pan }) {
    noiseSweep(rig, out, t, { type: 'bandpass', from: 880, to: 460, q: 1.6, attack: 0.004, hold: 0.015, release: 0.1, gain: 0.5 * gain, pan });
    thump(rig, out, t, 150, 0.2 * gain, 0.05);
  },
  grind(rig, out, t, { gain, pan }, rng) {
    noiseSweep(rig, out, t, { type: 'lowpass', from: 420, to: 130, q: 1.6, attack: 0.5, hold: 2.2, release: 2, gain: 0.7 * gain, pan });
    for (let i = 0; i < 9; i++) thump(rig, out, t + 0.2 + i * 0.28 + 0.1 * rng(), 44 + 12 * rng(), 0.22 * gain, 0.1);
  },
  lamp(rig, out, t, { pitch = 440, gain, pan }, _, song) {
    struck(rig, out, t, 'steel', degreeHz(song, nearestDegree(song, pitch)), 0.2 * gain, pan);
  },
  crack(rig, out, t, { gain, pan }, _, song) {
    noiseSweep(rig, out, t, { type: 'bandpass', from: 1500, to: 620, q: 0.7, attack: 0.004, hold: 0.016, release: 0.24, gain: 0.5 * gain, pan });
    struck(rig, out, t, 'steel', degreeHz(song, 25), 0.06 * gain, pan);
  },
  splash(rig, out, t, { gain }, rng) {
    thump(rig, out, t, 40, 0.6 * gain, 0.45);
    boil(rig, out, t + 0.1, rng, { seconds: 5, gain: 0.5 * gain, width: 0.7, bubbles: 14 });
    rain(rig, out, t + 0.5, rng, { seconds: 4, gain: 0.16 * gain, width: 0.8, drops: 16 });
  },
  curtain(rig, out, t, { gain, pan }, rng) {
    noiseSweep(rig, out, t, { type: 'lowpass', from: 130, to: 1000, q: 0.5, attack: 2.4, hold: 3, release: 5, gain: 0.7 * gain, pan });
    rain(rig, out, t + 1.5, rng, { seconds: 7, gain: 0.2 * gain, width: 0.9, drops: 22 });
  },
  // Something the size of a town that has run for nine hundred years, running down.
  engine(rig, out, t, { pitch = 58, gain, pan }) {
    const dull = new BiquadFilterNode(rig.ctx, { type: 'lowpass', frequency: 300, Q: 1.2 });
    dull.connect(out);
    const into = transient(rig, dull, t + 15, [dull]);
    for (const [ratio, vel] of [[1, 0.24], [1.5, 0.12], [2.02, 0.07]] as const) bowed(rig, into, t, pitch * ratio, vel * gain, { attack: 0.4, hold: 5, release: 5, detune: 9, pan, glide: { at: 0.8, hz: pitch * ratio * 0.4, tau: 3.4 } });
    noiseSweep(rig, out, t, { type: 'lowpass', from: 380, to: 48, q: 0.9, attack: 0.4, hold: 4, release: 6, gain: 0.6 * gain, pan });
  },
  lot(rig, out, t, { gain, pan }, _, song) {
    for (const [i, step] of [4, 6, 5].entries()) struck(rig, out, t + i * 0.16, 'steel', degreeHz(song, rising(step)), 0.16 * gain, pan);
  },
};

export function sounds(rig: Rig, out: AudioNode, t: number, noise: Noise, rng: Rng, song: Song): void {
  const how = THINGS[noise.kind];
  if (how) how(rig, out, t, noise, rng, song);
  else toll(rig, out, t, song, nearestDegree(song, noise.pitch ?? 220), 0.3 * noise.gain, noise.pan);
}
