import { describe, expect, it } from 'vitest';
import { glassMeridian } from '../src/realms/glass-meridian';
import { random } from '../src/sim/math';
import { Sea } from '../src/sim/sea';
import { bakeSeaMaps, sampleSeaMaps, setWavePhases, surfacePoint, waveUniforms } from '../src/render/waves';

const sea = new Sea(glassMeridian.sea, glassMeridian.ground);
const maps = bakeSeaMaps(glassMeridian.sea, glassMeridian.ground);
const rand = random(3);
/** Rest points over open sea, lagoon and shallows, at awkward times including a large one. */
const samples = Array.from({ length: 400 }, () => ({ x: (rand() - 0.5) * 2600, z: (rand() - 0.5) * 2600, time: rand() * 5000 }));

describe('the drawn sea', () => {
  it('puts every felt wave where the hull rides it', () => {
    const uniforms = waveUniforms(sea);
    let worst = 0;
    for (const { x, z, time } of samples) {
      setWavePhases(sea, time, uniforms.uWavePhase.value);
      const p = surfacePoint(uniforms, (sx, sz) => sampleSeaMaps(maps, 0, sx, sz), x, z);
      worst = Math.max(worst, Math.abs(p.y - sea.height(p.x, p.z, time)));
    }
    expect(worst).toBeLessThan(0.06);
  });

  it('marks the shoreline where the ground meets the water', () => {
    const islet = glassMeridian.islets.find((i) => Math.hypot(i.x, i.z) < 400)!;
    const offshore = (x: number) => sampleSeaMaps(maps, 3, x, islet.z);
    const coast = [islet.x + islet.radius * 0.5, islet.x + islet.radius * 1.6];
    expect(offshore(coast[0]!)).toBeLessThan(0);
    expect(offshore(coast[1]!)).toBeGreaterThan(0);
  });

  it('gives all standing rock a shoreline, however narrow', () => {
    for (let x = -1400; x <= 1400; x += 8) {
      for (let z = -1400; z <= 1400; z += 8) {
        if (glassMeridian.ground(x, z) > 4) expect(sampleSeaMaps(maps, 3, x, z)).toBeLessThan(0);
      }
    }
  });
});
