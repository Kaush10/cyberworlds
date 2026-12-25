import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { type BufferGeometry, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { v3 } from '../src/sim/world/space';
import type { Shape } from '../src/sim/world/types';
import { type Land, readLand } from '../src/worlds/canopy/land';
import { lesserShape, trunkShape } from '../src/worlds/canopy/solids';
import { trees } from '../src/worlds/canopy/trees';

const land = readLand(JSON.parse(readFileSync('public/canopy/land.json', 'utf8')), new Uint8Array(gunzipSync(readFileSync('public/canopy/land.bin.gz'))) as never);
const wood = trees({}, {} as never, land);

/** The points a trunk is drawn through between the water and a height, where they stand in the world. */
function drawn(geometry: BufferGeometry, stands: Matrix4, high: number): Vector3[] {
  const at = geometry.getAttribute('position');
  return Array.from({ length: at.count }, (_, i) => new Vector3().fromBufferAttribute(at, i).applyMatrix4(stands)).filter((p) => p.y > 0 && p.y < high);
}
/** The farthest any of them is from where a body meets the trunk, metres. */
const off = (shape: Shape, points: Vector3[]) => Math.max(...points.map((p) => Math.abs(shape.near(p, v3()))));

/** Each lesser trunk by itself, so that no neighbour's bark is taken for its own, with the place it is drawn at. */
const lesser = () => {
  const eye = new PerspectiveCamera();
  eye.position.set(1e6, 0, 0);
  wood.update(eye);
  return land.info.lesser.map((tree, i) => {
    const stands = new Matrix4(), alone: Land = { ...land, info: { ...land.info, lesser: [tree] } };
    wood.lesserFar.getMatrixAt(i, stands);
    return { tree, stands, shape: lesserShape(alone) };
  });
};

it('has a body meet a lesser trunk where its bark is drawn, whichever way it is turned', () => {
  for (const { tree, stands, shape } of lesser())
    for (const mesh of [wood.lesserNear, wood.lesserFar]) expect(off(shape, drawn(mesh.geometry, stands, tree.top)), `the trunk at ${tree.at}`).toBeLessThan(0.05);
});

it('draws the fins of a lesser trunk as far out as a body feels them', () => {
  for (const { tree, stands, shape } of lesser().slice(0, 40)) {
    const bark = drawn(wood.lesserNear.geometry, stands, 30), y = Math.min(...bark.map((p) => p.y));
    const reach = Math.max(...bark.filter((p) => p.y < y + 0.01).map((p) => Math.hypot(p.x - tree.at[0], p.z - tree.at[1])));
    // Just past the longest fin that is drawn there is nothing to hit, all the way round.
    for (let k = 0; k < 720; k++) {
      const a = (k / 720) * 2 * Math.PI, past = v3(tree.at[0] + (reach + 0.5) * Math.cos(a), y, tree.at[1] + (reach + 0.5) * Math.sin(a));
      expect(shape.near(past, v3()), `the trunk at ${tree.at}, bearing ${a.toFixed(2)}`).toBeGreaterThan(0);
    }
  }
});

it('has a body meet a great trunk where its bark is drawn, to the top, and closes the bark behind it', () => {
  land.info.great.forEach((tree, i) => {
    for (const [mesh, around] of [[wood.great[i]!.near, 96], [wood.great[i]!.far, 32]] as const) {
      expect(off(trunkShape(tree), drawn(mesh.geometry, new Matrix4(), tree.fork + 80)), `the trunk at ${tree.at}`).toBeLessThan(0.05);
      const at = mesh.geometry.getAttribute('position'), [first, last] = [new Vector3(), new Vector3()];
      for (let j = 0; j < at.count; j += around + 1) expect(first.fromBufferAttribute(at, j).distanceTo(last.fromBufferAttribute(at, j + around))).toBeLessThan(0.01);
    }
  });
});
