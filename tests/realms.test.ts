import { describe, expect, it } from 'vitest';
import { REALMS } from '../src/realms/registry';
import { Flow, newFlow } from '../src/sim/flow';
import { Game } from '../src/sim/game';
import { vec, type Vec3 } from '../src/sim/math';
import { newHit } from '../src/sim/solids';
import { Pilot } from './pilot';

describe('realm atlas', () => {
  it('charts seven distinct realms and opens the first', () => {
    expect(REALMS).toHaveLength(7);
    expect(new Set(REALMS.map((r) => r.id)).size).toBe(7);
    expect(REALMS.map((r) => r.numeral)).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']);
    expect(REALMS[0]!.world).not.toBeNull();
  });
});

describe.each(REALMS.filter((r) => r.world).map((r) => [r.name, r.world!] as const))('%s', (_, realm) => {
  const game = () => new Game(realm);

  it('starts the craft afloat, in open water, clear of stone', () => {
    const g = game();
    expect(realm.ground(realm.spawn.x, realm.spawn.z)).toBeLessThan(-3);
    expect(g.solids.nearest(g.craft.x, g.craft.y, g.craft.z, 500, newHit()).distance).toBeGreaterThan(20);
  });

  it('has no sudden step in the ground, above or below the water', () => {
    // Ground is found through a 64 m grid, so a seam would sit on a multiple of 64.
    const jump = (x: number, z: number, dx: number, dz: number) => Math.abs(realm.ground(x + dx, z + dz) - realm.ground(x - dx, z - dz));
    let worst = 0;
    for (let edge = -1472; edge <= 1472; edge += 64) {
      for (let along = -1500; along < 1500; along += 12) {
        worst = Math.max(worst, jump(edge, along, 0.001, 0), jump(along, edge, 0, 0.001));
      }
    }
    expect(worst).toBeLessThan(0.2);
  });

  it('lets the beach round every relay island shelve into the water, even where a current runs up to it', () => {
    for (const { at } of realm.relays.slice(0, 2)) {
      let steepest = 0;
      for (let turn = 0; turn < 72; turn++) {
        const dx = Math.sin((turn * Math.PI) / 36);
        const dz = Math.cos((turn * Math.PI) / 36);
        for (let r = 16; r < 60; r++) {
          const near = realm.ground(at.x + dx * r, at.z + dz * r);
          if (near > -4 && near < 2) steepest = Math.max(steepest, near - realm.ground(at.x + dx * (r + 1), at.z + dz * (r + 1)));
        }
      }
      expect(steepest).toBeLessThan(1.4);
    }
  });

  it('leaves calm water round each relay on the sea, so nobody is swept off while it wakes', () => {
    const all = new Flow(realm.streams, realm.thermals, realm.bounds);
    const out = newFlow();
    for (const { at } of realm.relays.slice(0, 2)) {
      for (let turn = 0; turn < 24; turn++) {
        const x = at.x + Math.sin((turn * Math.PI) / 12) * 42;
        const z = at.z + Math.cos((turn * Math.PI) / 12) * 42;
        expect(all.sample(vec(x, 1, z), 1, () => true, out).current).toBeLessThan(0.05);
      }
    }
  });

  it('carries the skiff along its currents briskly, but slowly enough to look around', () => {
    for (const stream of realm.streams.filter((s) => s.medium === 'water')) {
      const riding = game();
      const pilot = new Pilot(riding);
      riding.world.relays.forEach((r) => (r.phase = 'awake'));
      const [from, next] = stream.path as [Vec3, Vec3];
      Object.assign(riding.craft, { x: from.x, y: 0.4, z: from.z, yaw: Math.atan2(from.x - next.x, from.z - next.z) });
      let top = 0;
      for (const p of stream.path.slice(1)) {
        pilot.seek(vec(p.x, 1, p.z), 40, 30);
        top = Math.max(top, Math.hypot(riding.craft.vx, riding.craft.vz));
      }
      expect(top, stream.id).toBeGreaterThan(48);
      expect(top, stream.id).toBeLessThan(64);
    }
  });

  it('keeps every water stream over navigable water and clear of stone', () => {
    const { solids } = game();
    for (const stream of realm.streams.filter((s) => s.medium === 'water')) {
      for (let i = 0; i + 1 < stream.path.length; i++) {
        const a = stream.path[i]!;
        const b = stream.path[i + 1]!;
        for (let t = 0; t <= 1; t += 0.1) {
          const p = vec(a.x + (b.x - a.x) * t, 1, a.z + (b.z - a.z) * t);
          expect(realm.ground(p.x, p.z), `${stream.id} ${i} ${t}`).toBeLessThan(2.5);
          expect(solids.nearest(p.x, p.y, p.z, 60, newHit()).distance, `${stream.id} ${i} ${t}`).toBeGreaterThan(4);
        }
      }
    }
  });
});

