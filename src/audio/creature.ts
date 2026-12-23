import type { Listener, Point, RayMoment, RealmScore } from './contract';
import { hear, place, type Placed } from './space';
import { chordLadder, createRng, degreeHz, hashSeed, pick, type Rng } from './theory';
import { follow, noiseSource, noiseSweep, retire, thump, VOWELS, type Rig, type Vowel } from './voices';
import { boil, drop, rain } from './water';

/**
 * The tide ray's voice: a 38 m body stirring on the sea floor, breaking the surface, falling back, and its song.
 * Every sound is placed where the ray was when it made it. Calls are generated fresh each time from the chord
 * the score is on, so they are always in key and no two are alike, and its calf may answer an octave above.
 */
export interface Creature {
  /** Plays a moment and returns when it reaches the listener and when it has died away. */
  play(moment: RayMoment, at: Point, amount: number, t: number, listener: Listener, harmony: Harmony): Window;
  /**
   * Between its moments, where it is: water parting over its back while it rides near the surface close by, and
   * now and then a low murmur. `ray` is null while it sleeps, and nothing then runs at all.
   */
  follow(ray: Point | null, listener: Listener, t: number, harmony: Harmony): void;
  lean: boolean;
}

export interface Harmony {
  score: RealmScore;
  chord: readonly number[];
}

export interface Window {
  arrives: number;
  ends: number;
}

/** Metres across: inside this the ray is all around the listener. */
const SIZE = 45;
const CALF_SIZE = 14;
/** The calf keeps a wing's length off its mother's side. */
const CALF_OFFSET = 15;
/** Beyond this the water over its back is lost in the sea's own sound, and the wash stops running. */
const WASH_REACH = 240;
/** Seconds between murmurs while it is near, at the least and at the most. */
const MURMUR = { least: 22, most: 40, reach: 160 } as const;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Seconds a phrase sounds for, its breath and tail included. */
const length = (units: readonly Unit[]) => units[units.length - 1]!.at + units[units.length - 1]!.dur + 1.5;

export function createCreature(rig: Rig, out: AudioNode): Creature {
  let calls = 0;
  let wash: Wash | null = null;
  let silentSince = Infinity;
  let nextMurmur = 0;
  const creature: Creature = {
    lean: false,
    follow(ray, listener, t, harmony) {
      const near = ray ? hear(listener, ray, SIZE) : null;
      // Its back cuts the surface at cruise depth; in a dive or in the air there is no water to part.
      const surface = ray ? clamp01((ray.y + 4) / 3.4) * clamp01((1.5 - ray.y) / 1.5) : 0;
      const level = near && near.distance < WASH_REACH ? 0.05 * near.gain * surface : 0;
      if (level > 0) {
        silentSince = Infinity;
        wash ??= createWash(rig, out, t);
        follow(wash.amp.gain, level, t, 0.5);
        follow(wash.pan.pan, near!.pan, t, 0.3);
        follow(wash.air.frequency, near!.cutoff, t, 0.3);
      } else if (wash) {
        silentSince = Math.min(silentSince, t);
        follow(wash.amp.gain, 0, t, 0.5);
        if (t - silentSince > 3) {
          wash.release(t);
          wash = null;
        }
      }

      if (!ray || !near || creature.lean || near.distance > MURMUR.reach || surface < 0.3) return;
      if (nextMurmur === 0) nextMurmur = t + MURMUR.least;
      if (t < nextMurmur) return;
      const rng = createRng(hashSeed(t, ray.x, calls));
      nextMurmur = t + MURMUR.least + rng() * (MURMUR.most - MURMUR.least);
      const ladder = chordLadder(harmony.chord, harmony.score.mode.length, 4, 11).map((d) => degreeHz(harmony.score, d));
      const units = phrase(rng, ladder, 1);
      song(rig, place(rig, out, listener, ray, t, { size: SIZE, seconds: length(units) }), t, units, 0.022, rng);
    },
    play(moment, at, amount, t, listener, harmony) {
      const a = clamp01(amount);
      const rng = createRng(hashSeed(at.x, at.z, t, calls));
      const thin = creature.lean ? 0.5 : 1;
      if (moment === 'call') {
        calls++;
        const ladder = chordLadder(harmony.chord, harmony.score.mode.length, 4, 13).map((d) => degreeHz(harmony.score, d));
        const units = phrase(rng, ladder, 2 + Math.floor(rng() * 3));
        const placed = place(rig, out, listener, at, t, { size: SIZE, seconds: length(units) });
        let end = song(rig, placed, t, units, 0.05 + 0.025 * a, rng);
        if (!creature.lean && rng() < 0.75) {
          const side = rng() < 0.5 ? -1 : 1;
          const calfAt = { x: at.x + side * CALF_OFFSET, y: at.y, z: at.z + CALF_OFFSET * 0.5 };
          const reply = end + 0.5 + rng() * 0.9;
          const units2 = answer(rng, units);
          const calf = place(rig, out, listener, calfAt, reply, { size: CALF_SIZE, seconds: length(units2) });
          end = song(rig, calf, reply, units2, 0.03, rng);
        }
        return { arrives: placed.arrives, ends: end + 1 + placed.hearing.delay };
      }
      const seconds = { stir: 7, breach: 2 + 3.4 * a, splash: 7.5 }[moment];
      const placed = place(rig, out, listener, at, t, { size: SIZE, seconds });
      if (moment === 'stir') stir(rig, placed, t, a, harmony.score.tonic, rng);
      else if (moment === 'breach') breach(rig, placed, t, a, rng, thin);
      else splash(rig, placed, t, a, rng, thin);
      return { arrives: placed.arrives, ends: t + seconds + placed.hearing.delay };
    },
  };
  return creature;
}

