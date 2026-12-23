import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DynamicDrawUsage,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector3,
  type Object3D,
} from 'three';
import { damp, smoothstep } from '../sim/math';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { LAYER, onLayer, type RenderContext, type RenderFrame } from './contract';

export interface Trails {
  update(frame: RenderFrame, dt: number): void;
  dispose(): void;
}

const LIFE = 1.5;
const RATE = 90;
const POINTS = Math.ceil(LIFE * RATE) + 2;
const DORMANT = new Color(0.62, 0.86, 0.95);
const AWAKE = new Color(1, 0.74, 0.46);
/** Vapour is wrung from the air only under real load: sideways acceleration in m/s², from where it starts to full. */
const LOAD = { start: 9, full: 22 };

interface Tip {
  socket: Object3D;
  /** Ring of samples: x, y, z, birth time. */
  ring: Float32Array;
  strength: Float32Array;
  vapour: Float32Array;
  head: number;
  count: number;
  now: Vector3;
  before: Vector3;
  earlier: Vector3;
  primed: boolean;
}

/** One strip per tip, two vertices across each sample. */
function ribbonGeometry(tips: number, perTip: number) {
  const vertexCount = perTip * 2 * tips;
  const positions = new Float32Array(vertexCount * 3);
  const fade = new Float32Array(vertexCount);
  const across = new Float32Array(vertexCount);
  const born = new Float32Array(vertexCount);
  const index: number[] = [];
  for (let t = 0; t < tips; t++) {
    for (let k = 0; k < perTip; k++) {
      const v = (t * perTip + k) * 2;
      across[v] = -1;
      across[v + 1] = 1;
      if (k < perTip - 1) index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const geometry = new BufferGeometry();
  const attributes = {
    position: new BufferAttribute(positions, 3).setUsage(DynamicDrawUsage),
    fade: new BufferAttribute(fade, 1).setUsage(DynamicDrawUsage),
    born: new BufferAttribute(born, 1).setUsage(DynamicDrawUsage),
  };
  geometry.setAttribute('position', attributes.position);
  geometry.setAttribute('fade', attributes.fade);
  geometry.setAttribute('born', attributes.born);
  geometry.setAttribute('across', new BufferAttribute(across, 1));
  geometry.setIndex(index);
  return { geometry, positions, fade, born, attributes };
}

/**
 * Silken ribbons of condensed light drawn from both wing tips while soaring fast or banking hard,
 * and in a hard turn a thin vapour wrung from the air, which spreads, frays and is gone.
 */
export function createTrails(ctx: RenderContext, sockets: readonly [Object3D, Object3D]): Trails {
  const tips: Tip[] = sockets.map((socket) => ({
    socket,
    ring: new Float32Array(POINTS * 4),
    strength: new Float32Array(POINTS),
    vapour: new Float32Array(POINTS),
    head: 0,
    count: 0,
    now: new Vector3(),
    before: new Vector3(),
    earlier: new Vector3(),
    primed: false,
  }));

  const perTip = POINTS + 1;
  const silk = ribbonGeometry(tips.length, perTip);
  const mist = ribbonGeometry(tips.length, perTip);

  const uniforms = { ...airUniforms(ctx.shared), uColor: { value: new Color() } };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float fade;
      attribute float across;
      varying float vFade;
      varying float vAcross;
      varying vec3 vClear;
      ${AIR_GLSL}
      void main() {
        vFade = fade;
        vAcross = across;
        vClear = throughAir(vec3(1.0), cameraPosition, position) - throughAir(vec3(0.0), cameraPosition, position);
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vFade;
      varying float vAcross;
      varying vec3 vClear;
      uniform vec3 uColor;
      void main() {
        float silk = exp(-vAcross * vAcross * 3.2) * (0.75 + 0.25 * exp(-vAcross * vAcross * 30.0));
        gl_FragColor = vec4(uColor * vFade * silk * vClear, 1.0);
      }`,
  });
  const vapourMaterial = new ShaderMaterial({
    uniforms: airUniforms(ctx.shared),
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      attribute float fade;
      attribute float across;
      attribute float born;
      varying float vFade;
      varying vec2 vFlow;
      varying vec3 vLight;
      varying vec3 vClear;
      varying vec3 vAir;
      ${AIR_GLSL}
      void main() {
        vFade = fade;
        // Tied to the moment each piece of air was wrung, so the fraying stays with the air and never slides.
        vFlow = vec2(born * 7.0, across);
        vec3 view = normalize(position - cameraPosition);
        float mu = dot(view, uSunDir);
        float d = 1.36 - 1.2 * mu;
        float forward = 0.64 / (d * sqrt(d));
        vLight = skyRadiance(vec3(0.0, 1.0, 0.0)) * 0.75 + uHorizon * 0.2 + uSunColor * (0.08 + 0.12 * forward);
        vAir = throughAir(vec3(0.0), cameraPosition, position);
        vClear = throughAir(vec3(1.0), cameraPosition, position) - vAir;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vFade;
      varying vec2 vFlow;
      varying vec3 vLight;
      varying vec3 vClear;
      varying vec3 vAir;
      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float core = exp(-vFlow.y * vFlow.y * 2.5);
        float n = noise(vec2(vFlow.x, vFlow.y * 1.5)) * 0.6 + noise(vec2(vFlow.x * 2.3, vFlow.y * 3.0) + 7.0) * 0.4;
        // Fresh vapour is a thread; old vapour is torn wisps.
        float alpha = vFade * core * smoothstep(0.25, 0.75, n + 0.35 * vFade);
        if (alpha < 0.003) discard;
        gl_FragColor = vec4((vLight * vClear + vAir) * alpha, alpha);
      }`,
  });
  const meshes = [onLayer(new Mesh(mist.geometry, vapourMaterial), LAYER.fx), onLayer(new Mesh(silk.geometry, material), LAYER.fx)];
  for (const mesh of meshes) {
    mesh.frustumCulled = false;
    ctx.scene.add(mesh);
  }

  const changing = [silk, mist].flatMap((ribbon) => Object.values(ribbon.attributes));
  const at = new Vector3();
  const tangent = new Vector3();
  const side = new Vector3();
  const view = new Vector3();
  let strength = 0;
  let vapour = 0;
  let nextSample = Number.NaN;

  const push = (tip: Tip, time: number) => {
    tip.head = (tip.head + 1) % POINTS;
    const i = tip.head * 4;
    tip.ring[i] = at.x;
    tip.ring[i + 1] = at.y;
    tip.ring[i + 2] = at.z;
    tip.ring[i + 3] = time;
    tip.strength[tip.head] = strength;
    tip.vapour[tip.head] = vapour;
    tip.count = Math.min(tip.count + 1, POINTS);
  };

  /** Hermite curve through the last three frame positions of a tip, between the previous frame (0) and this one (1). */
  const curve = (tip: Tip, f: number) => {
    const f2 = f * f;
    const f3 = f2 * f;
    const h00 = 2 * f3 - 3 * f2 + 1;
    const h10 = f3 - 2 * f2 + f;
    const h01 = -2 * f3 + 3 * f2;
    const h11 = f3 - f2;
    const { now, before, earlier } = tip;
    at.set(0, 0, 0)
      .addScaledVector(before, h00)
      .addScaledVector(now, h01)
      .addScaledVector(tangent.subVectors(now, earlier), h10 * 0.5)
      .addScaledVector(side.subVectors(now, before), h11);
  };

  const point = (tip: Tip, k: number, time: number, out: Vector3): number => {
    if (k === 0) {
      out.copy(tip.now);
      return time;
    }
    const i = ((tip.head - (k - 1) + POINTS) % POINTS) * 4;
    out.set(tip.ring[i]!, tip.ring[i + 1]!, tip.ring[i + 2]!);
    return tip.ring[i + 3]!;
  };

  const prev = new Vector3();
  const next = new Vector3();
  const here = new Vector3();

  /** Writes one edge of a strip: the sample at `here`, `width` to each side across the view. */
  const lay = (out: ReturnType<typeof ribbonGeometry>, v: number, width: number, alpha: number, born: number) => {
    side.crossVectors(tangent, view).normalize().multiplyScalar(width);
    const o = v * 3;
    out.positions[o] = here.x - side.x;
    out.positions[o + 1] = here.y - side.y;
    out.positions[o + 2] = here.z - side.z;
    out.positions[o + 3] = here.x + side.x;
    out.positions[o + 4] = here.y + side.y;
    out.positions[o + 5] = here.z + side.z;
    out.fade[v] = alpha;
    out.fade[v + 1] = alpha;
    out.born[v] = born;
    out.born[v + 1] = born;
  };

  const build = (tip: Tip, t: number, time: number) => {
    const base = t * perTip;
    const camera = ctx.camera.position;
    let live = 1;
    while (live <= tip.count && time - point(tip, live, time, here) < LIFE) live++;
    for (let k = 0; k < perTip; k++) {
      const v = (base + k) * 2;
      const kk = Math.min(k, live - 1);
      const born = point(tip, kk, time, here);
      point(tip, Math.max(kk - 1, 0), time, prev);
      point(tip, Math.min(kk + 1, live - 1), time, next);
      const age = time - born;
      const life = age / LIFE;
      const slot = (tip.head - (kk - 1) + POINTS) % POINTS;
      const s = kk === 0 ? strength : tip.strength[slot]!;
      const wrung = kk === 0 ? vapour : tip.vapour[slot]!;
      tangent.subVectors(prev, next);
      view.subVectors(here, camera);
      const distance = view.length();
      const shown = k < live ? smoothstep(0, 0.05, age) * smoothstep(5, 20, distance) : 0;
      // Condensed light thins as it spreads, and never slices across the lens.
      const thin = (1 - life) ** 2 / (1 + 9 * life);
      const shimmer = 0.8 + 0.2 * Math.sin(born * 9 + t * 2);
      lay(silk, v, 0.03 + 0.4 * life, s * thin * shimmer * shown, born);
      // Vapour lingers less, and spreads wider as it goes.
      const fading = Math.max(1 - life * 1.6, 0);
      lay(mist, v, 0.06 + 1.3 * Math.sqrt(life), wrung * 0.55 * fading * fading * shown, born);
    }
  };

  return {
    update({ craft, time }, dt) {
      const speed = Math.hypot(craft.vx, craft.vz);
      // Level flight draws almost nothing: two straight lines would read as scratches on the lens. A fast dive earns them.
      const soar = (0.08 + 0.52 * smoothstep(46, 62, Math.hypot(speed, craft.vy))) * smoothstep(18, 38, speed) * (1 - craft.skim);
      const bank = smoothstep(0.3, 0.75, Math.abs(craft.roll)) * smoothstep(12, 26, speed);
      const open = Math.min(craft.unfurl, 1);
      strength = damp(strength, open * Math.max(soar, bank), 4, dt);
      const load = smoothstep(LOAD.start, LOAD.full, Math.abs(craft.yawRate) * speed + Math.max(craft.vy, 0) * 0.4);
      vapour = damp(vapour, open * (1 - craft.skim) * load, 6, dt);
      uniforms.uColor.value.lerpColors(DORMANT, AWAKE, ctx.shared.uAwaken.value).multiplyScalar(1.6);
      for (const tip of tips) {
        tip.earlier.copy(tip.before);
        tip.before.copy(tip.now);
        tip.socket.getWorldPosition(tip.now);
        if (!tip.primed || tip.now.distanceTo(tip.before) > 8 + 90 * dt) {
          tip.primed = true;
          tip.before.copy(tip.now);
          tip.earlier.copy(tip.now);
          tip.count = 0;
        }
      }
      if (dt > 0) {
        if (!(nextSample >= time - dt)) nextSample = time - dt;
        for (; nextSample <= time; nextSample += 1 / RATE) {
          const f = 1 - (time - nextSample) / dt;
          for (const tip of tips) {
            curve(tip, f);
            push(tip, nextSample);
          }
        }
      }
      for (let t = 0; t < tips.length; t++) build(tips[t]!, t, time);
      for (const attribute of changing) attribute.needsUpdate = true;
    },
    dispose() {
      for (const mesh of meshes) mesh.removeFromParent();
      silk.geometry.dispose();
      mist.geometry.dispose();
      material.dispose();
      vapourMaterial.dispose();
    },
  };
}
