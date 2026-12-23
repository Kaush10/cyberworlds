import {
  Bone,
  BufferGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  type Material,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  type Object3D,
  Quaternion,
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
import type { Piece, RenderContext, RenderFrame } from './contract';
import { dress } from './monuments';
import { createRayWater, FALL } from './ray-water';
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
const SHOW = { roll: 0.38, near: 70, far: 140 };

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
vRest = position;
vRestN = normal;
float cwMargin = smoothstep(9.0, 18.5, abs(transformed.x)) + 0.6 * smoothstep(-4.0, -8.0, -transformed.z) * smoothstep(3.0, 8.0, abs(transformed.x));
transformed.y += cwMargin * uRipple * sin(transformed.z * 0.55 + abs(transformed.x) * 0.32 - uTime * 2.1);
`;

/**
 * The hide, in the rest pose so its markings ride with the flexing wings: a dark slate back dappled paler toward the
 * margins and the face, a pale belly, thin margins the sun shines through. The relay's light runs out from the
 * shrine along branching veins. The tone channel is 0 on the eye and gills, which keep the plain dark lacquer.
 */
const HIDE_GLSL = /* glsl */ `
#ifdef CW_LACQUER
{
  float skin = smoothstep(0.02, 0.08, cwI.tone);
  float pale = clamp((cwI.tone - 0.18) / 0.8, 0.0, 1.0);
  float below = smoothstep(0.25, -0.3, normalize(vRestN).y);
  float margin = smoothstep(0.5, 0.95, abs(vRest.x) / 19.0);
  float blot = texture(uNoise, vRest.xz * 0.07).g * 0.65 + texture(uNoise, vRest.xz * 0.23 + 0.31).b * 0.35;
  float dapple = smoothstep(0.5, 0.66, blot) * (0.3 + 0.7 * margin);
  vec3 back = mix(vec3(0.028, 0.04, 0.045), vec3(0.17, 0.18, 0.165), clamp(pale * 0.5 + dapple * 0.75, 0.0, 1.0));
  vec3 belly = vec3(0.5, 0.52, 0.5) * mix(0.45, 1.0, cwI.ao);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(back, belly, below), skin);
  roughnessFactor = mix(0.4, 0.55, below);
  cwS.sss = 0.6 * margin * skin;

  vec2 q = vRest.xz - vec2(0.0, 1.9);
  float r = length(q);
  float a = atan(q.x, q.y);
  // Gently curving, like the grain of a leaf: a slow sweep with the distance out, and a slower wander.
  float warp = 0.16 * sin(r * 0.17 + a * 2.0) + (texture(uNoise, vRest.xz * 0.012).r - 0.5) * 0.8;
  float d1 = abs(fract(a * 1.9099 + warp + 0.035 * r) - 0.5) * 0.5236 * r;
  float d2 = abs(fract(a * 4.4563 + warp * 1.4 + 0.02 * r) - 0.5) * 0.2244 * r;
  float vein = exp(-pow(d1 / (0.05 + 0.004 * r), 2.0)) + 0.4 * smoothstep(5.0, 9.0, r) * exp(-pow(d2 / 0.04, 2.0));
  float halo = exp(-d1 / 0.35) * 0.12;
  float front = uVeinReach * 24.0;
  float lit = smoothstep(front + 1.5, front - 2.5, r) + exp(-pow((r - front) / 1.8, 2.0)) * (1.0 - uVeinReach) * 1.5;
  float resolve = clamp(1.4 - cwI.fp * 8.0, 0.3, 1.0);
  cwS.emissive += vec3(0.42, 0.86, 0.72) * (vein * resolve + halo) * lit * uVeinGlow * mix(1.0, 0.3, below) * skin * 0.4;
}
#endif
float cwWet = max(uWet, smoothstep(0.5, -0.2, vWorld.y));
diffuseColor.rgb *= mix(1.0, 0.62, cwWet);
roughnessFactor = mix(roughnessFactor, 0.2, cwWet);
`;

interface HideUniforms {
  ripple: { value: number };
  wet: { value: number };
  glow: { value: number };
  reach: { value: number };
  time: { value: number };
}

function hide(material: Material, u: HideUniforms): void {
  // Living skin, not lacquerware: a soft, broad sheen rather than a mirror of the whole sky.
  if (material instanceof MeshPhysicalMaterial && material.clearcoat > 0) {
    material.clearcoat = 0.5;
    material.clearcoatRoughness = 0.22;
  }
  const base = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${key}-ray`;
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    base(shader, renderer);
    Object.assign(shader.uniforms, { uRipple: u.ripple, uWet: u.wet, uVeinGlow: u.glow, uVeinReach: u.reach, uTime: u.time });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uRipple;\nuniform float uTime;\nvarying vec3 vRest;\nvarying vec3 vRestN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${RIPPLE_GLSL}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWet;\nuniform float uVeinGlow;\nuniform float uVeinReach;\nvarying vec3 vRest;\nvarying vec3 vRestN;')
      .replace('metalnessFactor = cwS.metal;', `metalnessFactor = cwS.metal;\n${HIDE_GLSL}`);
  };
}

