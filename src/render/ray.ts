import {
  Bone,
  BufferGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  type Object3D,
  PlaneGeometry,
  Points,
  Quaternion,
  ShaderMaterial,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Uint16BufferAttribute,
  Vector3,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import type { GameEvent } from '../sim/game';
import { clamp, damp, lerp, lerpAngle, random, smoothstep, spring, stepSpring, type Spring } from '../sim/math';
import { RAY_CRUISE_Y, type RayPose, type TideRay } from '../sim/ray';
import type { Model } from './assets';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { LAYER, onLayer, type Piece, type RenderContext, type RenderFrame } from './contract';
import { dress } from './monuments';
import type { Surfaces } from './surfaces';

export const RAY_MODEL = 'r1-tide-ray';

const STEP = 1 / 120;
/** The calf's size against its mother. */
const CALF = 0.3;
/** How far the body is drawn above the simulated depth: cruising, the crown of the back, the shrine and the inner
 * wings ride out of the water and the wing tips cut it on each upstroke. */
const LIFT = 0.7;
/** Riding beside the craft at the surface it leans its back toward the pilgrim: seen from a boat, a level ray is
 * only an edge. */
const SHOW = { roll: 0.26, near: 70, far: 140 };

// ---------------------------------------------------------------- skeleton

/** Joints along the body axis (+Z is aft), and out along each wing. */
const SPINE = { head: -2.5, rear: 3, tail: 9.5, link: 3.3, links: 5 };
const WING = [3.6, 8, 12.2, 15.8];
/** Flap per wing joint at full stroke, and how far each joint lags the one inside it: the stroke rolls outward. */
const FLAP = [0.1, 0.16, 0.21, 0.27];
const LAG = 0.5;

interface Rig {
  group: Group;
  meshes: SkinnedMesh[];
  head: Bone;
  rear: Bone;
  tail: Bone[];
  wings: { bone: Bone; side: number; k: number }[];
}

/** Smooth partition of a line into segments between `cuts`. Returns the weight of segment `i`. */
function share(cuts: readonly number[], blend: number, v: number, i: number): number {
  const enter = i === 0 ? 1 : smoothstep(cuts[i - 1]! - blend, cuts[i - 1]! + blend, v);
  const leave = i === cuts.length ? 0 : smoothstep(cuts[i]! - blend, cuts[i]! + blend, v);
  return enter - leave;
}

/** Bone weights from position alone: span picks body or wing joints, the body axis picks head, trunk or tail. */
function skin(geometry: BufferGeometry, spineBones: number[], wingBones: { right: number[]; left: number[] }): void {
  const position = geometry.getAttribute('position');
  const spineCuts = [SPINE.head, SPINE.rear, SPINE.tail, ...Array.from({ length: SPINE.links - 1 }, (_, k) => SPINE.tail + SPINE.link * (k + 1))];
  const index = new Uint16Array(position.count * 4);
  const weight = new Float32Array(position.count * 4);
  const found: [number, number][] = [];
  for (let v = 0; v < position.count; v++) {
    const x = position.getX(v);
    const z = position.getZ(v);
    const span = Math.abs(x);
    const wings = x >= 0 ? wingBones.right : wingBones.left;
    found.length = 0;
    const body = share(WING, 1.9, span, 0);
    for (let i = 0; i < spineBones.length; i++) {
      const w = body * share(spineCuts, i === 0 ? 1.2 : 1.6, z, i);
      if (w > 1e-3) found.push([spineBones[i]!, w]);
    }
    for (let k = 0; k < wings.length; k++) {
      const w = share(WING, 1.9, span, k + 1);
      if (w > 1e-3) found.push([wings[k]!, w]);
    }
    found.sort((a, b) => b[1] - a[1]);
    const total = found.slice(0, 4).reduce((sum, [, w]) => sum + w, 0);
    found.slice(0, 4).forEach(([bone, w], slot) => {
      index[v * 4 + slot] = bone;
      weight[v * 4 + slot] = w / total;
    });
  }
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(index, 4));
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(weight, 4));
}

