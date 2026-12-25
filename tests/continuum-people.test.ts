import { InstancedBufferGeometry, Mesh, PerspectiveCamera } from 'three';
import { expect, it } from 'vitest';
import type { Realm } from '../src/worlds/continuum/air';
import { People, type Person } from '../src/worlds/continuum/people';
import type { Sparks } from '../src/worlds/continuum/sparks';
import { Way } from '../src/worlds/continuum/ways';

const path = new Way(new Float32Array([-50, 0, 0, 150, 0, 0]), new Float32Array([0, 200]));
/** One who set out `along` metres down the path, and `aside` to the right of it. */
const walker = (along: number, aside: number): Person => ({
  x: along, y: 0, z: aside, yaw: 0, size: 1, seed: 0.3, see: 999, pose: [2.5, 2.5, 0, 0.55, 0], who: 32, sight: 0, fires: [],
  walk: { way: path, go: -1, out: 0, sense: 1, foot: { x: 0, y: 0, z: 0, yaw: 0 } },
});
const sparks = { begin() {}, put() {}, send() {} } as unknown as Sparks;

/** Where everyone drawn stands, for an eye at the path's middle that looks north. */
function drawn(folk: Person[]) {
  const people = new People({ uReflect: { value: 0 } } as unknown as Realm, sparks);
  people.enter(folk);
  const camera = new PerspectiveCamera(60, 1.6, 0.1, 5000);
  camera.position.set(0, 2, 30);
  return (time: number) => {
    people.update(time, -1, camera, -100);
    return people.group.children.flatMap((mesh) => {
      const g = (mesh as Mesh<InstancedBufferGeometry>).geometry;
      mesh.onBeforeRender(...([] as unknown as Parameters<Mesh['onBeforeRender']>));
      const at = g.getAttribute('iAt');
      return Array.from({ length: g.instanceCount }, (_, i) => [at.getX(i), at.getZ(i)] as const);
    });
  };
}

it('carries a walker on from step to step without a jump', () => {
  const at = drawn([walker(35, 0)]);
  const track = Array.from({ length: 900 }, (_, i) => at(i / 60)[0]!);
  const strides = track.slice(1).map(([x, z], i) => Math.hypot(x - track[i]![0], z - track[i]![1]));
  expect(Math.max(...strides)).toBeLessThan(0.2);
  expect(track.at(-1)![0] - track[0]![0]).toBeGreaterThan(10);
});

it('draws who is in the picture, and not who walks behind the eye', () => {
  expect(drawn([walker(35, 0), walker(35, 90)])(1)).toHaveLength(1);
});
