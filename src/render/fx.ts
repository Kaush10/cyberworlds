import { AddEquation, CustomBlending, FramebufferTexture, HalfFloatType, LinearFilter, OneFactor, OneMinusSrcAlphaFactor, type WebGLRenderer } from 'three';
import { DEPTH_GLSL } from './atmosphere';
import type { Shared } from './contract';

/** Light that adds to the frame. */
export const ADDITIVE = { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor } as const;
/** Premultiplied colour over the frame: alpha says how much of what lies behind is replaced. */
export const OVER = { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;

/** The settings every light in the FX layer shares: it tests depth itself, against uSceneDepth and the sea. */
export const fxMaterial = (blend: typeof ADDITIVE | typeof OVER) => ({
  ...blend,
  transparent: true,
  depthTest: false,
  depthWrite: false,
});

/**
 * A copy of the main target as it stands when the first refracting surface draws, so glass can bend the sea too.
 * uSceneColor holds only the opaque pass. The copy happens at most once a frame, and only while something on screen asks.
 */
export interface Grab {
  readonly uniform: { value: FramebufferTexture };
  /** Call from onBeforeRender of a mesh that samples the copy. */
  take(renderer: WebGLRenderer): void;
  /** Call from onAfterRender of a mesh that replaced what lies behind it, so the next taker copies afresh. */
  stale(): void;
  /** Starts a new frame and follows the size of the main target. */
  frame(): void;
  dispose(): void;
}

export function createGrab(shared: Shared): Grab {
  const make = (w: number, h: number) => {
    const t = new FramebufferTexture(w, h);
    t.type = HalfFloatType;
    t.minFilter = LinearFilter;
    t.magFilter = LinearFilter;
    return t;
  };
  const uniform = { value: make(1, 1) };
  let taken = false;
  return {
    uniform,
    take(renderer) {
      if (taken) return;
      taken = true;
      renderer.copyFramebufferToTexture(uniform.value);
    },
    stale() {
      taken = false;
    },
    frame() {
      taken = false;
      const { x, y } = shared.uResolution.value;
      const image = uniform.value.image as { width: number; height: number };
      if (image.width === x && image.height === y) return;
      uniform.value.dispose();
      uniform.value = make(x, y);
    },
    dispose: () => uniform.value.dispose(),
  };
}

/**
 * Where the frame's surfaces are, seen from the camera.
 * The sea is a plane at height 0 for this purpose: it is not in uSceneDepth, and its waves are small next to these lights.
 */
export const SURFACE_GLSL = /* glsl */ `
${DEPTH_GLSL}
#ifndef CW_SURFACE
#define CW_SURFACE
uniform vec2 uResolution;
vec3 viewForward() { return -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); }
vec2 screenUv() { return gl_FragCoord.xy / uResolution; }
/** Distance along the unit ray to the sea plane, or a huge number when the ray never meets it. */
float seaDistance(vec3 dir) {
  return dir.y < -1e-4 ? (0.0 - cameraPosition.y) / dir.y : 1e9;
}
/** Distance along the unit ray to the nearest opaque surface. */
float stoneDistance(vec2 uv, vec3 dir) {
  return sceneDepth(uv) / max(dot(dir, viewForward()), 1e-4);
}
/** 0 when hidden behind stone or under the sea, 1 when clear, soft over a few metres. */
float clearance(vec3 world, float soft) {
  vec3 ray = world - cameraPosition;
  float t = length(ray);
  vec3 dir = ray / t;
  float wall = min(stoneDistance(screenUv(), dir), seaDistance(dir));
  return clamp((wall - t) / soft + 1.0, 0.0, 1.0);
}
/** For a light mirrored under the sea: 0 where stone stands in front of the water it would shine in. */
float mirrorClearance(vec3 world) {
  vec3 dir = normalize(world - cameraPosition);
  float sea = seaDistance(dir);
  return step(sea, stoneDistance(screenUv(), dir) + 0.5) * step(sea, 1e8);
}
#endif
`;

export const NOISE_GLSL = /* glsl */ `
#ifndef CW_NOISE
#define CW_NOISE
float hash12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
vec2 hash22(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm3(vec2 p) {
  return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.03 + 17.1) + 0.15 * vnoise(p * 4.01 + 41.7);
}
#endif
`;

/** The uniforms DEPTH_GLSL and SURFACE_GLSL read. */
export const surfaceUniforms = (s: Shared) => ({
  uResolution: s.uResolution,
  uSceneDepth: s.uSceneDepth,
  uClip: s.uClip,
});

/** How much light survives the air between two points. Include after AIR_GLSL. */
export const TRANSMIT_GLSL = /* glsl */ `
#ifndef CW_TRANSMIT
#define CW_TRANSMIT
float transmit(vec3 from, vec3 to) {
  vec3 ray = to - from;
  float drop = ray.y / uFogHeight;
  float column = exp(-max(from.y, 0.0) / uFogHeight) * (abs(drop) > 1e-3 ? (1.0 - exp(-drop)) / drop : 1.0);
  return exp(-uFog * length(ray) * clamp(column, 0.0, 4.0));
}
#endif
`;

/** Pixels covered by one metre one metre away, for lights that keep a minimum size on screen. */
export const pixelScale = (shared: Shared, projection: { elements: ArrayLike<number> }): number =>
  shared.uResolution.value.y * projection.elements[5]! * 0.5;
