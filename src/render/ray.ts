import {
  Bone,
  BufferGeometry,
  CanvasTexture,
  CustomBlending,
  DstColorFactor,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Points,
  Quaternion,
  ShaderMaterial,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Uint16BufferAttribute,
  Vector3,
  ZeroFactor,
} from 'three';
import { clamp, lerp, lerpAngle, random, smoothstep, spring, stepSpring, type Spring } from '../sim/math';
import { RAY_CRUISE_Y, TideRay, type RayEvent, type RaySense } from '../sim/ray';
import type { Model } from './assets';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { LAYER, onLayer, type Piece, type RenderContext, type RenderFrame } from './contract';
import { dress } from './monuments';
import type { Surfaces } from './surfaces';

export const RAY_MODEL = 'r1-tide-ray';

const STEP = 1 / 60;
/** Simulated time beyond this is skipped rather than replayed, after a long pause or a jump. */
const CATCH_UP = 120;

// ---------------------------------------------------------------- skeleton

/** Joints along the body axis (+Z is aft), and out along each wing. */
const SPINE = { head: -2.5, rear: 3, tail: 9.5, link: 4.2, links: 7 };
const WING = [3.6, 8, 12.2, 15.8];
/** Flap per wing joint at full stroke, and how far each joint lags the one inside it. */
const FLAP = [0.12, 0.17, 0.2, 0.24];
const LAG = 0.42;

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
    const body = share(WING, 1.7, span, 0);
    for (let i = 0; i < spineBones.length; i++) {
      const w = body * share(spineCuts, i === 0 ? 1.2 : 1.6, z, i);
      if (w > 1e-3) found.push([spineBones[i]!, w]);
    }
    for (let k = 0; k < wings.length; k++) {
      const w = share(WING, 1.7, span, k + 1);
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

function buildRig(model: Model, surfaces: Surfaces, wake: { value: number }, shadows: boolean): Rig {
  const group = new Group();
  group.rotation.order = 'YXZ';
  const bone = (parent: Bone | Group, x: number, z: number): Bone => {
    const b = new Bone();
    b.position.set(x, 0, z);
    parent.add(b);
    return b;
  };
  const root = bone(group, 0, 0);
  const head = bone(root, 0, SPINE.head);
  const rear = bone(root, 0, SPINE.rear);
  const tail: Bone[] = [];
  for (let k = 0; k < SPINE.links; k++) tail.push(bone(k === 0 ? rear : tail[k - 1]!, 0, k === 0 ? SPINE.tail - SPINE.rear : SPINE.link));
  const wings: Rig['wings'] = [];
  for (const side of [1, -1]) {
    let parent: Bone = root;
    WING.forEach((at, k) => {
      parent = bone(parent, side * (at - (WING[k - 1] ?? 0)), 0);
      wings.push({ bone: parent, side, k });
    });
  }
  const bones = [root, head, rear, ...tail, ...wings.map((w) => w.bone)];
  group.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones);
  const at = (b: Bone) => bones.indexOf(b);
  const spineBones = [head, root, rear, ...tail].map(at);
  const wingBones = { right: wings.filter((w) => w.side > 0).map((w) => at(w.bone)), left: wings.filter((w) => w.side < 0).map((w) => at(w.bone)) };

  dress(model.scene, surfaces, wake);
  model.scene.updateMatrixWorld(true);
  const meshes: SkinnedMesh[] = [];
  model.scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const geometry = (node.geometry as BufferGeometry).clone().applyMatrix4(node.matrixWorld);
    skin(geometry, spineBones, wingBones);
    const mesh = new SkinnedMesh(geometry, node.material);
    mesh.castShadow = shadows && node.castShadow;
    mesh.receiveShadow = true;
    mesh.boundingSphere = new Sphere(new Vector3(0, 0, 13), 37);
    group.add(mesh);
    mesh.bind(skeleton);
    meshes.push(mesh);
  });
  return { group, meshes, head, rear, tail, wings };
}

// ---------------------------------------------------------------- pose

interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  beat: number;
  stroke: number;
}

const newPose = (): Pose => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, beat: 0, stroke: 0 });

function capture(ray: TideRay, out: Pose): void {
  out.x = ray.x;
  out.y = ray.y;
  out.z = ray.z;
  out.yaw = ray.yaw;
  out.pitch = ray.pitch;
  out.roll = ray.roll;
  out.beat = ray.beat;
  out.stroke = ray.stroke;
}

