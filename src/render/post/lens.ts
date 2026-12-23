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

/**
 * The soft veil and faint ghosts a lens makes of a low sun. Added to linear radiance before exposure.
 * Ghost centres sit on the line from the sun through the frame centre.
 */
export const LENS_GLSL = /* glsl */ `
uniform sampler2D uLens;
uniform vec2 uSunUv;
uniform float uLensGain;
uniform float uAspect;
vec3 lensResponse(vec2 uv, vec3 sun) {
  float seen = texture(uLens, vec2(0.5)).r * uLensGain;
  if (seen <= 0.0) return vec3(0.0);
  vec2 aspect = vec2(uAspect, 1.0);
  float d = length((uv - uSunUv) * aspect);
  vec3 veil = vec3(0.033 * exp(-d * 5.0) + 0.006 * exp(-d * 1.2));
  vec2 axis = vec2(0.5) - uSunUv;
  vec3 ghosts = vec3(0.0);
  // position along the axis, radius, strength; tints run warm amber to pale sea-green.
  const vec3 G[4] = vec3[4](vec3(0.62, 0.05, 0.9), vec3(1.32, 0.11, 0.55), vec3(1.78, 0.2, 0.32), vec3(2.35, 0.07, 0.5));
  const vec3 T[4] = vec3[4](vec3(1.0, 0.82, 0.55), vec3(0.62, 0.92, 0.82), vec3(0.95, 0.85, 0.7), vec3(0.7, 0.88, 0.95));
  for (int i = 0; i < 4; i++) {
    float r = G[i].y;
    float g = 1.0 - smoothstep(r * 0.25, r, length((uv - (uSunUv + axis * G[i].x)) * aspect));
    ghosts += T[i] * (g * g * G[i].z);
  }
  return sun * seen * (veil + ghosts * 0.012);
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
