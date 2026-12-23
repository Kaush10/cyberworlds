import type { Listener, Point, RealmScore } from './contract';
import type { Window } from './creature';
import { place, type Placed } from './space';
import { chordLadder, createRng, degreeHz, hashSeed, type Rng } from './theory';
import { noiseSource, noiseSweep, retire, struck, thump, type Rig } from './voices';
import { rain } from './water';

/**
 * What the realm does when it answers, each sound placed at what moves and timed to the clip the renderer plays:
 * the astrolabe rising out of the lagoon, a thermal opening, the sky current running out, the gate's rings
 * swinging home round a film that opens, and the breath the world holds at the crossing.
 */
export interface Wonders {
  /** A relay's answer from `at`. Returns the window the music should make room in, if any. */
  relay(index: number, at: Point, t: number, listener: Listener, score: RealmScore): Window | null;
  gate(at: Point, t: number, listener: Listener, score: RealmScore): void;
  /** Follows the world's pace, drawing breath as time slows and letting it go as time comes back. */
  pace(pace: number, t: number): void;
  lean: boolean;
}

/**
 * Seconds into the astrolabe's 14 s `awaken` clip, as monuments.ts eases it, at which each part arrives
 * (r1-sunken-astrolabe.py): the assembly starts to lift, then the heart, core, rete and limb each turn into place.
 */
export const ASTROLABE = { lifts: 2.26, middle: 7.47, centre: 11.26, heart: 7.94, core: 9.12, rete: 10.45, limb: 12.11 } as const;
/** The gate's 9 s `open` clip (meridian-gate.py): when each ring starts to swing and when it seats in the ring's plane. */
export const GATE_RINGS = [
  { swings: 0, seats: 4.8 },
  { swings: 2.44, seats: 6.06 },
  { swings: 3.65, seats: 7.92 },
] as const;
export const GATE_SECONDS = 9;

const ASTROLABE_SIZE = 140;
const GATE_SIZE = 80;
const SPIRE_SIZE = 40;
/** The sky current is a long river of air: what is heard of it is as wide as a stretch of its course. */
const CURRENT_SIZE = 260;

export function createWonders(rig: Rig, out: AudioNode): Wonders {
  let drawn = false;
  const wonders: Wonders = {
    lean: false,
    relay(index, at, t, listener, score) {
      const rng = createRng(hashSeed(index, t));
      const thin = wonders.lean ? 0.5 : 1;
      if (index === 0) {
        const p = place(rig, out, listener, at, t, { size: ASTROLABE_SIZE, seconds: 18 });
        astrolabe(rig, p, t, score, rng, thin);
        return { arrives: p.arrives + ASTROLABE.lifts - 1, ends: p.arrives + ASTROLABE.limb + 2 };
      }
      if (index === 1) updraft(rig, place(rig, out, listener, at, t, { size: SPIRE_SIZE, seconds: 10 }), t + 0.4, score);
      else skyCurrent(rig, place(rig, out, listener, at, t, { size: CURRENT_SIZE, seconds: 14 }), t + 0.3, score);
      return null;
    },
    gate(at, t, listener, score) {
      gateRings(rig, place(rig, out, listener, at, t, { size: GATE_SIZE, seconds: GATE_SECONDS + 5 }), t, score);
    },
    pace(pace, t) {
      if (!drawn && pace < 0.95) {
        drawn = true;
        inhale(rig, out, t);
      } else if (drawn && pace > 0.85) {
        drawn = false;
        exhale(rig, out, t);
      }
    },
  };
  return wonders;
}

/**
 * The astrolabe groaning up out of the lagoon, a hundred metres of bronze: the strain of it under water, bearings
 * sticking and slipping in its rings, the sea sheeting off as it lifts, water falling back from its height for
 * seconds after, each ring wavering toward its pitch and ringing true as it turns into place, and the weight
 * settling when it stands.
 */