// ---------------------------------------------------------------- pose

const newPose = (): RayPose => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, beat: 0, stroke: 0, sweep: 0, glow: 0, reach: 0 });

function blendPose(a: RayPose, b: RayPose, t: number, out: RayPose): void {
  out.x = lerp(a.x, b.x, t);
  out.y = lerp(a.y, b.y, t);
  out.z = lerp(a.z, b.z, t);
  out.yaw = lerpAngle(a.yaw, b.yaw, t);
  out.pitch = lerp(a.pitch, b.pitch, t);
  out.roll = lerp(a.roll, b.roll, t);
  out.beat = lerp(a.beat, b.beat, t);
  out.stroke = lerp(a.stroke, b.stroke, t);
  out.sweep = lerp(a.sweep, b.sweep, t);
  out.glow = lerp(a.glow, b.glow, t);
  out.reach = lerp(a.reach, b.reach, t);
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

/** Per wing joint, shoulder to tip: how far it turns aft and down when swept back, how it sits spread wide, and how
 * far the far wing lifts when it banks toward the pilgrim. */
const SWEEP = [0.1, 0.2, 0.26, 0.3];
const TUCK = [-0.05, -0.08, -0.1, -0.06];
const SPREAD = [0.03, -0.02, 0.04, 0.12];
const BANK = [0.05, 0.08, 0.1, 0.12];

/**
 * Wings stroke from the shoulder out, the tips trailing and curling, and the body heaves against them. `sweep` holds
 * them back and tucked (1) or wide and flat (-1), damping the stroke either way; `bank` lifts the right wing (> 0).
 */
function animate(rig: Rig, pose: RayPose, bank: number, trail: Trail | null, time: number, air: number): void {
  const { beat, stroke, sweep } = pose;
  const swept = Math.max(sweep, 0);
  const wide = Math.max(-sweep, 0);
  const open = 1 - 0.7 * Math.abs(sweep);
  for (const { bone, side, k } of rig.wings) {
    const phase = beat - k * LAG;
    // A raised, dihedral glide in the air; in water the downstroke is the slow, strong one.
    const flap =
      stroke * open * FLAP[k]! * (Math.sin(phase) + 0.25 * Math.sin(2 * phase - 0.6)) +
      air * 0.04 * (1 - swept) +
      swept * TUCK[k]! +
      wide * SPREAD[k]! +
      side * bank * BANK[k]!;
    bone.rotation.set(0.08 * stroke * Math.cos(phase - 0.5) * (k / 3), side * (wide * 0.04 - swept * SWEEP[k]!), side * flap);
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

// ---------------------------------------------------------------- where water leaves the body

/** A point on the skin, skinned on the CPU so water leaves the wing where the wing is, not where it rests. */
interface Spot {
  rest: Vector3;
  bones: [number, number, number, number];
  weights: [number, number, number, number];
  at: Vector3;
  last: Vector3;
  /** When it was last under water. */
  under: number;
}

/** Trailing-edge spots along the span, the wing tips, and a scatter over the whole body for the water line. */
function findSpots(mesh: SkinnedMesh): { edge: Spot[]; tips: Spot[]; body: Spot[] } {
  const position = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.getAttribute('skinIndex');
  const weight = mesh.geometry.getAttribute('skinWeight');
  const spot = (i: number): Spot => ({
    rest: new Vector3().fromBufferAttribute(position, i),
    bones: [index.getX(i), index.getY(i), index.getZ(i), index.getW(i)],
    weights: [weight.getX(i), weight.getY(i), weight.getZ(i), weight.getW(i)],
    at: new Vector3(),
    last: new Vector3(),
    under: -1e3,
  });
  const aft = new Map<number, number>();
  const tipward: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const bin = Math.round(x / 0.6);
    if (Math.abs(x) > 2 && (!aft.has(bin) || position.getZ(i) > position.getZ(aft.get(bin)!))) aft.set(bin, i);
    if (Math.abs(x) > 17) tipward.push(i);
  }
  tipward.sort((a, b) => Math.abs(position.getX(b)) - Math.abs(position.getX(a)));
  const tips = [...tipward.filter((i) => position.getX(i) > 0).slice(0, 3), ...tipward.filter((i) => position.getX(i) < 0).slice(0, 3)];
  const body: Spot[] = [];
  const step = Math.max(1, Math.floor(position.count / 140));
  for (let i = 0; i < position.count; i += step) body.push(spot(i));
  return { edge: [...aft.values()].map(spot), tips: tips.map(spot), body };
}

// ---------------------------------------------------------------- the piece

/** The tide ray and its calf: drawn, skinned and splashing, following the path the game's simulation chooses. */
export function createRay(ctx: RenderContext, surfaces: Surfaces, model: Model): Piece {
  const { game } = ctx;
  const ray: TideRay | null = game.ray;
  if (!ray) return { update() {}, dispose() {} };
  const wake = { value: ray.wake };
  const uniforms: HideUniforms = { ripple: { value: 0 }, wet: { value: 0 }, glow: { value: ray.glow }, reach: { value: ray.reach }, time: ctx.shared.uTime };
  dress(model.scene, surfaces, wake);
  const materials = new Set<Material>();
  model.scene.traverse((node) => node instanceof Mesh && materials.add(node.material as Material));
  for (const m of materials) hide(m, uniforms);
  const shadows = ctx.profile.name === 'high';
  const body = model.scene.getObjectByName('tide_ray') ?? model.scene;
  const rig = buildRig(body, 1, shadows);
  ctx.scene.add(rig.group);
  const calfNode = model.scene.getObjectByName('tide_calf');
  const calf = calfNode && ctx.profile.name !== 'low' ? buildRig(calfNode, CALF, shadows) : null;
  if (calf) ctx.scene.add(calf.group);
  const rand = random(38);
  const water = createRayWater(ctx, rand);
  const density = ctx.profile.density;

  const skinMesh = rig.meshes.reduce((a, b) => (a.geometry.getAttribute('position').count > b.geometry.getAttribute('position').count ? a : b));
  const spots = findSpots(skinMesh);
  const skeleton = skinMesh.skeleton;
  const boneMatrices = skeleton.bones.map(() => new Matrix4());

  const pose = newPose();
  blendPose(ray.last, ray, 1, pose);
  const trail = new Trail(pose);
  let clock: number | null = null;
  let dried = 0;
  let lean = 0;
  let bank = 0;
  let nextRing = 0;
  const dome = { height: 0, held: 0, torn: -1e3, x: 0, z: 0, strength: 0 };
  const nose = new Vector3();
  const lastNose = new Vector3();
  let noseKnown = false;
  let lastHeart = pose.y;
  const calfState = { side: 1, beat: 0 };
  const calfPose: RayPose = { ...newPose(), stroke: 0.7 };
  /** Whether the spots were skinned last frame, so their motion since then is a velocity. */
  let primed = false;
  const point = new Vector3();
  const local = new Matrix4();
  const tmp = new Vector3();
  const turn = new Quaternion();
  const one = new Vector3(1, 1, 1);
  const frameMatrix = new Matrix4();
  const frameTurn = new Quaternion();
  const frameAngles = new Euler();
  const frameAt = new Vector3();

  const count = (rate: number) => Math.floor(rate + rand());
  const jitter = (r: number) => (rand() - 0.5) * 2 * r;

  function skinSpots(list: Spot[], now: number): void {
    for (const s of list) {
      s.last.copy(s.at);
      s.at.set(0, 0, 0);
      for (let j = 0; j < 4; j++) if (s.weights[j]! > 0) s.at.addScaledVector(point.copy(s.rest).applyMatrix4(boneMatrices[s.bones[j]!]!), s.weights[j]!);
      if (s.at.y < 0.05) s.under = now;
    }
  }

  /**
   * A crown thrown up round where the body breaks the surface: a ring of veils that stand as a wall while they are
   * young, jets of drops from its rim, and mist rolling out low.
   */
  function crown(x: number, z: number, radius: number, strength: number, up: number, out: number, now: number, lod: number): void {
    const n = Math.round(110 * strength * lod);
    for (let i = 0; i < n; i++) {
      const a = ((i + rand()) / n) * Math.PI * 2;
      const r = radius * (0.75 + 0.5 * rand());
      const ux = Math.cos(a);
      const uz = Math.sin(a);
      const o = out * (0.7 + 0.6 * rand());
      water.pour(FALL.sheet, x + ux * r, 0.1, z + uz * r, ux * o + ray!.vx * 0.15, up * (0.6 + 0.5 * rand()), uz * o + ray!.vz * 0.15, ((2 * Math.PI * r) / n) * 1.9, now);
      if (rand() < 0.7) water.pour(FALL.drop, x + ux * r, 0.4, z + uz * r, ux * o * 1.3, up * (0.9 + 0.5 * rand()), uz * o * 1.3, 1.3, now);
    }
    for (let i = 0, m = Math.round(16 * strength * lod); i < m; i++) {
      const a = rand() * Math.PI * 2;
      water.pour(FALL.mist, x + Math.cos(a) * radius, 1 + rand() * 3, z + Math.sin(a) * radius, Math.cos(a) * 3, 1 + rand() * 2.5, Math.sin(a) * 3, 1 + strength, now);
    }
  }

  /** The dome lifted ahead of the nose as it rises, torn open as it breaks through, and the crown it throws. */
  function surge(now: number, dt: number, lod: number): void {
    lastNose.copy(nose);
    rig.group.localToWorld(nose.set(0, 0.2, -7.2));
    if (!noseKnown || dt <= 0) {
      noseKnown = true;
      return;
    }
    const vy = (nose.y - lastNose.y) / dt;
    if (vy > 4 && nose.y < 0 && nose.y > -6.5) {
      dome.strength = clamp(vy / 20, 0.3, 1);
      dome.held = dome.height = 3.2 * dome.strength * smoothstep(-6.5, -0.4, nose.y);
      dome.x = nose.x;
      dome.z = nose.z;
    }
    if (lastNose.y < 0 && nose.y >= 0 && vy > 4) {
      dome.torn = now;
      crown(nose.x, nose.z, 5, dome.strength, 13, 4, now, lod);
    } else if (lastNose.y >= 0 && nose.y < 0 && vy < -4) {
      crown(nose.x, nose.z, 4, clamp(-vy / 20, 0.3, 1), 15, 5, now, lod);
    }
    // The folded wings go in behind the nose and throw a second, wider crown.
    const sinking = (pose.y - lastHeart) / dt;
    if (lastHeart >= 0 && pose.y < 0 && sinking < -4) crown(pose.x, pose.z, 8, clamp(-sinking / 20, 0.3, 1), 13, 6, now, lod);
    lastHeart = pose.y;
    const since = now - dome.torn;
    if (since >= 0 && since < 0.7) dome.height = dome.held * Math.max(0, 1 - since / 0.55);
    else if (!(vy > 4 && nose.y < 0)) dome.height = damp(dome.height, 0, 6, dt);
    water.dome(dome.x, dome.z, 9 + 6 * dome.strength, dome.height, clamp(since / 0.4, 0, 1) * (since >= 0 && since < 0.7 ? 1 : 0), now);
  }

  /**
   * Water leaving the body: veils off the trailing edges that tear into streaks, threads off the tips, a rain that
   * thins as it dries, mist, and white water climbing the body where it cuts the surface.
   */
  function shed(now: number, dt: number, lod: number): void {
    for (let b = 0; b < boneMatrices.length; b++) boneMatrices[b]!.multiplyMatrices(skeleton.bones[b]!.matrixWorld, skeleton.boneInverses[b]!);
    skinSpots(spots.edge, now);
    skinSpots(spots.tips, now);
    skinSpots(spots.body, now);
    if (!primed) {
      primed = true;
      return;
    }
    const inv = 1 / dt;
    for (const s of spots.edge) {
      if (s.at.y < 0.05) continue;
      const out = now - s.under;
      const wet = Math.exp(-out / 1.1);
      const rain = Math.exp(-out / 3.2);
      if (rain < 0.02) continue;
      const vx = (s.at.x - s.last.x) * inv;
      const vy = (s.at.y - s.last.y) * inv;
      const vz = (s.at.z - s.last.z) * inv;
      for (let i = count(wet * 7 * dt * lod); i > 0; i--) water.pour(FALL.sheet, s.at.x + jitter(0.3), s.at.y, s.at.z + jitter(0.3), vx * 0.9 + jitter(1), vy * 0.9 - 0.5, vz * 0.9 + jitter(1), 1, now);
      for (let i = count(rain * 3.5 * dt * lod); i > 0; i--) water.pour(FALL.drop, s.at.x + jitter(0.4), s.at.y, s.at.z + jitter(0.4), vx * 0.85 + jitter(1.5), vy * 0.85, vz * 0.85 + jitter(1.5), 1, now);
      for (let i = count(wet * 0.25 * dt * lod); i > 0; i--) water.pour(FALL.mist, s.at.x, s.at.y, s.at.z, vx * 0.5, vy * 0.5, vz * 0.5, 0.8, now);
    }
    for (const s of spots.tips) {
      const rain = Math.exp(-(now - s.under) / 3.2);
      if (s.at.y < 0.05 || rain < 0.02) continue;
      for (let i = count(rain * 26 * dt * lod); i > 0; i--) {
        water.pour(FALL.thread, s.at.x, s.at.y, s.at.z, (s.at.x - s.last.x) * inv * 0.9 + jitter(0.6), (s.at.y - s.last.y) * inv * 0.9, (s.at.z - s.last.z) * inv * 0.9 + jitter(0.6), 1, now);
      }
    }
    for (const s of spots.body) {
      const vy = (s.at.y - s.last.y) * inv;
      if (Math.abs(s.at.y) > 0.8 || Math.abs(vy) < 2.5) continue;
      const ox = s.at.x - pose.x;
      const oz = s.at.z - pose.z;
      const o = Math.hypot(ox, oz) || 1;
      const lift = vy > 0 ? vy * 0.55 : -vy * 0.35;
      for (let i = count(Math.abs(vy) * 1.4 * dt * lod); i > 0; i--) {
        water.pour(FALL.sheet, s.at.x, 0.1, s.at.z, (ox / o) * (2 + rand() * 3) + ray!.vx * 0.4, lift * (0.6 + 0.6 * rand()), (oz / o) * (2 + rand() * 3) + ray!.vz * 0.4, 0.9, now);
      }
      for (let i = count(Math.abs(vy) * 0.08 * dt * lod); i > 0; i--) water.pour(FALL.mist, s.at.x, 1, s.at.z, (ox / o) * 2, 1.5, (oz / o) * 2, 1, now);
    }
  }

  /** Riding at the surface: rings spread from it, the shrine throws a bow wave, and the wing tips cut the water. */
  function cut(now: number, dt: number): void {
    const r = ray!;
    const flat = Math.hypot(r.vx, r.vz);
    if (!(pose.y > RAY_CRUISE_Y - 1.6 && pose.y < 0.6 && flat > 4)) return;
    if (now > nextRing) {
      water.patch(pose.x, pose.z, 10 + flat * 0.2, 4.5, 0, 0.5, now);
      nextRing = now + clamp(16 / flat, 0.3, 1.6);
    }
    const fx = -Math.sin(pose.yaw);
    const fz = -Math.cos(pose.yaw);
    for (let i = count(flat * 1.1 * dt * density); i > 0; i--) {
      const side = (rand() - 0.5) * 6;
      water.pour(FALL.drop, pose.x + fx * 5 + fz * side, 0.3, pose.z + fz * 5 - fx * side, fx * flat * 0.4 + fz * side * 0.7, 1.6 + rand() * 2.4, fz * flat * 0.4 - fx * side * 0.7, 1.2, now);
    }
    const lift = Math.sin(pose.beat - 3 * LAG);
    if (lift > 0.55 && pose.stroke > 0.4) {
      for (let s = 1; s >= -1; s -= 2) {
        for (let i = count(flat * 0.8 * dt * density); i > 0; i--) {
          point.set(s * (15 + rand() * 3), 0, 2 + rand() * 4).applyMatrix4(rig.group.matrixWorld);
          water.pour(FALL.thread, point.x, 0.2, point.z, fx * flat * 0.5 + jitter(1), 1 + rand() * 2.2, fz * flat * 0.5 + jitter(1), 1.5, now);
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
    calfPose.beat = calfState.beat;
    animate(c, calfPose, 0, null, t, smoothstep(2, 12, pose.y));
  }

  return {
    event(e: GameEvent) {
      if (e.kind !== 'ray') return;
      const now = game.time;
      const { x, z } = e.at;
      if (e.moment === 'breach') {
        dried = 0;
        water.patch(x, z, 12 + 6 * e.amount, 24, 1, 0.9, now);
        water.patch(x, z, 30 + 16 * e.amount, 14, 0, 0.7, now);
      } else if (e.moment === 'splash') {
        water.patch(x, z, 15 + 8 * e.amount, 30, 1, 1, now);
        water.patch(x, z, 36 + 18 * e.amount, 16, 0, 0.8, now);
        water.patch(x, z, 20 + 10 * e.amount, 10, 0.3, 0.6, now);
      } else if (e.moment === 'stir') {
        water.patch(x, z, 30, 9, 0, 0.35, now);
      }
    },
    update(frame: RenderFrame) {
      const elapsed = clock === null ? 0 : Math.max(frame.time - clock, 0);
      clock = frame.time;
      blendPose(ray.last, ray, clamp(1 - (game.time - frame.time) / STEP, 0, 1), pose);
      wake.value = ray.wake;
      uniforms.glow.value = pose.glow;
      uniforms.reach.value = pose.reach;
      // Wet for half a minute after it leaves the water; a little damp always, being a creature of the sea.
      dried = pose.y > 1 ? dried + elapsed : 0;
      uniforms.wet.value = 0.25 + 0.75 * (1 - smoothstep(4, 30, dried));
      uniforms.ripple.value = 0.22 + 0.25 * pose.stroke;

      const air = smoothstep(2, 12, pose.y);
      const heave = -0.4 * pose.stroke * Math.sin(pose.beat);
      const dx = frame.craft.x - pose.x;
      const dz = frame.craft.z - pose.z;
      const right = Math.cos(pose.yaw) * dx - Math.sin(pose.yaw) * dz;
      const atSurface = 1 - smoothstep(1, 3, Math.abs(pose.y - RAY_CRUISE_Y));
      const beside = ray.mode === 'swimming' ? atSurface * (1 - smoothstep(SHOW.near, SHOW.far, Math.hypot(dx, dz))) : 0;
      lean = damp(lean, -Math.sign(right) * SHOW.roll * beside, 0.8, elapsed);
      bank = damp(bank, -Math.sign(right) * beside, 0.8, elapsed);
      rig.group.position.set(pose.x, pose.y + LIFT + heave, pose.z);
      rig.group.rotation.set(pose.pitch, pose.yaw, pose.roll + lean);
      trail.step(pose, elapsed);
      animate(rig, pose, bank, trail, frame.time, air);
      rig.group.updateMatrixWorld();
      if (calf) placeCalf(calf, frame, elapsed);

      // Near the eye it throws all its water; far off, a fraction. Lower quality throws less everywhere.
      const lod = density * (1 - smoothstep(250, 700, Math.hypot(pose.x - frame.view.position.x, pose.z - frame.view.position.z)) * 0.85);
      const active = elapsed > 0 && ray.mode !== 'dormant' && pose.y > -12;
      if (active) surge(frame.time, elapsed, lod);
      if (active && pose.y > -3) shed(frame.time, elapsed, lod);
      else primed = false;
      if (active) cut(frame.time, elapsed);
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
