import type { World } from '../sim/world';

/** Seconds a relay takes to bloom in the sim. */
export const BLOOM_SECONDS = 6;
/** Stands for "woke long ago": anything already awake when the realm was loaded, so nothing replays. */
export const SETTLED = 60;
const ASLEEP = -1;

/**
 * How long ago each relay and tuning stone woke, read from the sim once a frame.
 * Clocks start at SETTLED for whatever is already awake, so a resumed save is calm.
 */
export interface WakeClock {
  readonly relay: number[];
  readonly stone: number[][];
  /** Seconds since the gate was crossed, below 0 if it has not been this session. */
  crossed: number;
  update(dt: number): void;
}

export function createWakeClock(world: World): WakeClock {
  const relay = world.relays.map((r) => (r.phase === 'dormant' ? ASLEEP : r.phase === 'awakening' ? r.bloom * BLOOM_SECONDS : SETTLED));
  const stone = world.relays.map((r) => r.conduits.map((lit): number => (lit ? SETTLED : ASLEEP)));
  let gate = world.gate;
  const clock: WakeClock = {
    relay,
    stone,
    crossed: ASLEEP,
    update(dt) {
      world.relays.forEach((r, i) => {
        const t = relay[i]!;
        relay[i] = r.phase === 'dormant' ? ASLEEP : r.phase === 'awakening' ? r.bloom * BLOOM_SECONDS : t < 0 ? SETTLED : t + dt;
        r.conduits.forEach((lit, k) => {
          const s = stone[i]![k]!;
          stone[i]![k] = !lit ? ASLEEP : s >= 0 ? s + dt : r.phase === 'dormant' ? 0 : SETTLED;
        });
      });
      if (world.gate === 'crossed' && gate !== 'crossed') clock.crossed = 0;
      else if (clock.crossed >= 0) clock.crossed += dt;
      gate = world.gate;
    },
  };
  return clock;
}
