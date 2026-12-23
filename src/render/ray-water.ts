import {
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  RingGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
  Vector4,
} from 'three';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { LAYER, onLayer, type RenderContext } from './contract';
import { WAVES_GLSL } from './water-glsl';
import { setWavePhases, waveUniforms } from './waves';

/**
 * The water the tide ray throws about: veils pouring off its wings that tear into streaks as they fall, threads off
 * the tips, a thinning rain, mist that catches the low sun, the dome it lifts before it breaks through, and the
 * foaming patch and slow rings it leaves behind.
 *
 * Every falling thing is one streak: a ribbon from where a particle was a moment ago to where it is now, facing the
 * camera. A streak younger than its trail still reaches back to where it left the body, so fresh ones hang from the
 * edge like a sheet, and old ones fall free.
 */

export const FALL = { sheet: 0, thread: 1, drop: 2, mist: 3 } as const;
type Fall = (typeof FALL)[keyof typeof FALL];

/** Per kind: width range in metres, life range and trail length in seconds. */
const KINDS: Record<Fall, { width: [number, number]; life: [number, number]; trail: [number, number] }> = {
  [FALL.sheet]: { width: [0.45, 1.0], life: [1.1, 1.8], trail: [0.3, 0.5] },
  [FALL.thread]: { width: [0.05, 0.12], life: [1.3, 2.1], trail: [0.25, 0.4] },
  [FALL.drop]: { width: [0.07, 0.15], life: [1.6, 2.6], trail: [0.07, 0.13] },
  [FALL.mist]: { width: [1.6, 3.6], life: [2.6, 4.6], trail: [0, 0] },
};

const STREAKS = 3072;
const PATCHES = 12;

const NOISE_GLSL = /* glsl */ `
float rwHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float rwNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(rwHash(i), rwHash(i + vec2(1, 0)), u.x), mix(rwHash(i + vec2(0, 1)), rwHash(i + vec2(1, 1)), u.x), u.y);
}`;

/**
 * Light on airborne water: the sky it reflects, the sun it scatters, and far more of the sun when the eye looks
 * toward it through fine water. `fine` is 0 for sheets, 1 for mist.
 */
const WATER_LIGHT_GLSL = /* glsl */ `
vec3 waterLight(vec3 world, float fine) {
  vec3 view = normalize(world - cameraPosition);
  float toward = max(dot(view, uSunDir), 0.0);
  vec3 sky = uZenith * 0.3 + uMid * 0.45 + uHorizon * 0.25;
  float forward = mix(0.7 * pow(toward, 8.0), 2.4 * pow(toward, 6.0) + 0.35 * toward * toward, fine);
  return sky * mix(0.95, 0.75, fine) + uSunColor * (mix(0.3, 0.1, fine) + 0.35 * max(uSunDir.y, 0.0) + forward);
}`;

interface RayWater {
  update(now: number): void;
  /** Lets go one airborne particle of `kind` at a point with a velocity; `size` scales its width. */
  pour(kind: Fall, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, now: number): void;
  /** Foam on the surface: an expanding ring, with `churn` filling its middle with boiling white water. */
  patch(x: number, z: number, radius: number, life: number, churn: number, strength: number, now: number): void;
  /** The mound of water lifted ahead of the body before it breaks through; `tear` 0..1 opens its crown. Height 0 hides it. */
  dome(x: number, z: number, radius: number, height: number, tear: number, now: number): void;
  dispose(): void;
}

