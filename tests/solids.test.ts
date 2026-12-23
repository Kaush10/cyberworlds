import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../src/sim/math';
import { newHit, placeSolid, Solids, type Placement, type Solid, type Triple } from '../src/sim/solids';

/** Small seeded generator, so a failure names the case that broke. */
const random = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

const between = (r: () => number, lo: number, hi: number) => lo + (hi - lo) * r();
const triple = (r: () => number, size: number): Triple => [between(r, -size, size), between(r, -size, size), between(r, -size, size)];

function randomSolid(r: () => number): Solid {
  const pick = r();
  if (pick < 0.4) {
    const a = triple(r, 8);
    // Every fourth capsule is a sphere: both ends in the same place.
    const b = r() < 0.25 ? ([...a] as Triple) : triple(r, 8);
    return { kind: 'capsule', a, b, r: between(r, 0.3, 3) };
  }
  if (pick < 0.7) {
    const n = triple(r, 1);
    const len = Math.hypot(...n) || 1;
    return { kind: 'ring', c: triple(r, 6), n: [n[0] / len, n[1] / len, n[2] / len], R: between(r, 2, 8), r: between(r, 0.3, 1.5) };
  }
  return { kind: 'box', c: triple(r, 6), h: [between(r, 0.5, 5), between(r, 0.5, 5), between(r, 0.5, 5)], yaw: between(r, -3, 3) };
}

const randomPlacement = (r: () => number): Placement => ({
  x: between(r, -300, 300),
  y: between(r, -10, 40),
  z: between(r, -300, 300),
  yaw: between(r, -Math.PI, Math.PI),
  scale: between(r, 0.4, 4),
});

/** Points on the surface, densely enough to bound the true distance from above. */
function surface(s: Solid): Vec3[] {
  const out: Vec3[] = [];
  const N = 48;
  if (s.kind === 'capsule') {
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const cx = s.a[0] + (s.b[0] - s.a[0]) * t;
      const cy = s.a[1] + (s.b[1] - s.a[1]) * t;
      const cz = s.a[2] + (s.b[2] - s.a[2]) * t;
      for (let j = 0; j < N; j++)
        for (let k = 0; k <= N / 2; k++) {
          const th = (j / N) * 2 * Math.PI;
          const ph = (k / (N / 2)) * Math.PI;
          out.push({ x: cx + s.r * Math.sin(ph) * Math.cos(th), y: cy + s.r * Math.cos(ph), z: cz + s.r * Math.sin(ph) * Math.sin(th) });
        }
    }
  } else if (s.kind === 'ring') {
    const [nx, ny, nz] = s.n;
    const helper: Triple = Math.abs(nx) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    let ux = helper[1] * nz - helper[2] * ny;
    let uy = helper[2] * nx - helper[0] * nz;
    let uz = helper[0] * ny - helper[1] * nx;
    const ul = Math.hypot(ux, uy, uz);
    ux /= ul;
    uy /= ul;
    uz /= ul;
    const vx = ny * uz - nz * uy;
    const vy = nz * ux - nx * uz;
    const vz = nx * uy - ny * ux;
    for (let i = 0; i < 4 * N; i++) {
      const a = (i / (4 * N)) * 2 * Math.PI;
      const rx = ux * Math.cos(a) + vx * Math.sin(a);
      const ry = uy * Math.cos(a) + vy * Math.sin(a);
      const rz = uz * Math.cos(a) + vz * Math.sin(a);
      for (let j = 0; j < N; j++) {
        const b = (j / N) * 2 * Math.PI;
        const out1 = s.R + s.r * Math.cos(b);
        const up = s.r * Math.sin(b);
        out.push({ x: s.c[0] + rx * out1 + nx * up, y: s.c[1] + ry * out1 + ny * up, z: s.c[2] + rz * out1 + nz * up });
      }
    }
  } else {
    const c = Math.cos(s.yaw);
    const sn = Math.sin(s.yaw);
    const M = 24;
    for (let face = 0; face < 6; face++) {
      const axis = face >> 1;
      const sign = face & 1 ? 1 : -1;
      for (let i = 0; i <= M; i++)
        for (let j = 0; j <= M; j++) {
          const l: Triple = [0, 0, 0];
          const [p, q] = [0, 1, 2].filter((k) => k !== axis) as [number, number];
          l[axis] = sign * s.h[axis]!;
          l[p] = (i / M) * 2 * s.h[p]! - s.h[p]!;
          l[q] = (j / M) * 2 * s.h[q]! - s.h[q]!;
          out.push({ x: s.c[0] + l[0] * c + l[2] * sn, y: s.c[1] + l[1], z: s.c[2] - l[0] * sn + l[2] * c });
        }
    }
  }
  return out;
}

const distanceTo = (points: Vec3[], p: Vec3) => Math.min(...points.map((q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)));

