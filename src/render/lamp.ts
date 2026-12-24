import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

/**
 * The lamp of World I, whoever lights it: a banded seed of a shell, open along its under side, with the glass in its low
 * end. In glass radii, the glass's middle at the origin, the shell's length along x, uphill from the glass.
 */
type Sheet = (u: number, v: number) => Vector3;

function surface(m: number, n: number, p: Sheet): BufferGeometry {
  const at: number[] = [], index: number[] = [];
  for (let i = 0; i <= m; i++)
    for (let j = 0; j <= n; j++) {
      at.push(...p(i / m, j / n).toArray());
      const a = i * (n + 1) + j;
      if (i < m && j < n) index.push(a, a + n + 1, a + 1, a + n + 1, a + n + 2, a + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const round = (x: number, r: number, a: number) => new Vector3(x, -r * Math.cos(a), r * Math.sin(a));

export const lampGlassShape = () => surface(10, 20, (u, v) => round(-1.35 * Math.cos(u * Math.PI), 0.93 * Math.sin(u * Math.PI) + 1e-3, v * 2 * Math.PI));

export function lampShellShape(): BufferGeometry {
  const HALF = 2.5, MID = 0.75; // half its length, and how far its middle lies uphill of the glass's
  const seed = (t: number) => 1.18 * Math.max(1 - Math.abs(t) ** 2.3, 0) ** 0.72 + 0.015;
  // It stands open below: wide at the glass, closing to nothing uphill of it.
  const open = (t: number) => 2.15 * Math.max(1 - ((t + 0.4) / 0.75) ** 2, 0) ** 0.6;
  return surface(22, 16, (u, v) => {
    const t = -Math.cos(u * Math.PI), a = open(t);
    return round(MID + t * HALF, seed(t), a + v * (2 * Math.PI - 2 * a));
  });
}
