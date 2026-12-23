import { describe, expect, it } from 'vitest';
import { feel, judge } from './felt';
import { manoeuvreStart, meridianAt, meridianManoeuvres, PERSONAS, record, type Frame, type Leg } from './journey';
import type { Game } from '../src/sim/game';

const [beginner, expert, stick] = PERSONAS as [(typeof PERSONAS)[number], (typeof PERSONAS)[number], (typeof PERSONAS)[number]];
const speed = (f: Frame): number => Math.hypot(f.vx, f.vz);

/** A leg that holds the same hands for a while. */
const hold = (seconds: number, steer: number): Leg => {
  let start = -1;
  return {
    label: steer ? 'held' : 'straight',
    wish: (_g, t, w) => {
      if (start < 0) start = t;
      Object.assign(w, { steer, throttle: 1, climb: 0 });
    },
    done: (_g, t) => start >= 0 && t - start > seconds,
  };
};

/** Flies a full turn held for three seconds and let go, and measures the arc and how the release eases out. */
function heldTurn(game: Game) {
  const flight = record(expert, 60, [hold(1, 0), hold(3, 1), hold(2.5, 0)], game, 20);
  const felt = feel(flight.frames);
  const frames = flight.frames;
  const pressed = frames.findIndex((f) => f.steer > 0.5);
  const released = frames.findIndex((f, i) => i > pressed && f.steer < 0.5);
  let arc = 0;
  for (let i = pressed + 1; i <= released; i++) arc += Math.atan2(Math.sin(frames[i]!.yaw - frames[i - 1]!.yaw), Math.cos(frames[i]!.yaw - frames[i - 1]!.yaw));
  const after = (series: number[]): number => Math.max(...series.slice(released, released + 120));
  return { arc: Math.abs(arc) * (180 / Math.PI), yawAccel: after(felt.yawAccel), rollAccel: after(felt.rollAccel), horizon: after(felt.rollRate) };
}

describe('a full turn held for three seconds', () => {
  it('carves a long, generous arc on the water and rolls out of it without a yank', () => {
    const turn = heldTurn(meridianAt({ x: 450, z: 250, yaw: -Math.PI / 2, speed: 36 }));
    expect(turn.arc).toBeGreaterThan(110);
    expect(turn.arc).toBeLessThan(145);
    expect(turn.yawAccel).toBeLessThan(3.5);
    expect(turn.rollAccel).toBeLessThan(8);
    expect(turn.horizon).toBeLessThan(5);
  });

  it('rolls out of a banked turn in the air without snapping the hull or the horizon level', () => {
    const turn = heldTurn(meridianAt({ x: 450, y: 60, z: 250, yaw: -Math.PI / 2, speed: 40 }));
    expect(turn.yawAccel).toBeLessThan(4);
    expect(turn.rollAccel).toBeLessThan(15);
    expect(turn.horizon).toBeLessThan(20);
  });
});

describe('warm air', () => {
  it('leaves a hull skimming through the foot of a thermal on the water until its wings open', () => {
    const game = meridianAt({ x: 150, z: 300, yaw: Math.PI, speed: 56 });
    const through: Leg = { ...hold(0, 0), done: (g) => g.craft.z > 500 };
    const frames = record(stick, 60, [through], game, 20).frames;
    expect(Math.max(...frames.map((f) => f.height))).toBeLessThan(1.2);
  });
});

describe('dives at three angles, a splashdown mid-turn and a run out past the edge of the realm', () => {
  it.each([
    ['expert', 60, expert],
    ['beginner', 144, beginner],
  ] as const)('stay level and smooth for a %s pilot at %i Hz, and a bold dive keeps its speed on the water', (_name, hz, persona) => {
    const flight = record(persona, hz, meridianManoeuvres(), manoeuvreStart(), 300);
    expect(flight.finished, `reached ${flight.legs.at(-1)!.label}`).toBe(true);
    const felt = judge(flight.frames);
    expect(felt.horizonRate).toBeLessThan(30);
    expect(felt.craftJerk).toBeLessThan(1600);
    expect(felt.gazeRate).toBeLessThan(2);
    expect(felt.offScreen).toBe(0);
    const landed = flight.frames.findIndex((f) => f.leg === 'carve out');
    const later = flight.frames.find((f) => f.t > flight.frames[landed]!.t + 1)!;
    // Well over the water's own cruise of 36 m/s, a second after the hull settles.
    expect(speed(flight.frames[landed]!)).toBeGreaterThan(62);
    expect(speed(later)).toBeGreaterThan(55);
  }, 30_000);
});
