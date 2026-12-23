import { describe, expect, it } from 'vitest';
import { glassMeridian } from '../src/realms/glass-meridian';
import { HULL_RADIUS } from '../src/sim/craft';
import type { Vec3 } from '../src/sim/math';
import { Solids, type Triple } from '../src/sim/solids';
import { Bvh, Inspector } from './fit/fit';
import { scene, STATES, type State } from './fit/realm';

const [ASLEEP, , AWAKE] = STATES as [State, State, State];

/** Straight lines a hull's centre can visibly take through an opening, in the structure's own frame (y up). */
const PASSAGES: { label: string; id: string; state: State; from: Triple; to: Triple }[] = [
  { label: 'along the axis of the open gate', id: 'gate', state: AWAKE, from: [0, 56, -60], to: [0, 56, 60] },
  { label: 'low through the open gate', id: 'gate', state: AWAKE, from: [12, 4, -60], to: [12, 4, 60] },
  { label: 'under the great arch, below its orrery', id: 'arch', state: ASLEEP, from: [0, 80, -70], to: [0, 80, 70] },
  { label: 'under the great arch, beside its orrery', id: 'arch', state: ASLEEP, from: [50, 120, -70], to: [50, 120, 70] },
  { label: 'under a bridge span', id: 'bridge', state: ASLEEP, from: [102, 3, -60], to: [102, 3, 60] },
  { label: 'inside the risen astrolabe', id: 'astrolabe', state: AWAKE, from: [-170, 20, -40], to: [170, 20, -40] },
  { label: 'through an obelisk sighting ring', id: 'tide-3', state: ASLEEP, from: [-14.13, 72.744, 26.46], to: [14.13, 72.744, -26.46] },
];

/** How near the visible surface comes to a straight line. */
function visibleClearance(trees: readonly Bvh[], a: Vec3, b: Vec3): number {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 0.5);
  let least = Infinity;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
    least = trees.reduce((d, tree) => tree.distance(p, d), least);
  }
  return least;
}

describe('the stone a skiff meets', () => {
  it('holds all the visible stone and nothing past it', async () => {
    const { ghosts, phantoms } = new Inspector().inspect(await scene(ASLEEP));
    const worst = (found: { excess: number }[]) => Math.max(0, ...found.map((f) => f.excess));
    expect(worst(ghosts)).toBeLessThan(4.5);
    expect(worst(phantoms)).toBeLessThan(4);
  }, 60000);

  it('leaves open every opening a hull can visibly pass through', async () => {
    for (const { label, id, state, from, to } of PASSAGES) {
      const { pieces } = await scene(state);
      const at = glassMeridian.structures.find((s) => s.id === id)!.at;
      const place = ([x, y, z]: Triple): Vec3 => ({
        x: at.x + (x * Math.cos(at.yaw) + z * Math.sin(at.yaw)) * at.scale,
        y: at.y + y * at.scale,
        z: at.z + (-x * Math.sin(at.yaw) + z * Math.cos(at.yaw)) * at.scale,
      });
      const a = place(from);
      const b = place(to);
      const trees = pieces.flatMap((p) => p.parts.map((part) => new Bvh(part.triangles)));
      expect(visibleClearance(trees, a, b), `${label} looks passable`).toBeGreaterThan(HULL_RADIUS + 0.3);
      expect(new Solids(pieces.map((p) => p.solids)).clearFraction(a, b, HULL_RADIUS), `${label} is open`).toBe(1);
    }
  }, 60000);
});