interface Wash {
  amp: GainNode;
  pan: StereoPannerNode;
  air: BiquadFilterNode;
  release(t: number): void;
}

/** Water parting over a broad back and spilling off the wings, swelling with each slow stroke. */
function createWash(rig: Rig, out: AudioNode, t: number): Wash {
  const { ctx } = rig;
  const src = noiseSource(rig);
  const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 650, Q: 0.6 });
  const stroke = new GainNode(ctx, { gain: 0.6 });
  const beat = new OscillatorNode(ctx, { frequency: 0.24 });
  const depth = new GainNode(ctx, { gain: 0.4 });
  beat.connect(depth).connect(stroke.gain);
  const amp = new GainNode(ctx, { gain: 0 });
  const air = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 8000, Q: 0.5 });
  const pan = new StereoPannerNode(ctx);
  const send = new GainNode(ctx, { gain: 0.2 });
  src.connect(band).connect(stroke).connect(amp).connect(air).connect(pan).connect(out);
  pan.connect(send).connect(rig.reverbIn);
  const drift = new OscillatorNode(ctx, { frequency: 0.07 });
  const driftDepth = new GainNode(ctx, { gain: 160 });
  drift.connect(driftDepth).connect(band.frequency);
  src.start(t, 2.1);
  beat.start(t);
  drift.start(t);
  // One voice for as long as it runs; `retire` takes the count over once it is let go.
  rig.voices.active++;
  return {
    amp,
    pan,
    air,
    release(at) {
      follow(amp.gain, 0, at, 0.3);
      rig.voices.active--;
      retire(rig, [src, beat, drift], [band, stroke, depth, driftDepth, amp, air, pan, send], at + 2);
    },
  };
}

/**
 * Something very big shifting far below: a sub-bass swell felt more than heard, a long groan of a body against
 * the sea floor low-passed by the water over it, and a few deep bubbles finding their way up.
 */
