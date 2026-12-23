import type { UiActions, UiState } from './contract';
import { button, el, Flag } from './dom';
import { drawWordmark } from './wordmark';

const CONFIRM_MS = 4000;

/** The colophon in the lower left while the world turns behind it. */
export function createTitle(root: HTMLElement, actions: UiActions, restart: () => void) {
  const node = el('section', 'title');
  node.setAttribute('aria-label', 'Cyberworlds');
  const mark = drawWordmark('title-mark');
  const line = el('p', 'title-line', 'Seven drowned worlds remember how to wake.');
  const begin = button('Begin Journey', 'act act-major', () => actions.begin());
  const anew = button('Begin again', 'act act-minor title-anew', () => {
    if (anew.classList.contains('is-asking')) return restart();
    anew.classList.add('is-asking');
    anew.textContent = 'Erase the journey? Press again';
    setTimeout(settle, CONFIRM_MS);
  });
  const settle = () => {
    anew.classList.remove('is-asking');
    anew.textContent = 'Begin again';
  };
  const minor = el('div', 'title-minor');
  minor.append(button('Atlas', 'act act-minor', () => actions.open('atlas')), button('Settings', 'act act-minor', () => actions.open('menu')), anew);
  node.append(mark.node, line, begin, minor);
  root.append(node);

  const shown = new Flag(node);
  const leaving = new Flag(node, 'is-leaving');
  const resumed = new Flag(node, 'is-resumed');
  /** Held back until the world is ready behind it. */
  let ready = false;

  return {
    mark: mark.node,
    /** The loader is handing over: everything but the wordmark may appear. */
    arrive() {
      ready = true;
    },
    /** A new world is being raised behind a veil. */
    conceal() {
      ready = false;
      node.classList.remove('is-revealed');
    },
    /** The handed-over wordmark has landed. */
    reveal() {
      ready = true;
      node.classList.add('is-revealed');
    },
    update(state: UiState) {
      const here = state.phase === 'title' && state.panel === 'none';
      shown.set(ready && here);
      leaving.set(state.phase !== 'title');
      if (resumed.set(state.resumed)) {
        begin.textContent = state.resumed ? 'Continue Journey' : 'Begin Journey';
        anew.hidden = !state.resumed;
        settle();
      }
    },
  };
}
