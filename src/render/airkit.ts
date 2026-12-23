import {
  BufferAttribute,
  CustomBlending,
  InstancedBufferGeometry,
  DoubleSide,
  type IUniform,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  type Side,
  ZeroFactor,
} from 'three';
import { AIR_GLSL, airUniforms, DEPTH_GLSL } from './atmosphere';
import type { Shared } from './contract';

/** Seconds of air time. It only moves with the frame's dt, so Photo Mode freezes every creature and mote. */
export type Clock = { value: number };

export type Uniforms = Record<string, IUniform>;

export interface AirKit {
  shared: Shared;
  clock: Clock;
  /** 0..1 of `profile.density`, already floored so `low` still has a living sky. */
  density: number;
}

const common = (kit: AirKit): Uniforms => ({
  ...airUniforms(kit.shared),
  uClock: kit.clock,
  uAwaken: kit.shared.uAwaken,
  uCraftPos: kit.shared.uCraftPos,
  uCraftVel: kit.shared.uCraftVel,
  uSceneDepth: kit.shared.uSceneDepth,
  uClip: kit.shared.uClip,
  uResolution: kit.shared.uResolution,
});

/** Helpers every air shader shares. Needs AIR_GLSL and DEPTH_GLSL above it. */
const KIT_GLSL = /* glsl */ `
uniform float uClock;
uniform float uAwaken;
uniform vec3 uCraftPos;
uniform vec3 uCraftVel;
uniform vec2 uResolution;

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

/** The light that survives the fog between two points: throughAir without the haze it adds. */
vec3 airClear(vec3 from, vec3 to) {
  return throughAir(vec3(1.0), from, to) - throughAir(vec3(0.0), from, to);
}

/** Henyey-Greenstein phase, normalised so isotropic scattering is 1. */
float phaseHG(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / pow(1.0 + g2 - 2.0 * g * cosTheta, 1.5);
}

/** Light falling on a small pale thing hanging in the air. */
vec3 airLight(vec3 view, float g) {
  float sun = phaseHG(dot(view, uSunDir), g);
  return uSunColor * (0.18 + 0.2 * sun) + skyRadiance(vec3(0.0, 1.0, 0.0)) * 0.55 + uHorizon * 0.25;
}
`;

const VERTEX_GLSL = /* glsl */ `
/** Widens a thin primitive to about a pixel at range, returning how much to dim it so its energy holds. */
float pixelFloor(inout float width, float dist, float pixels) {
  float least = dist * pixels * 2.0 / (projectionMatrix[1][1] * uResolution.y);
  float wide = max(width, least);
  float keep = width / wide;
  width = wide;
  return keep;
}
`;

const FRAGMENT_GLSL = /* glsl */ `
/** Fades a translucent fragment as it nears the opaque scene behind it. viewZ is view-space depth. */
float softDepth(float viewZ, float soft) {
  return clamp((sceneDepth(gl_FragCoord.xy / uResolution) - viewZ) / soft, 0.0, 1.0);
}
`;

const VERTEX = `${AIR_GLSL}\n${DEPTH_GLSL}\n${KIT_GLSL}\n${VERTEX_GLSL}`;
const FRAGMENT = `${AIR_GLSL}\n${DEPTH_GLSL}\n${KIT_GLSL}\n${FRAGMENT_GLSL}`;

/**
 * Translucent air: premultiplied colour, alpha says how much of the scene behind it stays.
 * Alpha 0 is pure light; the target's own alpha channel is left alone.
 */
export function fxMaterial(
  kit: AirKit,
  shaders: { vertex: string; fragment: string; uniforms?: Uniforms; defines?: Record<string, number | string>; side?: Side; depthTest?: boolean },
): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: shaders.depthTest ?? true,
    side: shaders.side ?? DoubleSide,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
    defines: shaders.defines ?? {},
    uniforms: { ...common(kit), ...shaders.uniforms },
    vertexShader: `${VERTEX}\n${shaders.vertex}`,
    fragmentShader: `${FRAGMENT}\n${shaders.fragment}`,
  });
}

/** Solid creatures: drawn with the opaque layer so the water mirrors them, and clipped like everything there. */
export function solidMaterial(kit: AirKit, shaders: { vertex: string; fragment: string; uniforms?: Uniforms }): ShaderMaterial {
  return new ShaderMaterial({
    side: DoubleSide,
    clipping: true,
    uniforms: { ...common(kit), ...shaders.uniforms },
    vertexShader: `${VERTEX}\n#include <clipping_planes_pars_vertex>\n${shaders.vertex}`,
    fragmentShader: `${FRAGMENT}\n#include <clipping_planes_pars_fragment>\n${shaders.fragment}`,
  });
}

/** Builds a creature's frame from its forward direction and bank. */
export const FRAME_GLSL = /* glsl */ `
mat3 creatureFrame(vec3 forward, float bank) {
  vec3 f = normalize(forward);
  vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0));
  vec3 u = cross(r, f);
  float c = cos(bank);
  float s = sin(bank);
  vec3 rb = r * c + u * s;
  vec3 ub = u * c - r * s;
  return mat3(rb, ub, -f);
}
`;

/** A ribbon along x from 0 to 1, y from -1 to 1, ready to be instanced and bent in a vertex shader. */
export function ribbon(segments: number): InstancedBufferGeometry {
  const position = new Float32Array((segments + 1) * 6);
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) position.set([i / segments, -1, 0, i / segments, 1, 0], i * 6);
  for (let i = 0; i < segments; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}
