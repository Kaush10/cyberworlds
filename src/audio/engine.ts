import type { AudioCue, AudioFrame, AudioScene, Listener, RayMoment, RealmScore } from './contract';
import { createAmbience } from './ambience';
import { arrangeBar, arrangeCodaBar, type Ensemble } from './arrange';
import { createBand } from './stems';
import { createBed } from './bed';
import { createCreature, type Window } from './creature';
import { createCues, CROSSING_ARRIVAL, RELAY_ARRIVAL } from './cues';
import { createMaster, OPEN, type Group } from './master';
import { createScheduler } from './scheduler';
import { CODA_CHORDS } from './theme';
import { chordAtBar, gridFor, scoreSeed, type Music } from './theory';
import { createRig, follow, smooth, withSend } from './voices';
import { createWonders } from './wonders';

/** The whole score running on any BaseAudioContext, realtime or offline. The caller drives `pump`. */
export interface AudioEngine {
  setScore(score: RealmScore): void;
  setStems(levels: readonly number[]): void;
  update(frame: AudioFrame): void;
  cue(cue: AudioCue): void;
  setVolume(master: number): void;
  setLean(lean: boolean): void;
  /** Schedules everything due inside the look-ahead window. Call every ~50 ms. */
  pump(): void;
}

/** Fixed balance between the three groups, for a settings mixer or for listening to one group alone. */
export interface GroupTrims {
  music: number;
  foley: number;
  cues: number;
}

interface SceneMix {
  lowpass: number;
  highpass: number;
  music: number;
  foley: number;
  /** Multiplies the relay stems, or 'full' to open them all. */
  stems: number | 'full';
  reverb: number;
}

const SCENES: Record<AudioScene, SceneMix> = {
  title: { lowpass: 6500, highpass: 35, music: 0.9, foley: 0.45, stems: 1, reverb: 1.15 },
  play: { lowpass: 20000, highpass: 35, music: 1, foley: 1, stems: 1, reverb: 1 },
  paused: { lowpass: 520, highpass: 35, music: 0.6, foley: 0.35, stems: 1, reverb: 0.9 },
  photo: { lowpass: 6000, highpass: 220, music: 0.55, foley: 0.2, stems: 0.45, reverb: 1.1 },
  finale: { lowpass: 20000, highpass: 35, music: 1, foley: 0.5, stems: 'full', reverb: 1.2 },
};

/** Harmony for one-shot cues before any realm has been set. */
const FALLBACK: RealmScore = { tonic: 73.42, mode: [0, 2, 4, 7, 9], chords: [[0, 2, 4]], chordSeconds: 12, tempo: 63 };

/** How far the score steps back while the world speaks: a little for a call, more for a body hitting the sea. */
const ROOM: Record<RayMoment, number> = { stir: 0.85, breach: 0.65, splash: 0.6, call: 0.55 };
const ROOM_ASTROLABE = 0.6;
/** Seconds the score takes to step back, and to come forward again: never a pump. */
const ROOM_IN = 0.3;
const ROOM_OUT = 1.1;
/** The world's pace at which the crossing's slow motion is deepest. */
const SLOWEST = 0.4;

const LOOKAHEAD = 0.3;
const FLUTE_LEAD = 0.5;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** The form the scheduler's bars are read against. A coda runs its bars, then the theme takes over from `from`. */
interface Section {
  coda: boolean;
  from: number;
}

function level(group: Group, value: number, time: number, tau: number): void {
  smooth(group.dry.gain, value, time, tau);
  smooth(group.send.gain, value, time, tau);
}

/** Bars the coda's chord at `bar` is held for. */
function codaSpan(bar: number): number {
  let span = 1;
  while (bar + span < CODA_CHORDS.length && String(CODA_CHORDS[bar + span]) === String(CODA_CHORDS[bar])) span++;
  return span;
}

