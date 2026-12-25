import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { readLand } from '../src/worlds/canopy/land';
import { strew } from '../src/worlds/canopy/lilies';
import { SEEDS } from '../src/worlds/canopy/play';

const bytes = gunzipSync(readFileSync('public/canopy/land.bin.gz'));
const land = readLand(JSON.parse(readFileSync('public/canopy/land.json', 'utf8')), new Uint8Array(bytes) as never);
const leaves = strew(land, SEEDS);

it('floats the lilies on open water, clear of the great trees', () => {
  expect(leaves.length).toBeGreaterThan(400);
  for (const { at: [x, z] } of leaves) {
    expect(land.ground.at(x, z)).toBeLessThan(0);
    for (const t of land.info.great) expect(Math.hypot(x - t.at[0], z - t.at[1])).toBeGreaterThan(t.radius);
  }
});

it('has each seed wake lilies of its own close by', () => {
  SEEDS.forEach((seed, s) => {
    const own = leaves.filter((l) => l.by[0] === s);
    expect(own.filter((l) => l.by[1] < 250).length).toBeGreaterThan(20);
    for (const { at: [x, z], by: [, away] } of own) expect(away).toBeCloseTo(Math.hypot(x - seed.x, z - seed.z), 3);
  });
});
