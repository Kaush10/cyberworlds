import { type AnimationClip, BufferAttribute, type BufferGeometry, type Group, InstancedBufferAttribute, Mesh, type Object3D, StaticDrawUsage } from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface Model {
  scene: Group;
  clips: AnimationClip[];
}

/** Loads the sculpted models. Rejects with the model's name when one is missing or damaged. */
export async function loadModels(names: Iterable<string>, onProgress: (ratio: number) => void): Promise<Map<string, Model>> {
  const base = import.meta.env.BASE_URL;
  const draco = new DRACOLoader();
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const wanted = [...new Set(names)];
  let done = 0;
  const entries = await Promise.all(
    wanted.map(async (name) => {
      const gltf = await loader.loadAsync(`${base}models/${name}.glb`).catch((cause: unknown) => {
        throw new Error(`The model "${name}" could not be loaded.`, { cause });
      });
      onProgress(++done / wanted.length);
      return [name, { scene: gltf.scene, clips: gltf.animations }] as const;
    }),
  ).finally(() => draco.dispose());
  return new Map(entries);
}

/** The part of a model the engine drives by name. The generators and the engine share these names, so one that is missing is a broken build. */
export function named(root: Object3D, name: string): Object3D {
  const found = root.getObjectByName(name);
  if (!found) throw new Error(`A model has no part named "${name}".`);
  return found;
}

function release(this: BufferAttribute): void {
  this.array = this.array.slice(0, 0);
}

/** The parts of a geometry that never change once drawn. */
const lasting = (geometry: BufferGeometry): BufferAttribute[] =>
  [...Object.values(geometry.attributes), geometry.index].filter(
    (a): a is BufferAttribute => a instanceof BufferAttribute && !(a instanceof InstancedBufferAttribute) && a.usage === StaticDrawUsage,
  );

/** Drops the page's own copy of a geometry as soon as the graphics card has one: a phone cannot spare both. */
export function releaseOnUpload(geometry: BufferGeometry): void {
  for (const attribute of lasting(geometry)) attribute.onUpload(release);
}

/** Drops the shapes of a model that was only copied from. */
export function releaseModel({ scene }: Model): void {
  scene.traverse((node) => node instanceof Mesh && lasting(node.geometry).forEach((a) => release.call(a)));
}

/** Frees the loaded geometry. The pieces own whatever they built from it, the surfaces own the materials. */
export function disposeModels(models: Map<string, Model>): void {
  for (const { scene } of models.values()) scene.traverse((node) => node instanceof Mesh && node.geometry.dispose());
}
