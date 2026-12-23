import { BatchedMesh, BufferGeometry, type Camera, type Material, type Matrix4, type Mesh, Sphere } from 'three';
import type { RenderContext } from './contract';
import { keepLevels, levelsOf, type GeometryLevels, type Simplified } from './levels';

/** A part smaller than this many pixels across its radius is left out of the view... */
const VIEW_PIXELS = 0.35;
/** ...and one whose shadow would be smaller than this is left out of the shadow map. */
const SHADOW_PIXELS = 1.2;
/** A part narrower than this many far-cascade texels casts nothing the filter would keep. */
const FAR_TEXELS = 0.75;
/** A coarser level is drawn in a shadow map once its worst deviation covers less than this many texels, or SHADOW_DETAIL times the profile's detail in pixels. */
const LOD_TEXELS = 1;
/** Shadow maps are filtered and only darken what they fall on, so a shadow hides twice the shape error a surface does. */
const SHADOW_DETAIL = 2;

/** The layer only the sun's shadow passes draw, for batches that exist to cast. */
export const SHADOW_LAYER = 31;

/** Parts that one kind of pass may skip whatever their size. */
export const SKIP = { shadow: 1, mirror: 2 } as const;

/** How one pass judges which parts are worth drawing, and in how much detail: both grow with distance from the eye. */
class Judge {
  /** Smallest radius worth drawing, per metre of distance, and its floor. */
  perMetre = 0;
  floor = 0;
  /** Largest shape error that passes unseen, per metre of distance, and its floor. */
  errorPerMetre = 0;
  errorFloor = 0;
  skip = 0;

  /** Whether this pass sees colour and shading, or only shape. */
  look = true;

  constructor(private readonly ctx: RenderContext) {}

  get eye() {
    return this.ctx.camera.position;
  }

  begin(camera: Camera): void {
    const { camera: view, sun, shared, profile } = this.ctx;
    const focal = shared.uResolution.value.y / (2 * Math.tan((view.fov * Math.PI) / 360));
    const near = sun.shadow.getCamera(0);
    const far = sun.shadow.getCamera(1);
    this.floor = 0;
    this.errorFloor = 0;
    if (camera === view) {
      this.perMetre = VIEW_PIXELS / focal;
      this.errorPerMetre = profile.detail / focal;
      this.look = true;
      this.skip = 0;
    } else if (camera === near || camera === far) {
      const cascade = camera === near ? near : far;
      const texel = (cascade.right - cascade.left) / sun.shadow.mapSize.x;
      this.perMetre = SHADOW_PIXELS / focal;
      this.errorPerMetre = (profile.detail * SHADOW_DETAIL) / focal;
      this.errorFloor = texel * LOD_TEXELS;
      this.look = false;
      this.skip = SKIP.shadow;
      if (camera === far) this.floor = texel * FAR_TEXELS;
    } else {
      // Any other camera over the opaque layer is the water's mirror, drawn at a fraction of the view's size.
      const mirror = focal * Math.max(profile.reflection, 0.1);
      this.perMetre = VIEW_PIXELS / mirror;
      this.errorPerMetre = profile.detail / mirror;
      this.look = true;
      this.skip = SKIP.mirror;
    }
  }
}

export interface Entry {
  geometry: BufferGeometry;
  matrix: Matrix4;
  /** SKIP flags. */
  skip?: number;
}

interface Item {
  start: number;
  count: number;
  z: number;
  index: number;
}

/** A coarser index list over the same vertices: where it starts in the batch, how long it is, and its worst error in geometry units. */
interface Level {
  start: number;
  count: number;
  error: number;
}

/** Coarser levels judged by shape alone, for the shadow passes, and by shape, colour and shading together, for the view. */
interface Levels {
  shape: Level[];
  look: Level[];
}

const sphere = new Sphere();

/**
 * One BatchedMesh for many placed geometries that share a material: a single draw per pass, culled part by
 * part against each pass's frustum and against what that pass can resolve, and drawn from a coarser index
 * list where the difference cannot be seen. Each part keeps its own geometry, so object-space patterns in
 * the surface shaders do not change.
 */
