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

/** One line each, large enough to read at a glance under a thumb. */
const GLYPHS = {
  rise: '<path class="mark" d="M-9 -2L0 -12L9 -2"/>',
  sink: '<path class="mark" d="M-9 -11L0 -1L9 -11"/>',
  signal: '<circle class="dot" cy="-7" r="2.6"/><circle class="mark" cy="-7" r="8"/>',
};

const LIMB = `<circle class="limb" r="${STICK_RADIUS}"/>
  <circle class="limb faint" r="${STICK_RADIUS / 2}"/>
  <path class="scale" d="${ticks(STICK_RADIUS - 4, STICK_RADIUS, 10)}${ticks(STICK_RADIUS - 9, STICK_RADIUS, 90)}"/>
  <path class="mark" d="M-3.5 ${-STICK_RADIUS - 3}L0 ${-STICK_RADIUS - 9}L3.5 ${-STICK_RADIUS - 3}Z"/>`;
const KNOB = `<circle class="mark" r="13"/><path class="mark faint" d="M-19 0H-7M7 0H19M0 -19V-7M0 7V19"/><circle class="dot" r="1.7"/>`;

type Key = keyof typeof GLYPHS;

function instrument(key: Key, label: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.className = 'deck-key ' + key;
  button.type = 'button';
  button.tabIndex = -1;
  button.setAttribute('aria-label', label);
  button.innerHTML = `<svg viewBox="-34 -34 68 68" aria-hidden="true"><circle class="limb" r="31"/>${GLYPHS[key]}</svg><span>${label}</span>`;
  return button;
}

/** The on-screen instruments for touch: a thumb stick that appears where the thumb lands, and a key each to climb, to go low and to interact. */
export class TouchDeck implements Deck {
  readonly root = document.createElement('div');
  readonly stick: Axis2 = { x: 0, y: 0 };
  rise = false;
  sink = false;
  signal = false;
  private readonly pad = document.createElement('div');
  private readonly live = document.createElementNS(SVG, 'svg');
  private readonly knob = document.createElementNS(SVG, 'g');
  private readonly arm = document.createElementNS(SVG, 'line');
  private readonly thumb = new FloatingStick(STICK_RADIUS, 0.09, 0.25);

  constructor(heard: (key?: 'rise' | 'signal') => void) {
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
    this.steers(heard);
    this.root.append(this.pad, rest, this.live);
    for (const [key, label] of [['rise', 'Climb'], ['sink', 'Low'], ['signal', 'Interact']] as const) {
      const node = instrument(key, label);
      hold(node, (down) => {
        if (down) heard(key === 'sink' ? undefined : key);
        this[key] = down;
      });
      this.root.append(node);
    }
  }

  release() {
    this.thumb.end();
    this.stick.x = this.stick.y = 0;
    this.rise = this.sink = this.signal = false;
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
  const fingers = new Set<number>();
  button.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    fingers.add(e.pointerId);
    if (fingers.size === 1) set(true);
  });
  button.onlostpointercapture = (e) => {
    fingers.delete(e.pointerId);
    if (!fingers.size) set(false);
  };
  button.addEventListener('contextmenu', (e) => e.preventDefault());
}
