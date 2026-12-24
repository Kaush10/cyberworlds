import { describe, expect, it } from 'vitest';
import { placeVoyager } from '../../src/sim/world/body';
import { dist, v3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import { NO_HANDS, type Hands } from '../../src/sim/world/voyager';
import { ringOf } from '../../src/worlds/meridian/ring';
import { createMeridian, meridianState, restoreMeridian, type MeridianState } from '../../src/worlds/meridian/world';

/** Flies in from the sea with the given hands until it is on the water, and tells where it crossed the plane of the lens. */
function comeIn(hands: (s: MeridianState) => Partial<Hands>) {
  const world = createMeridian();
  const state = meridianState(world);
  const crossed: { t: number; x: number; s: number }[] = [];
  let was = ringOf(state.voyager.at);
  let slowest = Infinity;
  for (let k = 0; k < 120 / STEP && state.voyager.touch.medium === 'air'; k++) {
    step(world, state, { ...NO_HANDS, ...hands(state) }, STEP);
    const now = ringOf(state.voyager.at);
    if (was.z > 0 !== now.z > 0) crossed.push({ t: state.time, x: now.x, s: now.y });
    was = now;
    if (state.time < 35) slowest = Math.min(slowest, Math.hypot(state.voyager.vel.x, state.voyager.vel.y, state.voyager.vel.z));
  }
  return { state, crossed, slowest };
}

describe('the way in', () => {
  for (const [name, hands] of [['leaning into the light', { throttle: 1 }], ['with idle hands', {}]] as const)
    it(`${name}: forty to fifty-five seconds, through the tear, and down onto the water of the bay`, () => {
      const { state, crossed, slowest } = comeIn(() => hands);
      expect(state.voyager.touch.medium).toBe('water');
      expect(state.time).toBeGreaterThan(40);
      expect(state.time).toBeLessThan(55);
      expect(crossed.length).toBe(1);
      // Within the tear: between the lower lip and the upper, and west of the rim.
      expect(crossed[0]!.s).toBeGreaterThan(620);
      expect(crossed[0]!.s).toBeLessThan(1400);
      expect(slowest).toBeGreaterThan(50);
      expect(dist(state.voyager.at, v3(300, 0, -450))).toBeLessThan(250);
    });

  it('flown wide of the tear, it comes to the same water: by the wind round the horn, or drawn back to the tear', () => {
    const ways = [2.5, 4, 6, 9].flatMap((held) => [1, -1].map((side) => comeIn((s) => ({ throttle: 1, steer: s.time > 3 && s.time < 3 + held ? side : 0 }))));
    for (const { state } of ways) {
      expect(state.voyager.touch.medium).toBe('water');
      expect(state.time).toBeLessThan(90);
      // Set down where the bay is before it.
      expect(state.voyager.at.z).toBeLessThan(-150);
    }
    const round = ways.filter(({ crossed }) => crossed.every((c) => Math.hypot(c.x, c.s - 500) > 1500));
    expect(round.length).toBeGreaterThan(0);
  });
});

describe('the drive', () => {
  it('from the shard, to the drive, and back to the foot of the ribs on the swell takes less than forty-five seconds', () => {
    const world = createMeridian();
    const state = restoreMeridian(world, { act: 'shards', beats: ['shards'], latches: [], journey: 0 }, 0);
    placeVoyager(state.voyager, v3(372, 1.5, -390), 'skim', -0.9);
    const ear = world.plan.ears.find((e) => e.id === 'drive')!;
    let top = 0;
    let carried = 0;
    // It holds the call until the blade goes, and then does nothing at all.
    while (state.time < 45 && state.voyager.at.x < 1150) {
      const d = v3(ear.at.x - state.voyager.at.x, ear.at.y - state.voyager.at.y, ear.at.z - state.voyager.at.z);
      const l = Math.hypot(d.x, d.y, d.z);
      step(world, state, { ...NO_HANDS, signal: !state.story.beats.has('drive-broke'), aim: v3(d.x / l, d.y / l, d.z / l) }, STEP);
      const speed = Math.hypot(state.voyager.vel.x, state.voyager.vel.z);
      top = Math.max(top, speed);
      if (speed > 40) carried += speed * STEP;
    }
    expect(state.voyager.at.x).toBeGreaterThanOrEqual(1150);
    expect(state.time).toBeLessThan(36);
    expect(top).toBeGreaterThan(40);
    expect(carried).toBeGreaterThan(600);
  });
});
