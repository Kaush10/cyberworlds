import { type AnimationClip, type Group, Mesh } from 'three';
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
  );
  draco.dispose();
  return new Map(entries);
}

/** Frees the loaded geometry. The pieces own whatever they built from it, the surfaces own the materials. */
export function disposeModels(models: Map<string, Model>): void {
  for (const { scene } of models.values()) scene.traverse((node) => node instanceof Mesh && node.geometry.dispose());
}
