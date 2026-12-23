import { Color, MeshStandardMaterial, type Material } from 'three';
import { AIR_GLSL, airUniforms } from './atmosphere';
import type { RenderContext } from './contract';

/** Material slots written by the Blender kit. */
export type Slot =
  | 'alabaster'
  | 'alabaster_dark'
  | 'basalt'
  | 'bronze'
  | 'brass'
  | 'verdigris'
  | 'ceramic'
  | 'lacquer'
  | 'foil'
  | 'cloth'
  | 'crystal'
  | 'glow';

const LOOK: Record<Slot, { color: number; metalness: number; roughness: number; emissive?: number; glow?: number }> = {
  alabaster: { color: 0xdccdb4, metalness: 0, roughness: 0.62 },
  alabaster_dark: { color: 0x94846f, metalness: 0, roughness: 0.75 },
  basalt: { color: 0x2b2e34, metalness: 0, roughness: 0.55 },
  bronze: { color: 0x8a5a30, metalness: 1, roughness: 0.42 },
  brass: { color: 0xdca650, metalness: 1, roughness: 0.26 },
  verdigris: { color: 0x4c8576, metalness: 0.35, roughness: 0.72 },
  ceramic: { color: 0xefe8da, metalness: 0, roughness: 0.22 },
  lacquer: { color: 0x16373e, metalness: 0, roughness: 0.25 },
  foil: { color: 0xf0a45a, metalness: 0.35, roughness: 0.3 },
  cloth: { color: 0xa23a22, metalness: 0, roughness: 0.9 },
  crystal: { color: 0x9fe8f0, metalness: 0, roughness: 0.08, emissive: 0x8ff2ff, glow: 2.4 },
  glow: { color: 0xffc778, metalness: 0, roughness: 0.3, emissive: 0xffc05e, glow: 3 },
};

export interface Surfaces {
  /** `wake` is 0..1 and scales emissive slots. Each caller owns the value object it passes. */
  get(slot: Slot, wake: { value: number }): Material;
  dispose(): void;
}

export function createSurfaces(ctx: RenderContext): Surfaces {
  const made: Material[] = [];
  return {
    get(slot, wake) {
      const look = LOOK[slot];
      const material = new MeshStandardMaterial({ color: look.color, metalness: look.metalness, roughness: look.roughness });
      if (look.emissive) material.emissive = new Color(look.emissive);
      material.vertexColors = true;
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, airUniforms(ctx.shared), { uWake: wake });
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
          .replace('#include <project_vertex>', `#include <project_vertex>
            vec4 cwWorld = vec4(transformed, 1.0);
            #ifdef USE_BATCHING
              cwWorld = batchingMatrix * cwWorld;
            #endif
            #ifdef USE_INSTANCING
              cwWorld = instanceMatrix * cwWorld;
            #endif
            vWorld = (modelMatrix * cwWorld).xyz;`);
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\nuniform float uWake;\n${AIR_GLSL}`)
          .replace('#include <color_fragment>', 'diffuseColor.rgb *= mix(0.25, 1.0, vColor.r);')
          .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance *= mix(0.05, ${(look.glow ?? 0).toFixed(2)}, uWake);`)
          .replace('#include <fog_fragment>', 'gl_FragColor.rgb = throughAir(gl_FragColor.rgb, cameraPosition, vWorld);');
      };
      made.push(material);
      return material;
    },
    dispose: () => made.forEach((m) => m.dispose()),
  };
}