/** Skins the meshes under `root` to a rig it builds from their shape, scaled by `size`. */
function buildRig(root: Object3D, size: number, shadows: boolean): Rig {
  const group = new Group();
  group.rotation.order = 'YXZ';
  group.scale.setScalar(size);
  const bone = (parent: Bone | Group, x: number, z: number): Bone => {
    const b = new Bone();
    b.position.set(x, 0, z);
    parent.add(b);
    return b;
  };
  const base = bone(group, 0, 0);
  const head = bone(base, 0, SPINE.head);
  const rear = bone(base, 0, SPINE.rear);
  const tail: Bone[] = [];
  for (let k = 0; k < SPINE.links; k++) tail.push(bone(k === 0 ? rear : tail[k - 1]!, 0, k === 0 ? SPINE.tail - SPINE.rear : SPINE.link));
  const wings: Rig['wings'] = [];
  for (const side of [1, -1]) {
    let parent: Bone = base;
    WING.forEach((at, k) => {
      parent = bone(parent, side * (at - (WING[k - 1] ?? 0)), 0);
      wings.push({ bone: parent, side, k });
    });
  }
  const bones = [base, head, rear, ...tail, ...wings.map((w) => w.bone)];
  group.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones);
  const at = (b: Bone) => bones.indexOf(b);
  const spineBones = [head, base, rear, ...tail].map(at);
  const wingBones = { right: wings.filter((w) => w.side > 0).map((w) => at(w.bone)), left: wings.filter((w) => w.side < 0).map((w) => at(w.bone)) };

  root.updateMatrixWorld(true);
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const meshes: SkinnedMesh[] = [];
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const geometry = (node.geometry as BufferGeometry).clone().applyMatrix4(new Matrix4().multiplyMatrices(inverse, node.matrixWorld));
    skin(geometry, spineBones, wingBones);
    const mesh = new SkinnedMesh(geometry, node.material);
    mesh.castShadow = shadows && node.castShadow;
    mesh.receiveShadow = true;
    mesh.boundingSphere = new Sphere(new Vector3(0, 0, 7), 30);
    group.add(mesh);
    mesh.bind(skeleton);
    meshes.push(mesh);
  });
  return { group, meshes, head, rear, tail, wings };
}

// ---------------------------------------------------------------- hide

/**
 * The ray's own touches on the shared surfaces: the outer wing margins ripple in a travelling wave, and the hide
 * darkens and turns glossy where it is wet, below the water line and for a while after it leaves the water.
 */
const RIPPLE_GLSL = /* glsl */ `
float cwMargin = smoothstep(9.0, 18.5, abs(transformed.x)) + 0.6 * smoothstep(-4.0, -8.0, -transformed.z) * smoothstep(3.0, 8.0, abs(transformed.x));
transformed.y += cwMargin * uRipple * sin(transformed.z * 0.55 + abs(transformed.x) * 0.32 - uTime * 2.1);
`;

const WET_GLSL = /* glsl */ `
#ifdef CW_LACQUER
// The model writes how pale the hide is into the tone channel: an old slate, dappled and paler toward the face.
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.25, 0.23) * (0.75 + 0.25 * cwI.ao), vColor.b);
#endif
float cwWet = max(uWet, smoothstep(0.5, -0.2, vWorld.y));
diffuseColor.rgb *= mix(1.0, 0.62, cwWet);
roughnessFactor = mix(roughnessFactor, 0.16, cwWet);
`;

