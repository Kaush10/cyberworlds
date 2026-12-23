import type { Controls } from '../sim/game';

/** Discrete requests. Held controls travel through `read`. */
export type Command = 'pulse' | 'photo' | 'atlas' | 'codex' | 'menu' | 'begin';

/** Photo Mode reads the same devices as a free orbit. All values are per-frame deltas. */
export interface PhotoInput {
  yaw: number;
  pitch: number;
  zoom: number;
  lens: number;
  lift: number;
}

export interface Input {
  /** Samples every device once per rendered frame. */
  read(dt: number): Controls;
  readPhoto(dt: number): PhotoInput;
  /** Which device spoke last, so prompts can show the right glyph. */
  readonly device: 'keyboard' | 'gamepad' | 'touch';
  dispose(): void;
}