function astrolabe(rig: Rig, p: Placed, t: number, score: RealmScore, rng: Rng, thin: number): void {
  const { ctx } = rig;
  const out = p.input;
  const w = p.width;
  const { tonic } = score;
  const A = ASTROLABE;

  // The strain: the tonic below and above, a breath out of tune so they roll slowly, under a dark rumble of moving water.
  const strain = ctx.createGain();
  strain.gain.setValueAtTime(0, t);
  strain.gain.setTargetAtTime(0.1, t + 0.3, 1.4);
  strain.gain.setTargetAtTime(0, A.centre + t, 1.3);
  const octave = new GainNode(ctx, { gain: 0.45 });
  const drones = [tonic / 2, tonic * 1.004].map((hz, i) => {
    const osc = new OscillatorNode(ctx, { frequency: hz });
    osc.connect(i ? octave : strain);
    osc.start(t);
    return osc;
  });
  octave.connect(strain).connect(out);
  retire(rig, drones, [octave, strain], t + A.centre + 6);
  noiseSweep(rig, out, t + 0.2, { type: 'lowpass', from: 90, to: 170, q: 1.4, attack: 3, hold: A.centre - 3.5, release: 3, gain: 0.12 });

  // Bearings sticking and slipping: a slow wandering pulse train ringing bronze body modes tuned to the realm.
  const end = t + A.limb + 1.5;
  const level = new GainNode(ctx, { gain: 0 });
  level.gain.setValueAtTime(0, t);
  level.gain.setTargetAtTime(1, t + 1.6, 1.2);
  level.gain.setTargetAtTime(0, t + A.limb - 1, 0.9);
  level.connect(out);
  const stick = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 9 });
  stick.frequency.setValueCurveAtTime(Float32Array.from({ length: 28 }, () => 5 + rng() * 10), t, A.limb + 1.5);
  const modes = [7, 11, 15, 20].map((d, i) => {
    const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: degreeHz(score, d) * (1 + (rng() - 0.5) * 0.004), Q: 14 });
    const gain = new GainNode(ctx, { gain: [0.9, 0.6, 0.35, 0.16][i]! });
    stick.connect(band).connect(gain).connect(level);
    return [band, gain];
  });
  stick.start(t);
  retire(rig, [stick], [...modes.flat(), level], end);

  // The sea letting go: a pour across the whole width of it as it lifts, a deep cascade under it, and the long
  // fall of water from its height after it has cleared the surface.
  [-1, 1].forEach((side, i) =>
    noiseSweep(rig, out, t + A.lifts + i * 0.3, { type: 'bandpass', from: 520, to: 1500, q: 0.45, attack: 2.4, hold: 3.6, release: 3.6, gain: 0.2, pan: side * 0.75 * w }),
  );
  noiseSweep(rig, out, t + A.lifts + 0.5, { type: 'lowpass', from: 380, to: 760, q: 0.7, attack: 2.6, hold: 3.5, release: 3.4, gain: 0.24 });
  rain(rig, out, t + A.middle - 1, rng, { seconds: 8, gain: 0.08, width: w, drops: Math.round(34 * thin), low: 600 });

  // Each ring wavers toward its pitch as it swings, and rings true the moment it turns into place.
  const home = chordLadder(score.chords[0]!, score.mode.length, 7, 15);
  const rings: readonly [number, number, number][] = [
    [A.core, home[home.length - 1]!, 0.5],
    [A.rete, home[Math.floor(home.length / 2)]!, -0.6],
    [A.limb, home[0]!, 0.15],
  ];
  for (const [lock, degree, pan] of rings) findPitch(rig, out, t + lock - 3, t + lock, degreeHz(score, degree), pan * w, rng);
  struck(rig, out, t + A.heart, 'chime', degreeHz(score, home[0]! + 14), 0.06, -0.2 * w);

  // It stands.
  thump(rig, out, t + A.centre, tonic, 0.34, 0.5);
  thump(rig, out, t + A.centre + 0.05, tonic * 0.75, 0.24, 0.8);
}

/**
 * A ring swinging into place: a bowed bronze tone wandering about its pitch, closer with every swing, landing on
 * it exactly at `lock`, where a bell stroke seals it and the tone hums on and dies away.
 */
function findPitch(rig: Rig, out: AudioNode, start: number, lock: number, hz: number, pan: number, rng: Rng): void {
  const { ctx } = rig;
  const steps = 16;
  const curve = Float32Array.from({ length: steps }, (_, i) => {
    const left = 1 - i / (steps - 1);
    return hz * 2 ** (((rng() * 2 - 1) * 90 * left * left + (i % 2 ? 1 : -1) * 25 * left) / 1200);
  });
  curve[steps - 1] = hz;
  const end = lock + 6;
  const osc = new OscillatorNode(ctx, { type: 'triangle', frequency: curve[0]! });
  osc.frequency.setValueCurveAtTime(curve, start, lock - start);
  const twin = new OscillatorNode(ctx, { frequency: hz * 2.01 });
  twin.frequency.setValueCurveAtTime(curve.map((f) => f * 2.01), start, lock - start);
  const twinLevel = new GainNode(ctx, { gain: 0.3 });
  const amp = new GainNode(ctx, { gain: 0 });
  amp.gain.setValueAtTime(0, start);
  amp.gain.setTargetAtTime(0.09, start, (lock - start) / 3);
  amp.gain.setTargetAtTime(0.13, lock, 0.05);
  amp.gain.setTargetAtTime(0, lock + 0.3, 1.6);
  const p = new StereoPannerNode(ctx, { pan });
  osc.connect(amp);
  twin.connect(twinLevel).connect(amp);
  amp.connect(p).connect(out);
  osc.start(start);
  twin.start(start);
  retire(rig, [osc, twin], [twinLevel, amp, p], end);
  struck(rig, out, lock, 'bell', hz, 0.3, pan);
}

