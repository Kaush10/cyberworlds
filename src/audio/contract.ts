/** What the audio engine hears from the game. The simulation never imports audio code. */

export type AudioScene = 'title' | 'play' | 'paused' | 'photo' | 'finale';

/** A place in the world, in metres. */
export interface Point {
  x: number;
  y: number;
  z: number;
}

/** The ear: where the camera is and which way it faces, 0 looking along -Z and growing toward +X. */
export interface Listener extends Point {
  yaw: number;
}

/** Continuous state sampled once per rendered frame. Every ratio is already in 0..1. */
export interface AudioFrame {
  dt: number;
  scene: AudioScene;
  /** Metres per second, about 0..80. */
  speed: number;
  /** Metres above the water or ground beneath the craft. */
  altitude: number;
  /** 1 while the hull rides the water, 0 when airborne. */
  skim: number;
  unfurl: number;
  /** -1 hard left, 1 hard right. */
  turn: number;
  /** Strength of the updraft around the craft. */
  lift: number;
  /** Strength of the water current around the craft. */
  current: number;
  /** Eased transformation of the realm from dormant to awakened. */
  awaken: number;
  /** Closeness to the nearest dormant relay. */
  relayNear: number;
  listener: Listener;
  /** How fast the world runs against the clock: 1, or less in the breath of slow motion at the crossing. */
  pace: number;
  /** The tide ray once it is awake, where its back is. */
  ray: Point | null;
}

export type RayMoment = 'stir' | 'breach' | 'splash' | 'call';

/** One-shot events. `amount` in 0..1 scales intensity. */
export type AudioCue =
  | { kind: 'pulse' }
  | { kind: 'splash'; amount: number }
  | { kind: 'launch'; amount: number }
  | { kind: 'conduit'; index: number }
  /** `at` is what the realm raises in answer, where its sound comes from. */
  | { kind: 'relay'; index: number; at: Point }
  | { kind: 'echo' }
  | { kind: 'gate-open'; at: Point }
  | { kind: 'ray'; moment: RayMoment; at: Point; amount: number }
  | { kind: 'gate-cross' }
  | { kind: 'ui'; tone: 'hover' | 'select' | 'back' };

/** A realm's musical identity. Each stem blooms when the relay at the same index awakens. */
export interface RealmScore {
  /** Hz of the tonic in its lowest useful octave. */
  tonic: number;
  /** Semitone offsets of the mode within one octave. */
  mode: readonly number[];
  /** Chord progression as scale-degree sets. */
  chords: readonly (readonly number[])[];
  /** Seconds each chord lasts. */
  chordSeconds: number;
  /** Beats per minute for the pulse-driven stems. */
  tempo: number;
}

export interface AudioDirector {
  /** Must be called from a user gesture. Safe to call repeatedly. */
  unlock(): Promise<void>;
  setScore(score: RealmScore): void;
  /** Targets in 0..1 for the relay stems. The base bed is always present. */
  setStems(levels: readonly number[]): void;
  update(frame: AudioFrame): void;
  cue(cue: AudioCue): void;
  setVolume(master: number): void;
  /** Lean leaves out what the lowest graphics profile does not draw either, and thins the busiest one-shots. */
  setLean(lean: boolean): void;
}
