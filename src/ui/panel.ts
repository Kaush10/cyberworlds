import { BUTTONS, KEYS } from '../input/bindings';
import { button, el } from './dom';
import { keyCap, padCap } from './keymap';

export interface Panel {
  node: HTMLElement;
  /** Fills the panel from the state at the moment it opens. The world is frozen while it is open. */
  open(): void;
}

/** A way back that names its key on a keyboard and its button on a pad, and nothing under a finger. */
export function closeButton(label: string, onClose: () => void, className = ''): HTMLButtonElement {
  const close = button(label, `act act-minor ${className}`, onClose);
  const key = keyCap(KEYS.menu);
  const pad = padCap(BUTTONS.back);
  key.classList.add('for-keys');
  pad.classList.add('for-pad');
  close.append(key, pad);
  return close;
}

/**
 * Lets a column scroll when the screen is too small for it, and says so: the edge with more beyond it
 * fades softly instead of cutting a line in half.
 */
export function scrolling(node: HTMLElement): () => void {
  node.classList.add('scroller');
  const mark = () => {
    const more = node.scrollHeight - node.clientHeight;
    node.classList.toggle('more-above', node.scrollTop > 2);
    node.classList.toggle('more-below', more - node.scrollTop > 2);
  };
  node.addEventListener('scroll', mark, { passive: true });
  new ResizeObserver(mark).observe(node);
  new MutationObserver(mark).observe(node, { childList: true, subtree: true });
  return mark;
}

/** The shared frame of every panel: a labelled dialog with a scrolling body and a way back. */
export function panelShell(name: string, label: string, onClose: () => void): { node: HTMLElement; body: HTMLElement; refit: () => void } {
  const node = el('section', `panel panel-${name}`);
  node.setAttribute('role', 'dialog');
  node.setAttribute('aria-label', label);
  node.tabIndex = -1;
  const body = el('div', 'panel-body');
  const refit = scrolling(body);
  node.append(body, closeButton('Close', onClose, 'panel-close'));
  return { node, body, refit };
}
