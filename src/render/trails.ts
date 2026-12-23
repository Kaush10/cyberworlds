import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Mesh, ShaderMaterial, Vector3, type Object3D } from 'three';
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

interface Tip {
  socket: Object3D;
  /** Ring of samples: x, y, z, birth time. */
  ring: Float32Array;
  strength: Float32Array;
  head: number;
  count: number;
  now: Vector3;
  before: Vector3;
  earlier: Vector3;
  primed: boolean;
}

/** Silken ribbons of condensed light drawn from both wing tips while soaring fast or banking hard. */
export function createTrails(ctx: RenderContext, sockets: readonly [Object3D, Object3D]): Trails {
  const tips: Tip[] = sockets.map((socket) => ({
    socket,
    ring: new Float32Array(POINTS * 4),
    strength: new Float32Array(POINTS),
    head: 0,
    count: 0,
    now: new Vector3(),
    before: new Vector3(),
    earlier: new Vector3(),
    primed: false,
  }));

  const perTip = POINTS + 1;
  const vertexCount = perTip * 2 * tips.length;
  const positions = new Float32Array(vertexCount * 3);
  const fade = new Float32Array(vertexCount);
  const across = new Float32Array(vertexCount);
  const index: number[] = [];
  for (let t = 0; t < tips.length; t++) {
    for (let k = 0; k < perTip; k++) {
      const v = (t * perTip + k) * 2;
      across[v] = -1;
      across[v + 1] = 1;
      if (k < perTip - 1) index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(positions, 3).setUsage(DynamicDrawUsage);
  const fading = new BufferAttribute(fade, 1).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('fade', fading);
  geometry.setAttribute('across', new BufferAttribute(across, 1));
  geometry.setIndex(index);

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
  const mesh = onLayer(new Mesh(geometry, material), LAYER.fx);
  mesh.frustumCulled = false;
  ctx.scene.add(mesh);

  const at = new Vector3();
  const tangent = new Vector3();
  const side = new Vector3();
  const view = new Vector3();
  let strength = 0;
  let nextSample = Number.NaN;

  const push = (tip: Tip, time: number, s: number) => {
    tip.head = (tip.head + 1) % POINTS;
    const i = tip.head * 4;
    tip.ring[i] = at.x;
    tip.ring[i + 1] = at.y;
    tip.ring[i + 2] = at.z;
    tip.ring[i + 3] = time;
    tip.strength[tip.head] = s;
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
      const s = kk === 0 ? strength : tip.strength[(tip.head - (kk - 1) + POINTS) % POINTS]!;
      tangent.subVectors(prev, next);
      view.subVectors(here, camera);
      const distance = view.length();
      side.crossVectors(tangent, view).normalize().multiplyScalar(0.03 + 0.4 * life);
      // Condensed light thins as it spreads, and never slices across the lens.
      const thin = (1 - life) ** 2 / (1 + 9 * life);
      const shimmer = 0.8 + 0.2 * Math.sin(born * 9 + t * 2);
      const alpha = k < live ? s * thin * shimmer * smoothstep(0, 0.05, age) * smoothstep(3, 14, distance) : 0;
      const o = v * 3;
      positions[o] = here.x - side.x;
      positions[o + 1] = here.y - side.y;
      positions[o + 2] = here.z - side.z;
      positions[o + 3] = here.x + side.x;
      positions[o + 4] = here.y + side.y;
      positions[o + 5] = here.z + side.z;
      fade[v] = alpha;
      fade[v + 1] = alpha;
    }
  };

  return {
    update({ craft, time }, dt) {
      const speed = Math.hypot(craft.vx, craft.vz);
      const soar = smoothstep(18, 38, speed) * (1 - craft.skim);
      const bank = smoothstep(0.3, 0.75, Math.abs(craft.roll)) * smoothstep(12, 26, speed);
      strength = damp(strength, Math.min(craft.unfurl, 1) * Math.max(0.6 * soar, bank), 4, dt);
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
            push(tip, nextSample, strength);
          }
        }
      }
      for (let t = 0; t < tips.length; t++) build(tips[t]!, t, time);
      position.needsUpdate = true;
      fading.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