export class Batch extends BatchedMesh {
  /** World-space centre and radius of each instance. */
  private readonly bounds: Float32Array;
  /** SKIP flags of each instance. */
  private readonly flags: Uint8Array;
  /** Each instance's levels, coarsest last, and its scale from geometry units to metres. */
  private readonly levels: Levels[] = [];
  private readonly scales: Float32Array;

  constructor(ctx: RenderContext, material: Material, entries: readonly Entry[]) {
    const geometries = [...new Set(entries.map((e) => e.geometry))];
    const simplified = new Map(geometries.map((g) => [g, levelsOf(g)]));
    const vertices = geometries.reduce((n, g) => n + g.getAttribute('position').count, 0);
    const indices = geometries.reduce((n, g) => n + (g.index?.count ?? 0) + extra(simplified.get(g)!), 0);
    super(entries.length, vertices, indices, material);
    this.bounds = new Float32Array(entries.length * 4);
    this.flags = new Uint8Array(entries.length);
    this.scales = new Float32Array(entries.length);
    const added = new Map(geometries.map((g) => [g, this.addLevels(g, simplified.get(g)!)]));
    for (const entry of entries) {
      const { id: geometryId, levels } = added.get(entry.geometry)!;
      const id = this.addInstance(geometryId);
      this.flags[id] = entry.skip ?? 0;
      this.levels[id] = levels;
      this.place(id, entry.geometry, entry.matrix);
    }
    this.computeBoundingSphere();
    const judge = new Judge(ctx);
    // three's typings leave out the instance index each draw item carries.
    this.customSort = (list, camera) => this.keep(list as Item[], camera, judge);
  }

  /** Moves one instance. The batch's own bounds only ever grow, so a part swinging out is never culled with it. */
  place(id: number, geometry: BufferGeometry, matrix: Matrix4): void {
    this.setMatrixAt(id, matrix);
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    sphere.copy(geometry.boundingSphere!).applyMatrix4(matrix);
    const b = id * 4;
    this.bounds[b] = sphere.center.x;
    this.bounds[b + 1] = sphere.center.y;
    this.bounds[b + 2] = sphere.center.z;
    this.bounds[b + 3] = sphere.radius;
    this.scales[id] = sphere.radius / Math.max(geometry.boundingSphere!.radius, 1e-6);
    this.boundingSphere?.union(sphere);
  }

  /** Adds a geometry with room for its coarser index lists right after its own, over the same vertices. */
  private addLevels(geometry: BufferGeometry, simplified: GeometryLevels): { id: number; levels: Levels } {
    if (extra(simplified) === 0) return { id: this.addGeometry(geometry), levels: { shape: [], look: [] } };
    const full = geometry.index!.count;
    const id = this.addGeometry(geometry, -1, full + extra(simplified));
    const { indexStart, vertexStart } = this.getGeometryRangeAt(id);
    const index = this.geometry.index!;
    let start = indexStart + full;
    const write = (list: Simplified[]) =>
      list.map(({ indices, error }) => {
        for (let i = 0; i < indices.length; i++) index.array[start + i] = indices[i]! + vertexStart;
        const level = { start, count: indices.length, error };
        start += indices.length;
        return level;
      });
    const shape = write(simplified.shape);
    const levels = { shape, look: simplified.look === simplified.shape ? shape : write(simplified.look) };
    index.needsUpdate = true;
    return { id, levels };
  }

  /** Drops what this pass cannot resolve or may skip, picks each survivor's level, then sorts front to back as three would. */
  private keep(list: Item[], camera: Camera, judge: Judge): void {
    judge.begin(camera);
    const { x, y, z } = judge.eye;
    const { bounds, flags, levels, scales } = this;
    let kept = 0;
    for (let i = 0; i < list.length; i++) {
      const item = list[i]!;
      const id = item.index;
      const b = id * 4;
      if (flags[id]! & judge.skip) continue;
      const r = bounds[b + 3]!;
      const dx = bounds[b]! - x;
      const dy = bounds[b + 1]! - y;
      const dz = bounds[b + 2]! - z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (r < Math.max(d * judge.perMetre, judge.floor)) continue;
      const own = judge.look ? levels[id]!.look : levels[id]!.shape;
      if (own.length > 0) {
        // Judged from the part's nearest point, so a long wall never coarsens at the end beside the eye.
        const allowed = Math.max(Math.max(d - r, 1) * judge.errorPerMetre, judge.errorFloor) / scales[id]!;
        for (let l = own.length - 1; l >= 0; l--) {
          if (own[l]!.error > allowed) continue;
          item.start = own[l]!.start;
          item.count = own[l]!.count;
          break;
        }
      }
      list[i] = list[kept]!;
      list[kept++] = item;
    }
    list.length = kept;
    list.sort(nearFirst);
  }
}

