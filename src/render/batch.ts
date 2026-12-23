import { BatchedMesh, type BufferGeometry, type Camera, type Material, type Matrix4, type Mesh, Sphere } from 'three';
import type { RenderContext } from './contract';

/** A part smaller than this many pixels across its radius is left out of the view... */
const VIEW_PIXELS = 0.35;
/** ...and one whose shadow would be smaller than this is left out of the shadow map. */
const SHADOW_PIXELS = 1.2;
/** A part narrower than this many far-cascade texels casts nothing the filter would keep. */
const FAR_TEXELS = 0.75;

/** Parts that one kind of pass may skip whatever their size. */
export const SKIP = { shadow: 1, mirror: 2 } as const;

/** How one pass judges which parts are worth drawing: a floor on radius that grows with distance from the eye. */
class Judge {
  perMetre = 0;
  floor = 0;
  skip = 0;

  constructor(private readonly ctx: RenderContext) {}

  get eye() {
    return this.ctx.camera.position;
  }

  begin(camera: Camera): void {
    const { camera: view, sun, shared, profile } = this.ctx;
    const focal = shared.uResolution.value.y / (2 * Math.tan((view.fov * Math.PI) / 360));
    const far = sun.shadow.getCamera(1);
    this.floor = 0;
    if (camera === view) {
      this.perMetre = VIEW_PIXELS / focal;
      this.skip = 0;
    } else if (camera === far || camera === sun.shadow.getCamera(0)) {
      this.perMetre = SHADOW_PIXELS / focal;
      this.skip = SKIP.shadow;
      if (camera === far) this.floor = ((far.right - far.left) / sun.shadow.mapSize.x) * FAR_TEXELS;
    } else {
      // Any other camera over the opaque layer is the water's mirror, drawn at a fraction of the view's size.
      this.perMetre = VIEW_PIXELS / (focal * Math.max(profile.reflection, 0.1));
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

const sphere = new Sphere();

/**
 * One BatchedMesh for many placed geometries that share a material: a single draw per pass, culled part by
 * part against each pass's frustum and against what that pass can resolve. Each part keeps its own geometry,
 * so object-space patterns in the surface shaders do not change.
 */
export class Batch extends BatchedMesh {
  /** World-space centre and radius of each instance. */
  private readonly bounds: Float32Array;
  /** SKIP flags of each instance. */
  private readonly flags: Uint8Array;

  constructor(ctx: RenderContext, material: Material, entries: readonly Entry[]) {
    const geometries = [...new Set(entries.map((e) => e.geometry))];
    const vertices = geometries.reduce((n, g) => n + g.getAttribute('position').count, 0);
    const indices = geometries.reduce((n, g) => n + (g.index?.count ?? 0), 0);
    super(entries.length, vertices, indices, material);
    this.bounds = new Float32Array(entries.length * 4);
    this.flags = new Uint8Array(entries.length);
    const ids = new Map(geometries.map((g) => [g, this.addGeometry(g)]));
    for (const entry of entries) {
      const id = this.addInstance(ids.get(entry.geometry)!);
      this.flags[id] = entry.skip ?? 0;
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
    this.boundingSphere?.union(sphere);
  }

  /** Drops what this pass cannot resolve or may skip, then sorts the rest front to back as three would. */
  private keep(list: Item[], camera: Camera, judge: Judge): void {
    judge.begin(camera);
    const { x, y, z } = judge.eye;
    const { bounds, flags } = this;
    let kept = 0;
    for (let i = 0; i < list.length; i++) {
      const item = list[i]!;
      const b = item.index * 4;
      if (flags[item.index]! & judge.skip) continue;
      const d = Math.hypot(bounds[b]! - x, bounds[b + 1]! - y, bounds[b + 2]! - z);
      if (bounds[b + 3]! < Math.max(d * judge.perMetre, judge.floor)) continue;
      list[i] = list[kept]!;
      list[kept++] = item;
    }
    list.length = kept;
    list.sort(nearFirst);
  }
}

const nearFirst = (a: Item, b: Item) => a.z - b.z;

/**
 * Draws `sources` (whose world matrices must be current) as one Batch per material. The sources themselves
 * must stay out of the drawn scene. `refresh` copies their world matrices again after they move.
 */
export function batchMeshes(ctx: RenderContext, sources: readonly Mesh[]): { batches: Batch[]; refresh(moved: readonly Mesh[]): void; dispose(): void } {
  const groups = new Map<Material, Mesh[]>();
  for (const mesh of sources) {
    const material = mesh.material as Material;
    let group = groups.get(material);
    if (!group) groups.set(material, (group = []));
    group.push(mesh);
  }
  const at = new Map<Mesh, { batch: Batch; id: number }>();
  const batches = [...groups].map(([material, group]) => {
    const batch = new Batch(ctx, material, group.map((m) => ({ geometry: m.geometry, matrix: m.matrixWorld })));
    group.forEach((mesh, id) => at.set(mesh, { batch, id }));
    batch.castShadow = group[0]!.castShadow;
    batch.receiveShadow = group[0]!.receiveShadow;
    return batch;
  });
  return {
    batches,
    refresh(moved) {
      for (const mesh of moved) {
        const { batch, id } = at.get(mesh)!;
        batch.place(id, mesh.geometry, mesh.matrixWorld);
      }
    },
    dispose() {
      for (const batch of batches) {
        batch.removeFromParent();
        batch.dispose();
      }
    },
  };
}
