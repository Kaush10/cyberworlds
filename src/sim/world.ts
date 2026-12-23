import type { RealmDefinition } from '../realms/types';
import type { Gate } from './flow';
import { clamp, damp, type Vec3 } from './math';

export type RelayPhase = 'dormant' | 'awakening' | 'awake';
export type GatePhase = 'sealed' | 'opening' | 'open' | 'crossed';

interface RelayState {
  phase: RelayPhase;
  /** Which tuning stones have answered. */
  conduits: boolean[];
  /** 0..1 bloom. */
  bloom: number;
  /** Seconds its rings have turned at full rate: they spin up with the square of the bloom. */
  spun: number;
}

export interface Pulse extends Vec3 {
  /** Metres travelled by the wavefront. */
  reach: number;
}

/** Everything about a realm that survives a reload. */
export interface Progress {
  relays: { awake: boolean; conduits: boolean[] }[];
  crossed: boolean;
}

export type WorldEvent =
  | { kind: 'pulse' }
  | { kind: 'conduit'; relay: number; index: number; lit: number }
  | { kind: 'relay'; index: number }
  | { kind: 'echo'; index: number }
  | { kind: 'gate-open' }
  | { kind: 'gate-cross' };

export const PULSE_SPEED = 135;
export const PULSE_RANGE = 105;
const PULSE_COOLDOWN = 1.1;
const BLOOM_SECONDS = 6;
const GATE_SECONDS = 9;
/** How long a structure without a clip of its own takes to wake. */
const STRUCTURE_SECONDS = 4;

const settled = (phase: RelayPhase): boolean => phase !== 'dormant';

/** The realm's memory: relays wake, the realm answers, the gate opens. Order is the player's choice. */
export class World {
  readonly relays: RelayState[];
  gate: GatePhase;
  /** 0..1 progress of the gate opening. */
  gateBloom: number;
  /** 0..1 eased transformation of the whole realm. */
  awaken: number;
  /** 0..1 of the way each structure has woken: its clip plays through and its spinners spin up as this rises. */
  readonly wakes: number[];
  /** Seconds each structure's spinners have turned at full rate. */
  readonly spun: number[];
  pulse: Pulse | null = null;
  private cooldown = 0;

  constructor(
    readonly realm: RealmDefinition,
    saved?: Progress,
  ) {
    this.relays = realm.relays.map((r, i) => {
      const from = saved?.relays[i];
      return {
        phase: from?.awake ? 'awake' : 'dormant',
        conduits: r.conduits.map((_, k) => from?.awake === true || from?.conduits[k] === true),
        bloom: from?.awake ? 1 : 0,
        spun: 0,
      };
    });
    const whole = this.relays.every((r) => r.phase === 'awake');
    this.gate = whole ? (saved?.crossed ? 'crossed' : 'open') : 'sealed';
    this.gateBloom = whole ? 1 : 0;
    this.awaken = this.awakenTarget();
    this.wakes = realm.structures.map((s) => (this.wakesFor(s.wakes) ? 1 : 0));
    this.spun = realm.structures.map(() => 0);
  }

  /** Bound so it can be handed to the flow field and the renderer. */
  readonly isOpen = (gate: Gate): boolean =>
    gate === 'always' || (gate === 'all' ? this.relays.every((r) => settled(r.phase)) : settled(this.relays[gate]!.phase));

  /** Whether a structure stirs. The whole realm's structures wait for its gate to begin opening, after the last bloom. */
  private wakesFor(gate: Gate): boolean {
    return gate === 'all' ? this.gate !== 'sealed' : this.isOpen(gate);
  }

  /** The middle of the gate's ring. */
  gateCentre(): Vec3 {
    const { at, centre } = this.realm.gate;
    return { x: at.x, y: at.y + centre * at.scale, z: at.z };
  }

  corePosition(index: number): Vec3 {
    const relay = this.realm.relays[index]!;
    return { x: relay.at.x, y: relay.at.y + relay.core * relay.at.scale, z: relay.at.z };
  }

