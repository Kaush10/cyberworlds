import { expect, it } from 'vitest';
import { surfaceTangents } from '../src/voyager/tangents';

const N = 9;
/** A square sheet bent by `bend`, as places. */
const sheet = (bend: (u: number, v: number) => [number, number, number]): Float32Array =>
  new Float32Array(Array.from({ length: N * N }, (_, i) => bend((i % N) / (N - 1), Math.floor(i / N) / (N - 1))).flat());
const faces = Array.from({ length: (N - 1) ** 2 }, (_, i) => {
  const a = i + Math.floor(i / (N - 1));
  return [a, a + 1, a + N, a + 1, a + N + 1, a + N];
}).flat();

it('gives the normal of a sheet half way between two shapes, where the mean of their normals would be wrong', () => {
  const flat = sheet((u, v) => [u, v, 0]);
  // turned right over about the y axis and stretched: half way it stands on edge, leaning
  const over = sheet((u, v) => [-u, v, u * 1.5]);
  const move = over.map((x, i) => x - flat[i]!);
  const up = Float32Array.from({ length: N * N * 3 }, (_, i) => (i % 3 === 2 ? 1 : 0));
  const [across, along] = [0, 1].map(() => [new Float32Array(N * N * 3), new Float32Array(N * N * 3)]);
  surfaceTangents(up, faces, [flat, move], across!, along!);
  for (const w of [0, 0.25, 0.5, 1]) {
    // the sheet spans (1 - 2w, 0, 1.5w) and (0, 1, 0), so its normal is their cross product
    const [x, z] = [-1.5 * w, 1 - 2 * w];
    const l = Math.hypot(x, z);
    for (let i = 0; i < N * N; i++) {
      const [p, q] = [across!, along!].map((t) => [0, 1, 2].map((k) => t[0]![i * 3 + k]! + w * t[1]![i * 3 + k]!));
      const n = [p![1]! * q![2]! - p![2]! * q![1]!, p![2]! * q![0]! - p![0]! * q![2]!, p![0]! * q![1]! - p![1]! * q![0]!];
      const s = Math.hypot(...n);
      expect((n[0]! * x + n[2]! * z) / (l * s)).toBeCloseTo(1, 5);
    }
  }
});
