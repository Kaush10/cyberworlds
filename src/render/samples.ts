import { AdditiveBlending, CustomBlending, DstColorFactor, type IUniform, type Material, type Mesh, type Object3D, OneFactor, OneMinusDstColorFactor, ZeroFactor } from 'three';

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
/** What a mirror keeps in its alpha, past one, for each unit of added light a metre off. */
export const NEARNESS = 1024;

/** Store toned light in the main picture and plain light in its mirrors. */
export class Samples {
  private toned: IUniform<number> = { value: 0 };
  private known = new WeakSet<Material>();
  private glows = new WeakSet<Material>();
  private readonly small: Material[] = [];
  private materials = new Set<Material>();
  private readonly materialList: Material[] = [];
  private readonly added: Material[] = [];

  /** Call before anything of the frame is drawn, so that no material is built twice. */
  adopt(scene: Object3D) {
    this.added.length = 0;
    this.materialList.length = 0;
    this.materials.clear();
    scene.traverse(this.visit);
    this.end();
  }

  private readonly visit = (o: Object3D) => {
    const m = (o as Mesh).material;
    if (Array.isArray(m)) {
      for (let i = 0; i < m.length; i++) this.register(m[i]!);
    } else if (m) this.register(m);
  };

  private register(m: Material) {
    if (this.materials.has(m)) return;
    if (!this.known.has(m)) this.teach(m);
    this.materials.add(m);
    this.materialList.push(m);
    if (this.glows.has(m)) this.added.push(m);
  }

  private teach(m: Material) {
    const custom = m.blending === CustomBlending;
    const kind: Kind = m.blending === AdditiveBlending ? 'added' : custom && m.blendSrc === DstColorFactor ? 'multiplied' : m.premultipliedAlpha || (custom && m.blendSrc === OneFactor) ? 'premultiplied' : 'plain';
    if (kind === 'added') this.glows.add(m);
    const key = m.customProgramCacheKey();
    const build = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      build.call(m, shader, renderer);
      shader.uniforms.uToned = this.toned;
      const shade = shader.fragmentShader.replace(/void\s+main\s*\(\s*(void)?\s*\)/, 'void shade()');
      shader.fragmentShader = `${shade}
uniform float uToned;
${TONED}
void main() {
  gl_FragColor = vec4(0.0);
  shade();
  vec4 c = max(gl_FragColor, 0.0);
  if (uToned > 0.5) gl_FragColor.rgb = ${LIGHT[kind]};
${kind === 'added' ? `  else gl_FragColor = vec4(c.rgb * c.a, min(dot(c.rgb, vec3(0.3333)) * c.a * gl_FragCoord.w * ${NEARNESS}.0, 3e4));
` : ''}}
`;
    };
    m.customProgramCacheKey = () => `${key} toned ${kind}`;
    m.needsUpdate = true;
    this.known.add(m);
  }

  /** Draws a mirror without what is too small to be made out in it. */
  mirrored(draw: () => void) {
    const { small, materialList } = this;
    small.length = 0;
    for (let i = 0; i < materialList.length; i++) {
      const m = materialList[i]!;
      if (m.visible && m.userData.small) {
        small.push(m);
        m.visible = false;
      }
    }
    draw();
    for (let i = 0; i < small.length; i++) small[i]!.visible = true;
  }

  /** Added light is laid on as a screen, which keeps the sum below one, and covers nothing. */
  begin() {
    this.toned.value = 1;
    for (let i = 0; i < this.added.length; i++) {
      const m = this.added[i]!;
      m.blending = CustomBlending;
      m.blendSrc = OneMinusDstColorFactor;
      m.blendDst = OneFactor;
      m.blendSrcAlpha = ZeroFactor;
      m.blendDstAlpha = OneFactor;
    }
  }

  /** In a mirror it is added plainly, and tells the alpha how near it is. */
  end() {
    this.toned.value = 0;
    for (let i = 0; i < this.added.length; i++) {
      const m = this.added[i]!;
      m.blending = CustomBlending;
      m.blendSrc = OneFactor;
      m.blendDst = OneFactor;
      m.blendSrcAlpha = OneFactor;
      m.blendDstAlpha = OneFactor;
    }
  }
}
