import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { FLOOR, lipOf, type Rock, type RockInfo, unpackRock } from '../src/worlds/mountain/rock';

const info = JSON.parse(readFileSync('public/mountain/mountain.json', 'utf8')) as RockInfo;
const bytes = gunzipSync(readFileSync('public/mountain/rock.bin.gz'));
const rock = unpackRock(info, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);

it('lets the rock down into the lake over more than one square, so the shore does not follow the grid', () => {
  const [, , , nx, ny] = info.grid;
  const drops: number[] = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const k = j * nx + i, dry = FLOOR + rock.stump[k]!;
    for (const next of [k + 1, k + nx]) {
      const wet = FLOOR + rock.stump[next]!;
      if (dry > 0 !== wet > 0) drops.push(Math.abs(dry - wet));
    }
  }
  drops.sort((a, b) => a - b);
  // Half the way round, the two points astride the waterline are no further apart than a slope of three in one.
  expect(drops.length).toBeGreaterThan(2000);
  expect(drops[Math.floor(drops.length / 2)]).toBeLessThan(12);
});

it('draws the lip as a line, though the grid only says yes or no', () => {
  // A cut across the grid at a slant: 5 across for every 3 up.
  const nx = 120, ny = 90, dx = 4, slant = Math.hypot(3, 5);
  const inside = (k: number) => ((3 * ((k % nx) - 60) + 5 * (Math.floor(k / nx) - 45) + 0.5) / slant) * dx;
  const cut = { info: { grid: [0, 0, dx, nx, ny] }, stump: Float32Array.from({ length: nx * ny }, (_, k) => (inside(k) > 0 ? NaN : -20)) } as unknown as Rock;
  const lip = lipOf(cut);
  let worst = 0;
  for (let k = 0; k < nx * ny; k++) {
    const i = k % nx, j = Math.floor(k / nx);
    if (i > 6 && j > 6 && i < nx - 7 && j < ny - 7 && Math.abs(inside(k)) < 4) worst = Math.max(worst, Math.abs(lip[k]! - inside(k)));
  }
  // Within a quarter of a square of where it was cut.
  expect(worst).toBeLessThan(1);
});
