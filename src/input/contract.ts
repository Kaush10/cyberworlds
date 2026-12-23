import type { Controls, Phase } from '../sim/game';
import type { Panel } from '../ui/contract';

/** Discrete requests. Held controls travel through `read`. */
export type Command = 'pulse' | 'photo' | 'atlas' | 'codex' | 'menu' | 'begin' | 'shutter';

/** Photo Mode reads the same devices as a free orbit. All values are per-frame deltas. */
export interface PhotoInput {
  yaw: number;
  pitch: number;
  zoom: number;
  lens: number;
  lift: number;
}

/** What the game is doing this frame, so devices mean the right thing and touch controls show only in flight. */
export interface Situation {
  phase: Phase;
  panel: Panel;
  /** Ground speed of the craft in metres per second. A released look is kept while the craft is at rest. */
  speed: number;
  /** A pulse sent now would reach something that is waiting for it. */
  canWake: boolean;
}

export interface Input {
  /** Called once per rendered frame, before `read`. */
  situate(situation: Situation): void;
  /** Samples every device once per rendered frame. */
  read(dt: number): Controls;
  readPhoto(dt: number): PhotoInput;
  /** Which device spoke last, so prompts can show the right glyph. */
  readonly device: 'keyboard' | 'gamepad' | 'touch';
  /** A short buzz on the device in hand, where it can. `strength` 0..1. */
  rumble(strength: number, ms: number): void;
  dispose(): void;
}