export function createRayWater(ctx: RenderContext, random: () => number): RayWater {
  const { shared } = ctx;
  const air = airUniforms(shared);
  const time = shared.uTime;
  const sea = ctx.game.sea;

  // ---------------------------------------------------------------- streaks

  const geometry = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(2, 1).translate(0, 0.5, 0);
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.getAttribute('position'));
  const origin = new InstancedBufferAttribute(new Float32Array(STREAKS * 3), 3);
  const velocity = new InstancedBufferAttribute(new Float32Array(STREAKS * 3), 3);
  const life = new InstancedBufferAttribute(new Float32Array(STREAKS * 4).fill(-1e3), 4);
  const shape = new InstancedBufferAttribute(new Float32Array(STREAKS * 2), 2);
  const attributes = [origin, velocity, life, shape];
  for (const a of attributes) a.setUsage(DynamicDrawUsage);
  geometry.setAttribute('aOrigin', origin);
  geometry.setAttribute('aVelocity', velocity);
  geometry.setAttribute('aLife', life);
  geometry.setAttribute('aShape', shape);
  geometry.instanceCount = STREAKS;
  const streaks = new Mesh(
    geometry,
    new ShaderMaterial({
      uniforms: { ...air, uTime: time, uResolution: shared.uResolution },
      vertexShader: /* glsl */ `
        attribute vec3 aOrigin;
        attribute vec3 aVelocity;
        attribute vec4 aLife;
        attribute vec2 aShape;
        uniform float uTime;
        uniform vec2 uResolution;
        varying vec2 vUv;
        varying vec4 vShape;
        varying vec3 vColor;
        ${AIR_GLSL}
        ${WATER_LIGHT_GLSL}
        vec3 flight(float age, float drag, float gravity) {
          float slow = (1.0 - exp(-drag * age)) / drag;
          return aOrigin + aVelocity * slow - vec3(0.0, gravity, 0.0) * (age - slow) / drag;
        }
        void main() {
          float kind = aShape.x;
          float mist = step(2.5, kind);
          float age = uTime - aLife.x;
          float alive = step(0.0, age) * step(age, aLife.y);
          // Small water meets the air hard: drops fall at little more than their terminal speed.
          float drag = mist > 0.5 ? 1.6 : (kind < 0.5 ? 0.6 : 1.2);
          float gravity = mix(9.8, 0.35, mist);
          vec3 head = flight(age, drag, gravity);
          vec3 tail = flight(max(age - aLife.w, 0.0), drag, gravity);
          // Thrown off something fast, a streak would smear into a line across the sky: keep it no longer than water holds together.
          vec3 reach = tail - head;
          float longest = kind < 0.5 ? 5.0 : (kind < 1.5 ? 2.0 : 0.8);
          tail = head + reach * min(1.0, longest / max(length(reach), 1e-3));
          // Water that has fallen back into the sea is gone; a streak crossing the surface ends at it.
          alive *= step(-0.2, tail.y + mist);
          head.y = max(head.y, -0.1);
          vec4 ch = projectionMatrix * viewMatrix * vec4(head, 1.0);
          vec4 ct = projectionMatrix * viewMatrix * vec4(tail, 1.0);
          alive *= step(0.1, ch.w) * step(0.1, ct.w);
          float t = age / aLife.y;
          float grow = mist > 0.5 ? 1.0 + 1.4 * t : 1.0 + 0.6 * t;
          float width = aLife.z * grow;
          // Below a pixel and a half a streak shimmers: keep it that wide and let it go fainter instead.
          float pixels = width * projectionMatrix[1][1] * uResolution.y * 0.5 / ch.w;
          float wide = max(pixels, 1.5);
          vec2 halfRes = uResolution * 0.5;
          vec2 d = (ch.xy / ch.w - ct.xy / ct.w) * halfRes;
          float len = length(d);
          vec2 along = len > 1e-3 ? d / len : vec2(0.0, 1.0);
          // Turned so the quad keeps its winding whichever way the streak points.
          vec2 across = vec2(along.y, -along.x);
          vec4 c = position.y > 0.5 ? ch : ct;
          if (mist > 0.5) {
            c = ch;
            along = vec2(0.0, 1.0);
            across = vec2(1.0, 0.0);
          }
          // Each end grows a cap half as long as the streak is wide, so a short streak is a soft drop, never a sliver.
          float cap = mist > 0.5 ? (position.y - 0.5) * 2.0 : (position.y - 0.5) * 2.0 * 0.5;
          c.xy += (across * position.x + along * cap) * wide / halfRes * c.w;
          gl_Position = alive > 0.5 ? c : vec4(0.0, 0.0, -2.0, 1.0);
          vUv = vec2(position.x, mist > 0.5 ? (position.y - 0.5) * 2.0 : position.y);
          float fade = smoothstep(0.0, mist > 0.5 ? 0.25 : 0.04, age) * (1.0 - t) * (pixels / wide);
          vShape = vec4(kind, aShape.y, fade, t);
          vec3 world = mix(tail, head, position.y);
          vColor = throughAir(waterLight(world, mist), cameraPosition, world);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec4 vShape;
        varying vec3 vColor;
        ${NOISE_GLSL}
        void main() {
          float kind = vShape.x;
          float seed = vShape.y * 97.0;
          float t = vShape.w;
          float across = vUv.x;
          float along = vUv.y;
          float a;
          if (kind > 2.5) {
            // Mist: a ragged cloud, never a disc.
            float n = rwNoise(vUv * 1.6 + seed) * 0.6 + rwNoise(vUv * 3.9 - seed) * 0.4;
            float r = length(vUv) + (n - 0.5) * 0.9;
            a = pow((1.0 - smoothstep(0.1, 1.0, r)), 1.5) * 0.07;
          } else {
            float prof = 1.0 - across * across;
            float ends = smoothstep(-0.02, 0.3, along) * (1.0 - smoothstep(0.85, 1.02, along));
            if (kind < 0.5) {
              // A veil: fine strands along its fall that part into gaps as it ages.
              float n = rwNoise(vec2(across * 2.6 + seed, along * 1.4 + seed * 0.3)) * 0.6 + rwNoise(vec2(across * 7.0 - seed, along * 3.0)) * 0.4;
              float gap = mix(0.3, 0.8, sqrt(t));
              a = prof * ends * smoothstep(gap, gap + 0.12, n) * 0.6;
            } else if (kind < 1.5) {
              a = prof * prof * smoothstep(-0.02, 0.5, along) * (0.6 + 0.4 * rwNoise(vec2(seed, along * 6.0))) * 0.75;
            } else {
              a = prof * smoothstep(-0.02, 0.7, along) * (1.0 - smoothstep(0.9, 1.02, along)) * 0.95;
            }
          }
          a *= vShape.z;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vColor, a);
        }`,
      transparent: true,
      depthWrite: false,
    }),
  );
  streaks.frustumCulled = false;
  streaks.renderOrder = 2;
  let next = 0;
  let low = STREAKS;
  let high = -1;
  let liveUntil = -1;

  // ---------------------------------------------------------------- foam patches and rings

  const patchData = new InstancedBufferAttribute(new Float32Array(PATCHES * 4).fill(-1e3), 4);
  const patchSwell = new InstancedBufferAttribute(new Float32Array(PATCHES), 1);
  const patchGeometry = new PlaneGeometry(2, 2, 24, 24).rotateX(-Math.PI / 2);
  patchGeometry.setAttribute('aPatch', patchData);
  patchGeometry.setAttribute('aSwell', patchSwell);
  const waves = waveUniforms(sea);
  const patches = new InstancedMesh(
    patchGeometry,
    new ShaderMaterial({
      defines: { WAVES: sea.terms.length },
      uniforms: { ...air, ...waves, uTime: time },
      vertexShader: /* glsl */ `
        attribute vec4 aPatch;
        attribute float aSwell;
        varying vec4 vPatch;
        varying vec2 vLocal;
        varying vec3 vWorld;
        varying float vRadius;
        ${WAVES_GLSL}
        void main() {
          vPatch = aPatch;
          vLocal = position.xz;
          vRadius = length(instanceMatrix[0].xyz);
          vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
          // Ride the same swell as the sea, a hand's breadth above it so its finer waves never break through.
          world.xyz += waveOffset(world.xz, 0.0) * aSwell + vec3(0.0, 0.25, 0.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec4 vPatch;
        varying vec2 vLocal;
        varying vec3 vWorld;
        varying float vRadius;
        ${AIR_GLSL}
        ${NOISE_GLSL}
        ${WATER_LIGHT_GLSL}
        void main() {
          float age = uTime - vPatch.x;
          float t = age / vPatch.y;
          if (t < 0.0 || t > 1.0) discard;
          float r = length(vLocal);
          float seed = fract(vPatch.x * 0.37) * 97.0;
          float front = mix(0.12, 1.0, 1.0 - exp(-age * 0.55));
          // The ring: a thin broken line of lace riding outward, measured in metres so a wide ring stays fine. A
          // churning patch has no line of its own; its edge is where the boiling thins out.
          float off = (r - front) * vRadius;
          float width = 0.2 + 0.7 * t;
          vec2 polar = vec2(atan(vLocal.y, vLocal.x) * front * vRadius * 2.0, off * 3.0 - age * 0.5);
          float lace = rwNoise(polar + seed) * 0.55 + rwNoise(polar * 2.7 - seed) * 0.45;
          float band = smoothstep(width, 0.0, abs(off)) * smoothstep(0.35, 0.65, lace + 0.15 * (1.0 - t)) * (1.0 - vPatch.z);
          // The middle boils white, then opens into a net of lace around clearing cells, then thins to threads.
          vec2 m = vWorld.xz * 0.5;
          float n1 = rwNoise(m + vec2(seed, age * 0.25));
          float n2 = rwNoise(m * 3.1 - vec2(age * 0.4, seed));
          float net = (1.0 - abs(n1 * 2.0 - 1.0)) * 0.6 + (1.0 - abs(n2 * 2.0 - 1.0)) * 0.4;
          float thin = mix(0.5, 0.86, smoothstep(0.0, 0.7, t));
          float fresh = 1.0 - smoothstep(0.0, 0.3, t);
          float foam = max(fresh * smoothstep(0.25, 0.55, n1 * 0.5 + n2 * 0.5 + 0.1), smoothstep(thin, thin + 0.1, net));
          float inside = 1.0 - smoothstep(front * 0.45, front * 0.95, r);
          float a = (band * 0.4 * (1.0 - t) + vPatch.z * inside * foam * 0.85 * (1.0 - t * t)) * vPatch.w;
          if (a <= 0.003) discard;
          gl_FragColor = vec4(throughAir(waterLight(vWorld, 0.0) * 1.15, cameraPosition, vWorld), clamp(a, 0.0, 0.95));
        }`,
      transparent: true,
      depthWrite: false,
    }),
    PATCHES,
  );
  patches.frustumCulled = false;
  patches.renderOrder = 0;
  let nextPatch = 0;
  const place = new Matrix4();
  const turn = new Quaternion();
  const scale = new Vector3();
  const at = new Vector3();

  // ---------------------------------------------------------------- the dome

  const domeState = { at: new Vector4(0, 0, 0, 1), shape: new Vector4(0, 0, 0, 0) };
  const domeMesh = new Mesh(
    new RingGeometry(0, 1, 48, 14).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms: { ...air, uTime: time, uWaterShallow: shared.uWaterShallow, uWaterDeep: shared.uWaterDeep, uDomeAt: { value: domeState.at }, uDomeShape: { value: domeState.shape } },
      vertexShader: /* glsl */ `
        uniform vec4 uDomeAt;
        uniform vec4 uDomeShape;
        varying vec3 vWorld;
        varying vec3 vNormal;
        varying float vR;
        void main() {
          vec2 q = position.xz;
          float r = length(q);
          float bump = 1.0 - r * r;
          float h = uDomeShape.x * bump * bump;
          float slope = uDomeShape.x * 2.0 * bump * -2.0 * r / uDomeAt.w;
          vec2 dir = r > 1e-4 ? q / r : vec2(0.0);
          vNormal = normalize(vec3(-slope * dir.x, 1.0, -slope * dir.y));
          vWorld = vec3(uDomeAt.x + q.x * uDomeAt.w, uDomeAt.y + h, uDomeAt.z + q.y * uDomeAt.w);
          vR = r;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec4 uDomeShape;
        uniform vec3 uWaterShallow;
        uniform vec3 uWaterDeep;
        varying vec3 vWorld;
        varying vec3 vNormal;
        varying float vR;
        ${AIR_GLSL}
        ${NOISE_GLSL}
        ${WATER_LIGHT_GLSL}
        void main() {
          float tear = uDomeShape.y;
          vec3 n = normalize(vNormal);
          vec3 view = normalize(vWorld - cameraPosition);
          vec3 r = reflect(view, n);
          float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(-view, n), 0.0), 5.0);
          vec3 sky = skyRadiance(normalize(vec3(r.x, max(r.y, 0.0) + 0.02, r.z)));
          vec3 body = uWaterShallow * 0.35 + uWaterDeep * 0.25;
          vec3 c = mix(body, sky, fresnel) + uSunColor * pow(max(dot(r, uSunDir), 0.0), 220.0) * 4.0;
          // Stretched thin over the rising body the water turns white in streaks, from the top outward.
          vec2 q = vec2(atan(n.z, n.x) * 6.0, vR * 4.0 - uTime * 0.8);
          float streak = rwNoise(q) * 0.6 + rwNoise(q * 2.7) * 0.4;
          float white = (1.0 - smoothstep(0.15, 0.75, vR)) * smoothstep(0.55 - 0.4 * uDomeShape.z, 0.85, streak) * uDomeShape.z;
          c = mix(c, waterLight(vWorld, 0.0) * 1.2, clamp(white, 0.0, 1.0));
          float a = (1.0 - smoothstep(0.55, 1.0, vR)) * smoothstep(tear * 0.9 - 0.1, tear * 0.9 + 0.1, vR);
          if (a < 0.01) discard;
          gl_FragColor = vec4(throughAir(c, cameraPosition, vWorld), a);
        }`,
      transparent: true,
      depthWrite: false,
    }),
  );
  domeMesh.frustumCulled = false;
  domeMesh.renderOrder = 1;

  const group = onLayer(new Group().add(patches, domeMesh, streaks), LAYER.fx);
  ctx.scene.add(group);
  const range = (r: [number, number]) => r[0] + (r[1] - r[0]) * random();

  return {
    update(now) {
      if (high >= low) {
        for (const a of attributes) {
          a.clearUpdateRanges();
          a.addUpdateRange(low * a.itemSize, (high - low + 1) * a.itemSize);
          a.needsUpdate = true;
        }
        low = STREAKS;
        high = -1;
      }
      streaks.visible = now < liveUntil;
      patches.visible = patches.userData.until > now;
      if (patches.visible) setWavePhases(sea, now, waves.uWavePhase.value);
      domeMesh.visible = domeState.shape.x > 0.02;
    },
    pour(kind, x, y, z, vx, vy, vz, size, now) {
      const k = KINDS[kind];
      // Falling water lives until it is back in the sea, so a tall crown or a high leap rains all the way down.
      const fall = kind === FALL.mist ? 0 : (vy + Math.sqrt(vy * vy + 19.6 * Math.max(y, 0))) / 9.8;
      const span = Math.min(Math.max(range(k.life), fall), 3.5);
      origin.setXYZ(next, x, y, z);
      velocity.setXYZ(next, vx, vy, vz);
      life.setXYZW(next, now, span, range(k.width) * size, range(k.trail));
      shape.setXY(next, kind, random());
      low = Math.min(low, next);
      high = Math.max(high, next);
      next = (next + 1) % STREAKS;
      liveUntil = Math.max(liveUntil, now + span);
    },
    patch(x, z, radius, span, churn, strength, now) {
      place.compose(at.set(x, 0, z), turn.identity(), scale.setScalar(radius));
      patches.setMatrixAt(nextPatch, place);
      patches.instanceMatrix.needsUpdate = true;
      patchSwell.setX(nextPatch, sea.swell(x, z));
      patchSwell.needsUpdate = true;
      patchData.setXYZW(nextPatch, now, span, churn, strength);
      patchData.needsUpdate = true;
      nextPatch = (nextPatch + 1) % PATCHES;
      patches.userData.until = Math.max(patches.userData.until ?? -1, now + span);
    },
    dome(x, z, radius, height, tear, now) {
      domeState.at.set(x, sea.height(x, z, now), z, radius);
      domeState.shape.set(height, tear, Math.min(height / 2.5, 1), 0);
    },
    dispose() {
      group.removeFromParent();
      for (const m of [streaks, patches, domeMesh]) {
        m.geometry.dispose();
        (m.material as ShaderMaterial).dispose();
      }
      quad.dispose();
    },
  };
}
