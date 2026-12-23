import { type Texture, Vector2 } from 'three';
import type { RenderContext } from '../contract';
import { halfFloatTarget, pass, type Quad, scaled } from './quad';

export interface Focus {
  /** Metres from the camera that stay sharp. */
  distance: number;
  /** 0 is a pinhole, 1 a wide-open lens. */
  strength: number;
}

/** Largest blur radius as a fraction of the frame height. */
const MAX_BLUR = 0.014;

/** Circle of confusion in pixels of the target it is evaluated for, from view depth. Shared with the composite. */
export const COC_GLSL = /* glsl */ `
uniform vec2 uFocus;
uniform float uMaxBlur;
float circleOfConfusion(float z) {
  return min(uFocus.y * uMaxBlur * abs(z - uFocus.x) / z, uMaxBlur);
}`;

/**
 * Single-pass scatter-as-gather bokeh (after Gustafsson) at half resolution. Taps spiral out on the golden
 * angle; each counts only if its own blur reaches this pixel, and a tap behind this pixel may not blur
 * further than this pixel does, so a sharp subject never smears over a soft background.
 */
const BOKEH = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform vec2 uClip;
uniform vec2 uTexel;
${COC_GLSL}
float viewZ(float d) { return uClip.x * uClip.y / (uClip.y - d * (uClip.y - uClip.x)); }
void main() {
  float z = viewZ(textureLod(uDepth, vUv, 0.0).r);
  float coc = circleOfConfusion(z);
  vec3 sum = textureLod(uColor, vUv, 0.0).rgb;
  float total = 1.0;
  float radius = 1.0;
  for (float angle = 0.0; radius < uMaxBlur; angle += 2.3999632) {
    vec2 uv = vUv + vec2(cos(angle), sin(angle)) * uTexel * radius;
    vec3 tap = textureLod(uColor, uv, 0.0).rgb;
    float tapZ = viewZ(textureLod(uDepth, uv, 0.0).r);
    float tapCoc = circleOfConfusion(tapZ);
    if (tapZ > z) tapCoc = min(tapCoc, coc * 2.0);
    float reach = smoothstep(radius - 0.5, radius + 0.5, tapCoc);
    sum += mix(sum / total, tap, reach);
    total += 1.0;
    radius += 1.0 / radius;
  }
  gl_FragColor = vec4(sum / total, coc);
}`;

export interface FocusPass {
  /** Half resolution defocused frame. */
  readonly texture: Texture;
  /** For the composite: x focus distance, y strength (0 when off), and the blur limit in full-resolution pixels. */
  readonly uniforms: { uFocus: { value: Vector2 }; uMaxBlur: { value: number } };
  render(color: Texture, depth: Texture, focus: Focus | null): void;
  setSize(width: number, height: number): void;
  dispose(): void;
}

export function createFocus(ctx: RenderContext, quad: Quad): FocusPass {
  const target = halfFloatTarget();
  const uniforms = { uFocus: { value: new Vector2() }, uMaxBlur: { value: 1 } };
  const halfBlur = { value: 1 };
  const bokeh = pass(BOKEH, {
    uColor: { value: null },
    uDepth: { value: null },
    uClip: ctx.shared.uClip,
    uTexel: { value: new Vector2() },
    uFocus: uniforms.uFocus,
    uMaxBlur: halfBlur,
  });
  return {
    texture: target.texture,
    uniforms,
    render(color, depth, focus) {
      uniforms.uFocus.value.set(focus?.distance ?? 1, focus ? Math.min(Math.max(focus.strength, 0), 1) : 0);
      if (!focus) return;
      bokeh.uniforms.uColor!.value = color;
      bokeh.uniforms.uDepth!.value = depth;
      quad.draw(bokeh, target);
    },
    setSize(width, height) {
      const w = scaled(width, 2);
      const h = scaled(height, 2);
      target.setSize(w, h);
      bokeh.uniforms.uTexel!.value.set(1 / w, 1 / h);
      halfBlur.value = Math.max(2, MAX_BLUR * h);
      uniforms.uMaxBlur.value = halfBlur.value * 2;
    },
    dispose() {
      bokeh.dispose();
      target.dispose();
    },
  };
}