/** Whole numbers, because a fraction returned to `sort` is an allocation for every comparison. */
const nearFirst = (a: Item, b: Item) => (a.z < b.z ? -1 : 1);

const extra = ({ shape, look }: GeometryLevels) => [...shape, ...(look === shape ? [] : look)].reduce((n, l) => n + l.indices.length, 0);

/**
 * Draws `sources` (whose world matrices must be current) as one Batch per material, and casts their shadows
 * from one depth-only Batch per face side. The sources themselves must stay out of the drawn scene.
 * `refresh` copies their world matrices again after they move.
 */
export function batchMeshes(ctx: RenderContext, sources: readonly Mesh[]): { batches: Batch[]; refresh(moved: readonly Mesh[]): void; dispose(): void } {
  const at = new Map<Mesh, { batch: Batch; id: number }[]>();
  const make = (meshes: readonly Mesh[], key: (mesh: Mesh) => unknown, entry: (mesh: Mesh) => Entry, setup: (batch: Batch, first: Mesh) => void) =>
    [...groupBy(meshes, key).values()].map((group) => {
      const batch = new Batch(ctx, group[0]!.material as Material, group.map(entry));
      setup(batch, group[0]!);
      group.forEach((mesh, id) => {
        let list = at.get(mesh);
        if (!list) at.set(mesh, (list = []));
        list.push({ batch, id });
      });
      return batch;
    });
  const colour = make(
    sources,
    (m) => m.material,
    (m) => ({ geometry: m.geometry, matrix: m.matrixWorld }),
    (batch, first) => (batch.receiveShadow = first.receiveShadow),
  );
  // A depth pass reads only shape and face side, and no surface tests alpha or displaces, so one draw serves every material.
  const side = (m: Mesh) => (m.material as Material).shadowSide ?? (m.material as Material).side;
  const depth = make(
    sources.filter((m) => m.castShadow),
    side,
    (m) => ({ geometry: shapeOnly(m.geometry), matrix: m.matrixWorld }),
    (batch) => {
      batch.castShadow = true;
      batch.layers.set(SHADOW_LAYER);
    },
  );
  const batches = [...colour, ...depth];
  return {
    batches,
    refresh(moved) {
      for (const mesh of moved) for (const { batch, id } of at.get(mesh)!) batch.place(id, mesh.geometry, mesh.matrixWorld);
    },
    dispose() {
      for (const batch of batches) {
        batch.removeFromParent();
        batch.dispose();
      }
    },
  };
}

function groupBy<T>(items: readonly T[], key: (item: T) => unknown): Map<unknown, T[]> {
  const groups = new Map<unknown, T[]>();
  for (const item of items) {
    const k = key(item);
    let group = groups.get(k);
    if (!group) groups.set(k, (group = []));
    group.push(item);
  }
  return groups;
}

const shapes = new WeakMap<BufferGeometry, BufferGeometry>();

/** The geometry's positions and triangles alone, sharing its arrays and its shape levels: all a depth pass reads. */
function shapeOnly(geometry: BufferGeometry): BufferGeometry {
  let shape = shapes.get(geometry);
  if (shape) return shape;
  shape = new BufferGeometry();
  shape.setIndex(geometry.index);
  shape.setAttribute('position', geometry.getAttribute('position'));
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  shape.boundingSphere = geometry.boundingSphere;
  const { shape: levels } = levelsOf(geometry);
  keepLevels(shape, { shape: levels, look: levels });
  shapes.set(geometry, shape);
  return shape;
}
