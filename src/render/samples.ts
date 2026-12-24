import { AdditiveBlending, CustomBlending, DstColorFactor, type IUniform, type Material, type Object3D, OneFactor, OneMinusDstColorFactor, ZeroFactor } from 'three';

/**
 * Smooth edges against bright light. The card averages a pixel's samples as they are stored, and as plain light one
 * sample of sunset outweighs three of dark stone: the edge jumps from sky to stone in one step. So while the frame is
 * drawn every material stores its light bent below one, near what the eye will see of it; the samples average there, and
 * the composite bends the result back.
 */
export const TONED = /* glsl */ `
vec3 toned(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 untoned(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1.0 / 1024.0); }
`;

/** What a material's colour is to its alpha when it blends. */
type Kind = 'plain' | 'premultiplied' | 'added' | 'multiplied';
const LIGHT: Record<Kind, string> = {
  plain: 'toned(c.rgb)',
  premultiplied: 'c.a > 1e-3 ? toned(c.rgb / c.a) * c.a : toned(c.rgb)',
  added: 'toned(c.rgb * c.a)',
  multiplied: 'c.rgb', // a share of the light already there, such as a painted shadow: no light of its own to tone
};

const materialsOf = (o: Object3D): Material[] => {
  const m = (o as { material?: Material | Material[] }).material;
  return !m ? [] : Array.isArray(m) ? m : [m];
};

/** Teaches every material it meets, three's own or a world's, to store toned light while `begin` holds. */
export class Samples {
  private toned: IUniform<number> = { value: 0 };
  private known = new WeakSet<Material>();
  private added = new Set<Material>();

  /** Call before anything of the frame is drawn, so that no material is built twice. */
  adopt(scene: Object3D) {
    this.added.clear();
    scene.traverse((o) => {
      for (const m of materialsOf(o)) {
        if (!this.known.has(m)) this.teach(m);
        if (m.blending === AdditiveBlending) this.added.add(m);
      }
    });
  }

  private teach(m: Material) {
    const custom = m.blending === CustomBlending;
    const kind: Kind = m.blending === AdditiveBlending ? 'added' : custom && m.blendSrc === DstColorFactor ? 'multiplied' : m.premultipliedAlpha || (custom && m.blendSrc === OneFactor) ? 'premultiplied' : 'plain';
    const key = m.customProgramCacheKey();
    const build = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      build.call(m, shader, renderer);
      shader.uniforms.uToned = this.toned;
      shader.fragmentShader = `${shader.fragmentShader.replace(/void\s+main\s*\(\s*(void)?\s*\)/, 'void shade()')}
uniform float uToned;
${TONED}
void main() {
  shade();
  vec4 c = max(gl_FragColor, 0.0);
  if (uToned > 0.5) gl_FragColor.rgb = ${LIGHT[kind]};
}
`;
    };
    m.customProgramCacheKey = () => `${key} toned ${kind}`;
    m.needsUpdate = true;
    this.known.add(m);
  }

  /** Added light is laid on as a screen, which keeps the sum below one, and covers nothing. */
  begin() {
    this.toned.value = 1;
    for (const m of this.added) Object.assign(m, { blending: CustomBlending, blendSrc: OneMinusDstColorFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor });
  }

  end() {
    this.toned.value = 0;
    for (const m of this.added) m.blending = AdditiveBlending;
  }
}
