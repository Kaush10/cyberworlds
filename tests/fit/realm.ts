import path from 'node:path';
import { glassMeridian } from '../../src/realms/glass-meridian';
import { RELAY_MODEL, relayMoving, relaySolids } from '../../src/realms/relay';
import type { RealmDefinition } from '../../src/realms/types';
import { isLantern, WAYMARK_MODEL, waymarkSolids } from '../../src/realms/waymarks';
import { Game } from '../../src/sim/game';
import { smoothstep, type Vec3 } from '../../src/sim/math';
import { poseMoving, type Moving, type Placement, type Solid } from '../../src/sim/solids';
import { Inspector, placeTriangles, type Finding, type Piece, type Scene } from './fit';
import { Model, type Pose } from './glb';

const MODELS = path.resolve(import.meta.dirname, '../../public/models');
/** The lowest a skiff's keel reaches in a wave trough. */
const KEEL_FLOOR = -0.4;

const models = new Map<string, Promise<Model>>();
const model = (name: string) => {
  let m = models.get(name);
  if (!m) models.set(name, (m = Model.load(path.join(MODELS, `${name}.glb`))));
  return m;
};

/** How far the realm has woken: 0 asleep, 1 every clip played through, and seconds the spinners have turned since. */
export interface State {
  label: string;
  wake: number;
  spun: number;
}

export const STATES: readonly State[] = [
  { label: 'asleep', wake: 0, spun: 0 },
  { label: 'waking', wake: 0.5, spun: 0 },
  { label: 'awake', wake: 1, spun: 0 },
  { label: 'turned', wake: 1, spun: 61 },
];

interface Placed {
  id: string;
  model: string;
  node?: string;
  at: Placement;
  clip?: string;
  solids: readonly Solid[];
  moving?: Moving | undefined;
}

function placements(realm: RealmDefinition, game: Game): Placed[] {
  return [
    ...realm.structures.map((s) => ({ id: s.id, model: s.model, ...(s.node && { node: s.node }), at: s.at, ...(s.clip && { clip: s.clip }), solids: s.solids, moving: s.moving })),
    ...realm.relays.flatMap((r) =>
      [r.at, ...r.conduits].map((at, i) => ({
        id: i === 0 ? `relay-${r.id}` : `conduit-${r.id}-${i}`,
        model: RELAY_MODEL,
        at,
        clip: 'awaken',
        solids: relaySolids(at),
        moving: relayMoving(at),
      })),
    ),
    // Lanterns give way to a skiff by design, so they carry no stone to compare.
    ...game.waymarks.flatMap((w, i) => (isLantern(w.kind) ? [] : [{ id: `${w.kind}-${i}`, model: WAYMARK_MODEL, node: w.kind, at: w.at, solids: waymarkSolids([w])[0] ?? [] }])),
  ];
}

/** Every piece of the realm as it stands in `state`, or only the piece called `only`. */
export async function scene(state: State, only?: string, realm: RealmDefinition = glassMeridian): Promise<Scene> {
  const game = new Game(realm);
  const pieces: Piece[] = [];
  for (const p of placements(realm, game)) {
    if (only !== undefined && p.id !== only) continue;
    const m = await model(p.model);
    const clip = p.clip && m.clips.find((c) => c.name === p.clip);
    const pose: Pose = { spun: state.spun, ...(clip && { clip: { name: clip.name, time: smoothstep(0, 1, state.wake) * clip.seconds * 0.9999 } }) };
    const parts = m.parts(pose, p.node).map((part) => ({ name: part.name, triangles: placeTriangles(part.triangles, p.at) }));
    // The sim poses moving stone by the same eased wake the renderer plays the clip by.
    const progress = smoothstep(0, 1, state.wake);
    pieces.push({ id: p.id, parts, solids: p.moving ? [...p.solids, ...poseMoving(p.moving, progress, state.spun)] : p.solids });
  }
  return {
    pieces,
    floor: (x, z) => Math.max(realm.ground(x, z), KEEL_FLOOR),
  };
}

/** A finding, with its worst point also given in the model's own Blender axes, where its generator works. */
export interface Located extends Finding {
  model: Vec3;
}

export interface Report {
  state: string;
  ghosts: Located[];
  phantoms: Located[];
}

function toModel(at: Placement, p: Vec3): Vec3 {
  const c = Math.cos(at.yaw);
  const s = Math.sin(at.yaw);
  const dx = (p.x - at.x) / at.scale;
  const dz = (p.z - at.z) / at.scale;
  return { x: dx * c - dz * s, y: -(dx * s + dz * c), z: (p.y - at.y) / at.scale };
}

export async function inspect(states: readonly State[] = STATES, only?: string): Promise<Report[]> {
  const inspector = new Inspector();
  const placed = new Map(placements(glassMeridian, new Game(glassMeridian)).map((p) => [p.id, p.at]));
  const locate = (f: Finding): Located => {
    const at = placed.get(f.piece);
    return { ...f, model: at ? toModel(at, f.at) : f.at };
  };
  const out: Report[] = [];
  for (const state of states) {
    const { ghosts, phantoms } = inspector.inspect(await scene(state, only));
    out.push({ state: state.label, ghosts: ghosts.map(locate), phantoms: phantoms.map(locate) });
  }
  return out;
}
