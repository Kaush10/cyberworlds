import type { Phase } from '../sim/game';
import { clamp, damp, smoothstep, wrapAngle } from '../sim/math';
import type { Panel } from '../ui/contract';

/** Pure shaping of raw device signals. No DOM types live here. */

export interface Axis2 {
  x: number;
  y: number;
}

/** Seconds to reach full deflection from rest, and to fall back to rest, for a held key. */
export const STEER_EASE = { attack: 0.09, release: 0.055 };
export const THROTTLE_EASE = { attack: 0.14, release: 0.1 };
export const LIFT_EASE = { attack: 0.06, release: 0.045 };

/**
 * Moves a digital axis toward its target at a constant rate, so a tap carves a short arc instead of
 * stepping the craft. Pressing the opposite way snaps through zero, because waiting to unwind would
 * feel like lag exactly when the pilot is correcting.
 */
export function slew(current: number, target: number, dt: number, ease: { attack: number; release: number }): number {
  if (target !== 0 && current !== 0 && Math.sign(target) !== Math.sign(current)) current = 0;
  const rising = Math.abs(target) > Math.abs(current);
  const step = dt / (rising ? ease.attack : ease.release);
  return current < target ? Math.min(current + step, target) : Math.max(current - step, target);
}

/** Blends linear and cubic response: `expo` 0 is linear, 1 is fully cubic. Keeps sign and the ends fixed. */
export const curve = (m: number, expo: number): number => m * (expo * m * m + 1 - expo);

/**
 * Radial deadzone, rescaled so the live range still starts at zero, then a response curve on the
 * magnitude. Direction is kept, so diagonals do not snap to the axes.
 */
export function radial(x: number, y: number, deadzone: number, expo: number, out: Axis2): Axis2 {
  const m = Math.hypot(x, y);
  if (m <= deadzone) {
    out.x = 0;
    out.y = 0;
    return out;
  }
  const live = curve(Math.min((m - deadzone) / (1 - deadzone), 1), expo);
  out.x = (x / m) * live;
  out.y = (y / m) * live;
  return out;
}

/** One-axis deadzone for triggers, rescaled to 0..1. */
export const trigger = (v: number, deadzone: number): number => clamp((v - deadzone) / (1 - deadzone), 0, 1);

/** The player's free look, layered on the chase camera. */
export interface LookState {
  yaw: number;
  pitch: number;
  /** Seconds the craft has been moving since the player last touched the look. */
  idle: number;
}

export const LOOK = {
  pitchMin: -0.85,
  pitchMax: 0.75,
  /** Seconds of travel before a released look drifts back behind the craft. */
  delay: 1,
  /** Seconds over which the drift gathers pace, so it never starts with a kink. */
  gather: 0.6,
  /** Exponential rate of the drift once gathered, 1/seconds. */
  rate: 3.2,
  /** Below this ground speed the craft counts as at rest and the look is kept. */
  restSpeed: 2.5,
};

export const newLook = (): LookState => ({ yaw: 0, pitch: 0, idle: 0 });

/**
 * Applies this frame's look motion. While held, the offset follows the player exactly. Once released
 * and travelling, it waits a beat and then eases home. At rest it stays where the player left it.
 */
export function stepLook(look: LookState, dyaw: number, dpitch: number, held: boolean, speed: number, dt: number): LookState {
  if (held || dyaw !== 0 || dpitch !== 0) {
    look.yaw = wrapAngle(look.yaw + dyaw);
    look.pitch = clamp(look.pitch + dpitch, LOOK.pitchMin, LOOK.pitchMax);
    look.idle = 0;
    return look;
  }
  if (speed < LOOK.restSpeed) return look;
  look.idle += dt;
  const rate = LOOK.rate * smoothstep(LOOK.delay, LOOK.delay + LOOK.gather, look.idle);
  look.yaw = damp(look.yaw, 0, rate, dt);
  look.pitch = damp(look.pitch, 0, rate, dt);
  return look;
}

