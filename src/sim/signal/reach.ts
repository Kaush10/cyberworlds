import { apply, dist, POSE0, type Vec3 } from '../world/space';
import type { Frame } from '../world/frame';
import type { Ear, Medium, PartId, WorldPlan, WorldState } from '../world/types';

/** The signal's true speeds, m/s. Light is instant; sound comes back through the air. */
export const SPEED: Record<Medium, number> = { air: 340, water: 1500, structure: 5000, void: 0 };
export const SOUND = 340;
/** A carrier in the air drives nothing farther than this. */
export const AIR_CARRIER = 250;
/** A wave in the water reaches what stands in the sea out to this. */
export const WATER_REACH = 3000;
/** A carrier drives an ear from this close unless the ear says otherwise. */
export const HOLD = 40;

/**
 * Every part a wave entering at `from` can run to along unbroken links, with the extra path length of the joints
 * on the way. A part that is gone carries nothing.
 */
export function connected(plan: WorldPlan, state: Pick<WorldState, 'broken' | 'gone'>, from: PartId): Map<PartId, number> {
  const out = new Map<PartId, number>();
  if (state.gone.has(from)) return out;
  const edges = adjacency(plan);
  out.set(from, 0);
  // Joints add little; a plain queue in order of found length is close enough to shortest for these graphs.
  const queue: PartId[] = [from];
  while (queue.length) {
    const at = queue.shift()!;
    const base = out.get(at)!;
    for (const { to, metres, index } of edges.get(at) ?? []) {
      if (state.broken.has(index) || state.gone.has(to)) continue;
      const via = base + metres;
      const known = out.get(to);
      if (known === undefined || via < known) {
        out.set(to, via);
        queue.push(to);
      }
    }
  }
  return out;
}

const graphs = new WeakMap<WorldPlan, Map<PartId, { to: PartId; metres: number; index: number }[]>>();
function adjacency(plan: WorldPlan) {
  let g = graphs.get(plan);
  if (g) return g;
  g = new Map();
  plan.links.forEach((link, index) => {
    if (link.broken) return;
    for (const [a, b] of [
      [link.a, link.b],
      [link.b, link.a],
    ] as const) {
      let list = g!.get(a);
      if (!list) g!.set(a, (list = []));
      list.push({ to: b, metres: link.metres, index });
    }
  });
  graphs.set(plan, g);
  return g;
}

export const earAt = (state: Pick<WorldState, 'poses'>, ear: Ear): Vec3 => apply(state.poses.get(ear.part) ?? POSE0, ear.at);

/**
 * Seconds a wave born at `origin` in `medium` takes to reach an ear, or undefined if it never does:
 * air needs a clear line, water needs the ear to stand in the sea, structure needs an unbroken path.
 */
export function travel(
  frame: Frame,
  state: Pick<WorldState, 'poses' | 'gone'>,
  origin: Vec3,
  medium: Medium,
  reached: Map<PartId, number> | undefined,
  ear: Ear,
): number | undefined {
  if (state.gone.has(ear.part)) return undefined;
  const at = earAt(state, ear);
  const d = dist(origin, at);
  switch (medium) {
    case 'void':
      return undefined;
    case 'air': {
      const hit = frame.ray(origin, at, (part) => part === ear.part);
      return hit && hit.t < d - 3 ? undefined : d / SPEED.air;
    }
    case 'water':
      return ear.wet && d <= WATER_REACH ? d / SPEED.water : undefined;
    case 'structure': {
      const extra = reached?.get(ear.part);
      return extra === undefined ? undefined : (d + extra) / SPEED.structure;
    }
  }
}

/** How close a carrier must be held to drive an ear through a medium. */
export function holdRange(ear: Ear, medium: Medium): number {
  const own = ear.hold ?? HOLD;
  if (medium === 'air') return Math.min(own, AIR_CARRIER);
  if (medium === 'water') return Math.min(own, WATER_REACH);
  return medium === 'void' ? 0 : own;
}
