import type { Command } from './contract';
import type { Axis2, Device, FloatingStick } from './shape';
import './touch.css';

/** Radius of the thumb stick's limb, in CSS pixels. Also the stick's full deflection. */
export const STICK_RADIUS = 54;

const SVG = 'http://www.w3.org/2000/svg';

/** Radial tick marks between two radii, every `step` degrees from `from` to `to`. */
function ticks(inner: number, outer: number, step: number, from = 0, to = 360): string {
  let d = '';
  for (let a = from; a < to + 0.01; a += step) {
    const r = (a * Math.PI) / 180;
    const s = Math.sin(r);
    const c = -Math.cos(r);
    d += `M${(s * inner).toFixed(2)} ${(c * inner).toFixed(2)}L${(s * outer).toFixed(2)} ${(c * outer).toFixed(2)}`;
  }
  return d;
}

const arc = (r: number, from: number, to: number): string => {
  const p = (a: number) => `${(Math.sin((a * Math.PI) / 180) * r).toFixed(2)} ${(-Math.cos((a * Math.PI) / 180) * r).toFixed(2)}`;
  return `M${p(from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${p(to)}`;
};

/** Engraved instruments: a limb with a graduated scale and a glyph in the hub. */
const GLYPHS = {
  // A sun clearing the horizon, the graduations on the upper quadrant.
  rise: `<circle class="halo" r="29"/><circle class="limb" r="29"/><path class="scale" d="${ticks(25.5, 29, 10, -70, 70)}${ticks(22.5, 29, 70, -70, 70)}"/>
    <path class="mark" d="M-12 6H12M-6.5 6A6.5 6.5 0 0 1 6.5 6M-4.5 -6.5L0 -11L4.5 -6.5"/>`,
  // The same sun setting, scale on the lower quadrant.
  dive: `<circle class="limb" r="29"/><path class="scale" d="${ticks(25.5, 29, 10, 110, 250)}${ticks(22.5, 29, 70, 110, 250)}"/>
    <path class="mark" d="M-12 -6H12M-6.5 -6A6.5 6.5 0 0 0 6.5 -6M-4.5 6.5L0 11L4.5 6.5"/>`,
  // A rete of resonance rings round a lit centre.
  pulse: `<circle class="halo" r="33"/><circle class="limb" r="33"/><path class="scale" d="${ticks(30, 33, 15)}${ticks(27, 33, 90)}"/>
    <circle class="mark" r="6.5"/><circle class="dot" r="1.7"/>
    <path class="mark" d="${arc(12.5, 40, 140)}${arc(12.5, 220, 320)}"/>
    <path class="mark faint" d="${arc(18.5, 55, 125)}${arc(18.5, 235, 305)}"/>`,
  menu: `<circle class="limb" r="17"/><path class="scale" d="${ticks(14.5, 17, 90)}"/><path class="mark" d="M-3.5 -6V6M3.5 -6V6"/>`,
};

const LIMB = `<circle class="limb" r="${STICK_RADIUS}"/>
  <circle class="limb faint" r="${STICK_RADIUS / 2}"/>
  <path class="scale" d="${ticks(STICK_RADIUS - 4, STICK_RADIUS, 10)}${ticks(STICK_RADIUS - 9, STICK_RADIUS, 90)}"/>
  <path class="mark" d="M-3.5 ${-STICK_RADIUS - 3}L0 ${-STICK_RADIUS - 9}L3.5 ${-STICK_RADIUS - 3}Z"/>`;
const KNOB = `<circle class="mark" r="13"/><path class="mark faint" d="M-19 0H-7M7 0H19M0 -19V-7M0 7V19"/><circle class="dot" r="1.7"/>`;

function instrument(className: string, label: string, body: string, view: number): HTMLButtonElement {
  const button = document.createElement('button');
  button.className = className;
  button.type = 'button';
  button.tabIndex = -1;
  button.setAttribute('aria-label', label);
  button.innerHTML = `<svg viewBox="${-view} ${-view} ${view * 2} ${view * 2}" aria-hidden="true">${body}</svg>`;
  return button;
}