function hide(material: Material, ripple: { value: number }, wet: { value: number }, time: { value: number }): void {
  // Living skin, not lacquerware: a softer coat, so at a glance across the water it keeps its colour rather than
  // mirroring the whole sky.
  if (material instanceof MeshPhysicalMaterial && material.clearcoat > 0) material.clearcoat = 0.35;
  const base = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${key}-ray`;
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    base(shader, renderer);
    Object.assign(shader.uniforms, { uRipple: ripple, uWet: wet, uTime: time });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uRipple;\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${RIPPLE_GLSL}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWet;')
      .replace('roughnessFactor = cwS.rough;', `roughnessFactor = cwS.rough;\n${WET_GLSL}`);
  };
}

// ---------------------------------------------------------------- pose

const newPose = (): RayPose => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, beat: 0, stroke: 0 });

function blendPose(a: RayPose, b: RayPose, t: number, out: RayPose): void {
  out.x = lerp(a.x, b.x, t);
  out.y = lerp(a.y, b.y, t);
  out.z = lerp(a.z, b.z, t);
  out.yaw = lerpAngle(a.yaw, b.yaw, t);
  out.pitch = lerp(a.pitch, b.pitch, t);
  out.roll = lerp(a.roll, b.roll, t);
  out.beat = lerp(a.beat, b.beat, t);
  out.stroke = lerp(a.stroke, b.stroke, t);
}

/** Secondary motion that lives only on screen: the tail trailing through turns and pitches. */
class Trail {
  readonly yaw: Spring[] = Array.from({ length: SPINE.links }, () => spring(0));
  readonly pitch: Spring[] = Array.from({ length: SPINE.links }, () => spring(0));
  private lastYaw: number;
  private lastPitch: number;

  constructor(pose: RayPose) {
    this.lastYaw = pose.yaw;
    this.lastPitch = pose.pitch;
  }

  step(pose: RayPose, dt: number): void {
    if (dt <= 0) return;
    const yawRate = Math.atan2(Math.sin(pose.yaw - this.lastYaw), Math.cos(pose.yaw - this.lastYaw)) / dt;
    const pitchRate = (pose.pitch - this.lastPitch) / dt;
    this.lastYaw = pose.yaw;
    this.lastPitch = pose.pitch;
    const bend = clamp(-yawRate * 2.2, -0.6, 0.6);
    const lift = clamp(-pitchRate * 1.6, -0.5, 0.5);
    for (let k = 0; k < SPINE.links; k++) {
      const reach = (k + 1) / SPINE.links;
      const omega = 3.2 - 0.3 * k;
      stepSpring(this.yaw[k]!, bend * reach, omega, Math.min(dt, 0.1));
      stepSpring(this.pitch[k]!, lift * reach, omega, Math.min(dt, 0.1));
    }
  }
}

/** Wings stroke from the shoulder out, the tips trailing and curling; the body heaves against them. */
function animate(rig: Rig, beat: number, stroke: number, trail: Trail | null, time: number, air: number): void {
  for (const { bone, side, k } of rig.wings) {
    const phase = beat - k * LAG;
    // A raised, dihedral glide in the air; in water the downstroke is the slow, strong one.
    const flap = stroke * FLAP[k]! * (Math.sin(phase) + 0.25 * Math.sin(2 * phase - 0.6)) + air * 0.04;
    bone.rotation.set(0.08 * stroke * Math.cos(phase - 0.5) * (k / 3), 0, side * flap);
  }
  rig.head.rotation.x = 0.05 * stroke * Math.sin(beat + 0.8);
  rig.rear.rotation.x = -0.06 * stroke * Math.sin(beat - 0.7);
  let yaw = 0;
  let pitch = 0;
  rig.tail.forEach((bone, k) => {
    const wantYaw = (trail ? trail.yaw[k]!.value : 0) + 0.035 * Math.sin(time * 0.7 - k * 0.65);
    const wantPitch = (trail ? trail.pitch[k]!.value : 0) + 0.05 * stroke * Math.sin(beat - 1.3 - k * 0.5);
    bone.rotation.set(wantPitch - pitch, wantYaw - yaw, 0);
    yaw = wantYaw;
    pitch = wantPitch;
  });
}

// ---------------------------------------------------------------- water: foam and spray

const NOISE_GLSL = /* glsl */ `
float cwHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cwNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(cwHash(i), cwHash(i + vec2(1, 0)), u.x), mix(cwHash(i + vec2(0, 1)), cwHash(i + vec2(1, 1)), u.x), u.y);
}`;

/** Sunlit white water: foam and spray share it. */
const FOAM_LIGHT_GLSL = /* glsl */ `
vec3 foamLight(vec3 world) {
  vec3 view = normalize(world - cameraPosition);
  float forward = pow(max(dot(view, uSunDir), 0.0), 6.0);
  return uSunColor * (0.18 + 0.45 * max(uSunDir.y, 0.0) + 0.9 * forward) + (uZenith + uMid) * 0.45;
}`;

const RINGS = 16;
const SPRAY = 1400;

interface Water {
  update(time: number): void;
  /** An expanding ring of foam, with `churn` filling its middle with broken water. */
  ring(x: number, z: number, radius: number, life: number, churn: number, strength: number, time: number): void;
  drop(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, time: number): void;
  dispose(): void;
}

function createWater(ctx: RenderContext): Water {
  const { shared } = ctx;
  const air = airUniforms(shared);
  const time = shared.uTime;

  const ringData = new InstancedBufferAttribute(new Float32Array(RINGS * 4).fill(-1e3), 4);
  const ringGeometry = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  ringGeometry.setAttribute('aRing', ringData);
  const rings = new InstancedMesh(
    ringGeometry,
    new ShaderMaterial({
      uniforms: { ...air, uTime: time },
      vertexShader: /* glsl */ `
        attribute vec4 aRing;
        varying vec4 vRing;
        varying vec2 vLocal;
        varying vec3 vWorld;
        void main() {
          vRing = aRing;
          vLocal = position.xz;
          vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec4 vRing;
        varying vec2 vLocal;
        varying vec3 vWorld;
        ${AIR_GLSL}
        ${NOISE_GLSL}
        ${FOAM_LIGHT_GLSL}
        void main() {
          float age = uTime - vRing.x;
          float t = age / vRing.y;
          if (t < 0.0 || t > 1.0) discard;
          float r = length(vLocal);
          float front = mix(0.1, 1.0, 1.0 - exp(-age * 0.75));
          float width = 0.04 + 0.16 * t;
          float lace = cwNoise(vec2(atan(vLocal.y, vLocal.x) * 7.0, r * 9.0 - age * 0.6) + fract(vRing.x * 0.37) * 97.0);
          float band = smoothstep(width, 0.0, abs(r - front)) * smoothstep(0.2, 0.7, lace + 0.25 * (1.0 - t));
          float churn = vRing.z * smoothstep(front, front * 0.3, r) * smoothstep(0.15, 0.8, cwNoise(vLocal * 6.0 + age)) * (1.0 - smoothstep(0.0, 0.4, t));
          float a = (band * 0.85 + churn) * (1.0 - t) * (1.0 - t) * vRing.w;
          if (a <= 0.003) discard;
          gl_FragColor = vec4(throughAir(foamLight(vWorld), cameraPosition, vWorld), clamp(a, 0.0, 1.0));
        }`,
      transparent: true,
      depthWrite: false,
    }),
    RINGS,
  );
  rings.frustumCulled = false;
  let nextRing = 0;

  const sprayGeometry = new BufferGeometry();
  const origin = new Float32BufferAttribute(new Float32Array(SPRAY * 3), 3);
  const velocity = new Float32BufferAttribute(new Float32Array(SPRAY * 3), 3);
  const life = new Float32BufferAttribute(new Float32Array(SPRAY * 3).fill(-1e3), 3);
  sprayGeometry.setAttribute('position', origin);
  sprayGeometry.setAttribute('aVelocity', velocity);
  sprayGeometry.setAttribute('aLife', life);
  const spray = new Points(
    sprayGeometry,
    new ShaderMaterial({
      uniforms: { ...air, uTime: time, uResolution: shared.uResolution },
      vertexShader: /* glsl */ `
        attribute vec3 aVelocity;
        attribute vec3 aLife;
        uniform float uTime;
        uniform vec2 uResolution;
        varying float vFade;
        varying vec3 vWorld;
        const float DRAG = 0.55;
        void main() {
          float age = uTime - aLife.x;
          float slow = (1.0 - exp(-DRAG * age)) / DRAG;
          vec3 p = position + aVelocity * slow - vec3(0.0, 9.8, 0.0) * (age - slow) / DRAG;
          float alive = step(0.0, age) * step(age, aLife.y) * step(-0.4, p.y);
          vFade = alive * smoothstep(0.0, 0.15, age) * (1.0 - age / aLife.y);
          vWorld = p;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
          gl_PointSize = alive * aLife.z * (1.0 + age * 0.6) * projectionMatrix[1][1] * uResolution.y * 0.5 / gl_Position.w;
        }`,
      fragmentShader: /* glsl */ `
        varying float vFade;
        varying vec3 vWorld;
        ${AIR_GLSL}
        ${FOAM_LIGHT_GLSL}
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0;
          float r = dot(q, q);
          if (r > 1.0 || vFade <= 0.0) discard;
          gl_FragColor = vec4(throughAir(foamLight(vWorld), cameraPosition, vWorld), (1.0 - r) * (1.0 - r) * vFade * 0.55);
        }`,
      transparent: true,
      depthWrite: false,
    }),
  );
  spray.frustumCulled = false;
  let nextDrop = 0;
  let dirty = false;
  let liveUntil = -1;

  const group = onLayer(new Group().add(rings, spray), LAYER.fx);
  ctx.scene.add(group);
  const place = new Matrix4();
  const turn = new Quaternion();
  const scale = new Vector3();
  const at = new Vector3();

  return {
    update(now) {
      if (dirty) {
        origin.needsUpdate = velocity.needsUpdate = life.needsUpdate = true;
        dirty = false;
      }
      spray.visible = rings.visible = now < liveUntil;
    },
    ring(x, z, radius, span, churn, strength, now) {
      at.set(x, ctx.game.sea.height(x, z, now) + 0.12, z);
      place.compose(at, turn.identity(), scale.setScalar(radius));
      rings.setMatrixAt(nextRing, place);
      rings.instanceMatrix.needsUpdate = true;
      ringData.setXYZW(nextRing, now, span, churn, strength);
      ringData.needsUpdate = true;
      nextRing = (nextRing + 1) % RINGS;
      liveUntil = Math.max(liveUntil, now + span);
    },
    drop(x, y, z, vx, vy, vz, span, size, now) {
      origin.setXYZ(nextDrop, x, y, z);
      velocity.setXYZ(nextDrop, vx, vy, vz);
      life.setXYZ(nextDrop, now, span, size);
      nextDrop = (nextDrop + 1) % SPRAY;
      dirty = true;
      liveUntil = Math.max(liveUntil, now + span);
    },
    dispose() {
      group.removeFromParent();
      for (const m of [rings, spray]) {
        m.geometry.dispose();
        (m.material as ShaderMaterial).dispose();
      }
    },
  };
}

// ---------------------------------------------------------------- the piece

/** The tide ray and its calf: drawn, skinned and splashing, following the path the game's simulation chooses. */
export function createRay(ctx: RenderContext, surfaces: Surfaces, model: Model): Piece {
  const { game } = ctx;
  const ray: TideRay | null = game.ray;
  if (!ray) return { update() {}, dispose() {} };
  const wake = { value: ray.wake };
  const ripple = { value: 0 };
  const wet = { value: 0 };
  dress(model.scene, surfaces, wake);
  const materials = new Set<Material>();
  model.scene.traverse((node) => node instanceof Mesh && materials.add(node.material as Material));
  for (const m of materials) hide(m, ripple, wet, ctx.shared.uTime);
  const shadows = ctx.profile.name === 'high';
  const body = model.scene.getObjectByName('tide_ray') ?? model.scene;
  const rig = buildRig(body, 1, shadows);
  ctx.scene.add(rig.group);
  const calfNode = model.scene.getObjectByName('tide_calf');
  const calf = calfNode && ctx.profile.name !== 'low' ? buildRig(calfNode, CALF, shadows) : null;
  if (calf) ctx.scene.add(calf.group);
  const water = createWater(ctx);
  const density = ctx.profile.density;
  const rand = random(38);

  // Points on the wings' edges and body, in the ray's own frame, for water streaming off it.
  const edge: Vector3[] = [];
  const skinMesh = rig.meshes.reduce((a, b) => (a.geometry.getAttribute('position').count > b.geometry.getAttribute('position').count ? a : b));
  const skinPosition = skinMesh.geometry.getAttribute('position');
  for (let i = 0; i < skinPosition.count; i += 5) edge.push(new Vector3().fromBufferAttribute(skinPosition, i));

  const pose = newPose();
  blendPose(ray.last, ray, 1, pose);
  const trail = new Trail(pose);
  let clock: number | null = null;
  let breachAt = -1e3;
  let nextRing = 0;
  let dried = 0;
  let lean = 0;
  const calfState = { side: 1, beat: 0 };
  const point = new Vector3();
  const local = new Matrix4();
  const tmp = new Vector3();
  const turn = new Quaternion();
  const one = new Vector3(1, 1, 1);
  const frameMatrix = new Matrix4();
  const frameTurn = new Quaternion();
  const frameAngles = new Euler();
  const frameAt = new Vector3();

  /** A crown of falling water: a sheet thrown up and out from a ring around the impact. */
  function burst(x: number, z: number, radius: number, count: number, low: number, high: number, now: number): void {
    const n = Math.round(count * density);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const r = radius * Math.sqrt(0.15 + 0.85 * rand());
      const out = 2 + rand() * 4;
      const up = lerp(low, high, rand() ** 1.5) * (0.6 + 0.4 * (r / radius));
      water.drop(x + Math.cos(a) * r, 0.2, z + Math.sin(a) * r, Math.cos(a) * out + ray!.vx * 0.25, up, Math.sin(a) * out + ray!.vz * 0.25, 2.6 + rand() * 1.6, 0.6 + rand() * 0.9, now);
    }
  }

  /** Water pouring off the wings as it rises, the bow wave and wing-tip curls while it swims at the surface. */
  function shed(now: number, dt: number): void {
    const r = ray!;
    const flat = Math.hypot(r.vx, r.vz);
    const rising = now - breachAt < 2.2 && pose.y > 0;
    if (rising || (pose.y > 0.5 && pose.y < 14 && r.vy < 0)) {
      // Sheets off the trailing edges on the way up, a thinning rain on the way down.
      const n = Math.round((rising ? 260 : 70) * dt * density + rand());
      for (let i = 0; i < n; i++) {
        point.copy(edge[Math.floor(rand() * edge.length)]!).applyMatrix4(rig.group.matrixWorld);
        if (point.y < 0.3) continue;
        water.drop(point.x, point.y, point.z, r.vx * 0.6 + (rand() - 0.5) * 2.5, Math.min(r.vy, 2) * 0.4 - 1, r.vz * 0.6 + (rand() - 0.5) * 2.5, 2.2, 0.45 + rand() * 0.6, now);
      }
    }
    const cutting = pose.y > RAY_CRUISE_Y - 1.6 && pose.y < 0.6 && flat > 4;
    if (!cutting) return;
    if (now > nextRing) {
      water.ring(pose.x, pose.z, 10 + flat * 0.2, 4.5, 0.15, 0.5, now);
      nextRing = now + clamp(16 / flat, 0.3, 1.6);
    }
    const fx = -Math.sin(pose.yaw);
    const fz = -Math.cos(pose.yaw);
    // The shrine and the crown of the back throw a bow wave; the wing tips cut the surface on each upstroke.
    const n = Math.round(flat * 1.1 * dt * density + rand());
    for (let i = 0; i < n; i++) {
      const side = (rand() - 0.5) * 6;
      water.drop(pose.x + fx * 5 + fz * side, 0.3, pose.z + fz * 5 - fx * side, fx * flat * 0.4 + fz * side * 0.7, 1.6 + rand() * 2.4, fz * flat * 0.4 - fx * side * 0.7, 1.3, 0.35 + rand() * 0.35, now);
    }
    const lift = Math.sin(pose.beat - 3 * LAG);
    if (lift > 0.55 && pose.stroke > 0.4) {
      const m = Math.round(flat * 0.8 * dt * density + rand() * 0.6);
      for (const s of [1, -1]) {
        for (let i = 0; i < m; i++) {
          point.set(s * (15 + rand() * 3), 0, 2 + rand() * 4).applyMatrix4(rig.group.matrixWorld);
          water.drop(point.x, 0.2, point.z, fx * flat * 0.5 + (rand() - 0.5) * 2, 1 + rand() * 2.2, fz * flat * 0.5 + (rand() - 0.5) * 2, 1.1, 0.3 + rand() * 0.3, now);
        }
      }
    }
  }

  /** The calf keeps ahead of its mother's far wing from the craft, its back in the air like hers, beating twice as fast. */
  function placeCalf(c: Rig, frame: RenderFrame, dt: number): void {
    c.group.visible = ray!.mode === 'swimming';
    if (!c.group.visible) return;
    const toCraftX = frame.craft.x - pose.x;
    const toCraftZ = frame.craft.z - pose.z;
    const right = Math.cos(pose.yaw) * toCraftX - Math.sin(pose.yaw) * toCraftZ;
    calfState.side = damp(calfState.side, right > 0 ? -1 : 1, 0.25, dt);
    const t = frame.time;
    turn.setFromAxisAngle(tmp.set(0, 1, 0), 0.08 * Math.sin(t * 0.4));
    local.compose(tmp.set(calfState.side * (15 + 2 * Math.sin(t * 0.23)), -0.35 + 0.3 * Math.sin(t * 0.31) - 7 * (1 - Math.abs(calfState.side)), -15 + 3 * Math.sin(t * 0.17)), turn, one);
    // Placed in its mother's swimming frame, not her lean toward the pilgrim.
    frameTurn.setFromEuler(frameAngles.set(pose.pitch, pose.yaw, pose.roll, 'YXZ'));
    local.premultiply(frameMatrix.compose(frameAt.set(pose.x, pose.y + LIFT, pose.z), frameTurn, one));
    local.decompose(c.group.position, c.group.quaternion, tmp);
    calfState.beat += ((2 * Math.PI) / 2.1) * dt;
    animate(c, calfState.beat, 0.7, null, t, smoothstep(2, 12, pose.y));
  }

  return {
    event(e: GameEvent) {
      if (e.kind !== 'ray') return;
      const now = game.time;
      const speed = 10 + e.amount * 20;
      if (e.moment === 'breach') {
        breachAt = now;
        dried = 0;
        water.ring(e.at.x, e.at.z, 18 + speed * 0.5, 6, 0.8, 0.9, now);
        burst(e.at.x, e.at.z, 7, 160 * e.amount, 6, 16, now);
      } else if (e.moment === 'splash') {
        water.ring(e.at.x, e.at.z, 22 + speed * 0.6, 7.5, 1, 1, now);
        water.ring(e.at.x, e.at.z, 14 + speed * 0.3, 4, 0.5, 0.7, now);
        burst(e.at.x, e.at.z, 15, 380 * e.amount, 5, 17, now);
      } else if (e.moment === 'stir') {
        water.ring(e.at.x, e.at.z, 30, 9, 0.2, 0.35, now);
      }
    },
    update(frame: RenderFrame) {
      const elapsed = clock === null ? 0 : Math.max(frame.time - clock, 0);
      clock = frame.time;
      blendPose(ray.last, ray, clamp(1 - (game.time - frame.time) / STEP, 0, 1), pose);
      wake.value = ray.wake;
      // Wet for half a minute after it leaves the water; a little damp always, being a creature of the sea.
      dried = pose.y > 1 ? dried + elapsed : 0;
      wet.value = 0.25 + 0.75 * (1 - smoothstep(4, 30, dried));
      ripple.value = 0.22 + 0.25 * pose.stroke;

      const air = smoothstep(2, 12, pose.y);
      const heave = -0.4 * pose.stroke * Math.sin(pose.beat);
      const dx = frame.craft.x - pose.x;
      const dz = frame.craft.z - pose.z;
      const right = Math.cos(pose.yaw) * dx - Math.sin(pose.yaw) * dz;
      const atSurface = 1 - smoothstep(1, 3, Math.abs(pose.y - RAY_CRUISE_Y));
      const beside = ray.mode === 'swimming' ? atSurface * (1 - smoothstep(SHOW.near, SHOW.far, Math.hypot(dx, dz))) : 0;
      lean = damp(lean, -Math.sign(right) * SHOW.roll * beside, 0.8, elapsed);
      rig.group.position.set(pose.x, pose.y + LIFT + heave, pose.z);
      rig.group.rotation.set(pose.pitch, pose.yaw, pose.roll + lean);
      trail.step(pose, elapsed);
      animate(rig, pose.beat, pose.stroke, trail, frame.time, air);
      rig.group.updateMatrixWorld();
      if (calf) placeCalf(calf, frame, elapsed);

      shed(frame.time, elapsed);
      water.update(frame.time);
    },
    dispose() {
      for (const r of calf ? [rig, calf] : [rig]) {
        r.group.removeFromParent();
        r.meshes.forEach((m) => m.geometry.dispose());
      }
      water.dispose();
    },
  };
}
