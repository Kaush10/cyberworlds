import { ACTIONS, type Action, keyName } from '../input/keys';
import type { Device } from '../input/shape';
import { answers, earIndex } from '../sim/world/signal';
import { el, Flag } from './dom';
import type { Play } from './play';
import type { Settings } from './settings';

const ICONS = {
  arrow: '<path d="M0 -9L6.5 7L0 3.5L-6.5 7Z"/>',
  map: '<path d="M-8 -5.5L-2.7 -8V5.5L-8 8ZM-2.7 -8L2.7 -5.5V8L-2.7 5.5M2.7 -5.5L8 -8V5.5L2.7 8"/>',
  sound: '<path d="M-8 -3H-4.5L0 -7V7L-4.5 3H-8Z"/><path class="on" d="M3.4 -3.6A5 5 0 0 1 3.4 3.6M6 -6.2A8.8 8.8 0 0 1 6 6.2"/><path class="off" d="M3.6 -3L9 3M9 -3L3.6 3"/>',
  pause: '<path d="M-3.5 -6.5V6.5M3.5 -6.5V6.5"/>',
};
export const icon = (name: keyof typeof ICONS): string => `<svg viewBox="-12 -12 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

/** A small round button that a press never leaves the keyboard on. */
function round(name: keyof typeof ICONS, label: string, press: () => void): HTMLButtonElement {
  const node = el('button', 'round');
  node.type = 'button';
  node.tabIndex = -1;
  node.innerHTML = icon(name);
  node.setAttribute('aria-label', label);
  node.title = label;
  node.addEventListener('pointerdown', (e) => e.preventDefault());
  node.addEventListener('click', press);
  return node;
}

/** What each device flies with, as the legend on screen says it. */
function legendOf(device: Device, { keys, freeLook }: Settings): (readonly [string, string])[] {
  const by = (id: Action): string => {
    const at = ACTIONS.find((a) => a.id === id)!;
    return device === 'keyboard' ? keys[id].filter(Boolean).slice(0, 1).map(keyName).join('') || 'unset' : at[device === 'gamepad' ? 'pad' : 'touch'];
  };
  const moves = device === 'keyboard' ? (['ahead', 'left', 'back', 'right'] as const).map(by).join(' ') : by('ahead');
  const looks = { keyboard: freeLook ? 'Mouse' : 'Drag mouse', gamepad: 'Right stick', touch: 'Drag' }[device];
  const rows: [string, string][] = [[moves, 'Fly and steer'], [by('rise'), 'Boost, climb'], [by('sink'), 'Skim low'], [by('signal'), 'Interact'], [looks, 'Look around']];
  if (device !== 'touch') rows.push([by('map'), 'World map'], [by('photo'), 'Photo mode'], [device === 'gamepad' ? 'Start' : 'Esc', 'Pause, settings']);
  return rows;
}

const far = (m: number): string => (m < 995 ? `${m < 50 ? Math.round(m) : Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

/** Over the world: the one next thing with an arrow to it, the controls, and the few buttons there are. */
export class Hud {
  readonly node = el('div', 'hud');
  private readonly goal = el('div', 'goal');
  private readonly arrow = el('span', 'goal-arrow');
  private readonly key = el('kbd', 'goal-key');
  private readonly label = el('b');
  private readonly away = el('i');
  private readonly bar = el('span', 'goal-bar');
  private readonly legend = el('dl', 'legend');
  private readonly pill = el('button', 'legend-pill');
  private readonly speaker: HTMLButtonElement;
  private readonly shown = new Flag(this.goal);
  private readonly near = new Flag(this.goal, 'is-near');
  private device: Device = 'keyboard';

  constructor(private readonly settings: Settings, press: { pause(): void; map(): void; mute(): void; legend(): void }) {
    const { node, goal, arrow, key, label, away, bar, legend, pill } = this;
    arrow.innerHTML = icon('arrow');
    const text = el('span', 'goal-text');
    text.append(label, away);
    goal.setAttribute('role', 'status');
    goal.append(arrow, key, text, bar);
    pill.type = 'button';
    pill.tabIndex = -1;
    pill.addEventListener('pointerdown', (e) => e.preventDefault());
    pill.addEventListener('click', press.legend);
    this.speaker = round('sound', 'Mute', press.mute);
    const tools = el('div', 'tools');
    tools.append(round('map', 'World map', press.map), this.speaker, round('pause', 'Pause', press.pause));
    const corner = el('div', 'corner');
    corner.append(legend, pill);
    node.append(goal, tools, corner);
    this.refresh();
  }

  /** Writes anew all that hangs on the settings or on what is in the player's hands. */
  refresh(device = this.device): void {
    this.device = device;
    const { settings, legend, pill, speaker, key } = this;
    legend.replaceChildren(...legendOf(device, settings).flatMap(([keys, does]) => {
      const dt = el('dt');
      dt.append(...(device === 'keyboard' && keys.length < 8 ? keys.split(' ') : [keys]).map((k) => el('kbd', '', k)));
      return [dt, el('dd', '', does)];
    }));
    legend.hidden = !settings.legend;
    const toggle = { keyboard: keyName(settings.keys.legend[0] || settings.keys.legend[1]) || '?', gamepad: 'Y', touch: '?' }[device];
    pill.replaceChildren(el('kbd', '', toggle), settings.legend ? 'Hide' : 'Controls');
    pill.setAttribute('aria-expanded', String(settings.legend));
    speaker.classList.toggle('is-off', settings.muted);
    speaker.setAttribute('aria-pressed', String(settings.muted));
    key.textContent = { keyboard: keyName(settings.keys.signal[0] || settings.keys.signal[1]), gamepad: 'X', touch: 'Tap' }[device];
  }

  /** Once a drawn frame, with the camera it was drawn from. */
  step({ realm, camera }: Play, device: Device): void {
    if (device !== this.device) this.refresh(device);
    const { state, world: { plan } } = realm;
    const { goal, voyager } = state;
    this.shown.set(!!goal && (!state.shot || voyager.mode === 'adrift'));
    if (!goal) return;
    const write = (node: HTMLElement, text: string) => { if (node.textContent !== text) node.textContent = text; };
    write(this.label, goal.label);
    const [x, y, z] = [goal.at.x - voyager.at.x, goal.at.y - voyager.at.y, goal.at.z - voyager.at.z];
    const metres = Math.hypot(x, y, z);
    const climb = Math.atan2(y, Math.hypot(x, z));
    write(this.away, far(metres) + (metres < 60 ? '' : climb > 0.6 ? ', above' : climb < -0.6 ? ', below' : ''));
    // Compass bearing in the horizontal plane. Looking up or down must not turn the arrow.
    const back = camera.matrixWorld.elements;
    this.arrow.style.transform = `rotate(${Math.atan2(x * back[10] - z * back[8], -x * back[8] - z * back[10]).toFixed(3)}rad)`;
    const works = goal.ear !== undefined && voyager.signal.ear === goal.ear;
    this.near.set(!works && !!answers(plan, state));
    const takes = works ? earIndex(plan).get(goal.ear!)!.latchSeconds : undefined;
    this.bar.style.transform = `scaleX(${takes ? Math.min(1, state.ears.get(goal.ear!)!.held / takes).toFixed(3) : 0})`;
  }
}