function stir(rig: Rig, p: Placed, t: number, a: number, tonic: number, rng: Rng): void {
  const { ctx } = rig;
  const out = p.input;
  const end = t + 7;
  // From the fifth below the tonic down to the raised fourth: even the floor of the sea is in the mode.
  const sub = new OscillatorNode(ctx, { frequency: tonic * 0.75 });
  sub.frequency.setValueAtTime(tonic * 0.75, t);
  sub.frequency.exponentialRampToValueAtTime(tonic * Math.SQRT1_2, t + 5);
  const subAmp = new GainNode(ctx, { gain: 0 });
  subAmp.gain.setValueAtTime(0, t);
  subAmp.gain.setTargetAtTime(0.14 * a, t, 0.6);
  subAmp.gain.setTargetAtTime(0, t + 3.2, 1.1);
  sub.connect(subAmp).connect(out);
  sub.start(t);
  retire(rig, [sub], [subAmp], end);

  // The groan: a saw at the tonic wandering a semitone either way, a creak of friction on its level, under water.
  const groan = new OscillatorNode(ctx, { type: 'sawtooth', frequency: tonic });
  groan.frequency.setValueCurveAtTime(Float32Array.from({ length: 10 }, (_, i) => tonic * 2 ** ((Math.sin(i * 1.7 + rng() * 6) - i * 0.12) / 12)), t, 5.5);
  const creak = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 5 });
  creak.frequency.setValueCurveAtTime(Float32Array.from({ length: 8 }, () => 3 + rng() * 6), t, 5.5);
  const creakDepth = new GainNode(ctx, { gain: 0.45 });
  const voiced = new GainNode(ctx, { gain: 0.55 });
  creak.connect(creakDepth).connect(voiced.gain);
  const mud = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 140, Q: 5 });
  mud.frequency.setValueCurveAtTime(new Float32Array([110, 190, 320, 260, 170, 130]), t, 5.5);
  const amp = new GainNode(ctx, { gain: 0 });
  amp.gain.setValueAtTime(0, t);
  amp.gain.setTargetAtTime(0.16 * a, t + 0.3, 0.5);
  amp.gain.setTargetAtTime(0, t + 3.8, 0.8);
  groan.connect(voiced).connect(mud).connect(amp).connect(out);
  groan.start(t);
  creak.start(t);
  retire(rig, [groan, creak], [creakDepth, voiced, mud, amp], end);

  for (let i = 0; i < 5; i++) drop(rig, out, t + 1.4 + i * 0.5 + rng() * 0.6, 70 + rng() * 80, 0.12 * a, (rng() * 2 - 1) * p.width, { rise: 1.4, glide: 0.25, tau: 0.12 });
}

/**
 * The water dome tearing open: a broadband rip as the back breaks through, a low push of displaced water, sheets
 * pouring off the wings, then falling rain for as long as it hangs in the air.
 */
function breach(rig: Rig, p: Placed, t: number, a: number, rng: Rng, thin: number): void {
  const out = p.input;
  const w = p.width;
  thump(rig, out, t, 55, 0.28 * a, 0.22);
  noiseSweep(rig, out, t, { type: 'bandpass', from: 260, to: 2600, q: 0.7, attack: 0.05, hold: 0.22, release: 0.9, gain: 0.26 * a });
  [-1, 1].forEach((side, i) =>
    noiseSweep(rig, out, t + 0.08 + i * 0.07, { type: 'lowpass', from: 4600, to: 1300, q: 0.5, attack: 0.12, hold: 0.4 + 0.5 * a, release: 1.4, gain: 0.17 * a, pan: side * 0.6 * w }),
  );
  rain(rig, out, t + 0.4, rng, { seconds: 1 + 3.2 * a, gain: 0.09 * a, width: w, drops: Math.round((8 + 22 * a) * thin) });
}

/**
 * The body coming down: a deep impact with a sub boom falling under it, the crack of the surface, a crown of
 * water thrown wide either side, the air pocket collapsing just after, spray falling back, and a long boil.
 */
function splash(rig: Rig, p: Placed, t: number, a: number, rng: Rng, thin: number): void {
  const { ctx } = rig;
  const out = p.input;
  const w = p.width;
  const boom = new OscillatorNode(ctx, { frequency: 92 });
  boom.frequency.setValueAtTime(92, t);
  boom.frequency.exponentialRampToValueAtTime(38, t + 0.6);
  const boomAmp = new GainNode(ctx, { gain: 0 });
  boomAmp.gain.setValueAtTime(0, t);
  boomAmp.gain.linearRampToValueAtTime(0.32 * a, t + 0.012);
  boomAmp.gain.setTargetAtTime(0, t + 0.012, 0.42);
  boom.connect(boomAmp).connect(out);
  boom.start(t);
  retire(rig, [boom], [boomAmp], t + 3.5);
  thump(rig, out, t, 48, 0.26 * a, 0.3);
  noiseSweep(rig, out, t, { type: 'lowpass', from: 9000, to: 420, q: 0.4, attack: 0.004, hold: 0.1, release: 1.4, gain: 0.3 * a });
  [-1, 1].forEach((side, i) =>
    noiseSweep(rig, out, t + 0.02 + i * 0.05, { type: 'bandpass', from: 3000, to: 850, q: 0.7, attack: 0.03, hold: 0.35, release: 1.9, gain: 0.2 * a, pan: side * 0.85 * w }),
  );
  thump(rig, out, t + 0.27, 70, 0.2 * a, 0.16);
  rain(rig, out, t + 0.5, rng, { seconds: 0.8 + 2 * a, gain: 0.08 * a, width: w, drops: Math.round((6 + 16 * a) * thin), low: 700 });
  boil(rig, out, t + 0.35, rng, { seconds: 3 + 3 * a, gain: 0.11 * a, width: w, bubbles: Math.round((8 + 18 * a) * thin) });
}

