import {
  AddEquation,
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DynamicDrawUsage,
  Mesh,
  OneFactor,
  PlaneGeometry,
  PointLight,
  ShaderMaterial,
  SrcAlphaFactor,
  Vector3,
  Vector4,
  type Object3D,
} from 'three';
import { clamp, damp, lerp, noise2, smoothstep } from '../sim/math';
import { AIR_GLSL, airUniforms, DEPTH_GLSL } from './atmosphere';
import { LAYER, onLayer, type RenderContext, type RenderFrame } from './contract';

export interface CraftLight {
  /** Emissive strength of the hull's crystals and light strips. */
  hullGlow: { value: number };
  /** Emissive strength of the lantern's core. */
  lanternGlow: { value: number };
  update(frame: RenderFrame, dt: number): void;
  /** The lantern answers a pulse. */
  flare(): void;
  dispose(): void;
}

const LANTERN = new Color(1, 0.62, 0.32);
/** The flame burns deeper orange as it gutters and whiter as it flares. */
const EMBER = new Color(1, 0.48, 0.2);
const BLAZE = new Color(1, 0.74, 0.46);
const LANTERN_CANDELA = 30;
/** Radius of the glow the lantern makes in the air around it; most of its light sits in a tight core. */
const HALO = 2.4;
const KEEL = new Color(0.42, 0.92, 1);
/** Keel crystal ends in hull space. */
const KEEL_ENDS = [new Vector3(0, -0.36, -1.6), new Vector3(0, -0.3, 3.7)] as const;
/** The pool of light on the water, in hull space: half width, and reach ahead and astern. */
const POOL = { half: 5.5, ahead: 8.5, astern: 6.5 };
const POOL_LIFT = 0.05;
/** The felt waves are long, so the water under the pool is measured on a coarse grid and filled in between. */
const PROBES = { cols: 5, rows: 7 };
const POOL_CEILING = 16;

/**
 * How brightly the flame burns just now, about 1: a restless lick, a slower breath, and now and then a gutter
 * when a draught catches it.
 */
function flame(time: number): number {
  const lick = noise2(time * 9.1, 1.7) - 0.5;
  const flutter = noise2(time * 23.7, 5.3) - 0.5;
  const breath = noise2(time * 1.3, 9.1) - 0.5;
  const gutter = smoothstep(0.72, 0.92, noise2(time * 0.9, 13.4));
  return 1 + 0.22 * lick + 0.1 * flutter + 0.12 * breath - 0.3 * gutter * (0.6 + 0.8 * (noise2(time * 14.0, 21.0) - 0.5));
}

