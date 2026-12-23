import type { At } from './scheduler';
import { arpeggioBar, choirSwell, leadPhrase, sparkles, type NoteEvent } from './phrases';
import { chordAtBar, createRng, degreeHz, hashSeed, pitchClass, type Music } from './theory';
import { bowed, createChannel, follow, glass, hasRoom, smooth, thump, type Rig } from './voices';

export interface Stems {
  setLevels(levels: readonly number[], time: number): void;
  onBar(bar: number, time: number, music: Music, at: At): void;
  reset(): void;
}

const VOWELS: readonly (readonly [number, number, number])[] = [
  [730, 1090, 2440],
  [570, 840, 2410],
  [440, 1020, 2240],
  [300, 870, 2240],
];

const TRIM = 0.72;
const ARP = { lo: 14, hi: 28 } as const;
const CHOIR = { lo: 10, hi: 21 } as const;
const LEAD = { lo: 15, hi: 24 } as const;
const SHIMMER = { lo: 24, hi: 30 } as const;

export function createStems(rig: Rig, out: AudioNode): Stems {
  const { ctx } = rig;
  const levels = [0, 0, 0];
  const gains = [0.5, 0.7, 0.45].map((wet) => {
    const gain = new GainNode(ctx, { gain: 0 });
    gain.connect(createChannel(rig, out, wet));
    return gain;
  });
  const [water, resonance, sky] = gains as [GainNode, GainNode, GainNode];

  const choir = createChoirBank(rig, resonance);
  const lead = createLeadVoice(rig, sky);

  let arpLast: number = ARP.lo + 4;
  let choirVoicing: number[] = [];
  let call: NoteEvent[] = [];

  const audible = (i: number) => Math.max(levels[i]!, gains[i]!.gain.value) > 0.002;

  return {
    setLevels(next, time) {
      gains.forEach((gain, i) => {
        levels[i] = Math.max(0, Math.min(1, next[i] ?? 0));
        smooth(gain.gain, levels[i]! * TRIM, time, 1.4);
      });
    },
    reset() {
      choirVoicing = [];
      call = [];
    },
    onBar(bar, time, { score, grid, seed }, at) {
      const n = score.mode.length;
      const chord = chordAtBar(score, grid, bar);
      const beatTime = (beat: number) => time + beat * grid.beat;

      if (audible(0)) {
        const rng = createRng(hashSeed(seed, bar, 1));
        const { events, last } = arpeggioBar(rng, chord, n, ARP.lo, ARP.hi, arpLast, bar % 4);
        arpLast = last;
        for (const e of events) {
          const pan = ((e.degree - ARP.lo) / (ARP.hi - ARP.lo) - 0.5) * 1.1;
          at(beatTime(e.beat), (t) => {
            if (hasRoom(rig, 8)) glass(rig, water, t, degreeHz(score, e.degree), 0.05 * e.vel, { decay: 0.45 + e.dur * 0.2, pan, bright: 0.7 + e.vel * 0.5 });
          });
        }
      }

      if (audible(1) && bar % 2 === 0) {
        const rng = createRng(hashSeed(seed, bar, 2));
        const swell = choirSwell(rng, choirVoicing.length ? choirVoicing : [CHOIR.lo + 1, CHOIR.lo + 3, CHOIR.lo + 6, CHOIR.lo + 8], chord, score.mode, CHOIR.lo, CHOIR.hi);
        choirVoicing = swell.voices;
        const vowel = VOWELS[Math.floor(rng() * VOWELS.length)]!;
        const span = grid.bar * 2;
        at(time, (t) => {
          choir.setVowel(vowel, t);
          swell.voices.forEach((degree, i) => {
            const suspended = swell.suspension?.voice === i;
            const hz = degreeHz(score, suspended ? swell.suspension!.from : degree);
            bowed(rig, choir.input, t, hz, 0.024, {
              attack: 2.4,
              hold: span - 2.4,
              release: 3.2,
              detune: 9,
              pan: (i - 1.5) * 0.4,
              vibrato: choir.vibrato[i % 2]!,
              ...(suspended ? { glide: { at: span * 0.5, hz: degreeHz(score, degree) } } : {}),
            });
          });
        });
      }

      if (audible(2)) {
        const rng = createRng(hashSeed(seed, bar, 3));
        const phase = bar % 4;
        lead.setBeat(grid.beat, time);
        if (phase === 0) {
          const chords = [chord, chordAtBar(score, grid, bar + 1)];
          call = leadPhrase(rng, chords, n, LEAD.lo, LEAD.hi, call.at(-1)?.degree ?? LEAD.lo + 4);
          for (const e of call) {
            at(beatTime(e.beat), (t) => lead.note(t, degreeHz(score, e.degree), e.dur * grid.beat, 0.04 * e.vel));
          }
        } else if (phase === 2 && call.length > 0) {
          const chords = [chord, chordAtBar(score, grid, bar + 1)];
          const answer = leadPhrase(rng, chords, n, LEAD.lo, LEAD.hi, call.at(-1)!.degree, pitchClass(chords[1]![0]!, n));
          for (const e of answer) {
            at(beatTime(e.beat), (t) => {
              if (hasRoom(rig, 8)) glass(rig, sky, t, degreeHz(score, e.degree), 0.025 * e.vel, { attack: 0.02, decay: 0.5 + e.dur * 0.35, pan: 0.35, bright: 0.6 });
            });
          }
        }
        at(time, (t) => {
          thump(rig, sky, t, score.tonic, 0.09);
          thump(rig, sky, t + grid.beat * 0.3, score.tonic, 0.055);
        });
        for (const e of sparkles(rng, chord, n, SHIMMER.lo, SHIMMER.hi, 0.12)) {
          const pan = rng() * 1.6 - 0.8;
          at(beatTime(e.beat), (t) => {
            if (hasRoom(rig, 12)) glass(rig, sky, t, degreeHz(score, e.degree), 0.012 * e.vel, { attack: 0.03, decay: 1.4, pan, bright: 0.45 });
          });
        }
      }
    },
  };
}

