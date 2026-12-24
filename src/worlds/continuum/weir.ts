import { BufferAttribute, BufferGeometry, Vector2 } from 'three';

/** The lip: a curved weir that keeps the sea out of the basin. Its line in the design's axes, east and north. */
const LINE = [[-1392, 8232], [700, 8120], [4900, 6300], [2650, 1700]] as const;
export const BASIN = -16;

/** Centre, radius, ridge height and bearing of each inhabited spit. */
export const SPITS = [
  [948, -6492, 42, 16, 0.38], [1068, -6628, 58, 23, 1.22],
  [736, -6642, 51, 17, 0.84], [886, -6870, 80, 41, 1.72],
  [491, -6834, 64, 19, 0.15], [384, -7142, 90, 48, -0.33],
  [685, -7255, 53, 25, 2.9], [1200, -6250, 138, 69, -1.85],
  [-811, -7564, 134, 36, 1.1], [-617, -7388, 90, 26, 1.5],
] as const;

export interface Mark {
  /** Metres run from the north end; the place; the way along; the way in to the basin, which is right of it. */
  u: number;
  at: Vector2;
  along: Vector2;
  inward: Vector2;
}

/** The line, marked closer together near its north end, where people cross. */
export function marks(n: number, ease = 1.6): Mark[] {
  const at = (s: number) => {
    const r = 1 - s;
    const k = [r * r * r, 3 * s * r * r, 3 * s * s * r, s * s * s];
    return new Vector2(LINE.reduce((a, p, i) => a + p[0] * k[i]!, 0), LINE.reduce((a, p, i) => a + p[1] * k[i]!, 0));
  };
  const N = 4000;
  const line = Array.from({ length: N }, (_, i) => at(i / (N - 1)));
  const run = [0];
  for (let i = 1; i < N; i++) run.push(run[i - 1]! + line[i]!.distanceTo(line[i - 1]!));
  const total = run[N - 1]!;
  const out: Mark[] = [];
  let k = 0;
  for (let i = 0; i < n; i++) {
    const u = total * (i / (n - 1)) ** ease;
    while (k < N - 2 && run[k + 1]! < u) k++;
    const f = (u - run[k]!) / (run[k + 1]! - run[k]!);
    const along = line[k + 1]!.clone().sub(line[k]!).normalize();
    out.push({ u, at: line[k]!.clone().lerp(line[k + 1]!, f), along, inward: new Vector2(along.y, -along.x) });
  }
  return out;
}

export const LENGTH = marks(2)[1]!.u;

/** A strip along the lip. `profile` gives, for each step across, metres in from its line and the height; `aRun` is metres
 * along and how far across, 0 to 1. */
export function strip(line: readonly Mark[], profile: readonly (readonly [number, number])[], shift?: (u: number, k: number) => number): BufferGeometry {
  const m = profile.length;
  const p = new Float32Array(line.length * m * 3);
  const run = new Float32Array(line.length * m * 2);
  line.forEach((q, i) => profile.forEach(([off, h], k) => {
    const o = off + (shift?.(q.u, k) ?? 0);
    p.set([q.at.x + q.inward.x * o, h, -(q.at.y + q.inward.y * o)], (i * m + k) * 3);
    run.set([q.u, k / (m - 1)], (i * m + k) * 2);
  }));
  const index: number[] = [];
  for (let i = 0; i < line.length - 1; i++) for (let k = 0; k < m - 1; k++) {
    const a = i * m + k;
    index.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(p, 3));
  g.setAttribute('aRun', new BufferAttribute(run, 2));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}
