import { type Texture, Vector2, type WebGLRenderTarget } from 'three';
import { halfFloatTarget, LUMA_GLSL, pass, type Quad, scaled } from './quad';

const LEVELS = 6;
/** Exposed radiance where glow begins: the sun, its glitter, lanterns, inlays, crystals, portals and the pulse. */
export const BLOOM_THRESHOLD = 2.6;
/** How much of each wider level reaches the one above it. Higher spreads the glow wider. */
const SCATTER = 0.62;

/**
 * Soft high threshold on exposed radiance, shared with the composite so the energy taken out
 * of bright pixels there matches what the pyramid spreads.
 */
export const THRESHOLD_GLSL = /* glsl */ `
uniform float uThreshold;
vec3 overThreshold(vec3 c, float exposure) {
  float bright = max(c.r, max(c.g, c.b)) * exposure;
  float knee = uThreshold * 0.5;
  float soft = clamp(bright - uThreshold + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 1e-4);
  return c * (max(soft, bright - uThreshold) / max(bright, 1e-4));
}`;

/** 13 taps in five overlapping boxes (Jimenez 2014). The first level weighs each box by 1 / (1 + luma) to starve fireflies. */
const DOWN = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uExposure;
${LUMA_GLSL}
${THRESHOLD_GLSL}
vec3 tap(float x, float y) { return texture(uSource, vUv + vec2(x, y) * uTexel).rgb; }
vec3 box(vec3 a, vec3 b, vec3 c, vec3 d, float weight) {
  vec3 mean = (a + b + c + d) * 0.25;
  #if PREFILTER
  return mean * weight / (1.0 + luma(mean) * uExposure);
  #else
  return mean * weight;
  #endif
}
float boxWeight(vec3 a, vec3 b, vec3 c, vec3 d, float weight) {
  #if PREFILTER
  return weight / (1.0 + luma((a + b + c + d) * 0.25) * uExposure);
  #else
  return weight;
  #endif
}
void main() {
  vec3 a = tap(-2.0, 2.0), b = tap(0.0, 2.0), c = tap(2.0, 2.0);
  vec3 d = tap(-2.0, 0.0), e = tap(0.0, 0.0), f = tap(2.0, 0.0);
  vec3 g = tap(-2.0, -2.0), h = tap(0.0, -2.0), i = tap(2.0, -2.0);
  vec3 j = tap(-1.0, 1.0), k = tap(1.0, 1.0), l = tap(-1.0, -1.0), m = tap(1.0, -1.0);
  vec3 sum = box(j, k, l, m, 0.5) + box(a, b, d, e, 0.125) + box(b, c, e, f, 0.125) + box(d, e, g, h, 0.125) + box(e, f, h, i, 0.125);
  float total = boxWeight(j, k, l, m, 0.5) + boxWeight(a, b, d, e, 0.125) + boxWeight(b, c, e, f, 0.125) + boxWeight(d, e, g, h, 0.125) + boxWeight(e, f, h, i, 0.125);
  vec3 color = sum / total;
  #if PREFILTER
  color = overThreshold(min(color, vec3(16.0) / uExposure), uExposure);
  #endif
  gl_FragColor = vec4(color, 1.0);
}`;

/** 3x3 tent over the wider level, blended into this level's own detail. */
const UP = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uWide;
uniform sampler2D uDetail;
uniform vec2 uTexel;
uniform float uScatter;
vec3 tap(float x, float y) { return texture(uWide, vUv + vec2(x, y) * uTexel).rgb; }
void main() {
  vec3 tent = tap(0.0, 0.0) * 4.0
    + (tap(-1.0, 0.0) + tap(1.0, 0.0) + tap(0.0, -1.0) + tap(0.0, 1.0)) * 2.0
    + tap(-1.0, -1.0) + tap(1.0, -1.0) + tap(-1.0, 1.0) + tap(1.0, 1.0);
  gl_FragColor = vec4(mix(texture(uDetail, vUv).rgb, tent / 16.0, uScatter), 1.0);
}`;

export interface Bloom {
  /** Half resolution glow. Its energy equals what `overThreshold` takes from the frame. */
  readonly texture: Texture;
  render(color: Texture, exposure: number): void;
  setSize(width: number, height: number): void;
  dispose(): void;
}

export function createBloom(quad: Quad): Bloom {
  const uniforms = () => ({ uSource: { value: null as Texture | null }, uTexel: { value: new Vector2() }, uExposure: { value: 1 }, uThreshold: { value: BLOOM_THRESHOLD } });
  const prefilter = pass(DOWN, uniforms(), { PREFILTER: 1 });
  const down = pass(DOWN, uniforms(), { PREFILTER: 0 });
  const up = pass(UP, { uWide: { value: null }, uDetail: { value: null }, uTexel: { value: new Vector2() }, uScatter: { value: SCATTER } });
  const downs: WebGLRenderTarget[] = Array.from({ length: LEVELS }, () => halfFloatTarget());
  // ups[i] matches downs[i] in size. The widest level needs no upsample of its own.
  const ups: WebGLRenderTarget[] = Array.from({ length: LEVELS - 1 }, () => halfFloatTarget());
  let levels = LEVELS;
  const texel = (target: WebGLRenderTarget, out: Vector2) => out.set(1 / target.width, 1 / target.height);

  return {
    texture: ups[0]!.texture,
    render(color, exposure) {
      prefilter.uniforms.uSource!.value = color;
      prefilter.uniforms.uExposure!.value = exposure;
      quad.draw(prefilter, downs[0]!);
      for (let i = 1; i < levels; i++) {
        down.uniforms.uSource!.value = downs[i - 1]!.texture;
        texel(downs[i - 1]!, down.uniforms.uTexel!.value);
        quad.draw(down, downs[i]!);
      }
      for (let i = levels - 2; i >= 0; i--) {
        const wide = i === levels - 2 ? downs[i + 1]! : ups[i + 1]!;
        up.uniforms.uWide!.value = wide.texture;
        up.uniforms.uDetail!.value = downs[i]!.texture;
        texel(wide, up.uniforms.uTexel!.value);
        quad.draw(up, ups[i]!);
      }
    },
    setSize(width, height) {
      prefilter.uniforms.uTexel!.value.set(1 / width, 1 / height);
      let w = scaled(width, 2);
      let h = scaled(height, 2);
      levels = 2;
      for (let i = 0; i < LEVELS; i++) {
        downs[i]!.setSize(w, h);
        ups[i]?.setSize(w, h);
        if (i > 1 && Math.min(w, h) >= 4) levels = i + 1;
        w = scaled(w, 2);
        h = scaled(h, 2);
      }
    },
    dispose() {
      for (const m of [prefilter, down, up]) m.dispose();
      for (const t of [...downs, ...ups]) t.dispose();
    },
  };
}
