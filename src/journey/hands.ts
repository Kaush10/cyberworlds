import { Gamepads, PAD } from '../input/gamepad';
import { clamp } from '../sim/math';
import type { Glance } from '../sim/follow';
import type { Hands } from '../sim/world/voyager';

/** Radians of turn for a pixel of the mouse and of a finger, and a second of the right stick at its end. */
const MOUSE = 0.0024;
const FINGER = 0.0052;
const STICK = { yaw: 2.6, pitch: 1.6 };

/** What the player asks for that is no movement. */
export type Ask = 'atlas' | 'keys' | 'photo';

/** The keys of each act, by where they are on the board. */
const KEYS = {
  ahead: ['KeyW', 'ArrowUp'],
  slow: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  leap: ['Space'],
  speak: ['ShiftLeft', 'ShiftRight', 'KeyE', 'Mouse'],
} as const;
const ASKS: Readonly<Record<string, Ask>> = { KeyM: 'atlas', Escape: 'atlas', KeyH: 'keys', KeyP: 'photo' };

/** What a touch deck gives: a stick, and two instruments held down. */
export interface Deck {
  readonly stick: { x: number; y: number };
  readonly leap: boolean;
  readonly speak: boolean;
  release(): void;
}

/**
 * Keyboard and mouse, gamepad and touch as one pair of hands. `asks` hears what is no movement, `woke` every deliberate
 * press, which is what a browser wants before it lets anything sound.
 */
export class PlayerHands {
  /** Off, the hands ask for nothing: something lies over the world. */
  on = true;
  deck: Deck | undefined;
  /** What the hands touched last. */
  device: 'keyboard' | 'gamepad' | 'touch' = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
  private pulse = false;
  private leap = false;
  private readonly held = new Set<string>();
  readonly pads = new Gamepads((device, deliberate) => deliberate && this.heard(device));
  private readonly turned = { yaw: 0, pitch: 0 };

  constructor(private readonly surface: HTMLElement, private readonly asks: (what: Ask) => void, private readonly woke: () => void) {
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (this.on && ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (!e.repeat && ASKS[e.code]) asks(ASKS[e.code]!);
      if (!this.on) return;
      this.held.add(e.code);
      if (!e.repeat) {
        this.pulse ||= KEYS.speak.some(k => k === e.code);
        this.leap ||= e.code === 'Space';
      }
      this.heard('keyboard');
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.release());
    surface.addEventListener('pointerdown', (e) => {
      this.heard(e.pointerType === 'touch' ? 'touch' : 'keyboard');
      if (e.pointerType === 'touch') return surface.setPointerCapture(e.pointerId);
      this.pulse = true;
      this.held.add('Mouse');
      if (document.pointerLockElement !== surface) void Promise.resolve(surface.requestPointerLock?.()).catch(() => undefined);
    });
    addEventListener('pointerup', () => this.held.delete('Mouse'));
    surface.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') this.look(-e.movementX * FINGER, -e.movementY * FINGER);
      else if (document.pointerLockElement === surface) this.look(-e.movementX * MOUSE, -e.movementY * MOUSE);
    });
  }

  private look(yaw: number, pitch: number): void {
    this.turned.yaw += yaw;
    this.turned.pitch += pitch;
  }

  private heard(device: PlayerHands['device']): void {
    this.device = device;
    this.woke();
  }

  /** Keep even a tap that ends between simulation steps. */
  tap(key: 'leap' | 'pulse'): void {
    this[key] = true;
    this.heard('touch');
  }

  /** One short call, as if the key had been tapped. */
  call(): void {
    this.pulse = true;
  }

  release(): void {
    this.leap = this.pulse = false;
    this.held.clear();
    this.deck?.release();
    if (document.pointerLockElement === this.surface) document.exitPointerLock();
  }

  /** Once a frame: samples the pad, and turns the eye by all that was asked since. */
  poll(glance: Glance, dt: number): void {
    const { pads, turned } = this;
    pads.poll();
    if (pads.went(PAD.start)) this.asks('atlas');
    if (pads.went(PAD.back)) this.asks('photo');
    if (this.on && pads.went(PAD.y)) this.asks('keys');
    if (this.on) {
      glance.yaw += turned.yaw - pads.right.x * STICK.yaw * dt;
      glance.pitch += turned.pitch + pads.right.y * STICK.pitch * dt;
    }
    turned.yaw = turned.pitch = 0;
  }

  /** What the hands ask for now. */
  read(): Hands {
    if (!this.on) return { steer: 0, throttle: 0, leap: false, signal: false };
    const { pads, deck, held } = this;
    const one = (keys: readonly string[]) => (keys.some((k) => held.has(k)) ? 1 : 0);
    const hands = {
      steer: clamp(one(KEYS.right) - one(KEYS.left) + pads.left.x + (deck?.stick.x ?? 0), -1, 1),
      throttle: clamp(one(KEYS.ahead) - one(KEYS.slow) + pads.left.y - pads.lt + (deck?.stick.y ?? 0), -1, 1),
      leap: this.leap || !!one(KEYS.leap) || !!pads.held(PAD.a) || !!deck?.leap,
      signal: this.pulse || !!one(KEYS.speak) || !!pads.held(PAD.x) || !!pads.held(PAD.rt) || !!deck?.speak,
    };
    this.leap = this.pulse = false;
    return hands;
  }
}
