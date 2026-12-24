import { readFileSync } from 'node:fs';
import { Box3, type BufferAttribute, type Mesh, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, expect, it } from 'vitest';
import { FORMS, PLACES } from '../src/sim/shell';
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

/** The box that some of its parts fill in a form, in metres: across, up and along. */
function box(form: { water: number; flight: number; rest: number }, of = parts): Box3 {
  const weights = morphWeights(form);
  const filled = new Box3();
  const p = new Vector3();
  const d = new Vector3();
  for (const mesh of of) {
    const { attributes, morphAttributes } = mesh.geometry;
    const dict = mesh.morphTargetDictionary;
    for (let i = 0; i < attributes.position!.count; i++) {
      p.fromBufferAttribute(attributes.position as BufferAttribute, i);
      if (dict) TARGETS.forEach((t, k) => p.addScaledVector(d.fromBufferAttribute(morphAttributes.position![dict[t]!] as BufferAttribute, i), weights[k]!));
      filled.expandByPoint(p.applyMatrix4(mesh.matrixWorld));
    }
  }
  return filled;
}
const size = (form: Parameters<typeof box>[0]): Vector3 => box(form).getSize(new Vector3());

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

it('is where the movement thinks it is: every part, in every form', () => {
  const none = { water: 0, flight: 0, rest: 0 };
  const off: string[] = [];
  for (const form of FORMS)
    for (const part of PARTS) {
      const mesh = parts.find((m) => m.name === part || m.parent!.name === part)!;
      const real = box({ ...none, [form]: 1 }, [mesh]);
      const [at, filled] = [real.getCenter(new Vector3()).toArray(), real.getSize(new Vector3()).toArray()];
      const told = PLACES[form][part];
      if ([...at, ...filled].some((v, i) => Math.abs(v - [...told.at, ...told.size][i]!) > 0.02)) off.push(`${form} ${part}: { at: [${at.map((v) => +v.toFixed(3)).join(', ')}], size: [${filled.map((v) => +v.toFixed(3)).join(', ')}] }`);
    }
  expect(off).toEqual([]);
});
