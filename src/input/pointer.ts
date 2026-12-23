import type { Command } from './contract';
import { classifyPress, FloatingStick, pinchZoom, type Device, type Scene } from './shape';
import { STICK_RADIUS, type TouchDeck } from './touch';

/** Radians of look per CSS pixel dragged. A phone screen is narrow, so touch turns further per pixel. */
const GAIN = { mouse: 0.0042, touch: 0.0085 };
/** CSS pixels a press may wander and still count as a tap. */
const SLOP = { mouse: 5, touch: 10 };
/** Share of the screen width, from the left, where a landing thumb grabs the stick. */
const STICK_ZONE = 0.45;
/** Wheel pixels per unit of log-distance zoom. */
const WHEEL = 1 / 650;

interface Press {
  id: number;
  touch: boolean;
  role: 'look' | 'stick';
  x: number;
  y: number;
  travel: number;
  start: number;
}

export interface PointerHooks {
  command(c: Command): void;
  heard(device: Device, deliberate: boolean): void;
  scene(): Scene;
}

/**
 * Every pointer on the world canvas. Mouse and pen drag to look and click to pulse. A thumb landing on
 * the left grabs the floating stick, any other finger looks. Two fingers in Photo Mode pinch to zoom.
 */
export class Pointers {
  readonly stick = new FloatingStick(STICK_RADIUS);
  /** Look motion since the last take, radians, in the camera's sense: positive yaw turns left. */
  yaw = 0;
  pitch = 0;
  /** Photo zoom since the last take, in log-distance. */
  zoom = 0;
  private readonly presses = new Map<number, Press>();
  private looks = 0;
  private hover = { x: 0, y: 0 };

  constructor(
    private readonly surface: HTMLElement,
    private readonly deck: TouchDeck,
    private readonly hooks: PointerHooks,
  ) {
    surface.addEventListener('pointerdown', this.down);
    surface.addEventListener('pointermove', this.move);
    surface.addEventListener('pointerup', this.up);
    surface.addEventListener('pointercancel', this.cancel);
    surface.addEventListener('lostpointercapture', this.cancel);
    surface.addEventListener('wheel', this.wheel, { passive: false });
    surface.addEventListener('contextmenu', this.menu);
  }

  /** A look pointer is down, so the look must not drift home under it. */
  get holding(): boolean {
    return this.looks > 0;
  }

  take(): void {
    this.yaw = this.pitch = this.zoom = 0;
  }

  release(): void {
    for (const id of this.presses.keys()) if (this.surface.hasPointerCapture(id)) this.surface.releasePointerCapture(id);
    this.presses.clear();
    this.looks = 0;
    this.stick.end();
    this.deck.drawStick(this.stick);
    this.take();
  }

  dispose(): void {
    this.release();
    this.surface.removeEventListener('pointerdown', this.down);
    this.surface.removeEventListener('pointermove', this.move);
    this.surface.removeEventListener('pointerup', this.up);
    this.surface.removeEventListener('pointercancel', this.cancel);
    this.surface.removeEventListener('lostpointercapture', this.cancel);
    this.surface.removeEventListener('wheel', this.wheel);
    this.surface.removeEventListener('contextmenu', this.menu);
  }

  private readonly down = (e: PointerEvent): void => {
    const touch = e.pointerType === 'touch';
    if (!touch && e.button !== 0) return;
    // A control that kept focus after a click would swallow Space and Enter from then on.
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
    this.surface.setPointerCapture(e.pointerId);
    this.hooks.heard(touch ? 'touch' : 'keyboard', true);
    const grab = touch && this.hooks.scene() === 'flight' && !this.stick.active && e.clientX < innerWidth * STICK_ZONE;
    this.presses.set(e.pointerId, { id: e.pointerId, touch, role: grab ? 'stick' : 'look', x: e.clientX, y: e.clientY, travel: 0, start: e.timeStamp });
    if (!grab) this.looks++;
    else {
      this.stick.start(e.clientX, e.clientY);
      this.deck.drawStick(this.stick);
    }
  };

  private readonly move = (e: PointerEvent): void => {
    const press = this.presses.get(e.pointerId);
    if (!press) {
      if (e.pointerType !== 'touch' && Math.hypot(e.clientX - this.hover.x, e.clientY - this.hover.y) > 3) this.hooks.heard('keyboard', false);
      this.hover.x = e.clientX;
      this.hover.y = e.clientY;
      return;
    }
    if (press.role === 'stick') {
      this.stick.move(e.clientX, e.clientY);
      this.deck.drawStick(this.stick);
      return;
    }
    const scene = this.hooks.scene();
    const pinch = scene === 'photo' && this.pinchPartner(press);
    const before = pinch ? Math.hypot(pinch.x - press.x, pinch.y - press.y) : 0;
    let dx = 0;
    let dy = 0;
    // Coalesced samples keep a fast flick's true path length for telling taps from drags.
    const coalesced = e.getCoalescedEvents?.();
    for (const sample of coalesced?.length ? coalesced : [e]) {
      const sx = sample.clientX - press.x;
      const sy = sample.clientY - press.y;
      press.travel += Math.hypot(sx, sy);
      press.x = sample.clientX;
      press.y = sample.clientY;
      dx += sx;
      dy += sy;
    }
    if (press.travel <= SLOP[press.touch ? 'touch' : 'mouse']) return;
    if (pinch) {
      this.zoom += pinchZoom(before, Math.hypot(pinch.x - press.x, pinch.y - press.y));
      return;
    }
    const gain = GAIN[press.touch ? 'touch' : 'mouse'];
    this.yaw -= dx * gain;
    this.pitch += dy * gain;
  };

  private readonly up = (e: PointerEvent): void => {
    const press = this.end(e.pointerId);
    if (!press || press.role !== 'look') return;
    const kind = classifyPress(press.travel, (e.timeStamp - press.start) / 1000, SLOP[press.touch ? 'touch' : 'mouse']);
    if (kind !== 'tap') return;
    const scene = this.hooks.scene();
    if (scene === 'title') this.hooks.command('begin');
    else if (scene === 'flight' && !press.touch) this.hooks.command('pulse');
  };

  private readonly cancel = (e: PointerEvent): void => {
    this.end(e.pointerId);
  };

  private readonly wheel = (e: WheelEvent): void => {
    if (this.hooks.scene() !== 'photo') return;
    e.preventDefault();
    const scale = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1;
    // A trackpad pinch arrives as a wheel with Ctrl held, in finer steps than a wheel notch.
    this.zoom += e.deltaY * scale * WHEEL * (e.ctrlKey ? 4 : 1);
    this.hooks.heard('keyboard', true);
  };

  private readonly menu = (e: Event): void => e.preventDefault();

  private end(id: number): Press | undefined {
    const press = this.presses.get(id);
    if (!press) return undefined;
    this.presses.delete(id);
    if (press.role === 'look') this.looks--;
    else {
      this.stick.end();
      this.deck.drawStick(this.stick);
    }
    return press;
  }

  private pinchPartner(press: Press): Press | null {
    for (const other of this.presses.values()) if (other !== press && other.role === 'look') return other;
    return null;
  }
}
