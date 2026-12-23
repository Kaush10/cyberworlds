import type { Ground } from '../sim/sea';
import type { Solid } from '../sim/solids';

/** Cells of the scan, metres across. */
const CELL = 3;
/** Ground that falls further than this per metre to a neighbour is a wall a hull meets, not a slope it rides. */
const SHEER = 1.4;
/** Below this the wall stands in water too deep for a keel to find. */
const FOOT = -3;

/**
 * Stone for the sheer faces of the land, where the hull cannot ride the ground up: the walls of sea stacks and the
 * cliffs of headlands. The ground is scanned around each site, and every cell standing over a sheer drop becomes a
 * round column as tall as the ground there. Round, and overlapping its neighbours, so a hull sliding along the face
 * is turned smoothly instead of catching on corners.
 */
export function cliffSolids(ground: Ground, sites: readonly { x: number; z: number; reach: number }[]): Solid[] {
  const solids: Solid[] = [];
  for (const site of sites) {
    const n = Math.ceil((2 * site.reach) / CELL);
    const x0 = site.x - (n * CELL) / 2;
    const z0 = site.z - (n * CELL) / 2;
    const h: number[] = [];
    for (let j = 0; j <= n + 1; j++) for (let i = 0; i <= n + 1; i++) h.push(ground(x0 + (i - 0.5) * CELL, z0 + (j - 0.5) * CELL));
    const at = (i: number, j: number) => h[j * (n + 2) + i]!;
    for (let j = 1; j <= n; j++)
      for (let i = 1; i <= n; i++) {
        const top = at(i, j);
        const low = Math.max(Math.min(at(i - 1, j), at(i + 1, j), at(i, j - 1), at(i, j + 1)), FOOT);
        if (top <= 0 || top - low <= SHEER * CELL) continue;
        const half = (CELL * 0.75) / 2;
        solids.push({ kind: 'ring', c: [x0 + (i - 0.5) * CELL, (top + low) / 2, z0 + (j - 0.5) * CELL], n: [0, 1, 0], R: half, r: half, h: (top - low) / 2 });
      }
  }
  return solids;
}