describe('solids', () => {
  it('measure every placed shape as the true distance to its surface', () => {
    const r = random(7);
    for (let n = 0; n < 60; n++) {
      const at = randomPlacement(r);
      const solid = placeSolid(randomSolid(r), at);
      const points = surface(solid);
      const solids = new Solids([[solid]]);
      for (let k = 0; k < 8; k++) {
        const anchor = points[Math.floor(r() * points.length)]!;
        const p = { x: anchor.x + between(r, -6, 6) * at.scale, y: anchor.y + between(r, -6, 6) * at.scale, z: anchor.z + between(r, -6, 6) * at.scale };
        const d = solids.nearest(p.x, p.y, p.z, 1e5, newHit()).distance;
        if (d <= 0.05) continue;
        // Sampled points over-estimate the distance by at most the sampling pitch.
        const truth = distanceTo(points, p);
        expect(d, `case ${n}.${k} ${solid.kind}`).toBeLessThanOrEqual(truth + 1e-6);
        expect(d, `case ${n}.${k} ${solid.kind}`).toBeGreaterThan(truth - 0.35 * at.scale);
      }
    }
  });

  it('never let the broadphase hide a nearer solid', () => {
    const r = random(11);
    for (let n = 0; n < 40; n++) {
      const structures = Array.from({ length: 1 + Math.floor(r() * 6) }, () => {
        const at = randomPlacement(r);
        return Array.from({ length: 1 + Math.floor(r() * 5) }, () => placeSolid(randomSolid(r), at));
      });
      const grouped = new Solids(structures);
      const flat = structures.flat();
      for (let k = 0; k < 40; k++) {
        const p = { x: between(r, -350, 350), y: between(r, -20, 80), z: between(r, -350, 350) };
        const reach = between(r, 5, 200);
        const fast = grouped.nearest(p.x, p.y, p.z, reach, newHit()).distance;
        const brute = Math.min(...flat.map((s) => new Solids([[s]]).nearest(p.x, p.y, p.z, 1e9, newHit()).distance));
        if (brute <= reach) expect(fast, `case ${n}.${k}`).toBeCloseTo(brute, 9);
        else expect(fast, `case ${n}.${k}`).toBeGreaterThan(reach);
      }
    }
  });

  it('stop a swept sphere where a fine march first touches stone, and never later', () => {
    const r = random(23);
    let checked = 0;
    for (let n = 0; n < 300; n++) {
      const at = randomPlacement(r);
      const solids = new Solids([Array.from({ length: 1 + Math.floor(r() * 4) }, () => placeSolid(randomSolid(r), at))]);
      const radius = between(r, 0.3, 2);
      const from = { x: at.x + between(r, -40, 40), y: at.y + between(r, -20, 40), z: at.z + between(r, -40, 40) };
      if (solids.nearest(from.x, from.y, from.z, 1e5, newHit()).distance < radius) continue;
      const length = between(r, 5, 40);
      const dir = triple(r, 1);
      const len = Math.hypot(...dir);
      const to = { x: from.x + (dir[0] / len) * length, y: from.y + (dir[1] / len) * length, z: from.z + (dir[2] / len) * length };
      let truth = 1;
      for (let i = 0; i <= 4000; i++) {
        const t = i / 4000;
        const hit = solids.nearest(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, from.z + (to.z - from.z) * t, 1e5, newHit());
        if (hit.distance < radius) {
          truth = t;
          break;
        }
      }
      const fraction = solids.clearFraction(from, to, radius);
      expect(fraction, `case ${n}`).toBeLessThanOrEqual(truth + 0.05 / length);
      expect(fraction, `case ${n}`).toBeGreaterThan(truth - 0.3 / length);
      checked++;
    }
    expect(checked).toBeGreaterThan(150);
  });

  it('always name a way out, even from the very middle of a shape', () => {
    const shapes: Solid[] = [
      { kind: 'capsule', a: [0, -9, 0], b: [0, 9, 0], r: 2 },
      { kind: 'capsule', a: [0, -9, 0], b: [0, 9, 0], r: 2, rb: 1.9 },
      { kind: 'capsule', a: [0, 0, 0], b: [0, 0, 0], r: 2 },
      { kind: 'ring', c: [-5, 0, 0], n: [0, 1, 0], R: 5, r: 1 },
      { kind: 'ring', c: [-5, 0, 0], n: [0, 1, 0], R: 5, r: 1, h: 1 },
      { kind: 'box', c: [0, 0, 0], h: [2, 2, 2], yaw: 0 },
    ];
    for (const shape of shapes) {
      const hit = new Solids([[shape]]).nearest(0, 0, 0, 100, newHit());
      expect(Math.hypot(hit.nx, hit.ny, hit.nz), JSON.stringify(shape)).toBeCloseTo(1, 3);
    }
  });

  it('feel a capsule whose ends meet as the sphere it is', () => {
    const sphere = new Solids([[{ kind: 'capsule', a: [0, 0, 0], b: [0, 0, 0], r: 2 }]]);
    const hit = sphere.nearest(5, 0, 0, 100, newHit());
    expect(hit.distance).toBeCloseTo(3, 9);
    expect(hit.nx).toBeCloseTo(1, 9);
    expect(sphere.clearFraction({ x: -10, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, 1)).toBeCloseTo(7 / 20, 2);
  });
});
