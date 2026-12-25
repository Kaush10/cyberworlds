import { channel, follow, type Group, lfo, smooth } from './nodes';
import { type Song, voicing } from './theory';

/** Seconds a chord stands, and how slowly one gives way to the next: 1/e times. */
const STANDS = [17, 23, 19, 26];
const COMES = 3.4;
const GOES = 4.2;
/** How loud each voice of the chord is, from its root up, and where it sits. */
const LEVELS = [0.07, 0.062, 0.058, 0.036, 0.028];
const SIDES = [0, -0.3, 0.3, 0.1, -0.2];
/** What a world that has woken adds over it, wide and high in the hall: which voice an octave up, how loud, and where. */
const HALO = [{ over: 2, gain: 0.034, side: -0.75 }, { over: 3, gain: 0.026, side: 0.75 }, { over: 4, gain: 0.016, side: -0.35 }] as const;

/**
 * The music: one warm, wide chord at a time that breathes into the next over ten seconds or so. It has no beat, no melody
 * and no attack, so nothing in it can ever be heard to repeat or to strike.
 */
export function createBed(ctx: BaseAudioContext, out: Group) {
  const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 850, Q: 0.3 });
  lfo(ctx, 0.031, 140, tone.frequency);
  tone.connect(channel(ctx, out, 0.6, 0.75));
  const far = channel(ctx, out, 1, 0.25);
  // Two sets of the same voices take turns.
  const sets = [0, 1].map((set) => {
    const level = new GainNode(ctx, { gain: 0 });
    level.connect(tone);
    const voices = LEVELS.map((gain, i) => {
      const swell = new GainNode(ctx, { gain });
      lfo(ctx, 0.047 + 0.013 * i + 0.006 * set, gain * 0.35, swell.gain);
      swell.connect(level);
      // Two of a pitch, a hair apart: one to each ear, so that they widen the voice. In one place they would beat.
      return (i ? [-1, 1] : [0]).map((side) => {
        const osc = new OscillatorNode(ctx, { type: i ? 'triangle' : 'sine', detune: 2 * side });
        osc.connect(new StereoPannerNode(ctx, { pan: SIDES[i]! + 0.7 * side })).connect(swell);
        osc.start();
        return osc.frequency;
      });
    });
    const crown = new GainNode(ctx, { gain: 0 }), woken = new GainNode(ctx, { gain: 0 });
    woken.connect(crown).connect(far);
    const halo = HALO.map(({ gain, side }, i) => {
      const osc = new OscillatorNode(ctx), swell = new GainNode(ctx, { gain }), pan = new StereoPannerNode(ctx, { pan: side });
      // Each comes and goes at its own slow pace, and wanders a little from where it sits.
      lfo(ctx, 0.071 + 0.017 * i + 0.005 * set, gain * 0.5, swell.gain);
      lfo(ctx, 0.029 + 0.008 * i, 0.2, pan.pan);
      osc.connect(swell).connect(pan).connect(woken);
      osc.start();
      return osc.frequency;
    });
    return { levels: [level.gain, crown.gain], voices, halo, woken: woken.gain };
  });
  let song: Song | undefined;
  let at = 0;
  let incoming = 0;
  let until = 0;

  return {
    /** What is sounding, Hz, lowest first. */
    chord: [] as number[],
    /** Goes over to another key, by the way it goes from any chord to the next. */
    sing(next: Song): void {
      if (next === song) return;
      song = next;
      at = until = 0;
      this.chord = voicing(next, next.chords[0]!);
    },
    /** Once a frame. `open` 0..1 is how much light there is in it. */
    step(open: number): void {
      const now = ctx.currentTime;
      follow(tone.frequency, 850 + 550 * open, now, 3);
      for (const { woken } of sets) follow(woken, Math.max(0, open - 0.6) / 0.4, now, 4);
      if (!song || now < until) return;
      // A new world starts on its first chord, but the outgoing voices must keep their pitch.
      const comes = sets[incoming]!;
      incoming = 1 - incoming;
      const goes = sets[incoming]!;
      this.chord = voicing(song, song.chords[at % song.chords.length]!);
      comes.voices.forEach((pair, i) => pair.forEach((hz) => hz.setValueAtTime(this.chord[i]!, now)));
      comes.halo.forEach((hz, i) => hz.setValueAtTime(this.chord[HALO[i]!.over]! * 2, now));
      for (const level of comes.levels) smooth(level, 1, now, COMES);
      for (const level of goes.levels) smooth(level, 0, now, GOES);
      until = now + STANDS[at++ % STANDS.length]!;
    },
  };
}