/** The craft's own light: the swinging lantern, the glowing keel, and what both do to the water beneath. */
export function createCraftLight(ctx: RenderContext, hull: Object3D, lanternCore: Object3D): CraftLight {
  const hullGlow = { value: 1 };
  const lanternGlow = { value: 1 };
  const lamp = new PointLight(LANTERN, 0, 18, 2);
  // A light missing from one pass changes the light set twice a frame, and every lit material pays for it.
  lamp.layers.enableAll();
  lamp.castShadow = false;
  ctx.scene.add(lamp);

  const cols = ctx.profile.name === 'low' ? 9 : 13;
  const rows = ctx.profile.name === 'low' ? 11 : 17;
  const positions = new Float32Array(cols * rows * 3);
  const edge = new Float32Array(cols * rows);
  const index: number[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const u = i / (cols - 1);
      const v = j / (rows - 1);
      edge[j * cols + i] = smoothstep(0, 0.3, Math.min(u, 1 - u)) * smoothstep(0, 0.3, Math.min(v, 1 - v));
      if (i < cols - 1 && j < rows - 1) {
        const a = j * cols + i;
        index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(positions, 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('edge', new BufferAttribute(edge, 1));
  geometry.setIndex(index);

  const uniforms = {
    ...airUniforms(ctx.shared),
    uLantern: { value: new Vector3() },
    uLanternColor: { value: new Color() },
    uKeelA: { value: new Vector3() },
    uKeelB: { value: new Vector3() },
    uKeelColor: { value: new Color() },
    /** Hull centre xz, then sin and cos of its yaw. */
    uHull: { value: new Vector4() },
    /** Contact shade strength, and how far it has spread with height. */
    uShade: { value: new Vector3() },
    uSceneDepth: ctx.shared.uSceneDepth,
    uClip: ctx.shared.uClip,
    uResolution: ctx.shared.uResolution,
  };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    // Lies on the water, so the water must never hide it: only solid things in front do, tested by hand below.
    depthTest: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: SrcAlphaFactor,
    vertexShader: /* glsl */ `
      attribute float edge;
      varying vec3 vWorld;
      varying float vEdge;
      varying float vDepth;
      varying vec3 vClear;
      ${AIR_GLSL}
      void main() {
        vWorld = position;
        // The air only dims this light: its haze is already in the water behind.
        vClear = throughAir(vec3(1.0), cameraPosition, position) - throughAir(vec3(0.0), cameraPosition, position);
        vEdge = edge;
        vec4 view = viewMatrix * vec4(position, 1.0);
        vDepth = -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vEdge;
      varying float vDepth;
      varying vec3 vClear;
      uniform vec2 uResolution;
      uniform vec3 uLantern;
      uniform vec3 uLanternColor;
      uniform vec3 uKeelA;
      uniform vec3 uKeelB;
      uniform vec3 uKeelColor;
      uniform vec4 uHull;
      uniform vec3 uShade;
      ${DEPTH_GLSL}
      void main() {
        if (sceneDepth(gl_FragCoord.xy / uResolution) < vDepth - 0.05) discard;
        vec3 toLamp = uLantern - vWorld;
        float d2 = dot(toLamp, toLamp);
        vec3 l = toLamp * inversesqrt(d2);
        vec3 view = normalize(vWorld - cameraPosition);
        // Light scattered in the upper water, plus a broad sheen where the surface would mirror the lantern.
        float sheen = pow(max(dot(reflect(view, vec3(0.0, 1.0, 0.0)), l), 0.0), 10.0);
        vec3 lamp = uLanternColor * (max(l.y, 0.0) * 0.06 + sheen * 0.2) / (d2 + 0.6);

        vec3 ab = uKeelB - uKeelA;
        vec3 nearest = uKeelA + ab * clamp(dot(vWorld - uKeelA, ab) / dot(ab, ab), 0.0, 1.0);
        vec3 toKeel = vWorld - nearest;
        vec3 keel = uKeelColor / (1.0 + dot(toKeel, toKeel) * 6.0);

        vec2 rel = vWorld.xz - uHull.xy;
        vec2 local = vec2(rel.x * uHull.w - rel.y * uHull.z, rel.x * uHull.z + rel.y * uHull.w) / (vec2(0.95, 3.7) * uShade.y);
        float shade = uShade.x * (1.0 - smoothstep(0.35, 1.05, length(local)));

        gl_FragColor = vec4((lamp + keel) * vEdge * vClear, 1.0 - shade * vEdge);
      }`,
  });
  const pool = onLayer(new Mesh(geometry, material), LAYER.fx);
  pool.frustumCulled = false;
  pool.renderOrder = -1;
  ctx.scene.add(pool);

  const haloUniforms = {
    uHalo: { value: new Color() },
    uMist: { value: 0 },
    uSceneDepth: ctx.shared.uSceneDepth,
    uClip: ctx.shared.uClip,
    uResolution: ctx.shared.uResolution,
  };
  const haloMaterial = new ShaderMaterial({
    uniforms: haloUniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vQuad;
      varying float vDepth;
      void main() {
        vQuad = position.xy;
        vec4 view = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vDepth = -view.z;
        view.xy += position.xy * ${HALO.toFixed(2)};
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQuad;
      varying float vDepth;
      uniform vec3 uHalo;
      uniform vec2 uResolution;
      ${DEPTH_GLSL}
      uniform float uMist;
      void main() {
        float r2 = dot(vQuad, vQuad);
        // A hot core in the glass, a softer globe round it, and in mist a wide glow that fades into the air.
        float glow = 0.9 * exp(-r2 * 220.0) + 0.45 * exp(-r2 * 30.0) + uMist * 0.22 * exp(-r2 * 4.5);
        // Hidden softly by whatever solid stands in front of the lantern.
        float open = clamp((sceneDepth(gl_FragCoord.xy / uResolution) - vDepth + 0.3) / 0.6, 0.0, 1.0);
        gl_FragColor = vec4(uHalo * glow * open * (1.0 - smoothstep(0.7, 1.0, r2)), 1.0);
      }`,
  });
  const halo = onLayer(new Mesh(new PlaneGeometry(2, 2), haloMaterial), LAYER.fx);
  halo.frustumCulled = false;
  halo.renderOrder = 3;
  ctx.scene.add(halo);

  const lampAt = new Vector3();
  const flameColor = new Color();
  const keelA = new Vector3();
  const keelB = new Vector3();
  let near = 0;
  let flare = 0;

  const probes = new Float32Array(PROBES.cols * PROBES.rows);
  const toWorldX = (x: number, lx: number, lz: number, sin: number, cos: number) => x + lx * cos + lz * sin;
  const toWorldZ = (z: number, lx: number, lz: number, sin: number, cos: number) => z - lx * sin + lz * cos;

  const layPool = (x: number, z: number, yaw: number, time: number) => {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const { sea } = ctx.game;
    for (let j = 0; j < PROBES.rows; j++) {
      const lz = lerp(-POOL.ahead, POOL.astern, j / (PROBES.rows - 1));
      for (let i = 0; i < PROBES.cols; i++) {
        const lx = lerp(-POOL.half, POOL.half, i / (PROBES.cols - 1));
        probes[j * PROBES.cols + i] = sea.support(toWorldX(x, lx, lz, sin, cos), toWorldZ(z, lx, lz, sin, cos), time);
      }
    }
    let k = 0;
    for (let j = 0; j < rows; j++) {
      const v = (j / (rows - 1)) * (PROBES.rows - 1);
      const j0 = Math.min(Math.floor(v), PROBES.rows - 2);
      const fv = v - j0;
      const lz = lerp(-POOL.ahead, POOL.astern, j / (rows - 1));
      for (let i = 0; i < cols; i++) {
        const u = (i / (cols - 1)) * (PROBES.cols - 1);
        const i0 = Math.min(Math.floor(u), PROBES.cols - 2);
        const fu = u - i0;
        const a = j0 * PROBES.cols + i0;
        const height = lerp(lerp(probes[a]!, probes[a + 1]!, fu), lerp(probes[a + PROBES.cols]!, probes[a + PROBES.cols + 1]!, fu), fv);
        const lx = lerp(-POOL.half, POOL.half, i / (cols - 1));
        positions[k++] = toWorldX(x, lx, lz, sin, cos);
        positions[k++] = height + POOL_LIFT;
        positions[k++] = toWorldZ(z, lx, lz, sin, cos);
      }
    }
    position.needsUpdate = true;
  };

  return {
    hullGlow,
    lanternGlow,
    flare: () => {
      flare = 1;
    },
    update({ craft, time }, dt) {
      near = damp(near, ctx.game.relayNearness(), 1.5, dt);
      flare *= Math.exp(-2.2 * dt);
      const awake = ctx.shared.uAwaken.value;
      const mist = 1 - awake;
      const burn = flame(time);
      // In the dormant mist the lantern is the warmest thing for miles: it carries further and lights more.
      const strength = (0.8 + 1.4 * near + 4 * flare) * burn * (1 + 1.6 * mist);
      lanternGlow.value = (1.1 + 1.2 * near + 3.5 * flare) * burn * (1 + 0.8 * mist);
      hullGlow.value = 0.86 + 0.08 * Math.sin(time * 1.2) + 0.45 * flare;
      flameColor.lerpColors(EMBER, BLAZE, clamp((burn - 0.75) / 0.5, 0, 1));

      lanternCore.getWorldPosition(lampAt);
      lamp.position.copy(lampAt);
      // The flame sways in its glass, so the light it throws never quite holds still.
      lamp.position.x += 0.02 * (noise2(time * 3.1, 31.0) - 0.5);
      lamp.position.z += 0.02 * (noise2(time * 3.3, 37.0) - 0.5);
      lamp.position.y += 0.015 * (noise2(time * 4.7, 41.0) - 0.5);
      lamp.color.copy(flameColor);
      lamp.intensity = LANTERN_CANDELA * strength;
      halo.position.copy(lampAt);
      haloUniforms.uHalo.value.copy(flameColor).multiplyScalar(strength * (0.1 + 0.25 * mist));
      haloUniforms.uMist.value = mist;

      const visible = craft.height < POOL_CEILING;
      pool.visible = visible;
      if (!visible) return;
      hull.localToWorld(keelA.copy(KEEL_ENDS[0]));
      hull.localToWorld(keelB.copy(KEEL_ENDS[1]));
      layPool(craft.x, craft.z, craft.yaw, time);
      const low = 1 - smoothstep(0.5, POOL_CEILING, craft.height);
      uniforms.uLantern.value.copy(lampAt);
      // The pool takes a share of the lamp: a wet sheen beneath it, never a floodlit patch of sea.
      uniforms.uLanternColor.value.copy(flameColor).multiplyScalar(lamp.intensity * 0.15);
      uniforms.uKeelA.value.copy(keelA);
      uniforms.uKeelB.value.copy(keelB);
      uniforms.uKeelColor.value.copy(KEEL).multiplyScalar(0.14 * (0.55 + 0.75 * (1 - awake)) * hullGlow.value * low * low);
      uniforms.uHull.value.set(craft.x, craft.z, Math.sin(craft.yaw), Math.cos(craft.yaw));
      const height = clamp(craft.height, 0, POOL_CEILING);
      uniforms.uShade.value.set(0.42 / (1 + height * 0.7) * low, 1 + height * 0.18, 0);
    },
    dispose() {
      lamp.removeFromParent();
      pool.removeFromParent();
      halo.removeFromParent();
      halo.geometry.dispose();
      haloMaterial.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
