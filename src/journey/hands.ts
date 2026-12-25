import { Gamepads, PAD } from '../input/gamepad';
import { type Action, actionOf, keyOf, PAUSE } from '../input/keys';
import type { Device } from '../input/shape';
import type { Glance } from '../sim/follow';
import { clamp } from '../sim/math';
import type { Hands } from '../sim/world/voyager';
import type { Settings } from './settings';

/** Radians of turn for a pixel of a drag, of the free mouse and of a finger, and a second of the right stick at its end. */
const DRAG = 0.0042;
const FREE = 0.0022;
const FINGER = 0.0052;
const STICK = { yaw: 2.6, pitch: 1.6 };

/** What the player asks for that is no movement. */
export type Ask = 'pause' | 'map' | 'photo' | 'legend' | 'mute';
const FLIGHT = [PAD.a, PAD.b, PAD.x, PAD.rt, PAD.lt];
const ASKS: readonly Action[] = ['map', 'photo', 'legend', 'mute'];

/** What a touch deck gives: a stick, and three keys held down. */
export interface Deck {
  readonly stick: { x: number; y: number };
  readonly rise: boolean;
  readonly sink: boolean;
  readonly signal: boolean;
  release(): void;
}

/**
 * Keyboard and mouse, gamepad and touch as one pair of hands. `asks` hears what is no movement, `woke` every deliberate
 * press, which is what a browser wants before it lets anything sound.
 */
export class PlayerHands {
  /** Off, the hands ask for nothing: something lies over the world. What is held down stays held for when they are on again. */
  on = true;
  deck: Deck | undefined;
  /** What the hands touched last. */
  device: Device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
  /** A tap that began and ended between two steps still counts. */
  private tapped = { rise: false, signal: false };
  private readonly held = new Set<string>();
  private readonly used = new Set<number>();
  readonly pads = new Gamepads((device, deliberate) => deliberate && this.heard(device));
  private readonly turned = { yaw: 0, pitch: 0 };
  /** Each pointer that drags the view, and where it last was. */
  private readonly drags = new Map<number, { x: number; y: number }>();

  constructor(private readonly surface: HTMLElement, private readonly settings: Settings, private readonly asks: (what: Ask) => void, private readonly woke: () => void) {
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const code = keyOf(e.code);
      // A key that works what has the focus, in a menu or on the title, belongs to it.
      if ((code === 'Space' || code === 'Enter') && (e.target as Element).closest?.('button, input')) return;
      const action = actionOf(settings.keys, code);
      // Over the world every bound key is the game's; in a menu, only those that leave it.
      if (this.on && (action || code === PAUSE)) e.preventDefault();
      if (e.repeat) return;
      if (code === PAUSE) return asks('pause');
      if (!action) return;
      if (ASKS.includes(action)) {
        if (this.on || code !== 'Tab') asks(action as Ask);
        return;
      }
      this.heard('keyboard');
      if (!this.on) return;
      this.held.add(e.code);
      if (action === 'rise' || action === 'signal') this.tapped[action] = true;
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.release());

    surface.addEventListener('pointerdown', (e) => {
      this.heard(e.pointerType === 'touch' ? 'touch' : 'keyboard');
      if (e.pointerType !== 'touch' && settings.freeLook) return void Promise.resolve(surface.requestPointerLock?.()).catch(() => undefined);
      surface.setPointerCapture(e.pointerId);
      this.drags.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    surface.addEventListener('lostpointercapture', (e) => this.drags.delete(e.pointerId));
    surface.addEventListener('pointermove', (e) => {
      if (document.pointerLockElement === surface) return this.look(e.movementX * FREE, e.movementY * FREE);
      const drag = this.drags.get(e.pointerId);
      if (!drag) return;
      const rate = e.pointerType === 'touch' ? FINGER : DRAG;
      this.look((e.clientX - drag.x) * rate, (e.clientY - drag.y) * rate);
      drag.x = e.clientX;
      drag.y = e.clientY;
    });
    // The browser takes the mouse back on Escape and tells the page nothing else.
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && this.on) asks('pause');
    });
  }

  private look(right: number, down: number): void {
    if (!this.on) return;
    this.turned.yaw -= right;
    this.turned.pitch -= down;
  }

  private heard(device: Device): void {
    this.device = device;
    this.woke();
  }

  /** From the touch deck: a press of one of its keys, or of its stick. */
  tap(key?: 'rise' | 'signal'): void {
    if (key) this.tapped[key] = true;
    this.heard('touch');
  }

  /** Gives the world up to a menu: the mouse is let go, and no half-made tap is left for later. */
  yield(): void {
    this.on = false;
    this.tapped.rise = this.tapped.signal = false;
    this.drags.clear();
    this.deck?.release();
    if (document.pointerLockElement === this.surface) document.exitPointerLock();
  }

  /** Lets go of everything: the page has lost the keyboard and will not hear a key come up. */
  release(): void {
    this.held.clear();
    this.drags.clear();
    this.tapped.rise = this.tapped.signal = false;
    this.deck?.release();
  }

  /** Once a frame: samples the pad, and turns the eye by all that was asked since. */
  poll(glance: Glance, dt: number): void {
    const { pads, turned } = this;
    pads.poll();
    // A button used to close an overlay belongs to it until released.
    for (const button of FLIGHT) {
      if (!(button === PAD.lt ? pads.lt > 0.3 : pads.held(button))) this.used.delete(button);
      else if (!this.on) this.used.add(button);
    }
    if (pads.went(PAD.start)) this.asks('pause');
    if (pads.went(PAD.back)) this.asks('map');
    if (this.on) {
      if (pads.went(PAD.y)) this.asks('legend');
      if (pads.went(PAD.up)) this.asks('photo');
      glance.yaw += turned.yaw - pads.right.x * STICK.yaw * dt;
      glance.pitch += turned.pitch + pads.right.y * STICK.pitch * dt;
    }
    turned.yaw = turned.pitch = 0;
  }

  /** What the hands ask for now. */
  read(): Hands {
    if (!this.on) return { steer: 0, throttle: 0, rise: false, sink: false, signal: false };
    const { pads, deck, held, tapped, settings: { keys } } = this;
    const down = (action: Action) => keys[action].some((k) => held.has(k) || (k === 'ShiftLeft' && held.has('ShiftRight')));
    const flight = (button: number) => !this.used.has(button) && !!pads.held(button);
    const hands = {
      steer: clamp(+down('right') - +down('left') + pads.left.x + (deck?.stick.x ?? 0), -1, 1),
      throttle: clamp(+down('ahead') - +down('back') + pads.left.y + (deck?.stick.y ?? 0), -1, 1),
      rise: tapped.rise || down('rise') || flight(PAD.a) || flight(PAD.rt) || !!deck?.rise,
      sink: down('sink') || flight(PAD.b) || (!this.used.has(PAD.lt) && pads.lt > 0.3) || !!deck?.sink,
      signal: tapped.signal || down('signal') || flight(PAD.x) || !!deck?.signal,
    };
    tapped.rise = tapped.signal = false;
    return hands;
  }
}
