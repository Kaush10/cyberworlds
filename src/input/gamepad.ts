import { radial, trigger, type Axis2, type Device } from './shape';

/** Standard mapping button indices. */
export const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, up: 12, down: 13, left: 14, right: 15 } as const;

export const STICK = { deadzone: 0.17, steerExpo: 0.32, lookExpo: 0.52 };
const TRIGGER_DEADZONE = 0.09;
/** A shaped deflection past this reads as the pilot reaching for the pad. */
const DELIBERATE = 0.35;
const BUTTONS = 17;

/**
 * The most recently used standard gamepad, sampled once per frame. Edges come from comparing with
 * the previous sample, so a button held while the pad is plugged in never fires.
 */
export class Gamepads {
  /** x right, y up, shaped. */
  readonly left: Axis2 = { x: 0, y: 0 };
  readonly right: Axis2 = { x: 0, y: 0 };
  lt = 0;
  rt = 0;
  private readonly now = new Array<boolean>(BUTTONS).fill(false);
  private readonly before = new Array<boolean>(BUTTONS).fill(false);
  private pad: Gamepad | null = null;
  private padIndex = -1;

  constructor(private readonly heard: (device: Device, deliberate: boolean) => void) {}

  poll(): void {
    let pad: Gamepad | null;
    try { pad = pick(); } catch { pad = null; }
    if (!pad) {
      if (this.pad) this.clear();
      return;
    }
    const fresh = pad.index !== this.padIndex;
    this.pad = pad;
    this.padIndex = pad.index;
    this.lt = trigger(pad.buttons[PAD.lt]?.value ?? 0, TRIGGER_DEADZONE);
    this.rt = trigger(pad.buttons[PAD.rt]?.value ?? 0, TRIGGER_DEADZONE);
    let pressedAny = false;
    for (let i = 0; i < BUTTONS; i++) {
      // Separate squeeze and release points so a resting finger cannot retrigger pulses.
      const down = i === PAD.rt ? this.rt > (this.now[i] ? 0.18 : 0.34) : pad.buttons[i]?.pressed ?? false;
      this.before[i] = fresh ? down : this.now[i]!;
      this.now[i] = down;
      if (down && !this.before[i]) pressedAny = true;
    }
    const axes = pad.axes;
    radial(axes[0] ?? 0, -(axes[1] ?? 0), STICK.deadzone, STICK.steerExpo, this.left);
    radial(axes[2] ?? 0, -(axes[3] ?? 0), STICK.deadzone, STICK.lookExpo, this.right);
    const reach = Math.max(Math.hypot(this.left.x, this.left.y), Math.hypot(this.right.x, this.right.y), this.lt, this.rt);
    if (pressedAny || reach > DELIBERATE) this.heard('gamepad', true);
    else if (reach > 0) this.heard('gamepad', false);
  }

  held(button: number): number {
    return this.now[button] ? 1 : 0;
  }

  /** True on the one frame the button went down. */
  went(button: number): boolean {
    return this.now[button]! && !this.before[button];
  }

  rumble(strength: number, ms: number): void {
    try {
      const actuator = this.pad?.vibrationActuator;
      void actuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength * 0.6, weakMagnitude: strength })?.catch(() => {});
    } catch { /* Disconnected between polling and feedback. */ }
  }

  private clear(): void {
    this.pad = null;
    this.padIndex = -1;
    this.now.fill(false);
    this.before.fill(false);
    this.left.x = this.left.y = this.right.x = this.right.y = this.lt = this.rt = 0;
  }
}

/** The connected pad that spoke most recently. Pads without the standard mapping cannot be read reliably. */
function pick(): Gamepad | null {
  let best: Gamepad | null = null;
  for (const pad of navigator.getGamepads?.() ?? []) {
    if (!pad?.connected || pad.mapping !== 'standard') continue;
    if (!best || pad.timestamp > best.timestamp) best = pad;
  }
  return best;
}