interface ChoirBank {
  input: GainNode;
  vibrato: [AudioNode, AudioNode];
  setVowel(formants: readonly [number, number, number], time: number): void;
}

/** One shared formant filter bank turns every detuned-saw voice that enters it into a sung vowel. */
function createChoirBank(rig: Rig, out: AudioNode): ChoirBank {
  const { ctx } = rig;
  const input = ctx.createGain();
  const pre = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3200, Q: 0.5 });
  const sum = new GainNode(ctx, { gain: 2.2 });
  input.connect(pre);
  const levels = [1, 0.5, 0.1];
  const qs = [7, 9, 12];
  const filters = levels.map((level, i) => {
    const filter = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: VOWELS[0]![i]!, Q: qs[i]! });
    pre.connect(filter).connect(new GainNode(ctx, { gain: level })).connect(sum);
    return filter;
  });
  const body = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 700, Q: 0.5 });
  pre.connect(body).connect(new GainNode(ctx, { gain: 0.08 })).connect(sum);
  sum.connect(out);
  const vibrato = [4.7, 5.4].map((hz) => {
    const depth = new GainNode(ctx, { gain: 8 });
    const osc = new OscillatorNode(ctx, { frequency: hz });
    osc.connect(depth);
    osc.start();
    return depth;
  }) as [GainNode, GainNode];
  return {
    input,
    vibrato,
    setVowel(formants, time) {
      filters.forEach((f, i) => smooth(f.frequency, formants[i]!, time, 0.9));
    },
  };
}

interface LeadVoice {
  note(time: number, hz: number, dur: number, vel: number): void;
  setBeat(beat: number, time: number): void;
}

/** A single always-running singing voice: notes glide into each other and vibrato blooms as they hold. */
function createLeadVoice(rig: Rig, out: AudioNode): LeadVoice {
  const { ctx } = rig;
  const amp = new GainNode(ctx, { gain: 0 });
  const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2400, Q: 0.6 });
  const vibratoDepth = new GainNode(ctx, { gain: 0 });
  const vibrato = new OscillatorNode(ctx, { frequency: 5.1 });
  vibrato.connect(vibratoDepth);
  vibrato.start();
  const partials: [OscillatorType, number, number][] = [
    ['triangle', 1, 0.8],
    ['sine', 2, 0.16],
    ['sawtooth', 1, 0.05],
  ];
  const oscs = partials.map(([type, ratio, level]) => {
    const osc = new OscillatorNode(ctx, { type, frequency: 440 * ratio });
    vibratoDepth.connect(osc.detune);
    osc.connect(new GainNode(ctx, { gain: level })).connect(amp);
    osc.start();
    return { osc, ratio };
  });
  const breathFilter = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1200, Q: 1.4 });
  const breath = new AudioBufferSourceNode(ctx, { buffer: rig.noise, loop: true });
  breath.connect(breathFilter).connect(new GainNode(ctx, { gain: 0.09 })).connect(amp);
  breath.start();
  amp.connect(tone).connect(out);

  const echo = new DelayNode(ctx, { delayTime: 0.7, maxDelayTime: 2 });
  const feedback = new GainNode(ctx, { gain: 0.3 });
  const echoTone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1800 });
  tone.connect(echo).connect(echoTone).connect(feedback).connect(echo);
  echoTone.connect(new GainNode(ctx, { gain: 0.35 })).connect(out);

  let silentFrom = 0;
  return {
    setBeat(beat, time) {
      follow(echo.delayTime, beat * 0.75, time, 0.2);
    },
    note(t, hz, dur, vel) {
      const resting = t - silentFrom > 0.25;
      oscs.forEach(({ osc, ratio }) => smooth(osc.frequency, hz * ratio, resting ? t - 0.01 : t, resting ? 0.004 : 0.06));
      smooth(breathFilter.frequency, Math.min(2400, hz * 2.5), t, 0.05);
      smooth(amp.gain, vel, t, 0.07);
      smooth(vibratoDepth.gain, 0, t, 0.05);
      smooth(vibratoDepth.gain, 13, t + Math.min(0.35, dur * 0.6), 0.3);
      const end = t + Math.max(0.12, dur - 0.06);
      smooth(amp.gain, 0, end, 0.16);
      silentFrom = end;
    },
  };
}
