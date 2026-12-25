import { type Gamepads, PAD } from '../input/gamepad';
import { actionOf, ACTIONS, type Action, defaultKeys, isFree, keyName, keyOf, PAUSE, rebind } from '../input/keys';
import { button, el } from './dom';
import { QUALITIES, type Settings, VOLUMES } from './settings';

export type Pane = 'settings' | 'controls';
const NAMES = { master: 'Master', ambience: 'Ambience', effects: 'Effects' } as const;

/** What a key did when it was put on an action, wherever that is not plain to see. */
function outcome(was: Settings['keys'], now: Settings['keys'], action: Action, slot: 0 | 1, code: string): string {
  const does = (id: Action) => `“${ACTIONS.find((a) => a.id === id)!.does}”`;
  const other = actionOf(was, code);
  if (now === was) return other ? `${keyName(code)} is the only key for ${does(other)}, so it stays there.` : `${does(action)} needs one key at least.`;
  if (!other || other === action) return '';
  const old = was[action][slot];
  return `${keyName(code)} moved here from ${does(other)}${old ? `, which now has ${keyName(old)}` : ''}.`;
}

/** What the menu asks of the journey. */
export interface Asks {
  resume(): void;
  map(): void;
  photo(): void;
  /** A setting was changed; `heard` when it was a volume being tried. */
  changed(what: keyof Settings): void;
}

/** The pause menu, which is also the settings and the controls, from the title and from any world. */
export class Menu {
  readonly node = el('section', 'menu');
  private readonly body = el('div', 'menu-pane');
  private readonly heading = el('h2');
  private readonly tabs: Record<Pane, HTMLButtonElement>;
  private readonly inWorld: HTMLButtonElement[];
  private readonly resume: HTMLButtonElement;
  private pane: Pane = 'settings';
  /** The key slot that waits for a key. */
  private waits: { action: Action; slot: 0 | 1 } | undefined;
  /** How to change a key, or what came of the last one tried. */
  private readonly note = el('p');

  constructor(private readonly settings: Settings, private readonly asks: Asks) {
    const { node, body, heading } = this;
    node.hidden = true;
    node.tabIndex = -1;
    node.setAttribute('role', 'dialog');
    node.setAttribute('aria-modal', 'true');
    node.setAttribute('aria-label', 'Pause and settings');
    this.note.setAttribute('role', 'status');
    this.resume = button('Resume', 'menu-item menu-resume', () => asks.resume());
    this.inWorld = [button('World map', 'menu-item', () => asks.map()), button('Photo mode', 'menu-item', () => asks.photo())];
    this.tabs = {
      settings: button('Settings', 'menu-item', () => this.open('settings')),
      controls: button('Controls', 'menu-item', () => this.open('controls')),
    };
    const side = el('nav', 'menu-side');
    side.append(heading, this.resume, ...this.inWorld, this.tabs.settings, this.tabs.controls);
    const sheet = el('div', 'menu-sheet');
    sheet.append(side, body);
    node.append(sheet);
    // A slot that waits takes the very next key, before anything else hears it.
    addEventListener('keydown', (e) => {
      if (!this.waits || node.hidden) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const { action, slot } = this.waits;
      const code = keyOf(e.code);
      const { keys } = this.settings;
      if (code === PAUSE) return this.bind(keys);
      const clears = code === 'Backspace';
      if (!clears && !isFree(code)) return this.tell('That key belongs to the browser. Try another.');
      const next = rebind(keys, action, slot, clears ? '' : code);
      this.bind(next, outcome(keys, next, action, slot, clears ? '' : code));
    }, true);
  }

  get shown(): boolean {
    return !this.node.hidden;
  }

  show(pane: Pane, title: boolean): void {
    this.heading.textContent = title ? 'Cyberworlds' : 'Paused';
    this.resume.textContent = title ? 'Back' : 'Resume';
    for (const item of this.inWorld) item.hidden = title;
    this.node.hidden = false;
    this.open(pane);
    (title ? this.tabs[pane] : this.resume).focus();
  }

  hide(): void {
    this.waits = undefined;
    this.node.hidden = true;
  }

  /** A pad goes up and down through what can be pressed, and left and right along a slider. */
  poll(pads: Gamepads): void {
    if (pads.went(PAD.b)) return this.waits ? this.bind(this.settings.keys) : this.asks.resume();
    const by = +pads.went(PAD.down) - +pads.went(PAD.up);
    const along = +pads.went(PAD.right) - +pads.went(PAD.left);
    const at = document.activeElement;
    if (pads.went(PAD.a)) return (at as HTMLElement | null)?.click();
    if (!by && !along) return;
    const all = [...this.node.querySelectorAll<HTMLElement>('button, input')].filter((n) => n.offsetParent);
    if (by) all[(all.indexOf(at as HTMLElement) + by + all.length) % all.length]!.focus();
    else if (along && at instanceof HTMLInputElement) {
      at.stepUp(along);
      at.dispatchEvent(new Event('input'));
    } else if (along) all[(all.indexOf(at as HTMLElement) + along + all.length) % all.length]!.focus();
  }