  sendPulse(from: Vec3, emit: (e: WorldEvent) => void): void {
    if (this.cooldown > 0) return;
    this.cooldown = PULSE_COOLDOWN;
    this.pulse = { x: from.x, y: from.y, z: from.z, reach: 0 };
    emit({ kind: 'pulse' });
  }

  step(before: Vec3, craft: Vec3, dt: number, emit: (e: WorldEvent) => void): void {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.pulse) {
      const from = this.pulse.reach;
      this.pulse.reach += PULSE_SPEED * dt;
      this.touch(this.pulse, from, emit);
      if (this.pulse.reach > PULSE_RANGE) this.pulse = null;
    }

    this.relays.forEach((relay, index) => {
      if (relay.phase !== 'awakening') return;
      relay.bloom = clamp(relay.bloom + dt / BLOOM_SECONDS, 0, 1);
      if (relay.bloom === 1) {
        relay.phase = 'awake';
        emit({ kind: 'echo', index });
      }
    });

    this.awaken = damp(this.awaken, this.awakenTarget(), 0.42, dt);

    if (this.gate === 'sealed' && this.relays.every((r) => r.phase === 'awake')) {
      this.gate = 'opening';
      emit({ kind: 'gate-open' });
    } else if (this.gate === 'opening') {
      this.gateBloom = clamp(this.gateBloom + dt / GATE_SECONDS, 0, 1);
      if (this.gateBloom === 1) this.gate = 'open';
    } else if (this.gate === 'open' && this.passesGate(before, craft)) {
      this.gate = 'crossed';
      emit({ kind: 'gate-cross' });
    }
    this.realm.structures.forEach((s, i) => {
      const step = dt / (s.clipSeconds ?? STRUCTURE_SECONDS);
      this.wakes[i] = clamp(this.wakes[i]! + clamp((this.wakesFor(s.wakes) ? 1 : 0) - this.wakes[i]!, -step, step), 0, 1);
      this.spun[i]! += dt * this.wakes[i]! ** 2;
    });
    for (const relay of this.relays) relay.spun += dt * relay.bloom ** 2;
  }

  progress(): Progress {
    return {
      relays: this.relays.map((r) => ({ awake: settled(r.phase), conduits: [...r.conduits] })),
      crossed: this.gate === 'crossed',
    };
  }

  private awakenTarget(): number {
    return this.relays.filter((r) => settled(r.phase)).length / this.relays.length;
  }

  /** The wavefront wakes whatever it sweeps across during this step. */
  private touch(pulse: Pulse, from: number, emit: (e: WorldEvent) => void): void {
    const swept = (p: Vec3): boolean => {
      const d = Math.hypot(p.x - pulse.x, p.y - pulse.y, p.z - pulse.z);
      return d >= from && d < pulse.reach && d < PULSE_RANGE;
    };
    this.relays.forEach((state, r) => {
      if (state.phase !== 'dormant') return;
      const definition = this.realm.relays[r]!;
      definition.conduits.forEach((at, i) => {
        if (state.conduits[i] || !swept({ x: at.x, y: at.y + definition.core * at.scale, z: at.z })) return;
        state.conduits[i] = true;
        emit({ kind: 'conduit', relay: r, index: i, lit: state.conduits.filter(Boolean).length });
      });
      if (state.conduits.every(Boolean) && swept(this.corePosition(r))) {
        state.phase = 'awakening';
        emit({ kind: 'relay', index: r });
      }
    });
  }

  private passesGate(before: Vec3, after: Vec3): boolean {
    const { at, centre, radius } = this.realm.gate;
    const nx = Math.sin(at.yaw);
    const nz = Math.cos(at.yaw);
    const side = (p: Vec3): number => (p.x - at.x) * nx + (p.z - at.z) * nz;
    const a = side(before);
    const b = side(after);
    if (a > 0 === b > 0) return false;
    const t = a / (a - b);
    const y = before.y + (after.y - before.y) * t - at.y - centre * at.scale;
    const across = (before.x + (after.x - before.x) * t - at.x) * nz - (before.z + (after.z - before.z) * t - at.z) * nx;
    return Math.hypot(across, y) < radius * at.scale;
  }
}