type Contour = 'rise' | 'fall' | 'arch' | 'moan' | 'whoop';

/** One unit of song: a gliding tone between two pitches of the chord, sung through a vowel that opens or closes. */
export interface Unit {
  /** Seconds from the phrase's start. */
  at: number;
  dur: number;
  from: number;
  to: number;
  contour: Contour;
  /** 0..1 depth of the pulsing growl some units carry. */
  growl: number;
  vowels: readonly [Vowel, Vowel];
  /** Cents of vibrato it blooms into. */
  vibrato: number;
  peak: number;
}

const CONTOURS: readonly Contour[] = ['rise', 'fall', 'arch', 'moan', 'whoop'];
const LENGTH: Record<Contour, readonly [number, number]> = { rise: [1.3, 2.3], fall: [1.1, 2.1], arch: [1.7, 2.7], moan: [1.7, 2.9], whoop: [0.8, 1.3] };
/** A body this size has lower resonances than a throat. */
const BODY = 0.8;

/** A phrase of song over a ladder of chord tones, low to high. Each unit differs in shape from the one before. */
export function phrase(rng: Rng, ladder: readonly number[], count: number): Unit[] {
  const units: Unit[] = [];
  let at = 0.45;
  let last: Contour | null = null;
  const top = ladder.length - 1;
  for (let i = 0; i < count; i++) {
    const contour = pick(rng, CONTOURS.filter((c) => c !== last));
    last = contour;
    const low = Math.floor(rng() * Math.max(1, top - 2));
    const leap = 2 + Math.floor(rng() * 3);
    const high = Math.min(top, low + leap);
    const [from, to] =
      contour === 'fall' ? [ladder[high]!, ladder[low]!] : contour === 'moan' ? [ladder[low + 1] ?? ladder[low]!, ladder[low + 1] ?? ladder[low]!] : [ladder[low]!, ladder[high]!];
    const [lo, hi] = LENGTH[contour];
    const dur = lo + rng() * (hi - lo);
    const vowels = pick(rng, [['oo', 'ah'], ['oh', 'oo'], ['ah', 'oh'], ['oo', 'oh']] as const);
    units.push({ at, dur, from, to, contour, growl: contour === 'moan' ? 0.35 + 0.3 * rng() : rng() < 0.3 ? 0.25 * rng() : 0, vowels, vibrato: 8 + 18 * rng(), peak: 0.75 + 0.25 * rng() });
    at += dur + 0.3 + rng() * 0.6;
  }
  return units;
}

/** The calf takes up the end of its mother's phrase an octave above, shorter and quicker. */
export function answer(rng: Rng, mother: readonly Unit[]): Unit[] {
  const tail = mother.slice(-1 - Math.floor(rng() * Math.min(2, mother.length)));
  let at = 0.15;
  return tail.map((u) => {
    const dur = u.dur * (0.5 + 0.15 * rng());
    const unit: Unit = { ...u, at, dur, from: u.from * 2, to: u.to * 2, contour: u.contour === 'moan' ? 'rise' : u.contour, growl: 0, vibrato: u.vibrato * 1.4 };
    at += dur + 0.2 + rng() * 0.3;
    return unit;
  });
}

const waves = new WeakMap<BaseAudioContext, PeriodicWave>();

/** A voiced tone rich enough in harmonics for the vowels to shape: each partial a little weaker than the last. */
function whaleWave(ctx: BaseAudioContext): PeriodicWave {
  let wave = waves.get(ctx);
  if (!wave) {
    const imag = new Float32Array(16).map((_, n) => (n === 0 ? 0 : 1 / n ** 1.5));
    wave = ctx.createPeriodicWave(new Float32Array(16), imag);
    waves.set(ctx, wave);
  }
  return wave;
}

/**
 * Sings a phrase into `p` from `t`, one voice for all of it: a blow of breath first, then each unit gliding through
 * three formants that move between its vowels, breath under every onset, vibrato blooming on the held part,
 * and on some units the slow pulsing growl of a humpback's moan. Returns when the last unit has ended.
 */
