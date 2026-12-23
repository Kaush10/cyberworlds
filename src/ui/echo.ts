import type { Echo } from '../realms/types';
import { el, reducedMotion } from './dom';

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'] as const;
export const numeral = (i: number): string => NUMERALS[i] ?? String(i + 1);

/** Milliseconds: the title is cut first, then each line, then the eye is given time to read. */
const TITLE_MS = 1300;
const LINE_MS = 1700;
const LINE_GAP = 1500;
const READ_MS = 6500;
const FOLD_MS = 1100;
const TALLY_MS = 3600;

/**
 * An echo is lit like an inscription being cut in light, held long enough to read,
 * then folded away into the Codex, whose tally shows briefly where it went.
 * `onShow` hears true while an inscription is up, so the rest of the screen can quieten.
 */
export function createEcho(root: HTMLElement, onShow: (on: boolean) => void) {
  const node = el('div', 'echo');
  node.setAttribute('role', 'status');
  node.setAttribute('aria-live', 'polite');
  const mark = el('div', 'echo-numeral');
  const title = el('h2', 'echo-title');
  const lines = el('div', 'echo-lines');
  node.append(mark, title, lines);

  const tally = el('div', 'codex-tally');
  tally.setAttribute('aria-hidden', 'true');
  const ticks = el('span', 'tally-ticks');
  tally.append(ticks, el('span', 'tally-name', 'Codex'));
  root.append(node, tally);

  const queue: { echo: Echo; index: number; found: readonly boolean[] }[] = [];
  let busy = false;

  const inscribe = (text: string, delay: number, cls: string) => {
    const row = el('div', `inscribe ${cls}`);
    row.style.setProperty('--delay', `${delay}ms`);
    row.append(el('span', 'inscribe-text', text));
    return row;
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
    mark.textContent = numeral(index);
    title.replaceChildren(inscribe(echo.title, 0, 'echo-heading'));
    lines.replaceChildren(...echo.lines.map((line, i) => inscribe(line, TITLE_MS + i * LINE_GAP, 'echo-line')));
    node.style.setProperty('--cut', `${LINE_MS}ms`);
    node.classList.remove('is-folding');
    node.getAnimations().forEach((a) => a.cancel());
    node.classList.add('is-shown');
    const hold = TITLE_MS + echo.lines.length * LINE_GAP + READ_MS;
    setTimeout(() => {
      const from = node.getBoundingClientRect();
      const to = tally.getBoundingClientRect();
      const still = reducedMotion();
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      const fold = node.animate(
        still
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [
              { opacity: 1, transform: 'none', filter: 'blur(0)' },
              { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(0.08, 0.04)`, filter: 'blur(2px)' },
            ],
        { duration: FOLD_MS, easing: 'cubic-bezier(0.55, 0, 0.75, 0.2)', fill: 'forwards' },
      );
      fold.onfinish = () => {
        node.classList.remove('is-shown');
        fold.cancel();
        fileAway(found);
        setTimeout(next, 600);
      };
    }, hold);
  };

  return {
    show(echo: Echo, index: number, found: readonly boolean[]) {
      queue.push({ echo, index, found });
      if (!busy) next();
    },
  };
}
