import { describe, expect, it } from 'vitest';
import { v3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import { NO_HANDS } from '../../src/sim/world/voyager';
import { COAST, landAt } from '../../src/worlds/meridian/coast';
import { createMeridian, meridianState } from '../../src/worlds/meridian/world';

/** Where the Voyager is each half second of the way in, leaning into the light. */
function wayIn() {
  const world = createMeridian();
  const state = meridianState(world);
  const at = [];
  for (let k = 0; k < 30 / STEP; k++) {
    step(world, state, { ...NO_HANDS, throttle: 1 }, STEP);
    if (k % 60 === 0) at.push({ ...state.voyager.at });
  }
  return at;
}

describe('the coast', () => {
  const way = wayIn();

  it('leaves the way in clear', () => {
    const out = v3(0, 0, 0);
    const nearest = Math.min(...way.flatMap((p) => COAST.shapes.map((s) => s.near(p, out))));
    expect(nearest).toBeGreaterThan(8);
  });

  it('is close by all the way over the water, until the climb to the ring', () => {
    const stands = COAST.sites.flatMap((s) => s.placed);
    const low = way.slice(0, way.findIndex((p) => p.y > 150));
    expect(low.length).toBeGreaterThan(28);
    const furthest = Math.max(...low.map((p) => Math.min(...stands.map(({ at }) => Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z)))));
    expect(furthest).toBeLessThan(200);
  });

  it('stands on its own ground: no house, tree or stair hangs in the air or is buried', () => {
    const rooted = COAST.sites.flatMap((s) => s.placed).filter(({ piece }) => /house|cypress|pine|bush|stoa|rotunda|tower/.test(piece));
    expect(rooted.length).toBeGreaterThan(500);
    const off = rooted.filter(({ at }) => Math.abs(at.y - landAt(at.x, at.z)) > 2.5);
    expect(off).toEqual([]);
  });

  it('holds up the Voyager where it is drawn', () => {
    const isle = COAST.sites.find((s) => s.isle?.crown === 'tower')!.isle!;
    const [x, z] = [isle.x + isle.r * 0.3, isle.z];
    const top = landAt(x, z);
    expect(top).toBeGreaterThan(20);
    const ground = COAST.shapes.find((s) => s.is === 'isle' && s.at.x === isle.x && s.at.z === isle.z)!;
    expect(ground.near(v3(x, top + 5, z), v3(0, 0, 0))).toBeGreaterThan(0);
    expect(ground.near(v3(x, top - 5, z), v3(0, 0, 0))).toBeLessThan(0);
  });
});
