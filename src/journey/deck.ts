import { type Axis2, cruiseThrottle, FloatingStick } from '../input/shape';
import './deck.css';
import type { Deck } from './hands';

/** Radius of the thumb stick's limb, in CSS pixels. Also the stick's full deflection. */
const STICK_RADIUS = 46;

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
  leap: `<circle class="limb" r="29"/><path class="scale" d="${ticks(25.5, 29, 10, -70, 70)}${ticks(22.5, 29, 70, -70, 70)}"/>
    <path class="mark" d="M-12 6H12M-6.5 6A6.5 6.5 0 0 1 6.5 6M-4.5 -6.5L0 -11L4.5 -6.5"/>`,
  // A rete of resonance rings round a lit centre.
  speak: `<circle class="limb" r="33"/><path class="scale" d="${ticks(30, 33, 15)}${ticks(27, 33, 90)}"/>
    <circle class="mark" r="6.5"/><circle class="dot" r="1.7"/>
    <path class="mark" d="${arc(12.5, 40, 140)}${arc(12.5, 220, 320)}"/>
    <path class="mark faint" d="${arc(18.5, 55, 125)}${arc(18.5, 235, 305)}"/>`,
  atlas: `<circle class="limb" r="17"/><path class="scale" d="${ticks(14.5, 17, 90)}"/><path class="mark" d="M-3.5 -6V6M3.5 -6V6"/>`,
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

/** The on-screen instruments for touch: a thumb stick that appears where the thumb lands, leap, speak, and the way to the atlas. */
export class TouchDeck implements Deck {
  readonly root = document.createElement('div');
  readonly stick: Axis2 = { x: 0, y: 0 };
  leap = false;
  speak = false;
  private readonly pad = document.createElement('div');
  private readonly live = document.createElementNS(SVG, 'svg');
  private readonly knob = document.createElementNS(SVG, 'g');
  private readonly arm = document.createElementNS(SVG, 'line');
  private readonly thumb = new FloatingStick(STICK_RADIUS, 0.09, 0.25);

  constructor(atlas: () => void, heard: (key?: 'leap' | 'pulse') => void) {
    const box = STICK_RADIUS + 22;
    const rest = document.createElementNS(SVG, 'svg');
    for (const svg of [rest, this.live]) {
      svg.setAttribute('viewBox', `${-box} ${-box} ${box * 2} ${box * 2}`);
      svg.setAttribute('aria-hidden', 'true');
    }
    this.root.className = 'deck';
    this.pad.className = 'deck-pad';
    rest.classList.add('deck-stick', 'rest');
    rest.innerHTML = LIMB + KNOB;
    this.live.classList.add('deck-stick', 'live');
    this.live.innerHTML = LIMB;
    this.arm.classList.add('arm');
    this.knob.innerHTML = KNOB;
    this.live.append(this.arm, this.knob);
    const leap = instrument('deck-key leap', 'Leap', GLYPHS.leap, 32);
    const speak = instrument('deck-key speak', 'Pulse', GLYPHS.speak, 36);
    const menu = instrument('deck-menu', 'Atlas', GLYPHS.atlas, 20);
    hold(leap, (down) => { if (down) heard('leap'); this.leap = down; });
    hold(speak, (down) => { if (down) heard('pulse'); this.speak = down; });
    menu.addEventListener('click', atlas);
    this.steers(heard);
    this.root.append(this.pad, rest, this.live, leap, speak, menu);
  }

  release() {
    this.thumb.end();
    this.stick.x = this.stick.y = 0;
    this.leap = this.speak = false;
    this.root.removeAttribute('data-steering');
    this.root.querySelectorAll('[data-on]').forEach((node) => node.removeAttribute('data-on'));
  }

  private steers(heard: () => void): void {
    const { pad, thumb, stick } = this;
    const read = () => {
      stick.x = thumb.value.x;
      stick.y = thumb.active ? cruiseThrottle(thumb.value.y) : 0;
      this.root.toggleAttribute('data-steering', thumb.active);
      if (thumb.active) this.drawStick();
    };
    pad.addEventListener('pointerdown', (e) => {
      if (thumb.active) return;
      heard();
      pad.setPointerCapture(e.pointerId);
      thumb.start(e.clientX, e.clientY);
      read();
    });
    pad.onpointermove = (e) => {
      if (!pad.hasPointerCapture(e.pointerId)) return;
      thumb.move(e.clientX, e.clientY);
      read();
    };
    pad.onlostpointercapture = () => { thumb.end(); read(); };
  }

  /** Draws the stick where the thumb holds it. */
  private drawStick(): void {
    const { origin, knob } = this.thumb;
    const box = STICK_RADIUS + 22;
    const x = (knob.x - origin.x).toFixed(1);
    const y = (knob.y - origin.y).toFixed(1);
    this.live.style.transform = `translate3d(${origin.x - box}px, ${origin.y - box}px, 0)`;
    this.knob.setAttribute('transform', `translate(${x} ${y})`);
    this.arm.setAttribute('x2', x);
    this.arm.setAttribute('y2', y);
  }
}

/** Pressed for as long as a finger that began on it is down. */
function hold(button: HTMLButtonElement, now: (down: boolean) => void): void {
  const set = (down: boolean) => {
    button.toggleAttribute('data-on', down);
    now(down);
  };
  button.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    set(true);
  });
  button.onlostpointercapture = () => set(false);
  button.addEventListener('contextmenu', (e) => e.preventDefault());
}
