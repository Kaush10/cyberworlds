import { describe, expect, it } from 'vitest';
import { REALMS } from '../src/realms/registry';
import { relaySolids } from '../src/realms/relay';
import { isLantern, streamDistance } from '../src/realms/waymarks';
import { Game } from '../src/sim/game';
import { newHit, Solids } from '../src/sim/solids';

describe.each(REALMS.filter((r) => r.world).map((r) => [r.name, r.world!] as const))('%s waymarks', (_, realm) => {
  const { waymarks } = new Game(realm);
  const water = realm.streams.filter((s) => s.medium === 'water');
  const monuments = new Solids([...realm.structures.map((s) => s.solids), ...realm.relays.flatMap((r) => [r.at, ...r.conduits].map(relaySolids))]);

  it('all stand on open water', () => {
    for (const w of waymarks) expect(realm.ground(w.at.x, w.at.z), `${w.kind} at ${w.at.x}, ${w.at.z}`).toBeLessThan(-1);
  });

  it('all stand clear of the monuments', () => {
    for (const w of waymarks) expect(monuments.nearest(w.at.x, 1, w.at.z, 60, newHit()).distance, `${w.kind} at ${w.at.x}, ${w.at.z}`).toBeGreaterThan(4);
  });

  it('keep every lantern out of the middle of every current', () => {
    for (const w of waymarks.filter((m) => isLantern(m.kind))) {
      for (const s of water) expect(streamDistance(s, w.at.x, w.at.z), `${s.id} at ${w.at.x}, ${w.at.z}`).toBeGreaterThan(s.radius * 0.6);
    }
  });

  it('walk each water stream as one evenly spaced procession', () => {
    realm.streams.forEach((s, i) => {
      if (s.medium !== 'water') return;
      const lamps = waymarks.filter((w) => w.stream === i && isLantern(w.kind)).sort((a, b) => a.along - b.along);
      for (let k = 1; k < lamps.length; k++) {
        const gap = Math.hypot(lamps[k]!.at.x - lamps[k - 1]!.at.x, lamps[k]!.at.z - lamps[k - 1]!.at.z);
        expect(gap, `${s.id} lamp ${k}`).toBeGreaterThan(30);
        expect(gap, `${s.id} lamp ${k}`).toBeLessThan(120);
      }
    });
  });

  it('light every water stream from its start to its end', () => {
    realm.streams.forEach((s, i) => {
      if (s.medium !== 'water') return;
      const along = waymarks.filter((w) => w.stream === i && isLantern(w.kind)).map((w) => w.along);
      expect(along.length, s.id).toBeGreaterThan(4);
      expect(Math.min(...along), s.id).toBeLessThan(0.1);
      expect(Math.max(...along), s.id).toBeGreaterThan(0.85);
    });
  });
});
