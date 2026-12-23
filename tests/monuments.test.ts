import { AnimationClip, Group, MeshBasicMaterial, Object3D, Scene, VectorKeyframeTrack } from 'three';
import { describe, expect, it } from 'vitest';
import { glassMeridian } from '../src/realms/glass-meridian';
import { RELAY_MODEL } from '../src/realms/relay';
import type { Model } from '../src/render/assets';
import type { RenderContext, RenderFrame } from '../src/render/contract';
import { createMonuments } from '../src/render/monuments';
import type { Surfaces } from '../src/render/surfaces';
import { Game, STEP, type GameEvent } from '../src/sim/game';

const PART: Record<string, string> = { 'meridian-gate': 'gate_door', [RELAY_MODEL]: 'relay_door' };

/** A stand-in for each sculpt: one moving part, raised ten metres by its clip. */
function standIn(name: string): Model {
  const scene = new Group();
  const part = PART[name] ?? 'door';
  for (const node of ['obelisk_a', 'obelisk_b', 'obelisk_c', part]) scene.add(Object.assign(new Object3D(), { name: node }));
  // The relay's part also turns once it has woken, so the clip and the spin share one node.
  if (name === RELAY_MODEL) scene.getObjectByName(part)!.userData.spin = 1;
  const clip = (id: string) => new AnimationClip(id, 1, [new VectorKeyframeTrack(`${part}.position`, [0, 1], [0, 0, 0, 0, 10, 0])]);
  return { scene, clips: [clip('open'), clip('awaken')] };
}

const surfaces: Surfaces = { get: () => new MeshBasicMaterial(), dispose: () => {} };

const raise = (game: Game) => {
  const names = [RELAY_MODEL, ...glassMeridian.structures.map((s) => s.model)];
  const scene = new Scene();
  const ctx = { scene, realm: glassMeridian, game } as unknown as RenderContext;
  return { scene, monuments: createMonuments(ctx, surfaces, new Map(names.map((n) => [n, standIn(n)]))) };
};

const relayDoors = (scene: Scene) => {
  const doors: Object3D[] = [];
  scene.traverse((o) => o.name === 'relay_door' && doors.push(o));
  return doors;
};

describe('monuments', () => {
  it('open the gate with the world, not ahead of it', () => {
    const game = new Game(glassMeridian, {
      progress: { relays: [{ awake: true, conduits: [] }, { awake: true, conduits: [] }, { awake: false, conduits: [] }], crossed: false },
      craft: { x: 0, y: 1, z: 0, yaw: 0 },
    });
    const { scene, monuments } = raise(game);
    const door = scene.getObjectByName('gate_door')!;
    const frame = { dt: STEP } as RenderFrame;

    game.world.relays[2]!.phase = 'awakening';
    const events: GameEvent[] = [];
    let openedAt = -1;
    let halfAt = -1;
    for (let t = 0; t < 20; t += STEP) {
      game.world.step(game.craft, game.craft, STEP, (e) => events.push(e));
      monuments.update(frame);
      if (openedAt < 0 && events.some((e) => e.kind === 'gate-open')) {
        openedAt = t;
        expect(door.position.y, 'the gate is still shut when the world says it begins to open').toBeLessThan(0.1);
      }
      if (halfAt < 0 && door.position.y >= 5) halfAt = t;
    }
    expect(openedAt).toBeGreaterThan(0);
    expect(halfAt - openedAt).toBeCloseTo(4.5, 0);
  });

  it('show a resumed realm in its final pose from the first frame, with no replay', () => {
    const awake = { awake: true, conduits: [] };
    const game = new Game(glassMeridian, { progress: { relays: [awake, awake, awake], crossed: false }, craft: { x: 0, y: 1, z: 0, yaw: 0 } });
    const { scene, monuments } = raise(game);
    monuments.update({ dt: 0 } as RenderFrame);
    expect(scene.getObjectByName('gate_door')!.position.y).toBeCloseTo(10, 2);
    const doors = relayDoors(scene);
    expect(doors).toHaveLength(glassMeridian.relays.reduce((n, r) => n + 1 + r.conduits.length, 0));
    for (const door of doors) expect(door.position.y).toBeCloseTo(10, 2);
  });

  it('turn a spinning part about its posed mount, so the clip and the spin never fight', () => {
    const awake = { awake: true, conduits: [] };
    const game = new Game(glassMeridian, { progress: { relays: [awake, awake, awake], crossed: false }, craft: { x: 0, y: 1, z: 0, yaw: 0 } });
    const { scene, monuments } = raise(game);
    for (let i = 0; i < 30; i++) {
      game.world.step(game.craft, game.craft, 0.1, () => {});
      monuments.update({ dt: 0.1 } as RenderFrame);
    }
    const door = relayDoors(scene)[0]!;
    const turning = door.getObjectByName('relay_door_turning')!;
    expect(door.position.y).toBeCloseTo(10, 2);
    expect(turning.position.y).toBe(0);
    expect(turning.rotation.y).not.toBe(0);
  });
});
