import type { Phase } from '../sim/game';
import type { UiActions, UiState } from './contract';
import { button, el, Flag, replay } from './dom';

/** Seconds into the epilogue before its card is offered, so the crossing is watched first. */
const EPILOGUE_AFTER = 18;

/** The realm's numeral, name and line drift in once the camera has settled behind the skiff, then go. */
export function createArrival(root: HTMLElement) {
  const node = el('div', 'arrival');
  node.setAttribute('role', 'status');
  const numeral = el('span', 'arrival-numeral');
  const name = el('h2', 'arrival-name');
  const line = el('p', 'arrival-line');
  node.append(numeral, el('i', 'arrival-rule'), name, line);
  root.append(node);
  node.addEventListener('animationend', (e) => e.target === node && node.classList.remove('is-playing'));

  let before: Phase | null = null;
  return {
    get playing() {
      return node.classList.contains('is-playing');
    },
    update(state: UiState) {
      const phase = state.phase;
      if (phase === before) return;
      if (before === 'departing' && phase === 'playing') {
        numeral.textContent = state.realm.numeral;
        name.textContent = state.realm.name;
        line.textContent = state.realm.line;
        replay(node, 'is-playing');
      } else if (phase !== 'playing') node.classList.remove('is-playing');
      before = phase;
    },
  };
}

/** After crossing: the realm is awake, the next horizon is named. */
export function createEpilogue(root: HTMLElement, actions: UiActions) {
  const node = el('section', 'epilogue');
  node.setAttribute('aria-label', 'The realm is awake');
  const name = el('h2', 'epilogue-name');
  const next = el('p', 'epilogue-next');
  const sail = button('Sail on', 'act act-major', () => actions.sailOn());
  const atlas = button('Open the Atlas', 'act act-minor', () => actions.open('atlas'));
  const row = el('div', 'epilogue-actions');
  row.append(sail, atlas);
  node.append(name, el('p', 'epilogue-awake', 'is awake.'), el('i', 'epilogue-rule'), next, row);
  root.append(node);

  const shown = new Flag(node);
  let realm = '';
  return {
    /** True on the frame the card appears, so the caller can hand it focus. */
    update(state: UiState): boolean {
      if (state.realm.id !== realm) {
        realm = state.realm.id;
        const at = state.realms.findIndex((r) => r.id === realm);
        const after = state.realms[at + 1];
        name.textContent = state.realm.name;
        next.replaceChildren();
        if (after) next.append(el('span', 'epilogue-label', 'Next horizon'), el('span', 'epilogue-horizon', `${after.numeral} · ${after.name}`));
      }
      return shown.set(state.phase === 'epilogue' && state.phaseTime > EPILOGUE_AFTER && state.panel === 'none') && shown.value;
    },
    sail,
  };
}