/** A hold control that stays pressed for as long as any finger that started on it is down. */
function hold(button: HTMLButtonElement, heard: () => void, onPress?: () => void): { readonly down: boolean; release(): void } {
  const fingers = new Set<number>();
  const sync = () => button.toggleAttribute('data-on', fingers.size > 0);
  button.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    fingers.add(e.pointerId);
    heard();
    onPress?.();
    sync();
  });
  const lift = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    sync();
  };
  button.addEventListener('pointerup', lift);
  button.addEventListener('pointercancel', lift);
  button.addEventListener('lostpointercapture', lift);
  button.addEventListener('contextmenu', (e) => e.preventDefault());
  return {
    get down() {
      return fingers.size > 0;
    },
    release() {
      fingers.clear();
      sync();
    },
  };
}

export type DeckShow = 'none' | 'flight' | 'menu';

/** Which instruments are asking for a thumb: rise until the pilot has first left the water, pulse whenever one would be answered. */
export interface DeckCue {
  rise: boolean;
  pulse: boolean;
}

/** The on-screen instruments for touch: a floating thumb stick, rise, dive and pulse, and a menu glyph. */
export class TouchDeck {
  readonly root = document.createElement('div');
  private readonly rest = document.createElementNS(SVG, 'svg');
  private readonly live = document.createElementNS(SVG, 'svg');
  private readonly knob = document.createElementNS(SVG, 'g');
  private readonly arm = document.createElementNS(SVG, 'line');
  private readonly rise;
  private readonly dive;
  private readonly pulse;
  private readonly keys: Record<keyof DeckCue, HTMLButtonElement>;

  constructor(command: (c: Command) => void, heard: (device: Device, deliberate: boolean) => void) {
    const touched = () => heard('touch', true);
    this.root.className = 'deck';
    this.root.dataset.show = 'none';
    const box = STICK_RADIUS + 22;
    for (const svg of [this.rest, this.live]) {
      svg.setAttribute('viewBox', `${-box} ${-box} ${box * 2} ${box * 2}`);
      svg.setAttribute('aria-hidden', 'true');
    }
    this.rest.classList.add('deck-stick', 'rest');
    this.rest.innerHTML = LIMB + KNOB;
    this.live.classList.add('deck-stick', 'live');
    this.live.innerHTML = LIMB;
    this.arm.classList.add('arm');
    this.knob.innerHTML = KNOB;
    this.live.append(this.arm, this.knob);

    const rise = instrument('deck-key rise', 'Rise', GLYPHS.rise, 32);
    const dive = instrument('deck-key dive', 'Dive', GLYPHS.dive, 32);
    const pulse = instrument('deck-key pulse', 'Pulse', GLYPHS.pulse, 36);
    const menu = instrument('deck-menu', 'Menu', GLYPHS.menu, 20);
    this.rise = hold(rise, touched);
    this.dive = hold(dive, touched);
    this.pulse = hold(pulse, touched, () => command('pulse'));
    hold(menu, touched, () => command('menu'));
    this.keys = { rise, pulse };
    this.root.append(this.rest, this.live, rise, dive, pulse, menu);
    document.body.append(this.root);
  }

  get rising(): number {
    return this.rise.down ? 1 : 0;
  }

  get diving(): number {
    return this.dive.down ? 1 : 0;
  }

  show(what: DeckShow): void {
    if (this.root.dataset.show === what) return;
    this.root.dataset.show = what;
    if (what !== 'flight') this.release();
  }

  /** An instrument that is asking breathes a gold ring, the way the pulse key does on a keyboard. */
  cue(cue: DeckCue): void {
    for (const key of ['rise', 'pulse'] as const) {
      if (this.keys[key].hasAttribute('data-cue') !== cue[key]) this.keys[key].toggleAttribute('data-cue', cue[key]);
    }
  }

  /** Draws the floating stick where the thumb holds it, or puts it back at rest. */
  drawStick(stick: FloatingStick): void {
    this.root.toggleAttribute('data-steering', stick.active);
    if (!stick.active) return;
    const box = STICK_RADIUS + 22;
    this.live.style.transform = `translate3d(${stick.origin.x - box}px, ${stick.origin.y - box}px, 0)`;
    place(this.knob, this.arm, stick.knob, stick.origin);
  }

  release(): void {
    this.rise.release();
    this.dive.release();
    this.pulse.release();
  }

  dispose(): void {
    this.root.remove();
  }
}

function place(knob: SVGGElement, arm: SVGLineElement, at: Axis2, origin: Axis2): void {
  const x = (at.x - origin.x).toFixed(1);
  const y = (at.y - origin.y).toFixed(1);
  knob.setAttribute('transform', `translate(${x} ${y})`);
  arm.setAttribute('x2', x);
  arm.setAttribute('y2', y);
}
