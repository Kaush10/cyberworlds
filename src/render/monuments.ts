import { AnimationMixer, type AnimationAction, Group, Mesh, type Object3D, type Material, PropertyBinding, Vector3 } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { CONDUIT_OPENS, RELAY_MODEL } from '../realms/relay';
import { clamp, smoothstep } from '../sim/math';
import type { Placement } from '../sim/solids';
import type { Model } from './assets';
import { batchMeshes } from './batch';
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

const UP = new Vector3(0, 1, 0);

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

/**
 * Holds the posed hierarchies the batches copy from. They are never drawn, so the scene's own matrix pass
 * stops here and each pose is brought up to date only on the frames it moves.
 */
class Poses extends Group {
  override updateMatrixWorld(): void {}
}

/** How awake a set of structures is. Structures that wake on the same signal at the same pace share one. */
interface Wake {
  key: string;
  value: { value: number };
  target(): number;
  /** Seconds the clip takes. */
  seconds: number;
  /** Seconds the spinners have turned at full rate, read from the world where it keeps them. */
  spun: { value: number };
  turns?: () => number;
}

interface Pose {
  root: Object3D;
  wake: Wake;
  clip: AnimationAction | null;
  mixer: AnimationMixer;
  spinners: { node: Object3D; rate: number }[];
  /** Meshes under a node the clip or a spin moves. */
  moving: Mesh[];
  time: number;
  spun: number;
  refresh(moved: readonly Mesh[]): void;
}

/** Every sculpted structure, relay and tuning stone, moving as the realm's state says, drawn as one batch per material and wake. */
export function createMonuments(ctx: RenderContext, surfaces: Surfaces, models: Map<string, Model>): Piece {
  const poses = new Poses();
  poses.visible = false;
  ctx.scene.add(poses);
  const wakes = new Map<string, Wake>();
  const groups = new Map<string, { model: string; poses: Pose[] }>();

  const wakeFor = (key: string, target: () => number, seconds: number, turns?: () => number): Wake => {
    let wake = wakes.get(key);
    if (!wake) wakes.set(key, (wake = { key, value: { value: target() }, target, seconds, spun: { value: turns?.() ?? 0 }, ...(turns && { turns }) }));
    return wake;
  };

  const raise = (name: string, at: Placement, wake: Wake, options: { node?: string; clip?: string }) => {
    const model = models.get(name)!;
    const source = options.node ? model.scene.getObjectByName(options.node)! : model.scene;
    const root = clone(source);
    root.position.set(at.x, at.y, at.z);
    root.rotation.set(0, at.yaw, 0);
    root.scale.setScalar(at.scale);
    dress(root, surfaces, wake.value);
    poses.add(root);
    const mixer = new AnimationMixer(root);
    const clip = model.clips.find((c) => c.name === options.clip);
    const turning: Object3D[] = [];
    root.traverse((node) => {
      if (typeof node.userData.spin === 'number') turning.push(node);
    });
    const spinners = turning.map((node) => ({ node: mountSpinner(node), rate: node.userData.spin as number }));
    const animated = new Set<Object3D>(spinners.map((s) => s.node));
    for (const track of clip?.tracks ?? []) {
      const node = root.getObjectByName(PropertyBinding.parseTrackName(track.name).nodeName);
      if (node) animated.add(node);
    }
    const meshes: Mesh[] = [];
    root.traverse((node) => {
      if (node instanceof Mesh) meshes.push(node);
    });
    const moving = meshes.filter((mesh) => {
      for (let o: Object3D | null = mesh; o && o !== root.parent; o = o.parent) if (animated.has(o)) return true;
      return false;
    });
    const key = `${name}|${wake.key}`;
    let group = groups.get(key);
    if (!group) groups.set(key, (group = { model: name, poses: [] }));
    const pose: Pose = { root, wake, clip: clip ? mixer.clipAction(clip).play() : null, mixer, spinners, moving, time: -1, spun: -1, refresh: () => {} };
    repose(pose);
    root.updateMatrixWorld(true);
    group.poses.push(pose);
  };

  const { world } = ctx.game;
  // Structures follow the world's own wake, which their solids follow too, so stone is felt where it is seen.
  ctx.realm.structures.forEach((s, index) => {
    const seconds = s.clipSeconds ?? 4;
    const wake = wakeFor(`structure:${String(s.wakes)}:${seconds}`, () => world.wakes[index]!, seconds, () => world.spun[index]!);
    raise(s.model, s.at, wake, { ...(s.node && { node: s.node }), ...(s.clip && { clip: s.clip }) });
  });
  ctx.realm.relays.forEach((relay, r) => {
    const state = world.relays[r]!;
    raise(RELAY_MODEL, relay.at, wakeFor(`relay:${r}`, () => state.bloom, 6, () => state.spun), { clip: 'awaken' });
    relay.conduits.forEach((at, i) =>
      raise(RELAY_MODEL, at, wakeFor(`conduit:${r}:${i}`, () => (state.conduits[i] ? 1 : 0), CONDUIT_OPENS), { clip: 'awaken' }),
    );
  });

  const all: Pose[] = [];
  const drawn: ReturnType<typeof batchMeshes>[] = [];
  for (const group of groups.values()) {
    const meshes: Mesh[] = [];
    for (const pose of group.poses) pose.root.traverse((node) => node instanceof Mesh && meshes.push(node));
    const batches = batchMeshes(ctx, meshes);
    for (const batch of batches.batches) {
      batch.userData.piece = `monuments:${group.model}`;
      ctx.scene.add(batch);
    }
    drawn.push(batches);
    for (const pose of group.poses) {
      pose.refresh = batches.refresh;
      all.push(pose);
    }
  }

  return {
    update({ dt }) {
      for (const w of wakes.values()) {
        const step = dt / w.seconds;
        w.value.value = clamp(w.value.value + clamp(w.target() - w.value.value, -step, step), 0, 1);
        w.spun.value = w.turns ? w.turns() : w.spun.value + dt * w.value.value ** 2;
      }
      for (const pose of all) if (repose(pose)) pose.refresh(pose.moving);
    },
    dispose() {
      for (const batches of drawn) batches.dispose();
      poses.removeFromParent();
    },
  };
}

/** Brings a pose up to its wake: the clip to where it stands, the spinners to their turn. Says whether anything moved. */
function repose(pose: Pose): boolean {
  const wake = pose.wake.value.value;
  let moved = false;
  if (pose.clip) {
    const time = smoothstep(0, 1, wake) * pose.clip.getClip().duration * 0.9999;
    if (time !== pose.time) {
      pose.time = time;
      pose.clip.time = time;
      pose.mixer.update(0);
      moved = true;
    }
  }
  const spun = pose.wake.spun.value;
  if (spun !== pose.spun && pose.spinners.length > 0) {
    pose.spun = spun;
    for (const s of pose.spinners) s.node.quaternion.setFromAxisAngle(UP, s.rate * spun);
    moved = true;
  }
  if (moved) pose.root.updateMatrixWorld(true);
  return moved;
}