export type Press = 'tap' | 'drag' | 'hold';

/** A press is a tap only when it barely moved and was short. `slop` is in CSS pixels. */
export function classifyPress(travel: number, seconds: number, slop: number): Press {
  if (travel > slop) return 'drag';
  return seconds <= 0.32 ? 'tap' : 'hold';
}

/**
 * A thumb stick that appears where the thumb lands. If the thumb runs past the rim, the centre is
 * dragged along behind it, so reversing direction is always one rim-width away.
 */
export class FloatingStick {
  readonly origin: Axis2 = { x: 0, y: 0 };
  readonly knob: Axis2 = { x: 0, y: 0 };
  /** Shaped output, x right, y up, magnitude at most 1. */
  readonly value: Axis2 = { x: 0, y: 0 };
  active = false;

  constructor(
    readonly radius: number,
    private readonly deadzone = 0.12,
    private readonly expo = 0.4,
  ) {}

  start(x: number, y: number): void {
    this.active = true;
    this.origin.x = this.knob.x = x;
    this.origin.y = this.knob.y = y;
    this.value.x = this.value.y = 0;
  }

  move(x: number, y: number): void {
    if (!this.active) return;
    let dx = x - this.origin.x;
    let dy = y - this.origin.y;
    const reach = Math.hypot(dx, dy);
    if (reach > this.radius) {
      const pull = (reach - this.radius) / reach;
      this.origin.x += dx * pull;
      this.origin.y += dy * pull;
      dx -= dx * pull;
      dy -= dy * pull;
    }
    this.knob.x = x;
    this.knob.y = y;
    radial(dx / this.radius, -dy / this.radius, this.deadzone, this.expo, this.value);
  }

  end(): void {
    this.active = false;
    this.value.x = this.value.y = 0;
  }
}

/**
 * Touch flies on one thumb: holding the stick cruises, pushing up opens the throttle fully and
 * pulling down brakes. `y` is the shaped stick height, -1..1.
 */
export const CRUISE = 0.72;
export const cruiseThrottle = (y: number): number => (y >= 0 ? CRUISE + (1 - CRUISE) * y : CRUISE + (1 + CRUISE) * y);

/**
 * Releases a share of a queued impulse this frame. Called every frame, the impulse arrives in full
 * along an exponential, the same at any refresh rate.
 */
export function drain(pending: number, rate: number, dt: number): number {
  return pending * (1 - Math.exp(-rate * dt));
}

/** Photo zoom from two fingers: spreading moves the camera in. Matches the rig's log-distance zoom. */
export const pinchZoom = (before: number, after: number): number => (before > 0 && after > 0 ? -Math.log(after / before) : 0);

export type Device = 'keyboard' | 'gamepad' | 'touch';

/**
 * Remembers which device spoke last. A deliberate act (a key, a button, a touch) switches at once.
 * A faint signal (a nudged mouse, a drifting stick) switches only after the current device has been
 * silent for a while, so one stray reading cannot flip every prompt on screen.
 */
export class DeviceTracker {
  device: Device;
  private lastHeard = -Infinity;

  constructor(
    initial: Device,
    private readonly quiet = 1.2,
  ) {
    this.device = initial;
  }

  hear(device: Device, deliberate: boolean, now: number): void {
    if (device === this.device) {
      this.lastHeard = now;
      return;
    }
    if (deliberate || now - this.lastHeard > this.quiet) {
      this.device = device;
      this.lastHeard = now;
    }
  }
}

/** The few situations in which the same device means different things. */
export type Scene = 'title' | 'flight' | 'epilogue' | 'photo' | 'panel';

export function sceneOf(phase: Phase, panel: Panel): Scene {
  if (panel === 'photo') return 'photo';
  if (panel !== 'none') return 'panel';
  if (phase === 'title') return 'title';
  return phase === 'epilogue' ? 'epilogue' : 'flight';
}
