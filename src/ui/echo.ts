import { BUTTONS, KEYS } from '../input/bindings';
import type { Echo } from '../realms/types';
import { el } from './dom';
import { keyCap, padCap } from './keymap';

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'] as const;
export const numeral = (i: number): string => NUMERALS[i] ?? String(i + 1);

/** Milliseconds. The poem surfaces a line at a time, already in place, is held long enough to read twice, then goes. */
const TITLE_AT = 700;
const FIRST_LINE_AT = 3200;
const LINE_GAP = 2300;
const READ_MS = 8500;
const LEAVE_MS = 2800;
const TALLY_MS = 4200;

/**
 * An echo is the realm speaking: its poem rises out of the sky line by line, alone on the screen,
 * then fades and is filed in the Codex, whose tally shows briefly where it went.
 * `onShow` hears true while a poem is up, so the rest of the screen can quieten.
 */
export function createEcho(root: HTMLElement, onShow: (on: boolean) => void) {
  // The sky is darkened a little behind the words: too gently to see as a shape, enough to read over sunlit stone.
  const sky = el('div', 'echo-sky');
  sky.setAttribute('aria-hidden', 'true');
  const node = el('div', 'echo');
  node.setAttribute('role', 'status');
  node.setAttribute('aria-live', 'polite');

  const tally = el('div', 'codex-tally');
  tally.setAttribute('aria-hidden', 'true');
  const ticks = el('span', 'tally-ticks');
  const key = keyCap(KEYS.codex);
  const pad = padCap(BUTTONS.codex);
  key.classList.add('for-keys');
  pad.classList.add('for-pad');
  tally.append(ticks, el('span', 'tally-name', 'Codex'), key, pad);
  root.append(sky, node, tally);

  const queue: { echo: Echo; index: number; found: readonly boolean[] }[] = [];
  let busy = false;

  const row = (className: string, text: string, at: number) => {
    const line = el(className === 'echo-title' ? 'h2' : 'p', `echo-row ${className}`, text);
    line.style.setProperty('--at', `${at}ms`);
    return line;
  };

  const fileAway = (found: readonly boolean[]) => {
    ticks.replaceChildren(...found.map((on) => el('i', on ? 'is-on' : '')));
    tally.classList.add('is-shown');
    setTimeout(() => tally.classList.remove('is-shown'), TALLY_MS);
  };

  const next = () => {
    const item = queue.shift();
    if (!item) {
      busy = false;
      onShow(false);
      return;
    }
    busy = true;
    onShow(true);
    const { echo, index, found } = item;
    const mark = row('echo-numeral', numeral(index), 0);
    node.replaceChildren(
      mark,
      row('echo-title', echo.title, TITLE_AT),
      ...echo.lines.map((line, i) => row('echo-line', line, FIRST_LINE_AT + i * LINE_GAP)),
    );
    node.classList.remove('is-leaving');
    sky.classList.add('is-shown');
    node.classList.add('is-shown');
    const hold = FIRST_LINE_AT + (echo.lines.length - 1) * LINE_GAP + READ_MS;
    setTimeout(() => {
      node.classList.add('is-leaving');
      sky.classList.remove('is-shown');
      setTimeout(() => {
        node.classList.remove('is-shown', 'is-leaving');
        node.replaceChildren();
        fileAway(found);
        setTimeout(next, 900);
      }, LEAVE_MS);
    }, hold);
  };

  return {
    show(echo: Echo, index: number, found: readonly boolean[]) {
      queue.push({ echo, index, found });
      if (!busy) next();
    },
  };
}