function blendPose(a: Pose, b: Pose, t: number, out: Pose): void {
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

  constructor(pose: Pose) {
    this.lastYaw = pose.yaw;
    this.lastPitch = pose.pitch;
  }

  step(pose: Pose, dt: number): void {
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

function animate(rig: Rig, pose: Pose, trail: Trail, time: number, air: number): void {
  const { beat: b, stroke: s } = pose;
  for (const { bone, side, k } of rig.wings) {
    // A raised, dihedral glide in the air; the stroke travels outward, the leading edge rising first.
    const flap = s * FLAP[k]! * Math.sin(b - k * LAG) + air * 0.035;
    bone.rotation.set(0.07 * s * Math.cos(b - k * LAG - 0.5), 0, side * flap);
  }
  rig.head.rotation.x = 0.045 * s * Math.sin(b + 0.8);
  rig.rear.rotation.x = -0.05 * s * Math.sin(b - 0.7);
  let yaw = 0;
  let pitch = 0;
  rig.tail.forEach((bone, k) => {
    const wantYaw = trail.yaw[k]!.value + 0.035 * Math.sin(time * 0.7 - k * 0.65);
    const wantPitch = trail.pitch[k]!.value + 0.05 * s * Math.sin(b - 1.3 - k * 0.5);
    bone.rotation.set(wantPitch - pitch, wantYaw - yaw, 0);
    yaw = wantYaw;
    pitch = wantPitch;
  });
}

// ---------------------------------------------------------------- water: silhouette, foam, spray

/** The creature's outline from above, blurred, for the dark shape it casts through the water. */
function silhouette(meshes: SkinnedMesh[]): CanvasTexture {
  const size = 256;
  const extent = 56;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const px = (v: number) => (v / extent + 0.5) * size;
  g.fillStyle = '#fff';
  g.beginPath();
  for (const mesh of meshes) {
    const p = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.getIndex();
    const count = index ? index.count : p.count;
    for (let i = 0; i < count; i += 3) {
      const a = index ? index.getX(i) : i;
      const b = index ? index.getX(i + 1) : i + 1;
      const c = index ? index.getX(i + 2) : i + 2;
      const ax = px(p.getX(a));
      const az = px(p.getZ(a) - 13);
      const bx = px(p.getX(b));
      const bz = px(p.getZ(b) - 13);
      const cx = px(p.getX(c));
      const cz = px(p.getZ(c) - 13);
      // One winding for all, so the non-zero fill is their union.
      const flip = (bx - ax) * (cz - az) - (bz - az) * (cx - ax) < 0;
      g.moveTo(ax, az);
      g.lineTo(flip ? cx : bx, flip ? cz : bz);
      g.lineTo(flip ? bx : cx, flip ? bz : cz);
      g.closePath();
    }
  }
  g.fill();
  const soft = document.createElement('canvas');
  soft.width = soft.height = size;
  const s = soft.getContext('2d')!;
  s.filter = 'blur(2px)';
  s.drawImage(canvas, 0, 0);
  const texture = new CanvasTexture(soft);
  texture.minFilter = LinearMipmapLinearFilter;
  return texture;
}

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
  return uSunColor * (0.18 + 0.45 * max(uSunDir.y, 0.0) + 0.9 * forward) + (uZenith + uMid + uHorizon) * 0.3;
}`;

const RINGS = 12;
const SPRAY = 900;

interface Water {
  update(time: number): void;
  /** An expanding ring of foam, with `churn` filling its middle with broken water. */
  ring(x: number, z: number, radius: number, life: number, churn: number, strength: number, time: number): void;
  drop(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, time: number): void;
  shade(x: number, z: number, yaw: number, depth: number, span: number, surface: number): void;
  dispose(): void;
}

function createWater(ctx: RenderContext, outline: CanvasTexture): Water {
  const { shared } = ctx;
  const air = airUniforms(shared);
  const time = shared.uTime;

  const shadeUniforms = { uOutline: { value: outline }, uDark: { value: 0 }, uBlur: { value: 0 }, uSpan: { value: 1 } };
  const shade = new Mesh(
    new PlaneGeometry(56, 56).rotateX(-Math.PI / 2).translate(0, 0, 13),
    new ShaderMaterial({
      uniforms: { ...shadeUniforms, uWaterDeep: shared.uWaterDeep },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uOutline;
        uniform float uDark;
        uniform float uBlur;
        uniform float uSpan;
        uniform vec3 uWaterDeep;
        varying vec2 vUv;
        void main() {
          vec2 uv = vec2((vUv.x - 0.5) / uSpan + 0.5, vUv.y);
          float a = texture(uOutline, uv, uBlur).r * uDark;
          vec3 tint = mix(vec3(1.0), uWaterDeep * 6.0 + 0.1, 0.5);
          gl_FragColor = vec4(mix(vec3(1.0), tint * 0.45, a), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: DstColorFactor,
      blendDst: ZeroFactor,
    }),
  );
  shade.renderOrder = -1;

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
          gl_FragColor = vec4(throughAir(foamLight(vWorld), cameraPosition, vWorld), (1.0 - r) * (1.0 - r) * vFade * 0.5);
        }`,
      transparent: true,
      depthWrite: false,
    }),
  );
  spray.frustumCulled = false;
  let nextDrop = 0;
  let dirty = false;
  let liveUntil = -1;

  const group = onLayer(new Group().add(shade, rings, spray), LAYER.fx);
  ctx.scene.add(group);
  const place = new Matrix4();
  const turn = new Quaternion();
  const scale = new Vector3();
  const at = new Vector3();
  const up = new Vector3(0, 1, 0);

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
    shade(x, z, yaw, depth, span, surface) {
      const dark = 0.5 * smoothstep(-1.5, 0.5, depth) * Math.exp(-Math.max(depth - 2, 0) / 28);
      shade.visible = dark > 0.01;
      shade.position.set(x, surface + 0.2, z);
      shade.quaternion.setFromAxisAngle(up, yaw);
      shadeUniforms.uDark.value = dark;
      shadeUniforms.uBlur.value = Math.log2(1 + Math.max(depth, 0) * 0.45);
      shadeUniforms.uSpan.value = span;
    },
    dispose() {
      group.removeFromParent();
      for (const m of [shade, rings, spray]) {
        m.geometry.dispose();
        (m.material as ShaderMaterial).dispose();
      }
      outline.dispose();
    },
  };
}

