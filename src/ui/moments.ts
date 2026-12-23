import type { RealmId } from '../realms/types';
import type { Phase } from '../sim/game';
import type { UiActions, UiState } from './contract';
import { button, el, Flag, replay } from './dom';

/** Seconds into the epilogue before its card is offered, so the crossing and the awakened realm are watched first. */
const EPILOGUE_AFTER = 18;

/** What each realm says once it is awake, under its name. */
const LAST_LINES: Partial<Record<RealmId, string>> = {
  'glass-meridian': 'The sky can see itself again.',
};

/**
 * The realm's name as the camera settles behind the skiff. A first arrival gets the full title, drifting in
 * high over the sky. Continuing a journey only needs reminding where it is: a small name low in the corner.
 */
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
        node.classList.toggle('is-brief', state.resumed);
        replay(node, 'is-playing');
      } else if (phase !== 'playing') node.classList.remove('is-playing');
      before = phase;
    },
  };
}

/** After crossing: the realm is awake, the next horizon is named, and flying resumes when the pilot is ready. */
export function createEpilogue(root: HTMLElement, actions: UiActions) {
  const node = el('section', 'epilogue');
  node.setAttribute('aria-label', 'The realm is awake');
  const name = el('h2', 'epilogue-name');
  const last = el('p', 'epilogue-last');
  const next = el('p', 'epilogue-next');
  const leaving = new Flag(node, 'is-leaving');
  const sail = button('Fly on', 'act act-major', () => {
    // The card bows out before the controls return, so the hand-back reads as one gesture.
    leaving.set(true);
    setTimeout(() => actions.sailOn(), 700);
  });
  const atlas = button('Open the Atlas', 'act act-minor', () => actions.open('atlas'));
  const row = el('div', 'epilogue-actions');
  row.append(sail, atlas);
  node.append(name, el('p', 'epilogue-awake', 'is awake.'), last, el('i', 'epilogue-rule'), next, row);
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
        last.textContent = LAST_LINES[state.realm.id] ?? '';
        next.replaceChildren();
        if (after) next.append(el('span', 'epilogue-label', 'Next horizon'), el('span', 'epilogue-horizon', `${after.numeral} · ${after.name}`));
      }
      const here = state.phase === 'epilogue' && state.phaseTime > EPILOGUE_AFTER && state.panel === 'none';
      if (!here) leaving.set(false);
      return shown.set(here) && shown.value;
    },
    sail,
  };
}
