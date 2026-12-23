import { PAD } from './gamepad';

/** One or two physical keys, by `KeyboardEvent.code`, so a held read takes two fixed slots and allocates nothing. */
export type Keys = readonly [string] | readonly [string, string];

export type Button = keyof typeof PAD;

/**
 * Every key the game answers to. The devices read this table and the interface draws its key map
 * and prompts from it, so a binding cannot change in one place and not the other.
 */
export const KEYS = {
  ahead: ['KeyW', 'ArrowUp'],
  astern: ['KeyS', 'ArrowDown'],
  port: ['KeyA', 'ArrowLeft'],
  starboard: ['KeyD', 'ArrowRight'],
  rise: ['Space'],
  dive: ['ShiftLeft', 'ShiftRight'],
  pulse: ['KeyE'],
  photo: ['KeyP'],
  atlas: ['KeyM'],
  codex: ['KeyC'],
  menu: ['Escape'],
  /** Photo Mode. */
  closer: ['Equal', 'NumpadAdd'],
  farther: ['Minus', 'NumpadSubtract'],
  wider: ['KeyQ'],
  longer: ['KeyR'],
  shutter: ['Space'],
} as const satisfies Record<string, Keys>;

/**
 * Standard-mapping buttons by act. The sticks and triggers are axes: the left stick steers (and lifts the
 * photo camera), the right stick looks (and orbits it), the right trigger opens the throttle, the left dives.
 */
export const BUTTONS = {
  rise: 'a',
  dive: 'b',
  pulse: 'x',
  photo: 'y',
  atlas: 'back',
  codex: 'rb',
  menu: 'start',
  /** In panels and the epilogue: press what has focus, or step back. */
  confirm: 'a',
  back: 'b',
  /** Photo Mode. */
  shutter: 'a',
  wider: 'lb',
  longer: 'rb',
  raise: 'up',
  lower: 'down',
} as const satisfies Record<string, Button>;
