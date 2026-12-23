import type { RealmDefinition } from '../src/realms/types';
import { Game, STEP, type Controls, type GameEvent } from '../src/sim/game';
import { clamp, wrapAngle, type Vec3 } from '../src/sim/math';

export const controls = (over: Partial<Controls> = {}): Controls => ({
  steer: 0,
  throttle: 0,
  ascend: 0,
  dive: 0,
  pulse: false,
  look: { yaw: 0, pitch: 0 },
  ...over,
});

/** Still water, no islands, no stone. Tests override what they need. */
export const openSea = (over: Partial<RealmDefinition> = {}): RealmDefinition =>
  ({
    id: 'glass-meridian',
    spawn: { x: 0, z: 0, yaw: 0 },
    bounds: { soft: 1e5, hard: 2e5 },
    sea: { waves: [], feltLength: 0, calm: 1, shelter: { x: 0, z: 0, inner: 0, outer: 1 } },
    ground: () => -40,
    islets: [],
    structures: [],
    cliffs: [],
    relays: [],
    streams: [],
    thermals: [],
    vistas: [],
    gate: { at: { x: 0, y: 0, z: 9000, yaw: 0, scale: 1 }, centre: 56, radius: 60, homeward: [{ x: 0, y: 60, z: 9100 }] },
    ...over,
  }) as unknown as RealmDefinition;

export class Pilot {
  readonly events: GameEvent[] = [];

  constructor(readonly game: Game) {
    game.phase = 'playing';
    game.advance(STEP, controls());
    game.advance(STEP, controls());
  }

  /** Runs one fixed step at a time so tests can watch every state the player could see. */
  fly(seconds: number, input: Partial<Controls>, watch?: (game: Game) => void): void {
    const steps = Math.round(seconds / STEP);
    for (let i = 0; i < steps; i++) {
      this.events.push(...this.game.advance(STEP, controls({ ...input, pulse: i === 0 && input.pulse === true })));
      watch?.(this.game);
    }
  }

  /** Steers with the same inputs a player has until within `radius` of the target. */
  seek(target: Vec3, radius: number, limit: number, watch?: (game: Game) => void): boolean {
    const c = this.game.craft;
    for (let t = 0; t < limit; t += STEP) {
      const dx = target.x - c.x;
      const dz = target.z - c.z;
      const away = Math.hypot(dx, dz);
      if (Math.hypot(away, target.y - c.y) < radius) return true;
      const off = wrapAngle(Math.atan2(-dx, -dz) - c.yaw);
      const drop = c.y - target.y;
      const wantsUp = target.y > 4 && drop < 4;
      const wantsDown = drop > 8 && away < drop * 2.2;
      this.events.push(
        ...this.game.advance(
          STEP,
          controls({
            steer: clamp(-off * 2.2, -1, 1),
            throttle: Math.abs(off) > 1.2 ? 0.25 : 1,
            ascend: wantsUp ? 1 : 0,
            dive: wantsDown ? 1 : 0,
          }),
        ),
      );
      watch?.(this.game);
    }
    return false;
  }
}

export const speedOf = (game: Game): number => Math.hypot(game.craft.vx, game.craft.vz);
