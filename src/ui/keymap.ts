import { el } from './dom';

/** Kept in step with src/input: the keys and standard-mapping buttons that each act answers to. */
export const KEYMAP: readonly { act: string; keys: readonly string[]; pad: readonly string[] }[] = [
  { act: 'Steer and sail', keys: ['W', 'A', 'S', 'D'], pad: ['L'] },
  { act: 'Rise', keys: ['Space'], pad: ['A'] },
  { act: 'Dive', keys: ['Shift'], pad: ['B', 'LT'] },
  { act: 'Look', keys: ['Drag'], pad: ['R'] },
  { act: 'Pulse', keys: ['E'], pad: ['X'] },
  { act: 'Photo', keys: ['P'], pad: ['Y'] },
  { act: 'Atlas', keys: ['M'], pad: ['View'] },
  { act: 'Codex', keys: ['C'], pad: [] },
  { act: 'Menu', keys: ['Esc'], pad: ['Menu'] },
];

export const PULSE_GLYPH = { keyboard: 'E', gamepad: 'X' } as const;

/** Face buttons are drawn as rings, triggers and system buttons as squared caps, keys as keycaps. */
export function keycap(label: string, kind: 'key' | 'pad'): HTMLElement {
  const round = kind === 'pad' && ['A', 'B', 'X', 'Y', 'L', 'R'].includes(label);
  const cap = el('kbd', `cap ${round ? 'cap-round' : ''} ${label.length > 1 ? 'cap-wide' : ''}`, label);
  if (kind === 'pad' && (label === 'L' || label === 'R')) cap.title = `${label === 'L' ? 'Left' : 'Right'} stick`;
  return cap;
}

export function drawKeymap(): HTMLElement {
  const table = el('table', 'keymap');
  const head = table.createTHead().insertRow();
  for (const label of ['', 'Keys', 'Pad']) head.append(el('th', '', label));
  const body = table.createTBody();
  for (const row of KEYMAP) {
    const tr = body.insertRow();
    tr.append(el('th', 'keymap-act', row.act));
    const keys = tr.insertCell();
    row.keys.forEach((k) => keys.append(keycap(k, 'key')));
    const pad = tr.insertCell();
    row.pad.forEach((k) => pad.append(keycap(k, 'pad')));
  }
  return table;
}
