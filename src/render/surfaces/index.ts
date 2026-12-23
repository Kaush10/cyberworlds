import {
  Color,
  DoubleSide,
  type Material,
  MeshPhysicalMaterial,
  type MeshPhysicalMaterialParameters,
  MeshStandardMaterial,
  ShaderChunk,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { AIR_GLSL, airUniforms } from '../atmosphere';
import type { RenderContext } from '../contract';
import { FRAGMENT_PARS, IRRADIANCE_MAIN, OCCLUSION_MAIN, ROUGHNESS_MAIN, SURFACE_MAIN, VERTEX_MAIN, VERTEX_PARS } from './glsl';
import { createNoiseTexture } from './noise';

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
  | 'crystal_heart'
  | 'glow';

type Kind = 'STONE' | 'BASALT' | 'METAL' | 'VERDIGRIS' | 'CERAMIC' | 'LACQUER' | 'CLOTH' | 'FOIL' | 'CRYSTAL' | 'GLOW';

interface Look {
  kind: Kind;
  color: number;
  /** Second colour: veins, patina, crackle, chipped-through metal, sea-worn arrises or refracted tint, by kind. */
  tint: number;
  emissive?: number;
  /** Shader constants for the kind, see glsl.ts. */
  params?: Record<string, number>;
  physical?: MeshPhysicalMaterialParameters;
}

const LOOK: Record<Slot, Look> = {
  alabaster: { kind: 'STONE', color: 0xe2d5bf, tint: 0xc9b9a2, params: { COURSE: 2.3, BLEACH: 0.5, STREAK: 0.16, SSS: 1 } },
  alabaster_dark: {
    kind: 'STONE',
    color: 0xa39582,
    tint: 0x8a7a68,
    params: { COURSE: 1.5, BLEACH: 0.25, STREAK: 0.3, SSS: 0.35, WEATHERED: 1 },
  },
  basalt: { kind: 'BASALT', color: 0x626975, tint: 0x9aa1a8, params: { COURSE: 1.3 } },
  bronze: { kind: 'METAL', color: 0xb5835a, tint: 0x4f8f7a, params: { PATINA: 1, OXIDE: 1, ROUGH: 0.42 } },
  brass: { kind: 'METAL', color: 0xdcaa58, tint: 0x6f9a78, params: { PATINA: 0.5, OXIDE: 0.35, ROUGH: 0.3 } },
  verdigris: { kind: 'VERDIGRIS', color: 0x3f7566, tint: 0x86b09a },
  ceramic: { kind: 'CERAMIC', color: 0xf3e6cf, tint: 0x7b6a58, params: { DETAIL: 1.6 }, physical: { clearcoat: 1, clearcoatRoughness: 0.06 } },
  lacquer: { kind: 'LACQUER', color: 0x16373e, tint: 0xc89a52, physical: { clearcoat: 1, clearcoatRoughness: 0.035 } },
  foil: {
    kind: 'FOIL',
    color: 0xeb9a48,
    tint: 0xeb9a48,
    physical: { iridescence: 0.6, iridescenceIOR: 1.35, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 520, side: DoubleSide },
  },
  cloth: { kind: 'CLOTH', color: 0xa23a22, tint: 0xa23a22, physical: { sheen: 1, sheenColor: 0xf0a888, sheenRoughness: 0.55, side: DoubleSide } },
  crystal: { kind: 'CRYSTAL', color: 0xd9ebe6, tint: 0xb4dcea, emissive: 0xd0eee8, params: { GLOW: 1.5 } },
  /** A stone lit from its node's origin, its light fading along any rays that reach past HEART metres from there. */
  crystal_heart: { kind: 'CRYSTAL', color: 0xd9ebe6, tint: 0xb4dcea, emissive: 0xd0eee8, params: { GLOW: 2.2, HEART: 9 } },
  glow: { kind: 'GLOW', color: 0xffc778, tint: 0xffc778, emissive: 0xffc05e, params: { GLOW: 3 } },
};

/** A kind's constants that differ between its looks, passed as uniforms so those looks share one program. */
const TUNED: Partial<Record<Kind, readonly string[]>> = { STONE: ['COURSE', 'BLEACH', 'STREAK', 'SSS', 'WEATHERED'], METAL: ['PATINA', 'OXIDE', 'ROUGH'] };

/** Texture tiles in metres: broad noise every 16 m, detail every 2.5 m unless a look says otherwise. */
const BROAD = 1 / 16;
const DETAIL = 1 / 2.5;

export interface Surfaces {
  /** `wake` is 0..1: it lights glow and crystal, warms metal and wakes its engraving. Each caller owns the value object it passes. */
  get(slot: Slot, wake: { value: number }): Material;
  dispose(): void;
}

/** Inserts `text` after (or in place of) `anchor`, which must exist: a silent miss would draw a plain material. */
function inject(source: string, anchor: string, text: string, mode: 'after' | 'replace' = 'after'): string {
  const at = source.indexOf(anchor);
  if (at < 0) throw new Error(`Surface shader anchor not found: ${anchor}`);
  return source.slice(0, at) + (mode === 'after' ? anchor + '\n' + text : text) + source.slice(at + anchor.length);
}

/** three's light loop, also remembering what the sun delivered here, shadow included. */
const LIGHTS_BEGIN = (() => {
  const chunk = ShaderChunk.lights_fragment_begin;
  const call = chunk.indexOf('RE_Direct(', chunk.indexOf('getSunLightInfo('));
  if (call < 0) throw new Error('Surface shader anchor not found: sun light loop');
  return chunk.slice(0, call) + 'cwSunLight = directLight.color;\n\t\tcwSunDir = directLight.direction;\n\t\t' + chunk.slice(call);
})();

function defines(look: Look, low: boolean): Record<string, string> {
  const out: Record<string, string> = { [`CW_${look.kind}`]: '', CW_SCALE: BROAD.toFixed(5), CW_DETAIL: DETAIL.toFixed(5) };
  const tuned = TUNED[look.kind] ?? [];
  tuned.forEach((name, i) => (out[`CW_${name}`] = `uLook[${i}]`));
  for (const [name, value] of Object.entries(look.params ?? {})) if (!tuned.includes(name)) out[`CW_${name}`] = value.toFixed(5);
  if (look.params?.DETAIL) out.CW_DETAIL = (1 / look.params.DETAIL).toFixed(5);
  if (low) out.CW_LOW = '';
  return out;
}

export function createSurfaces(ctx: RenderContext): Surfaces {
  const noise = createNoiseTexture(Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy()));
  const low = ctx.profile.name === 'low';
  const byWake = new Map<{ value: number }, Map<Slot, Material>>();
  const made: Material[] = [];

  const build = (slot: Slot, wake: { value: number }): Material => {
    const look = LOOK[slot];
    const base = { color: look.color, vertexColors: true, ...(look.emissive !== undefined && { emissive: look.emissive }) };
    const material = look.physical ? new MeshPhysicalMaterial({ ...base, ...look.physical }) : new MeshStandardMaterial(base);
    material.name = slot;
    material.defines = { ...material.defines, ...defines(look, low) };
    const tint = new Color(look.tint);
    const tuned = TUNED[look.kind];
    const values = tuned?.map((name) => look.params?.[name] ?? 0);
    const key = `cw-${tuned ? look.kind : slot}-${ctx.profile.name}`;
    material.customProgramCacheKey = () => key;
    material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, airUniforms(ctx.shared), {
        uNoise: { value: noise },
        uWake: wake,
        uTime: ctx.shared.uTime,
        uPulse: ctx.shared.uPulse,
        uWaterShallow: ctx.shared.uWaterShallow,
        uWaterDeep: ctx.shared.uWaterDeep,
        uTint: { value: tint },
        ...(values && { uLook: { value: values } }),
      });
      let vs = shader.vertexShader;
      vs = inject(vs, '#include <common>', VERTEX_PARS);
      vs = inject(vs, '#include <project_vertex>', VERTEX_MAIN);
      shader.vertexShader = vs;
      let fs = shader.fragmentShader;
      fs = inject(fs, '#include <clipping_planes_pars_fragment>', AIR_GLSL + (values ? `uniform float uLook[${values.length}];\n` : '') + FRAGMENT_PARS);
      fs = inject(fs, '#include <color_fragment>', '', 'replace');
      fs = inject(fs, '#include <normal_fragment_maps>', SURFACE_MAIN, 'replace');
      fs = inject(fs, '#include <emissivemap_fragment>', 'totalEmissiveRadiance = cwS.emissive;', 'replace');
      fs = inject(fs, '#include <lights_physical_fragment>', ROUGHNESS_MAIN);
      fs = inject(fs, '#include <lights_fragment_begin>', LIGHTS_BEGIN, 'replace');
      fs = inject(fs, '#include <lights_fragment_maps>', IRRADIANCE_MAIN);
      fs = inject(fs, '#include <aomap_fragment>', OCCLUSION_MAIN, 'replace');
      fs = inject(fs, '#include <fog_fragment>', 'gl_FragColor.rgb = throughAir(gl_FragColor.rgb, cameraPosition, vWorld);', 'replace');
      shader.fragmentShader = fs;
    };
    made.push(material);
    return material;
  };

  return {
    get(slot, wake) {
      let slots = byWake.get(wake);
      if (!slots) byWake.set(wake, (slots = new Map()));
      let material = slots.get(slot);
      if (!material) slots.set(slot, (material = build(slot, wake)));
      return material;
    },
    dispose() {
      made.forEach((m) => m.dispose());
      noise.dispose();
    },
  };
}
