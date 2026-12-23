import { describe, expect, it } from 'vitest';
import { glassMeridian } from '../src/realms/glass-meridian';
import { STEP } from '../src/sim/game';
import type { Vec3 } from '../src/sim/math';
import { World, type WorldEvent } from '../src/sim/world';

const run = (world: World, at: Vec3, seconds: number, events: WorldEvent[]) => {
  for (let t = 0; t < seconds; t += STEP) world.step(at, at, STEP, (e) => events.push(e));
};

const wake = (world: World, index: number, events: WorldEvent[] = []) => {
  const relay = world.realm.relays[index]!;
  for (const at of [...relay.conduits, relay.at]) {
    world.sendPulse(at, (e) => events.push(e));
    run(world, at, 1.2, events);
  }
  run(world, relay.at, 6.5, events);
  return events;
};

describe('relays', () => {
  it('answer only when the pulse actually reaches them', () => {
    const world = new World(glassMeridian);
    const relay = glassMeridian.relays[0]!.at;
    const far = { x: relay.x + 160, y: 2, z: relay.z };
    const events: WorldEvent[] = [];
    world.sendPulse(far, (e) => events.push(e));
    run(world, far, 2, events);
    expect(world.relays[0]!.phase).toBe('dormant');

    world.sendPulse({ ...far, x: relay.x + 60 }, (e) => events.push(e));
    run(world, far, 0.2, events);
    expect(world.relays[0]!.phase).toBe('dormant');
    run(world, far, 0.6, events);
    expect(world.relays[0]!.phase).toBe('awakening');
  });

  it('keep the chord relay silent until every tuning stone has sounded', () => {
    const world = new World(glassMeridian);
    const relay = glassMeridian.relays[1]!;
    const events: WorldEvent[] = [];
    world.sendPulse({ x: relay.at.x, y: 10, z: relay.at.z + 5 }, (e) => events.push(e));
    run(world, relay.at, 1.2, events);
    expect(world.relays[1]!.phase).toBe('dormant');
    wake(world, 1, events);
    expect(world.relays[1]!.phase).toBe('awake');
    expect(events.filter((e) => e.kind === 'conduit').map((e) => e.lit)).toEqual([1, 2, 3]);
  });

  it('give up their echo once, after the bloom has finished', () => {
    const events = wake(new World(glassMeridian), 0);
    expect(events.map((e) => e.kind)).toEqual(['pulse', 'relay', 'echo']);
  });

  it('cannot be spammed', () => {
    const world = new World(glassMeridian);
    const events: WorldEvent[] = [];
    for (let i = 0; i < 60; i++) {
      world.sendPulse({ x: 0, y: 0, z: 0 }, (e) => events.push(e));
      run(world, { x: 0, y: 0, z: 0 }, STEP, events);
    }
    expect(events).toHaveLength(1);
  });
});

describe('the realm', () => {
  it.each([
    [0, 1, 2],
    [2, 0, 1],
    [1, 2, 0],
  ])('opens its gate whatever order the relays wake in (%i, %i, %i)', (...order) => {
    const world = new World(glassMeridian);
    const events: WorldEvent[] = [];
    order.forEach((index, n) => {
      expect(world.gate).toBe('sealed');
      const before = world.awaken;
      wake(world, index, events);
      expect(world.awaken).toBeGreaterThan(before + 0.2);
      expect(world.isOpen('all')).toBe(n === 2);
    });
    expect(world.gate).toBe('opening');
    run(world, { x: 0, y: 0, z: 0 }, 10, events);
    expect(world.gate).toBe('open');
    expect(events.filter((e) => e.kind === 'gate-open')).toHaveLength(1);
  });

  it('lets the craft cross only through the ring, and only once open', () => {
    const { at } = glassMeridian.gate;
    const cross = (world: World, x: number, y: number) => {
      const events: WorldEvent[] = [];
      world.step({ x: at.x + x, y, z: at.z + 1 }, { x: at.x + x, y, z: at.z - 1 }, STEP, (e) => events.push(e));
      return events.some((e) => e.kind === 'gate-cross');
    };
    expect(cross(new World(glassMeridian), 0, 40)).toBe(false);
    const open = () => new World(glassMeridian, { relays: glassMeridian.relays.map(() => ({ awake: true, conduits: [] })), crossed: false });
    expect(cross(open(), 80, 40)).toBe(false);
    expect(cross(open(), 0, 130)).toBe(false);
    expect(cross(open(), 0, 2)).toBe(true);
    expect(cross(open(), 30, 70)).toBe(true);
  });

  it('comes back from its saved progress exactly as it was left', () => {
    const world = new World(glassMeridian);
    wake(world, 2);
    const stone = glassMeridian.relays[1]!.conduits[1]!;
    world.sendPulse(stone, () => {});
    run(world, stone, 1, []);
    const again = new World(glassMeridian, world.progress());
    expect(again.relays.map((r) => r.phase)).toEqual(['dormant', 'dormant', 'awake']);
    expect(again.relays[1]!.conduits).toEqual([false, true, false]);
    expect(again.progress()).toEqual(world.progress());
  });
});
