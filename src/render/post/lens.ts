import { type Texture, Vector2, Vector3 } from 'three';
import { smoothstep } from '../../sim/math';
import type { RenderContext } from '../contract';
import { halfFloatTarget, pass, type Quad } from './quad';

/** Fraction of a disc around the sun that sees sky, measured against the depth buffer into one texel. */
const VISIBILITY = /* glsl */ `
uniform sampler2D uDepth;
uniform vec2 uSunUv;
uniform float uAspect;
void main() {
  float open = 0.0;
  for (int i = 0; i < 48; i++) {
    float r = sqrt((float(i) + 0.5) / 48.0) * 0.015;
    float a = float(i) * 2.3999632;
    vec2 uv = uSunUv + vec2(cos(a) / uAspect, sin(a)) * r;
    // Off screen the depth is unknown: count it as open, the edge fade takes care of it.
    bool inside = all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0)));
    open += inside ? step(0.9999, textureLod(uDepth, uv, 0.0).r) : 1.0;
  }
  gl_FragColor = vec4(open / 48.0);
}`;

/** The soft veil a lens makes of a low sun, close round it. Added to linear radiance before exposure. */
export const LENS_GLSL = /* glsl */ `
uniform sampler2D uLens;
uniform vec2 uSunUv;
uniform float uLensGain;
uniform float uAspect;
vec3 lensResponse(vec2 uv, vec3 sun) {
  float seen = texture(uLens, vec2(0.5)).r * uLensGain;
  if (seen <= 0.0) return vec3(0.0);
  float d = length((uv - uSunUv) * vec2(uAspect, 1.0));
  return sun * seen * (0.02 * exp(-d * 9.0) + 0.0012 * exp(-d * 2.0));
}`;

export interface Lens {
  readonly uniforms: { uLens: { value: Texture }; uSunUv: { value: Vector2 }; uLensGain: { value: number }; uAspect: { value: number } };
  render(depth: Texture): void;
  dispose(): void;
}

export function createLens(ctx: RenderContext, quad: Quad): Lens {
  const { camera, shared } = ctx;
  const target = halfFloatTarget();
  const uniforms = { uLens: { value: target.texture as Texture }, uSunUv: { value: new Vector2() }, uLensGain: { value: 0 }, uAspect: { value: 1 } };
  const visibility = pass(VISIBILITY, { uDepth: { value: null }, uSunUv: uniforms.uSunUv, uAspect: uniforms.uAspect });
  const point = new Vector3();
  const forward = new Vector3();

  return {
    uniforms,
    render(depth) {
      const sun = shared.uSunDir.value;
      camera.getWorldDirection(forward);
      point.copy(sun).multiplyScalar(1000).add(camera.position).project(camera);
      uniforms.uSunUv.value.set(point.x * 0.5 + 0.5, point.y * 0.5 + 0.5);
      uniforms.uAspect.value = camera.aspect;
      // Fades in as the sun nears the frame and vanishes once it is well outside or behind.
      const outside = Math.max(Math.abs(point.x), Math.abs(point.y));
      uniforms.uLensGain.value = sun.dot(forward) > 0 ? 1 - smoothstep(1, 1.5, outside) : 0;
      if (uniforms.uLensGain.value <= 0) return;
      visibility.uniforms.uDepth!.value = depth;
      quad.draw(visibility, target);
    },
    dispose() {
      visibility.dispose();
      target.dispose();
    },
  };
}