  /** Mute can change from outside while this is open. */
  refresh(): void {
    if (this.shown) this.open(this.pane);
  }

  private open(pane: Pane): void {
    this.waits = undefined;
    const kept = pane === this.pane ? this.body.scrollTop : 0;
    this.pane = pane;
    for (const id of ['settings', 'controls'] as const) this.tabs[id].setAttribute('aria-current', String(id === pane));
    this.body.replaceChildren(...(pane === 'settings' ? this.drawSettings() : this.drawControls()));
    this.body.scrollTop = kept;
    this.tell();
  }

  private bind(keys: Settings['keys'], came = ''): void {
    const { action, slot } = this.waits!;
    if (keys !== this.settings.keys) {
      this.settings.keys = keys;
      this.asks.changed('keys');
    }
    this.open('controls');
    this.tell(came);
    this.body.querySelector<HTMLButtonElement>(`[data-slot="${action}${slot}"]`)!.focus();
  }

  private tell(came = ''): void {
    this.note.textContent = came || 'Pick a slot and press a key. Esc cancels. Backspace clears a spare.';
    this.note.classList.toggle('is-told', !!came);
  }

  private drawSettings(): HTMLElement[] {
    const { settings, asks } = this;
    const sliders = VOLUMES.map((id) => {
      const row = el('label', 'row');
      const input = el('input');
      const value = el('output');
      Object.assign(input, { type: 'range', min: '0', max: '100', step: '5' });
      const draw = () => {
        value.textContent = input.value;
        input.style.setProperty('--at', input.value + '%');
      };
      input.value = String(Math.round(settings[id] * 100));
      draw();
      input.addEventListener('input', () => {
        settings[id] = Number(input.value) / 100;
        draw();
        asks.changed(id);
      });
      row.append(el('span', '', NAMES[id]), input, value);
      return row;
    });
    return [
      el('h3', '', 'Sound'), ...sliders,
      this.choice('Mute', ['Off', 'On'], settings.muted ? 'On' : 'Off', (v) => { settings.muted = v === 'On'; asks.changed('muted'); }),
      el('h3', '', 'Picture'),
      this.choice('Quality', QUALITIES, settings.quality, (v) => { settings.quality = v; asks.changed('quality'); }),
      ...(matchMedia('(pointer: coarse)').matches ? [] : [el('h3', '', 'Mouse'), this.choice('Look around', ['Drag', 'Free'], settings.freeLook ? 'Free' : 'Drag', (v) => { settings.freeLook = v === 'Free'; asks.changed('freeLook'); })]),
    ];
  }

  private choice<T extends string>(label: string, all: readonly T[], now: T, set: (value: T) => void): HTMLElement {
    const row = el('div', 'row');
    const group = el('div', 'choice');
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', label);
    const buttons = all.map((value) => {
      const b = button(value, '', () => {
        for (const other of buttons) other.setAttribute('aria-checked', String(other === b));
        set(value);
      });
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(value === now));
      return b;
    });
    group.append(...buttons);
    row.append(el('span', '', label), group);
    return row;
  }

  private drawControls(): HTMLElement[] {
    const { settings } = this;
    const table = el('div', 'keys-table');
    const head = el('div', 'keys-head');
    head.append(el('span', '', 'Action'), el('span', '', 'Key'), el('span', '', 'Or'), el('span', 'on-pad', 'Gamepad'), el('span', 'on-touch', 'Touch'));
    table.append(head);
    for (const { id, does, pad, touch } of ACTIONS) {
      const row = el('div', 'keys-row');
      const none = !settings.keys[id].some(Boolean);
      row.classList.toggle('is-unset', none);
      const slots = ([0, 1] as const).map((slot) => {
        const code = settings.keys[id][slot];
        const b = button(code ? keyName(code) : none && !slot ? 'Unset' : '+', code ? 'key' : 'key is-empty', () => {
          this.open('controls');
          this.waits = { action: id, slot };
          const again = this.body.querySelector<HTMLButtonElement>(`[data-slot="${id}${slot}"]`)!;
          again.textContent = 'Press a key';
          again.classList.add('is-waiting');
          again.focus();
        });
        b.dataset.slot = id + slot;
        b.setAttribute('aria-label', `${does}, ${code ? keyName(code) : 'no key'}. Press to change.`);
        return b;
      });
      row.append(el('span', '', does), ...slots, el('span', 'on-pad', pad), el('span', 'on-touch', touch));
      table.append(row);
    }
    const fixed = el('div', 'keys-row');
    fixed.append(el('span', '', 'Pause and settings'), el('span', 'key is-fixed', 'Esc'), el('span'), el('span', 'on-pad', 'Start'), el('span', 'on-touch', 'Pause button'));
    table.append(fixed);
    const foot = el('div', 'keys-foot');
    foot.append(
      this.note,
      button('Restore defaults', 'quiet', () => {
        settings.keys = defaultKeys();
        this.asks.changed('keys');
        this.open('controls');
        this.tell('Every key is back where it began.');
      }),
    );
    return [table, foot];
  }
}
