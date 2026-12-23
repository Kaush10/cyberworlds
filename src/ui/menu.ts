import { QUALITIES, type Quality } from '../sim/save';
import type { UiActions, UiState } from './contract';
import { button, el } from './dom';
import { drawKeymap } from './keymap';
import type { Panel } from './panel';
import { panelShell } from './panel';

const QUALITY_NAMES: Record<Quality, string> = { auto: 'Auto', high: 'High', medium: 'Medium', low: 'Low' };

/** Resume, the other panels, the two settings, a guarded way to start over, and the key map. */
export function createMenu(actions: UiActions, read: () => UiState, restart: () => void): Panel {
  const { node, body } = panelShell('menu', 'Menu', () => actions.open('none'));

  const resume = button('Resume', 'act act-major', () => actions.open('none'));
  const go = el('nav', 'menu-go');
  const photo = button('Photo', 'act', () => actions.open('photo'));
  go.append(resume, button('Atlas', 'act', () => actions.open('atlas')), button('Codex', 'act', () => actions.open('codex')), photo);

  const quality = el('fieldset', 'menu-field menu-quality');
  quality.append(el('legend', '', 'Quality'));
  const choices = QUALITIES.map((q) => {
    const label = el('label', 'choice');
    const input = el('input');
    input.type = 'radio';
    input.name = 'quality';
    input.value = q;
    input.addEventListener('change', () => actions.setQuality(q));
    label.append(input, el('span', '', QUALITY_NAMES[q]));
    quality.append(label);
    return input;
  });

  const volume = el('label', 'menu-field menu-volume');
  const slider = el('input', 'dial');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '1';
  slider.step = '0.05';
  const readout = el('output', 'dial-readout');
  slider.addEventListener('input', () => {
    actions.setVolume(Number(slider.value));
    paint();
  });
  const paint = () => {
    readout.textContent = slider.value === '0' ? 'Silent' : `${Math.round(Number(slider.value) * 100)}`;
    slider.style.setProperty('--fill', `${Number(slider.value) * 100}%`);
  };
  volume.append(el('span', 'menu-label', 'Volume'), slider, readout);

  const anew = el('div', 'menu-anew');
  const ask = button('Begin again', 'act act-minor', () => anew.classList.add('is-asking'));
  const question = el('p', 'anew-question', 'The relays will sleep and the echoes fall silent.');
  const yes = button('Begin again', 'act act-warn', restart);
  const no = button('Keep sailing', 'act act-minor', () => {
    anew.classList.remove('is-asking');
    ask.focus();
  });
  anew.append(ask, question, yes, no);

  const settings = el('div', 'menu-settings');
  settings.append(quality, volume, anew);
  const map = el('div', 'menu-map');
  map.append(drawKeymap());
  const columns = el('div', 'menu-columns');
  const left = el('div', 'menu-left');
  left.append(go, settings);
  columns.append(left, map);
  body.append(columns);

  return {
    node,
    open() {
      const state = read();
      const atTitle = state.phase === 'title';
      resume.textContent = atTitle ? 'Back' : 'Resume';
      photo.hidden = atTitle;
      anew.hidden = atTitle && !state.resumed;
      anew.classList.remove('is-asking');
      choices.forEach((input) => (input.checked = input.value === state.settings.quality));
      slider.value = String(state.settings.volume);
      paint();
    },
  };
}
