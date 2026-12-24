import { readFileSync } from 'node:fs';
import { Box3, type BufferAttribute, type Mesh, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, expect, it } from 'vitest';
import { morphWeights, PARTS, TARGETS } from '../src/voyager/pose';

const file = readFileSync('public/models/voyager.glb');
const parts: Mesh[] = [];
let triangles = 0;

beforeAll(async () => {
  await MeshoptDecoder.ready;
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer, '');
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const name = (PARTS as readonly string[]).includes(mesh.name) ? mesh.name : mesh.parent!.name;
    if (name.startsWith('far_')) return;
    parts.push(mesh);
    triangles += mesh.geometry.index!.count / 3;
  });
});

/** Metres across, up and along that it takes up in a form. */
function size(form: { water: number; flight: number; rest: number }): Vector3 {
  const weights = morphWeights(form);
  const box = new Box3();
  const p = new Vector3();
  const d = new Vector3();
  for (const mesh of parts) {
    const { attributes, morphAttributes } = mesh.geometry;
    const dict = mesh.morphTargetDictionary;
    for (let i = 0; i < attributes.position!.count; i++) {
      p.fromBufferAttribute(attributes.position as BufferAttribute, i);
      if (dict) TARGETS.forEach((t, k) => p.addScaledVector(d.fromBufferAttribute(morphAttributes.position![dict[t]!] as BufferAttribute, i), weights[k]!));
      box.expandByPoint(p.applyMatrix4(mesh.matrixWorld));
    }
  }
  return box.getSize(new Vector3());
}

it('keeps the sizes that are settled: 5 m long on water, 9 m across in the air, 2.4 m tall at rest', () => {
  expect(parts).toHaveLength(PARTS.length);
  expect(size({ water: 1, flight: 0, rest: 0 }).z).toBeCloseTo(5, 1);
  expect(size({ water: 0, flight: 1, rest: 0 }).x).toBeCloseTo(9, 1);
  expect(Math.abs(size({ water: 0, flight: 0, rest: 1 }).y - 2.4)).toBeLessThan(0.16);
});

it('stays inside its budget of triangles and bytes', () => {
  expect(triangles).toBeLessThanOrEqual(40000);
  expect(file.byteLength).toBeLessThan(1.5 * 1024 * 1024);
});
