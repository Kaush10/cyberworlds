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

const materialsOf = (o: Object3D): Material[] => {
  const m = (o as { material?: Material | Material[] }).material;
  return !m ? [] : Array.isArray(m) ? m : [m];
};

/**
 * A shader cut short where it knows that a point is there: before anything, or after the last of its discards. Null for
 * one that decides elsewhere.
 */
export function endsEarly(shade: string): string | null {
  const last = shade.lastIndexOf('discard;');
  if (last < shade.indexOf('void shade()')) return last < 0 ? shade.replace(/void shade\(\)\s*\{/, '$& if (uFirst > 0.5) return;') : null;
  return `${shade.slice(0, last)}discard; if (uFirst > 0.5) return;${shade.slice(last + 8)}`;
}

/**
 * Teaches every material it meets, three's own or a world's, to store toned light while `begin` holds, and to lay down
 * its depth alone, so that the frame then works out only the stone that shows.
 *
 * A material may say itself how its depth is laid down, in `userData.depth`: by another, lighter material, or, with null,
 * not at all. A long shader wants that: the browser's compiler on Windows can crash on one that is cut short.
 */
export class Samples {
  private toned: IUniform<number> = { value: 0 };
  private first: IUniform<number> = { value: 0 };
  private known = new WeakSet<Material>();
  private solid = new WeakSet<Material>();
  private glows = new WeakSet<Material>();
  private materials = new Set<Material>();
  private added = new Set<Material>();
  /** What brings its own material for its depth. */
  private lighter = new Map<Mesh, [Material, Material]>();

  /** Call before anything of the frame is drawn, so that no material is built twice. */
  adopt(scene: Object3D) {
    this.added.clear();
    this.materials.clear();
    this.lighter.clear();
    scene.traverse((o) => {
      for (const m of materialsOf(o)) {
        if (m.userData.depth) this.lighter.set(o as Mesh, [m, m.userData.depth as Material]);
        if (!this.known.has(m)) this.teach(m);
        this.materials.add(m);
        if (this.glows.has(m)) this.added.add(m);
      }
    });
    this.end();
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
      shader.uniforms.uFirst = this.first;
      const shade = shader.fragmentShader.replace(/void\s+main\s*\(\s*(void)?\s*\)/, 'void shade()');
      const early = m.userData.depth !== undefined || m.transparent || !m.depthWrite || !m.depthTest || m.alphaTest > 0 ? null : endsEarly(shade);
      if (early || m.userData.depth) this.solid.add(m);
      shader.fragmentShader = `uniform float uFirst;
${early ?? shade}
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

  /** Draws the depth of all that is solid, and then with `draw` again only what lies on it. */
  depthFirst(draw: (first: boolean) => void) {
    const set = (m: Material, first: boolean, on: boolean) => {
      if (this.solid.has(m)) Object.assign(m, first ? { colorWrite: !on } : { depthWrite: !on });
      else if (first) m.visible = !on;
    };
    const shown = [...this.materials].filter((m) => m.visible);
    for (const first of [true, false]) {
      this.first.value = first ? 1 : 0;
      for (const m of shown) set(m, first, true);
      if (first) for (const [o, [, light]] of this.lighter) o.material = light;
      draw(first);
      if (first) for (const [o, [own]] of this.lighter) o.material = own;
      for (const m of shown) set(m, first, false);
    }
  }

  /** Draws a mirror without what is too small to be made out in it. */
  mirrored(draw: () => void) {
    const small = [...this.materials].filter((m) => m.visible && m.userData.small);
    for (const m of small) m.visible = false;
    draw();
    for (const m of small) m.visible = true;
  }

  /** Added light is laid on as a screen, which keeps the sum below one, and covers nothing. */
  begin() {
    this.toned.value = 1;
    for (const m of this.added) Object.assign(m, { blending: CustomBlending, blendSrc: OneMinusDstColorFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor });
  }

  /** In a mirror it is added plainly, and tells the alpha how near it is. */
  end() {
    this.toned.value = 0;
    for (const m of this.added) Object.assign(m, { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor });
  }
}
