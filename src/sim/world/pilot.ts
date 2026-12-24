import { clamp, norm, sub, wrap, type Vec3 } from './space';
import type { WorldState } from './types';
import type { Hands } from './voyager';

/**
 * A player who knows the way: it reads only what a player could see and gives only hands. It plays a world from its first
 * moment to its last, for the test that proves the visit can be finished and for the film.
 */
export interface Phase<State extends WorldState = WorldState> {
  name: string;
  run(p: Pilot<State>): Hands | 'next';
}

export const idle = (): Hands => ({ steer: 0, throttle: 0, leap: false, signal: false });
export const go = (): Hands => ({ ...idle(), throttle: 1 });

export class Pilot<State extends WorldState = WorldState> {
  phase = 0;
  since = 0;
  log: { phase: string; at: number }[] = [];
  private leapWas = false;
  private leg = 0;
  state!: State;

  constructor(private readonly phases: readonly Phase<State>[]) {}

  get name(): string {
    return this.phases[this.phase]?.name ?? 'done';
  }

  hands(state: State, dt: number): Hands {
    this.state = state;
    const phase = this.phases[this.phase];
    if (!phase) return idle();
    if (this.since === 0) this.log.push({ phase: phase.name, at: state.time });
    this.since += dt;
    const out = phase.run(this);
    if (out === 'next') {
      this.phase++;
      this.since = this.leg = 0;
      return idle();
    }
    this.leapWas = out.leap;
    return out;
  }

  get v() {
    return this.state.voyager;
  }
  get pace(): number {
    return Math.hypot(this.v.vel.x, this.v.vel.z);
  }
  off(to: Vec3): number {
    return wrap(Math.atan2(-(to.x - this.v.at.x), -(to.z - this.v.at.z)) - this.v.yaw);
  }
  flat(to: Vec3): number {
    return Math.hypot(to.x - this.v.at.x, to.z - this.v.at.z);
  }
  steer(to: Vec3, throttle = 1): Hands {
    const off = this.off(to);
    return { ...idle(), steer: clamp(-off * 2, -1, 1), throttle: Math.abs(off) > 1 ? (this.pace > 9 ? -1 : 0.3) : throttle };
  }
  /** A press is down for one step, then up. */
  press(): boolean {
    return !this.leapWas;
  }
  /** Down onto a place from the air: closed while too high for what is left of the way, spread again when low enough. */
  land(to: Vec3): Hands {
    const { v } = this, left = this.flat(to), above = v.at.y - to.y;
    const turns = this.press() && v.since > 0.4 && (v.mode === 'lift' ? above > (left < 42 ? 7 : 42 + left * 0.24) : v.mode === 'fold' && above < (left < 42 ? 5 : 32 + left * 0.17));
    const flies = v.mode === 'lift' || v.mode === 'fold';
    return { ...this.steer(to, v.mode === 'skim' && this.pace > 3 + left * 0.3 ? -1 : flies ? 1 : 0.45), leap: turns };
  }
  aim(at: Vec3): Vec3 {
    return norm(sub(at, this.v.at));
  }
  /** Skims a road of places, never so fast that a line it passes takes it, slowing for its corners and for its end. */
  road(places: readonly Vec3[]): Hands | 'next' {
    const to = places[this.leg];
    if (!to) return 'next';
    const last = this.leg === places.length - 1;
    const left = this.flat(to);
    if (left < (last ? 7 : 16)) {
      this.leg++;
      return this.road(places);
    }
    return this.steer(to, left < (last ? 60 : 45) ? (this.pace > (last ? 4 + left * 0.25 : 15) ? -0.6 : 0.5) : 0.8);
  }
}