// ---------------------------------------------------------------- the piece

/** The tide ray: drawn, skinned and splashing, following the path its simulation chooses. */
export function createRay(ctx: RenderContext, surfaces: Surfaces, model: Model): Piece {
  const { game } = ctx;
  const ray = new TideRay(ctx.realm, game.solids, game.world);
  const wake = { value: ray.wake };
  const rig = buildRig(model, surfaces, wake, ctx.profile.name === 'high');
  ctx.scene.add(rig.group);
  const water = createWater(ctx, silhouette(rig.meshes));
  const density = ctx.profile.density;
  const rand = random(38);

  // Points on the wings' edges and body, in the ray's own frame, for water streaming off it.
  const edge: Vector3[] = [];
  const hide = rig.meshes.reduce((a, b) => (a.geometry.getAttribute('position').count > b.geometry.getAttribute('position').count ? a : b));
  const hidePosition = hide.geometry.getAttribute('position');
  for (let i = 0; i < hidePosition.count; i += 7) edge.push(new Vector3().fromBufferAttribute(hidePosition, i));

  const previous = newPose();
  const current = newPose();
  const pose = newPose();
  capture(ray, previous);
  capture(ray, current);
  const trail = new Trail(current);
  const sense: RaySense = { time: 0, craft: { x: 0, y: 0, z: 0, vx: 0, vz: 0 }, relays: game.world.relays, gate: game.world.gate };
  let clock: number | null = null;
  let debt = 0;
  let breachAt = -1e3;
  let nextRing = 0;
  const point = new Vector3();

  const onEvent = (e: RayEvent): void => {
    const now = sense.time;
    if (e.kind === 'breach') {
      breachAt = now;
      water.ring(e.at.x, e.at.z, 18 + e.speed * 0.5, 6, 0.8, 0.9, now);
      burst(e.at.x, e.at.z, 6, 120 * (e.speed / 26), 6, 15, now);
    } else if (e.kind === 'splash') {
      water.ring(e.at.x, e.at.z, 22 + e.speed * 0.6, 7.5, 1, 1, now);
      water.ring(e.at.x, e.at.z, 14 + e.speed * 0.3, 4, 0.5, 0.7, now);
      burst(e.at.x, e.at.z, 14, 300 * (e.speed / 26), 5, 16, now);
    }
  };

  /** A crown of falling water: a sheet thrown up and out from a ring around the impact. */
  function burst(x: number, z: number, radius: number, count: number, low: number, high: number, now: number): void {
    const n = Math.round(count * density);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const r = radius * Math.sqrt(0.15 + 0.85 * rand());
      const out = 2 + rand() * 4;
      const up = lerp(low, high, rand() ** 1.5) * (0.6 + 0.4 * (r / radius));
      water.drop(x + Math.cos(a) * r, 0.2, z + Math.sin(a) * r, Math.cos(a) * out + ray.vx * 0.25, up, Math.sin(a) * out + ray.vz * 0.25, 2.6 + rand() * 1.6, 0.6 + rand() * 0.9, now);
    }
  }

  /** Water pouring off the wings as it rises, and the bow wave while it swims at the surface. */
  function shed(now: number, dt: number): void {
    const rising = now - breachAt < 1.8 && ray.y > 0 && ray.vy > 0;
    const cutting = Math.abs(ray.y - RAY_CRUISE_Y) < 1.2 && Math.hypot(ray.vx, ray.vz) > 5;
    if (rising) {
      const n = Math.round(150 * dt * density);
      for (let i = 0; i < n; i++) {
        point.copy(edge[Math.floor(rand() * edge.length)]!).applyMatrix4(rig.group.matrixWorld);
        if (point.y < 0.3) continue;
        water.drop(point.x, point.y, point.z, ray.vx * 0.55 + (rand() - 0.5) * 3, ray.vy * 0.35 - 1, ray.vz * 0.55 + (rand() - 0.5) * 3, 2.4, 0.5 + rand() * 0.6, now);
      }
    }
    if (cutting) {
      const speed = Math.hypot(ray.vx, ray.vz);
      if (now > nextRing) {
        water.ring(ray.x, ray.z, 11 + speed * 0.25, 4.5, 0.15, 0.55, now);
        nextRing = now + clamp(18 / speed, 0.45, 1.6);
      }
      const n = Math.round(speed * 0.9 * dt * density + rand());
      const fx = -Math.sin(ray.yaw);
      const fz = -Math.cos(ray.yaw);
      for (let i = 0; i < n; i++) {
        const side = (rand() - 0.5) * 5;
        water.drop(ray.x + fx * 6 + fz * side, 0.3, ray.z + fz * 6 - fx * side, fx * speed * 0.35 + fz * side * 0.6, 2 + rand() * 2.5, fz * speed * 0.35 - fx * side * 0.6, 1.3, 0.3 + rand() * 0.3, now);
      }
    }
  }

  return {
    update(frame: RenderFrame) {
      const elapsed = clock === null ? 0 : frame.time - clock;
      clock = frame.time;
      if (elapsed > CATCH_UP || elapsed < 0 || sense.time === 0) {
        debt = 0;
        sense.time = frame.time;
      } else debt += elapsed;
      Object.assign(sense.craft, frame.craft);
      sense.gate = game.world.gate;
      while (debt >= STEP) {
        debt -= STEP;
        sense.time += STEP;
        capture(ray, previous);
        ray.step(sense, STEP, onEvent);
        capture(ray, current);
      }
      blendPose(previous, current, debt / STEP, pose);
      wake.value = ray.wake;

      const air = smoothstep(2, 12, pose.y);
      const heave = -0.4 * pose.stroke * Math.sin(pose.beat);
      rig.group.position.set(pose.x, pose.y + heave, pose.z);
      rig.group.rotation.set(pose.pitch, pose.yaw, pose.roll);
      trail.step(pose, elapsed);
      animate(rig, pose, trail, sense.time, air);

      shed(sense.time, elapsed);
      const flap = Math.cos(pose.stroke * 0.7 * Math.sin(pose.beat));
      water.shade(pose.x, pose.z, pose.yaw, -pose.y, flap, game.sea.height(pose.x, pose.z, frame.time));
      water.update(sense.time);
    },
    dispose() {
      rig.group.removeFromParent();
      rig.meshes.forEach((m) => m.geometry.dispose());
      water.dispose();
    },
  };
}
