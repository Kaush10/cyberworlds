/** Everything the hands can do, in the order the menus list it, and what does it on a gamepad and under a thumb. */
export const ACTIONS = [
  { id: 'ahead', does: 'Fly forward', pad: 'Left stick', touch: 'Left thumb' },
  { id: 'back', does: 'Slow down', pad: 'Left stick', touch: 'Left thumb' },
  { id: 'left', does: 'Steer left', pad: 'Left stick', touch: 'Left thumb' },
  { id: 'right', does: 'Steer right', pad: 'Left stick', touch: 'Left thumb' },
  { id: 'rise', does: 'Boost and climb', pad: 'A or RT', touch: 'Climb' },
  { id: 'sink', does: 'Glide down, skim low', pad: 'B or LT', touch: 'Low' },
  { id: 'signal', does: 'Interact', pad: 'X', touch: 'Interact' },
  { id: 'map', does: 'World map', pad: 'Back', touch: 'Map button' },
  { id: 'photo', does: 'Photo mode', pad: 'D-pad up', touch: 'Pause menu' },
  { id: 'legend', does: 'Show or hide controls', pad: 'Y', touch: '?' },
  { id: 'mute', does: 'Mute', pad: '', touch: 'Speaker' },
] as const;
export type Action = (typeof ACTIONS)[number]['id'];

/** Two keys to an action, by where they are on the board (`KeyboardEvent.code`); an empty one is ''. */
export type Bindings = Record<Action, [string, string]>;

/** Pause is always Escape: whatever else is remapped, there is a way back to this menu. */
export const PAUSE = 'Escape';

export const defaultKeys = (): Bindings => ({
  ahead: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  rise: ['Space', ''],
  sink: ['ShiftLeft', 'KeyC'],
  signal: ['KeyE', 'Enter'],
  map: ['KeyM', 'Tab'],
  photo: ['KeyP', ''],
  legend: ['KeyH', 'Slash'],
  mute: ['KeyV', ''],
});

/** Both shifts are one key to a player. */
export const keyOf = (code: string): string => (code === 'ShiftRight' ? 'ShiftLeft' : code);

/** Keys that stay the browser's or the system's, and Escape, which is always the way to the pause menu. */
export const isFree = (code: string): boolean => !!code && code !== PAUSE && !/^(Control|Alt|Meta|OS|F\d)/.test(code);

/** Puts a key on an action. Another action that had it takes the key this one gives up. */
export function rebind(keys: Bindings, action: Action, slot: 0 | 1, code: string): Bindings {
  const old = keys[action][slot];
  const other = actionOf(keys, code);
  // Clearing a slot or filling a spare must never strand a control.
  if (!code && !keys[action][1 - slot]) return keys;
  if (other && other !== action && !old && !keys[other].every(Boolean)) return keys;
  const next = Object.fromEntries(ACTIONS.map(({ id }) => [id, [...keys[id]]])) as Bindings;
  if (other) next[other][next[other].indexOf(code)] = old;
  next[action][slot] = code;
  return next;
}

export function actionOf(keys: Bindings, code: string): Action | undefined {
  return code ? ACTIONS.find(({ id }) => keys[id].includes(code))?.id : undefined;
}

const NAMES: Record<string, string> = {
  Space: 'Space', Enter: 'Enter', Tab: 'Tab', Backspace: 'Back', ShiftLeft: 'Shift',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc',
  Slash: '?', Backslash: '\\', Comma: ',', Period: '.', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`',
};
/** What is printed on a key. */
export const keyName = (code: string): string => NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');

/** Bindings as they were kept; an action whose keys cannot be read has its own ones back. */
export function parseKeys(raw: unknown): Bindings {
  const keys = defaultKeys();
  if (!raw || typeof raw !== 'object') return keys;
  for (const { id } of ACTIONS) {
    const pair = (raw as Record<string, unknown>)[id];
    if (Array.isArray(pair) && pair.length === 2 && pair.every((k) => typeof k === 'string')) keys[id] = pair as [string, string];
  }
  return keys;
}