/** A thermal opening by the spire: air starting to climb, a roar rising up the column, and its hum settling in. */
function updraft(rig: Rig, p: Placed, t: number, score: RealmScore): void {
  const { ctx } = rig;
  const out = p.input;
  noiseSweep(rig, out, t, { type: 'bandpass', from: 150, to: 900, q: 0.9, attack: 4, hold: 1.5, release: 3.5, gain: 0.18 });
  noiseSweep(rig, out, t + 0.6, { type: 'highpass', from: 1800, to: 3600, q: 0.5, attack: 3.2, hold: 1.4, release: 3, gain: 0.035, pan: 0.3 * p.width });
  const hum = new GainNode(ctx, { gain: 0 });
  hum.gain.setValueAtTime(0, t);
  hum.gain.setTargetAtTime(0.035, t + 1.5, 1.4);
  hum.gain.setTargetAtTime(0, t + 6, 1.2);
  const oscs = [11, 18].map((d, i) => {
    const osc = new OscillatorNode(ctx, { frequency: degreeHz(score, d) * (1 + i * 0.0015) });
    osc.connect(hum);
    osc.start(t);
    return osc;
  });
  hum.connect(out);
  retire(rig, oscs, [hum], t + 11);
}

/**
 * The sky current running out along its course: a front of wind that starts close and bright and draws away,
 * and the current's own singing, three high chord tones the wind rings, swelling as it runs and fading behind it.
 */
function skyCurrent(rig: Rig, p: Placed, t: number, score: RealmScore): void {
  const { ctx } = rig;
  const out = p.input;
  noiseSweep(rig, out, t, { type: 'lowpass', from: 5200, to: 900, q: 0.6, attack: 1.2, hold: 6, release: 5, gain: 0.13 });
  noiseSweep(rig, out, t + 0.4, { type: 'bandpass', from: 1400, to: 520, q: 0.8, attack: 1.6, hold: 5, release: 5, gain: 0.08, pan: -0.4 * p.width });
  const ring = new GainNode(ctx, { gain: 0 });
  ring.gain.setValueAtTime(0, t);
  ring.gain.setTargetAtTime(1, t + 1, 1.5);
  ring.gain.setTargetAtTime(0, t + 7, 2);
  const src = noiseSource(rig);
  const bands = chordLadder(score.chords[0]!, score.mode.length, 21, 28)
    .slice(0, 3)
    .map((d, i) => {
      const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: degreeHz(score, d), Q: 60 });
      const gain = new GainNode(ctx, { gain: 2.2 - i * 0.5 });
      src.connect(band).connect(gain).connect(ring);
      return [band, gain];
    });
  ring.connect(out);
  src.start(t, 1.3);
  retire(rig, [src], [...bands.flat(), ring], t + 14);
}

/**
 * The gate waking: each of its three rings grinding as it swings up into the ring's plane and seating with a
 * deep stroke on a tone of the chord, outer first, then the bearings rolling as they begin to turn, and the
 * film unsealing with a breath and opening across the ring like a sheet of water rising in pitch.
 */
function gateRings(rig: Rig, p: Placed, t: number, score: RealmScore): void {
  const out = p.input;
  const w = p.width;
  const tones = chordLadder([0, 2, 4], score.mode.length, 7, 12);
  GATE_RINGS.forEach(({ swings, seats }, i) => {
    const pan = (i - 1) * 0.6 * w;
    const span = seats - swings;
    noiseSweep(rig, out, t + swings, { type: 'lowpass', from: 90, to: 260, q: 3, attack: span * 0.7, hold: span * 0.3, release: 0.6, gain: 0.13, pan });
    thump(rig, out, t + seats, score.tonic * (1 + i * 0.25), 0.3, 0.25);
    struck(rig, out, t + seats, 'bell', degreeHz(score, tones[i]!), 0.16, pan);
  });
  noiseSweep(rig, out, t + 5, { type: 'lowpass', from: 110, to: 190, q: 4, attack: 3, hold: 3, release: 3, gain: 0.07 });
  noiseSweep(rig, out, t + 0.2, { type: 'lowpass', from: 320, to: 120, q: 0.7, attack: 0.4, hold: 0.2, release: 1.6, gain: 0.12 });
  noiseSweep(rig, out, t + 0.6, { type: 'bandpass', from: 240, to: 2600, q: 3, attack: GATE_SECONDS - 1.4, hold: 0.8, release: 3, gain: 0.06 });
}

/** Time slowing: a breath drawn in and a swell beneath it, felt in the chest. */
function inhale(rig: Rig, out: AudioNode, t: number): void {
  const { ctx } = rig;
  noiseSweep(rig, out, t, { type: 'bandpass', from: 480, to: 1300, q: 1.1, attack: 0.45, hold: 0.35, release: 0.4, gain: 0.05 });
  const sub = new OscillatorNode(ctx, { frequency: 44 });
  const amp = new GainNode(ctx, { gain: 0 });
  amp.gain.setValueAtTime(0, t);
  amp.gain.setTargetAtTime(0.08, t, 0.25);
  amp.gain.setTargetAtTime(0, t + 1, 0.5);
  sub.connect(amp).connect(out);
  sub.start(t);
  retire(rig, [sub], [amp], t + 4);
}

/** Time coming back: the breath let go. */
function exhale(rig: Rig, out: AudioNode, t: number): void {
  noiseSweep(rig, out, t, { type: 'bandpass', from: 1300, to: 380, q: 0.9, attack: 0.08, hold: 0.3, release: 1.3, gain: 0.045 });
}