export function createAudioEngine(ctx: BaseAudioContext, destination: AudioNode = ctx.destination, trims: GroupTrims = { music: 1, foley: 1, cues: 1 }): AudioEngine {
  const seed = 0x5eed;
  const master = createMaster(ctx, destination, seed);
  // Flight shapes the music alone: it lifts when the skiff leaves the water and holds its breath in a dive.
  const flight = new GainNode(ctx, { gain: 1 });
  const flightTone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 18000, Q: 0.5 });
  flight.connect(flightTone).connect(master.music.dry);
  const rig = createRig(ctx, master.music.send, seed);
  const bed = createBed(rig, flight);
  const band = createBand(rig, flight);
  const ambience = createAmbience(withSend(rig, master.foley.send), master.foley.dry, seed);
  const placing = withSend(rig, master.cues.send);
  const cues = createCues(placing, master.cues.dry);
  const creature = createCreature(placing, master.cues.dry);
  const wonders = createWonders(placing, master.cues.dry);
  const scheduler = createScheduler(LOOKAHEAD);

  let music: Music | null = null;
  let chord: readonly number[] = FALLBACK.chords[0]!;
  let scene: AudioScene = 'title';
  let stemTargets: readonly number[] = [0, 0, 0];
  let crossed = false;
  let section: Section = { coda: false, from: 0 };
  let lastFrameAt = -Infinity;
  let lastAltitude = 0;
  let climb = 0;
  let listener: Listener = { x: 0, y: 0, z: 0, yaw: 0 };
  const ducks: (Window & { depth: number })[] = [];
  let room = 1;

  const makeRoom = (window: Window, depth: number) => ducks.push({ ...window, depth });
  /** The score sits at the deepest duck sounding now, eased in ahead of the sound reaching the ear. */
  const applyRoom = (now: number) => {
    let target = 1;
    for (let i = ducks.length - 1; i >= 0; i--) {
      const d = ducks[i]!;
      if (d.ends < now) ducks.splice(i, 1);
      else if (now >= d.arrives - ROOM_IN * 2) target = Math.min(target, d.depth);
    }
    if (target === room) return;
    const tau = target < room ? ROOM_IN : ROOM_OUT;
    room = target;
    for (const param of master.duck) smooth(param, target, now, tau);
  };

  const ensemble = (): Ensemble => {
    const finale = crossed || scene === 'finale';
    const on = (i: number) => finale || (stemTargets[i] ?? 0) > 0.5;
    return { water: on(0), resonance: on(1), sky: on(2), finale };
  };

  const applyStems = (time: number) => {
    const mix = SCENES[scene].stems;
    band.setLevels(mix === 'full' ? [1, 1, 1] : stemTargets.map((l) => l * mix), time);
  };

  const applyScene = (time: number, tau: number) => {
    const mix = SCENES[scene];
    smooth(master.lowpass.frequency, mix.lowpass, time, tau);
    smooth(master.highpass.frequency, mix.highpass, time, tau);
    level(master.music, mix.music * trims.music, time, tau);
    level(master.foley, mix.foley * trims.foley, time, tau);
    level(master.cues, 0.8 * trims.cues, time, tau);
    smooth(master.reverbReturn.gain, mix.reverb, time, tau);
    applyStems(time);
  };
  applyScene(0, 0.01);

  const onBar = (bar: number, time: number) => {
    if (!music) return;
    const { score, grid, seed: musicSeed } = music;
    const n = score.mode.length;
    if (section.coda && bar >= CODA_CHORDS.length) section = { coda: false, from: bar };
    const local = bar - section.from;
    const harmony = section.coda ? CODA_CHORDS[bar]! : chordAtBar(score, grid, local);
    const changes = section.coda ? bar === 0 || String(CODA_CHORDS[bar - 1]) !== String(harmony) : local % grid.barsPerChord === 0;
    if (changes) {
      const hold = grid.bar * (section.coda ? codaSpan(bar) : grid.barsPerChord) - 1.2;
      bed.onChord(score, harmony, time, hold);
      scheduler.at(time, (t) => {
        chord = harmony;
        ambience.setHarmony(score, harmony, t);
      });
    }
    const notes = section.coda ? arrangeCodaBar(bar, harmony, n, musicSeed) : arrangeBar({ bar: local, chord: harmony, modeSize: n, ensemble: ensemble(), seed: musicSeed });
    for (const note of notes) {
      const start = time + note.beat * grid.beat;
      // The flute is handed its notes early so it can draw breath before a phrase.
      const lead = note.voice === 'flute' ? FLUTE_LEAD : 0;
      scheduler.at(start - lead, (t) => band.play(note, t + lead, grid.beat, score));
    }
  };

  /** Interrupts the music for a composed moment and restarts its form on the downbeat at `arrival`. */
  const realign = (now: number, arrival: number, coda: boolean) => {
    if (!music) return;
    bed.release(now);
    section = { coda, from: 0 };
    scheduler.start(arrival, music.grid.bar, onBar);
  };

  return {
    setScore(score) {
      const now = ctx.currentTime;
      music = { score, grid: gridFor(score), seed: scoreSeed(score) };
      chord = score.chords[0]!;
      section = { coda: false, from: 0 };
      bed.setScore(score, now);
      ambience.setHarmony(score, chord, now);
      scheduler.start(now + 0.1, music.grid.bar, onBar);
    },
    setStems(levels) {
      if (levels.every((l, i) => l === stemTargets[i])) return;
      stemTargets = [...levels];
      applyStems(ctx.currentTime);
    },
    update(frame) {
      const now = ctx.currentTime;
      if (frame.scene !== scene) {
        scene = frame.scene;
        applyScene(now, 0.35);
      }
      const elapsed = now - lastFrameAt;
      if (elapsed < 0.04) return;
      lastFrameAt = now;
      if (elapsed < 0.5) climb += ((frame.altitude - lastAltitude) / elapsed - climb) * 0.3;
      lastAltitude = frame.altitude;
      const air = 1 - frame.skim;
      const dive = air * clamp01((-climb - 6) / 14);
      band.soar = air * clamp01((frame.altitude - 12) / 40);
      band.breathless = dive > 0.4;
      follow(flight.gain, (1 + 0.2 * air) * (1 - 0.6 * dive), now, dive > 0.2 ? 0.35 : 0.9);
      follow(flightTone.frequency, 900 * 20 ** (1 - dive), now, 0.4);
      ambience.update(frame, now);
      bed.setAwaken(frame.awaken, now);
      listener = frame.listener;
      creature.follow(frame.ray, listener, now, { score: music?.score ?? FALLBACK, chord });
      applyRoom(now);
      wonders.pace(frame.pace, now);
      follow(master.foleyTone.frequency, OPEN * 0.035 ** clamp01((1 - frame.pace) / (1 - SLOWEST)), now, 0.12);
    },
    cue(cue) {
      const now = ctx.currentTime;
      const score = music?.score ?? FALLBACK;
      if (cue.kind === 'ray') {
        makeRoom(creature.play(cue.moment, cue.at, cue.amount, now + 0.01, listener, { score, chord }), ROOM[cue.moment]);
        return;
      }
      let arrival = now;
      if (cue.kind === 'relay') {
        arrival = now + RELAY_ARRIVAL;
        realign(now, arrival, false);
        const window = wonders.relay(cue.index, cue.at, now + 0.01, listener, score);
        if (window) makeRoom(window, ROOM_ASTROLABE);
      } else if (cue.kind === 'gate-open') {
        wonders.gate(cue.at, now + 0.01, listener, score);
      } else if (cue.kind === 'gate-cross') {
        crossed = true;
        arrival = now + CROSSING_ARRIVAL;
        realign(now, arrival, true);
      }
      cues.play(cue, now + 0.01, { score, chord, arrival });
    },
    setVolume(volume) {
      smooth(master.volume.gain, clamp01(volume), ctx.currentTime, 0.05);
    },
    setLean(lean) {
      creature.lean = lean;
      wonders.lean = lean;
    },
    pump() {
      scheduler.pump(ctx.currentTime);
    },
  };
}
