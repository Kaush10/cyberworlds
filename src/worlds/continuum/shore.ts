import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Mesh, Vector3 } from 'three';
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
  const vertices: number[] = [], triangles: number[] = [], coarse: number[] = [];
  const boats: Raft[] = [];
  for (const [x, z, r, h, turn] of SPITS) {
    const c = Math.cos(turn), s = Math.sin(turn);
    const point = (along: number, across: number) => [x + c * along - s * across, z + s * along + c * across] as const;
    const top = BASIN + 1.65;
    const n = 23;
    const first = vertices.length / 3;
    // Broken basalt undercuts, then a ledge of pale stone, worn level.
    for (const [k, [width, height]] of ([[1.13, -5], [1, 0], [0.94, 1.65], [0.1, 1.65]] as const).entries()) {
      for (let i = 0; i < n; i++) {
        const a = i * 2 * Math.PI / n;
        const d = r * width * (1 + 0.07 * Math.sin(a * 5) + 0.05 * random());
        const [u, v] = point(Math.cos(a) * d, Math.sin(a) * d * 0.72);
        vertices.push(u, BASIN + height, v);
        if (!k) continue;
        const j = first + k * n + i, next = first + k * n + (i + 1) % n;
        triangles.push(j - n, j, next, j - n, next, next - n);
        coarse.push(j - n, j, next, j - n, next, next - n);
      }
    }
    // The ridge against the wind: beds of rock that broke back one above another, sheer to weather and stepped to lee.
    const [long, wide] = [36, 22], peaks = Array.from({ length: 4 }, (_, k) => [-0.27 + 0.19 * k + 0.07 * random(), 0.5 + 0.5 * random(), 0.09 + 0.05 * random()] as const);
    const bed = h / (5 + Math.round(h / 14)), seed = random() * 20;
    const grid = vertices.length / 3;
    for (let j = 0; j <= wide; j++) for (let i = 0; i <= long; i++) {
      const u = (i / long - 0.5) * 1.02, v = (j / wide - 0.5) * 0.74;
      const spine = 0.05 * Math.sin(u * 11 + seed), side = v - spine;
      const crest = Math.max(0.3, ...peaks.map(([at, high, w]) => high * Math.exp(-(((u - at) / w) ** 2) / 2)));
      const rough = 0.055 * Math.sin(u * 47 + seed) * Math.cos(v * 39 + seed * 2) + 0.03 * Math.sin(u * 97 + v * 71);
      const fall = Math.abs(side) / (side > 0 ? 0.3 : 0.19) + rough * 2.4;
      const raw = h * crest * (1 - fall ** 1.35) * Math.min(1, (0.51 - Math.abs(u)) * 7) + rough * h * 0.5;
      const step = Math.floor(raw / bed), part = raw / bed - step;
      const [a, b] = point((u - 0.06) * r, v * r);
      vertices.push(a, BASIN + (raw > 1 ? bed * (step + Math.min(1, part * 3.2) ** 2) + 0.12 * raw : -1), b);
      if (!i || !j) continue;
      const q = grid + j * (long + 1) + i;
      triangles.push(q - long - 2, q - 1, q - long - 1, q - long - 1, q - 1, q);
      if (i % 2 === 0 && j % 2 === 0) {
        const s00 = grid + (j - 2) * (long + 1) + (i - 2);
        const s10 = grid + (j - 2) * (long + 1) + i;
        const s01 = grid + j * (long + 1) + (i - 2);
        const s11 = q;
        coarse.push(s00, s01, s10, s10, s01, s11);
      }
    }
    for (const a of [-0.91, 0.04, 0.87]) {
      const [u, v] = point(0.8 * r * Math.cos(a), 0.57 * r * Math.sin(a));
      const hearth = { x: u, y: top, z: v, size: 1.2 + random(), now: 0 };
      fires.push(hearth);
      for (let k = 0; k < 4; k++) {
        const t = turn + a + k * Math.PI / 2;
        folk.push({ x: u + 3 * Math.cos(t), y: top, z: v + 3 * Math.sin(t), yaw: -t, size: 0.78 + random() * 0.42, seed: random(), see: random() * 8,
          pose: [2.7, 1.8, 0.7, 0, 0], who: k % 2 ? CARRIES : FEEDS, sight: -2.16, fires: [{ hearth, pull: 1 }], walk: null });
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
  const fullIndex = new BufferAttribute(new Uint32Array(triangles), 1);
  const mirrorIndex = new BufferAttribute(new Uint32Array(coarse), 1);
  g.setIndex(fullIndex);
  g.computeVertexNormals();
  const mesh = new Mesh(g, stone(realm, BASIN, true));
  return { mesh, boats, mirrored: (on: boolean) => void g.setIndex(on ? mirrorIndex : fullIndex) };
}
