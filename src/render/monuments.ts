import { AnimationMixer, type AnimationAction, Group, Mesh, type Object3D, type Material } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { RELAY_MODEL } from '../realms/relay';
import type { Gate } from '../sim/flow';
import { clamp, smoothstep } from '../sim/math';
import type { Placement } from '../sim/solids';
import type { Model } from './assets';
import type { Piece, RenderContext } from './contract';
import type { Slot, Surfaces } from './surfaces';

/** Gives every mesh the engine's surface for its material slot. */
export function dress(root: Object3D, surfaces: Surfaces, wake: { value: number }): void {
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const slot = (node.material as Material).name.split('.')[0] as Slot;
    node.material = surfaces.get(slot, wake);
    node.castShadow = slot !== 'glow';
    node.receiveShadow = true;
  });
}

/** Splits a spinning node in two: the outer keeps its name, so clips still pose it, and the inner is free to turn. */
function mountSpinner(node: Object3D): Object3D {
  const mount = new Group();
  mount.name = node.name;
  mount.position.copy(node.position);
  mount.quaternion.copy(node.quaternion);
  mount.scale.copy(node.scale);
  node.name = `${node.name}_turning`;
  node.position.set(0, 0, 0);
  node.quaternion.identity();
  node.scale.setScalar(1);
  node.parent!.add(mount);
  mount.add(node);
  return node;
}

interface Moving {
  /** 0..1, how far this piece has woken. */
  wake: { value: number };
  target(): number;
  /** Seconds the clip takes. */
  seconds: number;
  clip: AnimationAction | null;
  mixer: AnimationMixer;
  spinners: { node: Object3D; rate: number }[];
}

/** Every sculpted structure, relay and tuning stone, moving as the realm's state says. */
export function createMonuments(ctx: RenderContext, surfaces: Surfaces, models: Map<string, Model>): Piece {
  const moving: Moving[] = [];
  const roots: Object3D[] = [];

  const raise = (name: string, at: Placement, target: () => number, options: { node?: string; clip?: string; seconds?: number }) => {
    const model = models.get(name)!;
    const source = options.node ? model.scene.getObjectByName(options.node)! : model.scene;
    const root = clone(source);
    root.position.set(at.x, at.y, at.z);
    root.rotation.set(0, at.yaw, 0);
    root.scale.setScalar(at.scale);
    const wake = { value: target() };
    dress(root, surfaces, wake);
    ctx.scene.add(root);
    roots.push(root);
    const mixer = new AnimationMixer(root);
    const clip = model.clips.find((c) => c.name === options.clip);
    const turning: Object3D[] = [];
    root.traverse((node) => {
      if (typeof node.userData.spin === 'number') turning.push(node);
    });
    const spinners = turning.map((node) => ({ node: mountSpinner(node), rate: node.userData.spin as number }));
    moving.push({ wake, target, seconds: options.seconds ?? 4, clip: clip ? mixer.clipAction(clip).play() : null, mixer, spinners });
  };

  const { world } = ctx.game;
  // The realm is whole once the world begins to open its gate, after the last relay has bloomed, not as it starts to.
  const awake = (gate: Gate) => (gate === 'all' ? world.gate !== 'sealed' : world.isOpen(gate));
  for (const s of ctx.realm.structures) {
    raise(s.model, s.at, () => (awake(s.wakes) ? 1 : 0), {
      ...(s.node && { node: s.node }),
      ...(s.clip && { clip: s.clip }),
      ...(s.clipSeconds && { seconds: s.clipSeconds }),
    });
  }
  ctx.realm.relays.forEach((relay, r) => {
    const state = world.relays[r]!;
    raise(RELAY_MODEL, relay.at, () => (state.phase === 'dormant' ? 0 : 1), { clip: 'awaken', seconds: 6 });
    relay.conduits.forEach((at, i) => raise(RELAY_MODEL, at, () => (state.conduits[i] ? 1 : 0), { clip: 'awaken', seconds: 2.2 }));
  });

  return {
    update({ dt }) {
      for (const m of moving) {
        const step = dt / m.seconds;
        m.wake.value = clamp(m.wake.value + clamp(m.target() - m.wake.value, -step, step), 0, 1);
        if (m.clip) {
          m.clip.time = smoothstep(0, 1, m.wake.value) * m.clip.getClip().duration * 0.9999;
          m.mixer.update(0);
        }
        for (const s of m.spinners) s.node.rotateY(s.rate * dt * m.wake.value * m.wake.value);
      }
    },
    dispose: () => roots.forEach((r) => r.removeFromParent()),
  };
}

