import { readFileSync } from 'node:fs';
import { Box3, Triangle, Vector3 } from 'three';
import { expect, test, vi } from 'vitest';
import { WORLDS } from '../src/journey/worlds';
import { capture } from '../src/sim/world/save';
import { step, STEP } from '../src/sim/world/step';
import { continuumPilot } from '../src/worlds/continuum/pilot';
import { Shape } from '../src/worlds/continuum/shape';
import { passage, sanctuary, sanctuaryState } from '../src/worlds/continuum/play';
import { BASIN } from '../src/worlds/continuum/weir';

test('the final turn clears the broken arc at full bank and lift', async () => {
  const bytes = new Uint8Array(readFileSync('public/continuum/world.bin.gz'));
  const file = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(bytes));
  const shape = await Shape.load().finally(() => file.mockRestore());
  // Sweep the full steering range and the trailing camera along the last four kilometres.
  const corridor = [];
  for (let m = 6000; m <= 10200; m += 100) {
    const box = new Box3();
    for (const steer of [-380, 380]) {
      const { x, y, z } = passage(m, steer);
      box.expandByPoint(new Vector3(x, y, z));
      box.expandByPoint(new Vector3(x, y + 180, z));
    }
    corridor.push(box.expandByScalar(100));
  }
  const face = new Triangle(), bounds = new Box3();
  for (const part of shape.arc('arc0')) {
    const points = part.getAttribute('position'), index = part.index!;
    for (let i = 0; i < index.count; i += 3) {
      face.a.fromBufferAttribute(points, index.getX(i));
      face.b.fromBufferAttribute(points, index.getX(i + 1));
      face.c.fromBufferAttribute(points, index.getX(i + 2));
      bounds.setFromPoints([face.a, face.b, face.c]);
      if (corridor.some(box => box.intersectsBox(bounds) && box.intersectsTriangle(face))) throw new Error('Flight enters the arc');
    }
  }
});