describe('The Glass Meridian, played through', () => {
  it('speaks each echo only once the realm has finished showing what woke', () => {
    const realm = REALMS[0]!.world!;
    const tide = realm.relays[0]!;
    const state = (awake: boolean) => (r: { conduits: readonly unknown[] }) => ({ awake, conduits: r.conduits.map(() => awake) });
    const others = realm.relays.slice(1);
    for (const { woken, shown } of [
      { woken: false, shown: tide.revealSeconds },
      // The last relay to wake opens the gate, which is shown in its turn before anything is said.
      { woken: true, shown: 15 },
    ]) {
      const relays = [state(false)(tide), ...others.map(state(woken))];
      const game = new Game(realm, { progress: { relays, crossed: false }, craft: { x: tide.at.x + 28, y: 0.4, z: tide.at.z + 28, yaw: 0 } });
      const pilot = new Pilot(game);
      pilot.fly(1.3, { pulse: true });
      expect(game.world.relays[0]!.phase).toBe('awakening');
      const spoken = () => pilot.events.some((e) => e.kind === 'echo');
      pilot.fly(shown - 4, {});
      expect(spoken()).toBe(false);
      pilot.fly(4, {});
      expect(spoken()).toBe(true);
    }
  });

  it('can be finished from title to gate with nothing but the pilot controls', () => {
    const realm = REALMS[0]!.world!;
    const game = new Game(realm);
    const pilot = new Pilot(game);
    const relay = (i: number) => realm.relays[i]!.at;
    const ring = (at: { x: number; z: number }, gap: number, angle: number) => vec(at.x + Math.sin(angle) * gap, 1, at.z + Math.cos(angle) * gap);
    const pulse = () => pilot.fly(1.3, { pulse: true });

    expect(pilot.seek(vec(-20, 1, 540), 25, 20)).toBe(true);
    expect(pilot.seek(vec(-240, 1, 368), 30, 20)).toBe(true);
    expect(pilot.seek(ring(relay(0), 40, 0.8), 22, 20)).toBe(true);
    pulse();
    expect(game.world.relays[0]!.phase).toBe('awakening');

    expect(pilot.seek(vec(-150, 1, -130), 30, 30)).toBe(true);
    for (const stone of realm.relays[1]!.conduits) {
      expect(pilot.seek(vec(stone.x, 1, stone.z), 45, 40)).toBe(true);
      pulse();
    }
    expect(game.world.relays[1]!.conduits).toEqual([true, true, true]);
    expect(pilot.seek(vec(relay(1).x, 1, relay(1).z), 60, 40)).toBe(true);
    pulse();
    expect(game.world.relays[1]!.phase).not.toBe('dormant');

    const warm = realm.thermals[0]!;
    expect(pilot.seek(vec(warm.x, 1, warm.z), 40, 60)).toBe(true);
    let highest = 0;
    for (let i = 0; i < 60 && highest < 235; i++) {
      pilot.seek(vec(warm.x + 26 * Math.sin(i), 260, warm.z + 26 * Math.cos(i)), 20, 1);
      highest = Math.max(highest, game.craft.y);
    }
    expect(highest).toBeGreaterThan(230);
    expect(pilot.seek(vec(relay(2).x, relay(2).y + 14, relay(2).z), 60, 25)).toBe(true);
    pulse();
    expect(game.world.relays[2]!.phase).not.toBe('dormant');

    pilot.fly(8, { throttle: 0.5 });
    expect(['opening', 'open']).toContain(game.world.gate);
    expect(pilot.seek(vec(0, 60, -300), 80, 60)).toBe(true);
    pilot.seek(vec(0, 40, -790), 20, 40);
    expect(game.world.gate).toBe('crossed');
    expect(game.phase).toBe('epilogue');
    expect(pilot.events.filter((e) => e.kind === 'echo')).toHaveLength(3);
  });
});
