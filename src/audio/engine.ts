import type { AudioCue, AudioFrame, AudioScene, RealmScore } from './contract';
import { createAmbience } from './ambience';
import { createBed } from './bed';
import { createCues } from './cues';
import { createMaster } from './master';
import { createScheduler } from './scheduler';
import { createStems } from './stems';
import { chordAtBar, gridFor, scoreSeed, type Music } from './theory';
import { createRig, smooth } from './voices';

/** The whole score running on any BaseAudioContext, realtime or offline. The caller drives `pump`. */
export interface AudioEngine {
  setScore(score: RealmScore): void;
  setStems(levels: readonly number[]): void;
  update(frame: AudioFrame): void;
  cue(cue: AudioCue): void;
  setVolume(master: number): void;
  /** Schedules everything due inside the look-ahead window. Call every ~50 ms. */
  pump(): void;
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
  title: { lowpass: 1800, highpass: 35, music: 0.85, foley: 0.5, stems: 1, reverb: 1.15 },
  play: { lowpass: 20000, highpass: 35, music: 1, foley: 1, stems: 1, reverb: 1 },
  paused: { lowpass: 480, highpass: 35, music: 0.6, foley: 0.35, stems: 1, reverb: 0.9 },
  photo: { lowpass: 6000, highpass: 280, music: 0.55, foley: 0.2, stems: 0.45, reverb: 1.1 },
  finale: { lowpass: 20000, highpass: 35, music: 0.92, foley: 0.55, stems: 'full', reverb: 1.25 },
};

/** Harmony for one-shot cues before any realm has been set. */
const FALLBACK: RealmScore = { tonic: 73.42, mode: [0, 2, 4, 7, 9], chords: [[0, 2, 4]], chordSeconds: 12, tempo: 63 };

const LOOKAHEAD = 0.3;

export function createAudioEngine(ctx: BaseAudioContext, destination: AudioNode = ctx.destination): AudioEngine {
  const seed = 0x5eed;
  const master = createMaster(ctx, destination, seed);
  const rig = createRig(ctx, master.reverbIn, seed);
  const bed = createBed(rig, master.music);
  const stems = createStems(rig, master.music);
  const ambience = createAmbience(rig, master.foley);
  const cues = createCues(rig, master.cues);
  const scheduler = createScheduler(LOOKAHEAD);

  let music: Music | null = null;
  let chord: readonly number[] = FALLBACK.chords[0]!;
  let scene: AudioScene = 'title';
  let stemTargets: readonly number[] = [0, 0, 0];
  let lastFrameAt = -Infinity;

  const applyStems = (time: number) => {
    const mix = SCENES[scene].stems;
    stems.setLevels(mix === 'full' ? [1, 1, 1] : stemTargets.map((l) => l * mix), time);
  };

  const applyScene = (time: number, tau: number) => {
    const mix = SCENES[scene];
    smooth(master.lowpass.frequency, mix.lowpass, time, tau);
    smooth(master.highpass.frequency, mix.highpass, time, tau);
    smooth(master.music.gain, mix.music, time, tau);
    smooth(master.foley.gain, mix.foley, time, tau);
    smooth(master.reverbReturn.gain, mix.reverb, time, tau);
    applyStems(time);
  };
  applyScene(0, 0.01);

  const onBar = (bar: number, time: number) => {
    if (!music) return;
    const { score, grid } = music;
    if (bar % grid.barsPerChord === 0) {
      const next = chordAtBar(score, grid, bar);
      scheduler.at(time, (t) => {
        chord = next;
        ambience.setHarmony(score, next, t);
      });
    }
    bed.onBar(bar, time, music, scheduler.at);
    stems.onBar(bar, time, music, scheduler.at);
  };

  return {
    setScore(score) {
      const now = ctx.currentTime;
      music = { score, grid: gridFor(score), seed: scoreSeed(score) };
      chord = score.chords[0]!;
      bed.setScore(score, now);
      stems.reset();
      ambience.setHarmony(score, chord, now);
      scheduler.start(now + 0.1, music.grid.bar, onBar);
    },
    setStems(levels) {
      stemTargets = [...levels];
      applyStems(ctx.currentTime);
    },
    update(frame) {
      const now = ctx.currentTime;
      if (frame.scene !== scene) {
        scene = frame.scene;
        applyScene(now, 0.35);
      }
      if (now - lastFrameAt < 0.04) return;
      lastFrameAt = now;
      ambience.update(frame, now);
      bed.setAwaken(frame.awaken, now);
    },
    cue(cue) {
      const score = music?.score ?? FALLBACK;
      cues.play(cue, ctx.currentTime + 0.01, { score, chord, nextBeat: (t) => scheduler.nextBeat(t, music?.grid.beatsPerBar ?? 4) });
    },
    setVolume(volume) {
      smooth(master.volume.gain, Math.max(0, Math.min(1, volume)), ctx.currentTime, 0.05);
    },
    pump() {
      scheduler.pump(ctx.currentTime);
    },
  };
}
