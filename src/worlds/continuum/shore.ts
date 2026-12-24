import { BufferGeometry, Float32BufferAttribute, Mesh, Vector3 } from 'three';
import { rng } from '../../sim/world/space';
import type { Realm } from './air';
import type { Hearth } from './fire';
import { CARRIES, FEEDS, type Person } from './people';
import type { Raft } from './rafts';
import { stone } from './stone';
import { BASIN, SPITS } from './weir';

/** Small spits on either side of the three calls. The flat ledges are the hearths'
 * actual ground. Each pair of reed boats is tied across the sheltered side. */
export function shore(realm: Realm, fires: Hearth[], folk: Person[]) {
  const random = rng(912);
  const vertices: number[] = [], triangles: number[] = [];
  const boats: Raft[] = [];
  for (const [x, z, r, h, turn] of SPITS) {
    const c = Math.cos(turn), s = Math.sin(turn);
    const point = (along: number, across: number) => [x + c * along - s * across, z + s * along + c * across] as const;
    const top = BASIN + 1.65;
    const n = 23;
    const first = vertices.length / 3;
    // Broken basalt undercuts, a ledge of pale stone, then a ridge against the wind.
    for (const [k, [width, height]] of ([[1.13, -5], [1, 0], [0.94, 1.65], [0.64, 1.65], [0.46, 3], [0.32, h * 0.63], [0.17, h]] as const).entries()) {
      for (let i = 0; i < n; i++) {
        const a = i * 2 * Math.PI / n;
        const ridge = k > 3;
        const d = r * width * (1 + 0.07 * Math.sin(a * 5) + 0.05 * random());
        const [u, v] = point(Math.cos(a) * d - (ridge ? 0.18 * r : 0), Math.sin(a) * d * 0.72);
        vertices.push(u, BASIN + height * (ridge ? 0.55 + 0.54 * random() : 1), v);
        if (!k) continue;
        const j = first + k * n + i, next = first + k * n + (i + 1) % n;
        triangles.push(j - n, j, next, j - n, next, next - n);
      }
    }
    const [cx, cz] = point(-0.18 * r, 0);
    const cap = vertices.length / 3;
    vertices.push(cx, BASIN + h * 0.73, cz);
    for (let i = 0; i < n; i++) triangles.push(cap - n + i, cap, cap - n + (i + 1) % n);
    for (const a of [-0.91, 0.04, 0.87]) {
      const [u, v] = point(0.8 * r * Math.cos(a), 0.57 * r * Math.sin(a));
      const hearth = { x: u, y: top, z: v, size: 1.2 + random(), now: 0 };
      fires.push(hearth);
      for (let k = 0; k < 4; k++) {
        const t = turn + a + k * Math.PI / 2;
        folk.push({ x: u + 3 * Math.cos(t), y: top, z: v + 3 * Math.sin(t), yaw: -t, size: 0.78 + random() * 0.42, seed: random(), see: random() * 8,
          pose: [2.7, 1.8, 0.7, 0, 0], who: k % 2 ? CARRIES : FEEDS, sight: -2.16, fires: [{ hearth, pull: 1 }], way: null });
      }
    }
    for (let i = 0; i < 2; i++) {
      const [u, v] = point(r * 1.09 + 10, i * 18 - 9);
      const fire = { x: u, y: BASIN + 0.68, z: v, size: 0.61, now: 0 };
      fires.push(fire);
      const [mx, mz] = point(0.78 * r, (i - 0.5) * 9);
      boats.push({ mooring: new Vector3(mx, top, mz), at: [u, BASIN, v, -turn + 0.12 * random()], fire, size: 1.23, kind: i ? 3 : 0, seed: random() });
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return { mesh: new Mesh(g, stone(realm, BASIN)), boats };
}
