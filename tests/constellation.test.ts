import { Group, type InstancedBufferGeometry, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { waylights } from '../src/render/constellation';
import type { WorldState } from '../src/sim/world/types';

/** The six lights, then the six threads between them, as one world's sky has them at a second of its clock: awake from the tenth. */
function sky(world: number, ...clock: number[]) {
  const mirror = new Group();
  const show = waylights({ shared: {}, mirror }, world, 90);
  for (const time of clock) show({ time, story: { act: time < 10 ? 'visit' : 'after' } } as WorldState);
  const mesh = mirror.children[0] as Mesh<InstancedBufferGeometry>;
  const lit = [...mesh.geometry.getAttribute('iLit').array].map((v) => v > 0);
  return { shown: mesh.visible, stars: lit.slice(0, 6), threads: lit.slice(6).filter(Boolean).length };
}
const first = (n: number) => Array.from({ length: 6 }, (_, i) => i < n);

describe('the lights of the worlds already woken', () => {
  it('stand in the sky of each world after them, and none in the first', () => {
    expect(sky(0, 0).shown).toBe(false);
    for (let world = 1; world < 6; world++) expect(sky(world, 0).stars).toEqual(first(world));
  });

  it('are joined by the world\'s own soon after it wakes, and it stays', () => {
    for (let world = 0; world < 6; world++) {
      expect(sky(world, 0, 10).stars).toEqual(first(world));
      expect(sky(world, 0, 10, 16).stars).toEqual(first(world + 1));
      expect(sky(world, 0, 10, 300).stars).toEqual(first(world + 1));
    }
  });

  it('are strung together as they come, and the sixth closes the ring', () => {
    expect([0, 1, 2, 3, 4, 5].map((world) => sky(world, 0, 10, 300).threads)).toEqual([0, 1, 2, 3, 4, 6]);
  });
});
