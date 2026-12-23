import { BUTTONS, KEYS, type Button, type Keys } from '../input/bindings';
import { el } from './dom';

/** A stick or trigger, which the bindings treat as axes rather than buttons. */
type Axis = 'L' | 'R' | 'LT' | 'RT';
export type PadGlyph = Button | Axis;

const KEY_NAMES: Readonly<Record<string, string>> = {
  Space: 'Space',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
  Escape: 'Esc',
  Enter: 'Enter',
  Equal: '+',
  NumpadAdd: '+',
  Minus: '−',
  NumpadSubtract: '−',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
};

const PAD_NAMES: Readonly<Record<Button, string>> = {
  a: 'A',
  b: 'B',
  x: 'X',
  y: 'Y',
  lb: 'LB',
  rb: 'RB',
  lt: 'LT',
  rt: 'RT',
  back: 'View',
  start: 'Menu',
  up: '↑',
  down: '↓',
  left: '←',
  right: '→',
};

/** The printed name of a key: the first of its codes, as it reads on the keycap. */
export const keyName = (keys: Keys): string => KEY_NAMES[keys[0]] ?? keys[0].replace(/^(Key|Digit)/, '');
export const padName = (glyph: PadGlyph): string => (glyph in PAD_NAMES ? PAD_NAMES[glyph as Button] : glyph);

/** Face buttons and sticks are drawn as rings, triggers and system buttons as squared caps, keys as keycaps. */
export function keycap(label: string, kind: 'key' | 'pad'): HTMLElement {
  const round = kind === 'pad' && ['A', 'B', 'X', 'Y', 'L', 'R'].includes(label);
  const cap = el('kbd', `cap ${round ? 'cap-round' : ''} ${label.length > 1 ? 'cap-wide' : ''}`, label);
  if (kind === 'pad' && (label === 'L' || label === 'R')) cap.title = `${label === 'L' ? 'Left' : 'Right'} stick`;
  return cap;
}

export const keyCap = (keys: Keys): HTMLElement => keycap(keyName(keys), 'key');
export const padCap = (glyph: PadGlyph): HTMLElement => keycap(padName(glyph), 'pad');

/** The rows of the key map in the menu, read straight from the bindings the devices use. */
const ROWS: readonly { act: string; keys: readonly Keys[]; pad: readonly PadGlyph[] }[] = [
  { act: 'Steer and sail', keys: [KEYS.ahead, KEYS.port, KEYS.astern, KEYS.starboard], pad: ['L', 'RT'] },
  { act: 'Rise', keys: [KEYS.rise], pad: [BUTTONS.rise] },
  { act: 'Dive', keys: [KEYS.dive], pad: [BUTTONS.dive, 'LT'] },
  { act: 'Look', keys: [['Drag']], pad: ['R'] },
  { act: 'Pulse', keys: [KEYS.pulse], pad: [BUTTONS.pulse] },
  { act: 'Photo', keys: [KEYS.photo], pad: [BUTTONS.photo] },
  { act: 'Atlas', keys: [KEYS.atlas], pad: [BUTTONS.atlas] },
  { act: 'Codex', keys: [KEYS.codex], pad: [BUTTONS.codex] },
  { act: 'Menu', keys: [KEYS.menu], pad: [BUTTONS.menu] },
];

export function drawKeymap(): HTMLElement {
  const table = el('table', 'keymap');
  const head = table.createTHead().insertRow();
  for (const label of ['', 'Keys', 'Pad']) head.append(el('th', '', label));
  const body = table.createTBody();
  for (const row of ROWS) {
    const tr = body.insertRow();
    tr.append(el('th', 'keymap-act', row.act));
    tr.insertCell().append(...row.keys.map(keyCap));
    tr.insertCell().append(...row.pad.map(padCap));
  }
  return table;
}