function song(rig: Rig, p: Placed, t: number, units: readonly Unit[], level: number, rng: Rng): number {
  const { ctx } = rig;
  const lastUnit = units[units.length - 1]!;
  const end = t + lastUnit.at + lastUnit.dur;
  const stop = end + 1.2;
  const pan = new StereoPannerNode(ctx, { pan: (rng() * 2 - 1) * p.width * 0.5 });
  pan.connect(p.input);

  noiseSweep(rig, pan, t, { type: 'bandpass', from: 700, to: 320, q: 0.6, attack: 0.06, hold: 0.15, release: 0.5, gain: level * 0.5 });

  const osc = new OscillatorNode(ctx, { frequency: units[0]!.from });
  osc.setPeriodicWave(whaleWave(ctx));
  const vibrato = new OscillatorNode(ctx, { frequency: 4 + rng() * 1.5 });
  const vibratoDepth = new GainNode(ctx, { gain: 0 });
  vibrato.connect(vibratoDepth).connect(osc.detune);
  const growl = new OscillatorNode(ctx, { frequency: 18 + rng() * 10 });
  const growlDepth = new GainNode(ctx, { gain: 0 });
  const voiced = new GainNode(ctx, { gain: 1 });
  growl.connect(growlDepth).connect(voiced.gain);
  osc.connect(voiced);

  const sum = ctx.createGain();
  const env = new GainNode(ctx, { gain: 0 });
  const formants = [0, 1, 2].map((i) => new BiquadFilterNode(ctx, { type: 'bandpass', frequency: VOWELS.oo[i]! * BODY, Q: [5, 7, 10][i]! }));
  const levels = formants.map((f, i) => voiced.connect(f).connect(new GainNode(ctx, { gain: [1.6, 0.9, 0.25][i]! })));
  levels.forEach((g) => g.connect(sum));
  // The fundamental and the lowest partials carry under the vowels, as a big body's would.
  const body = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 520, Q: 0.7 });
  const bodyLevel = voiced.connect(body).connect(new GainNode(ctx, { gain: 0.9 }));
  bodyLevel.connect(sum);
  sum.connect(env).connect(pan);

  const breath = noiseSource(rig);
  const breathBand = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 900, Q: 0.8 });
  const breathAmp = new GainNode(ctx, { gain: 0 });
  breath.connect(breathBand).connect(breathAmp).connect(pan);

  const f = osc.frequency;
  for (const u of units) {
    const s = t + u.at;
    const d = u.dur;
    f.setValueAtTime(u.from, s);
    switch (u.contour) {
      case 'rise':
        f.setTargetAtTime(u.to, s + 0.3 * d, 0.22 * d);
        break;
      case 'fall':
        f.setTargetAtTime(u.to, s + 0.15 * d, 0.28 * d);
        break;
      case 'arch':
        f.setTargetAtTime(u.to, s + 0.08 * d, 0.14 * d);
        f.setTargetAtTime(u.from * 1.06, s + 0.55 * d, 0.15 * d);
        break;
      case 'moan':
        f.setValueAtTime(u.from * 0.94, s);
        f.setTargetAtTime(u.from, s, 0.12 * d);
        f.setTargetAtTime(u.from * 0.97, s + 0.75 * d, 0.1 * d);
        break;
      case 'whoop':
        f.setTargetAtTime(u.to, s + 0.62 * d, 0.07 * d);
        break;
    }
    env.gain.setValueAtTime(0, s);
    env.gain.setTargetAtTime(level * u.peak, s, 0.09 * d);
    env.gain.setTargetAtTime(0, s + 0.8 * d, 0.07 * d);
    vibratoDepth.gain.setTargetAtTime(0, s, 0.05);
    vibratoDepth.gain.setTargetAtTime(u.vibrato, s + 0.45 * d, 0.2 * d);
    growlDepth.gain.setTargetAtTime(u.growl, s, 0.1);
    formants.forEach((band, i) => {
      band.frequency.setTargetAtTime(VOWELS[u.vowels[0]][i]! * BODY, s - 0.05, 0.04);
      band.frequency.setTargetAtTime(VOWELS[u.vowels[1]][i]! * BODY, s + 0.3 * d, 0.25 * d);
    });
    breathAmp.gain.setTargetAtTime(level * 0.45, s - 0.04, 0.02);
    breathAmp.gain.setTargetAtTime(level * 0.06, s + 0.1, 0.08);
    breathAmp.gain.setTargetAtTime(0, s + 0.85 * d, 0.08);
  }

  [osc, vibrato, growl].forEach((o) => o.start(t));
  breath.start(t, rng() * 4);
  retire(rig, [osc, vibrato, growl, breath], [vibratoDepth, growlDepth, voiced, ...formants, ...levels, body, bodyLevel, sum, env, breathBand, breathAmp, pan], stop);
  return end;
}
