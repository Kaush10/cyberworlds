import { clamp, smoothstep } from '../sim/math';
import type { World } from '../sim/world';

/** Seconds a relay takes to bloom in the sim, and a tuning stone's clip. */
export const BLOOM_SECONDS = 6;
export const STONE_SECONDS = 2.2;
/** Stands for "woke long ago": anything already awake when the realm was loaded, so nothing replays. */
export const SETTLED = 60;
const ASLEEP = -1;

/** How far through its `awaken` clip a relay is, `seconds` after waking: monuments.ts eases the clip the same way. */
export const clipTime = (seconds: number, length = BLOOM_SECONDS): number => smoothstep(0, 1, clamp(seconds / length, 0, 1));

/**
 * The crystal's height through the clip, as a share of its awake height: it rests in the bud while the rings lift,
 * rises as the petals open, overshoots a little and settles (resonance-relay.py, CORE_REST and CORE_AWAKE).
 */
const CORE_PATH: readonly (readonly [number, number])[] = [
  [0, 16.3 / 24.6],
  [0.44, 16.5 / 24.6],
  [0.9, 24.85 / 24.6],
  [1, 1],
];

export function coreHeight(u: number): number {
  for (let k = 1; k < CORE_PATH.length; k++) {
    const [u1, h1] = CORE_PATH[k]!;
    const [u0, h0] = CORE_PATH[k - 1]!;
    if (u <= u1) return h0 + (h1 - h0) * smoothstep(u0, u1, u);
  }
  return 1;
}

/** Seconds after waking at which the clip reaches `u`. */
const secondsAt = (u: number): number => {
  let lo = 0;
  let hi = BLOOM_SECONDS;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (clipTime(mid) < u) lo = mid;
    else hi = mid;
  }
  return lo;
};

/**
 * The three beats of a relay waking, in seconds since the pulse touched it, lined up with the sculpture:
 * the breath in while the rings lift off the bud, the bloom while the core rises through the opening petals,
 * and the release the moment it arrives at the top.
 */
export const BEAT = {
  bloom: secondsAt(CORE_PATH[1]![0]),
  release: secondsAt(CORE_PATH[2]![0]),
} as const;

/** Seconds after waking that a relay's meridian reaches the gate. */
export const MERIDIAN_ARRIVES = BEAT.release + 6.5;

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
