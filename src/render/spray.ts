import {
  BufferAttribute,
  CustomBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
} from 'three';
import type { Craft } from '../sim/craft';
import { clamp, smoothstep } from '../sim/math';
import { AIR_GLSL, airUniforms, DEPTH_GLSL } from './atmosphere';
import { frameClock } from './clock';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';

const DROP = 0;
const MIST = 1;
/** Hull outline in its own frame: bow ahead of the centre, half beam, keel line. */
const HULL = { bow: 3.3, beam: 0.78, keelFore: -1.6, keelAft: 3.6, keelY: -0.38, sternZ: 2.85 };

/**
 * Water thrown by the hull: bow sheets, crest mist, crown splashes and the keel's drip after a launch.
 * Each particle is written once when born and flies on the GPU along an exact drag-and-gravity path.
 */
export function createSpray(ctx: RenderContext): Piece {
  const capacity = Math.round(3200 * (0.45 + 0.55 * ctx.profile.density));
  const scale = 0.5 + 0.5 * ctx.profile.density;
  const origin = new Float32Array(capacity * 4);
  const motion = new Float32Array(capacity * 4);
  const look = new Float32Array(capacity * 4);
  // Born dead: a life of zero hides every slot until it is used.
  for (let i = 0; i < capacity; i++) origin[i * 4 + 3] = -1e6;

  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const attributes = [
    new InstancedBufferAttribute(origin, 4).setUsage(DynamicDrawUsage),
    new InstancedBufferAttribute(motion, 4).setUsage(DynamicDrawUsage),
    new InstancedBufferAttribute(look, 4).setUsage(DynamicDrawUsage),
  ] as const;
  geometry.setAttribute('aOrigin', attributes[0]);
  geometry.setAttribute('aMotion', attributes[1]);
  geometry.setAttribute('aLook', attributes[2]);
  geometry.instanceCount = capacity;

  const { shared } = ctx;
  const material = new ShaderMaterial({
    uniforms: {
      ...airUniforms(shared),
      uTime: { value: 0 },
      uAwaken: shared.uAwaken,
      uSceneDepth: shared.uSceneDepth,
      uClip: shared.uClip,
      uResolution: shared.uResolution,
      uCraftVel: shared.uCraftVel,
    },
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uAwaken;
      uniform vec2 uResolution;
      uniform vec3 uCraftVel;
      attribute vec4 aOrigin;
      attribute vec4 aMotion;
      attribute vec4 aLook;
      varying vec2 vQuad;
      varying float vKind;
      varying float vDepth;
      varying float vLift;
      varying float vAlpha;
      varying vec3 vColor;
      varying vec3 vClear;
      varying vec3 vAir;
      ${AIR_GLSL}
      void main() {
        float age = uTime - aOrigin.w;
        if (age < 0.0 || age > aMotion.w) {
          gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
          return;
        }
        float mist = aLook.y;
        float drag = aLook.z;
        float seed = aLook.w;
        // Mist hangs and drifts up a little; drops fall.
        vec3 terminal = vec3(0.0, mix(-9.81, 0.35, mist), 0.0) / drag;
        float decay = exp(-drag * age);
        vec3 p = aOrigin.xyz + terminal * age + (aMotion.xyz - terminal) * (1.0 - decay) / drag;
        vec3 v = terminal + (aMotion.xyz - terminal) * decay;
        float life = age / aMotion.w;
        float size = aLook.x * mix(1.0, 1.0 + life * 2.2, mist);
        // A puff sits on the water it rose from instead of being cut in half by it.
        p.y += size * 0.5 * mist;
        vec4 view = viewMatrix * vec4(p, 1.0);
        // Far drops would fall between pixels: keep each at least a pixel and a half across, and dim it to match.
        float pixels = size * projectionMatrix[1][1] * uResolution.y * 0.5 / max(-view.z, 0.1);
        float cover = min(pixels / 1.5, 1.0);
        size /= max(cover, 1e-3);
        cover *= mix(cover, 1.0, mist);
        vec2 offset;
        if (mist > 0.5) {
          float turn = seed * 6.2831 + age * (seed - 0.5);
          offset = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * size;
        } else {
          // A drop is drawn as the streak it paints across the eye, which rides along with the craft.
          vec2 flow = (viewMatrix * vec4(v - uCraftVel, 0.0)).xy;
          float speed = length(flow);
          vec2 along = speed > 1e-3 ? flow / speed : vec2(0.0, 1.0);
          // Clockwise from the flow, so the quad keeps its front-facing winding.
          vec2 across = vec2(along.y, -along.x);
          float reach = max(size * 2.5, speed * 0.012);
          // A blurred drop spreads the same light over a longer streak.
          cover *= pow(size * 2.5 / reach, 0.7);
          offset = across * position.x * size + along * position.y * reach;
        }
        view.xy += offset;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 world = p + right * offset.x + up * offset.y;

        // Water droplets throw most of their light forward, toward an eye looking at the sun.
        float cosine = dot(normalize(p - cameraPosition), uSunDir);
        float g = 0.72;
        float phase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cosine, 1.5) * 0.08;
        vec3 ambient = mix(uHorizon, uZenith, 0.45) * 0.95;
        if (mist > 0.5) {
          float bloom = smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.35, 1.0, life));
          vAlpha = bloom * cover * 0.11;
          vColor = ambient * 0.85 + uSunColor * (0.12 + phase * 0.9);
        } else {
          vAlpha = (1.0 - smoothstep(0.5, 1.0, life)) * cover * 0.42;
          vColor = ambient * 0.7 + uSunColor * (0.22 + phase * 1.3);
          // A few drops catch the sun as hard little stars.
          float twinkle = pow(max(sin(uTime * (21.0 + seed * 17.0) + seed * 91.0), 0.0), 6.0);
          vColor += uSunColor * step(0.86, seed) * twinkle / max(cover, 0.15) * (1.5 + phase * 6.0) * mix(0.7, 1.4, uAwaken);
        }
        vAir = throughAir(vec3(0.0), cameraPosition, world);
        vClear = throughAir(vec3(1.0), cameraPosition, world) - vAir;
        // Height above the water the puff rose from, in puff radii, for a soft foot.
        vLift = (world.y - aOrigin.y) / (size * 0.9);
        vQuad = position.xy;
        vKind = mist;
        vDepth = -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec2 uResolution;
      varying vec2 vQuad;
      varying float vKind;
      varying float vDepth;
      varying float vLift;
      varying float vAlpha;
      varying vec3 vColor;
      varying vec3 vClear;
      varying vec3 vAir;
      ${DEPTH_GLSL}
      void main() {
        float shape;
        if (vKind > 0.5) {
          shape = pow(max(1.0 - length(vQuad), 0.0), 1.6) * smoothstep(0.0, 1.0, vLift);
        } else {
          float across = 1.0 - vQuad.x * vQuad.x;
          shape = across * across * (1.0 - smoothstep(0.2, 1.0, abs(vQuad.y)));
        }
        float alpha = vAlpha * shape;
        alpha *= clamp((sceneDepth(gl_FragCoord.xy / uResolution) - vDepth) / mix(0.15, 1.2, vKind), 0.0, 1.0);
        if (alpha < 0.002) discard;
        gl_FragColor = vec4((vColor * vClear + vAir) * alpha, alpha);
      }`,
  });
  const mesh = onLayer(new Mesh(geometry, material), LAYER.fx);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  ctx.scene.add(mesh);

  const clock = frameClock();
  let cursor = 0;
  let dirtyFrom = -1;
  let dirtyTo = -1;
  let born = 0;
  let now = 0;
  const carry = { bowL: 0, bowR: 0, wake: 0, mist: 0, drip: 0 };
  let dripLeft = 0;
  let dripAmount = 0;
  let splash = 0;
  let launch = 0;

  const emit = (x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, kind: number, drag: number) => {
    const i = cursor * 4;
    origin[i] = x;
    origin[i + 1] = y;
    origin[i + 2] = z;
    origin[i + 3] = now;
    motion[i] = vx;
    motion[i + 1] = vy;
    motion[i + 2] = vz;
    motion[i + 3] = life;
    look[i] = size;
    look[i + 1] = kind;
    look[i + 2] = Math.max(drag, 0.05);
    look[i + 3] = Math.random();
    if (dirtyFrom < 0) dirtyFrom = cursor;
    dirtyTo = cursor;
    cursor = (cursor + 1) % capacity;
    born++;
  };

  const take = (key: keyof typeof carry, rate: number, dt: number): number => {
    carry[key] += rate * dt;
    const n = Math.floor(carry[key]);
    carry[key] -= n;
    return n;
  };

  const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
  /** Mostly fine drops, now and then a fat one. */
  const dropSize = (fine: number, fat: number) => fine + (fat - fine) * Math.random() ** 3;

  const bowSheets = (c: Craft, speed: number, dt: number, fx: number, fz: number, water: number) => {
    const rate = 760 * scale * c.skim * smoothstep(5, 34, speed);
    if (rate <= 0) return;
    const turn = clamp((c.yawRate * speed) / 28, -1, 1);
    for (let s = -1; s <= 1; s += 2) {
      // Turning left (positive yaw rate) loads the right side of the hull: that sheet flies higher and wider.
      const load = 1 + 1.3 * Math.max(0, s * turn) - 0.65 * Math.max(0, -s * turn);
      const n = take(s < 0 ? 'bowL' : 'bowR', rate * load, dt);
      for (let k = 0; k < n; k++) {
        const ahead = rand(0.9, HULL.bow - 0.5);
        const beam = HULL.beam * Math.sqrt(clamp(1 - (ahead / (HULL.bow + 0.4)) ** 2, 0.05, 1)) + 0.04;
        const x = c.x + fx * ahead - fz * s * beam;
        const z = c.z + fz * ahead + fx * s * beam;
        const throwOut = (1.2 + speed * 0.12) * rand(0.55, 1.15) * load;
        const throwUp = (1 + speed * 0.1) * rand(0.4, 1.1) * Math.sqrt(load);
        const keep = rand(0.55, 0.85);
        emit(
          x, water + 0.06, z,
          c.vx * keep - fz * s * throwOut, throwUp, c.vz * keep + fx * s * throwOut,
          rand(0.35, 0.75), dropSize(0.008, 0.032), DROP, rand(1.4, 2.4),
        );
      }
    }
  };

  /** A low plume of fine drops kicked up behind the stern. */
  const sternPlume = (c: Craft, speed: number, dt: number, fx: number, fz: number, water: number) => {
    const n = take('wake', 320 * scale * c.skim * smoothstep(10, 40, speed), dt);
    for (let k = 0; k < n; k++) {
      const s = rand(-1, 1);
      const keep = rand(0.5, 0.8);
      const x = c.x - fx * HULL.sternZ - fz * s * 0.35;
      const z = c.z - fz * HULL.sternZ + fx * s * 0.35;
      const out = s * rand(0.8, 2.8);
      emit(
        x, water + 0.05, z,
        c.vx * keep - fz * out, (0.8 + speed * 0.075) * rand(0.35, 1), c.vz * keep + fx * out,
        rand(0.35, 0.7), dropSize(0.008, 0.028), DROP, rand(1.4, 2.4),
      );
    }
  };

  /** Mist torn off the crests beside and behind the hull, a faint veil rather than puffs. */
  const crestMist = (c: Craft, speed: number, dt: number, fx: number, fz: number, water: number) => {
    const turn = Math.abs(clamp((c.yawRate * speed) / 28, -1, 1));
    const n = take('mist', 70 * scale * c.skim * smoothstep(14, 42, speed) * (1 + 1.2 * turn), dt);
    for (let k = 0; k < n; k++) {
      const s = Math.random() < 0.5 ? -1 : 1;
      const back = rand(-0.5, HULL.sternZ + 0.6);
      const out = HULL.beam + rand(0, 0.9);
      const keep = rand(0.55, 0.85);
      emit(
        c.x - fx * back - fz * s * out, water + 0.08, c.z - fz * back + fx * s * out,
        c.vx * keep - fz * s * rand(0.5, 1.8), rand(0.3, 1.1), c.vz * keep + fx * s * rand(0.5, 1.8),
        rand(0.6, 1.2), rand(0.22, 0.45), MIST, 2.2,
      );
    }
  };

  const crown = (c: Craft, amount: number, water: number) => {
    const drops = Math.round((140 + 620 * amount) * scale);
    const sin = Math.sin(c.yaw);
    const cos = Math.cos(c.yaw);
    for (let k = 0; k < drops; k++) {
      // A crown: a ring around the hull whose wall leans outward. One drop in eight is a taller jet.
      const jet = Math.random() < 0.125;
      const a = Math.random() * Math.PI * 2;
      const ring = rand(0.9, 1.2);
      const lx = Math.cos(a) * ring * 1.1;
      const lz = Math.sin(a) * ring * 2.9;
      const out = (1 + 2.4 * amount) * ring * rand(0.8, 1.05) * (jet ? 0.7 : 1);
      const up = (2.2 + 4.6 * amount) * ring * rand(0.75, 1.05) * (jet ? 1.6 : 1);
      const ox = lx * cos + lz * sin;
      const oz = -lx * sin + lz * cos;
      const reach = Math.hypot(ox, oz);
      emit(
        c.x + ox, water + 0.05, c.z + oz,
        c.vx * 0.2 + (ox / reach) * out, up, c.vz * 0.2 + (oz / reach) * out,
        rand(1, 1.7), jet ? dropSize(0.018, 0.04) : dropSize(0.006, 0.022), DROP, rand(0.8, 1.2),
      );
    }
    const puffs = Math.round((4 + 12 * amount) * scale);
    for (let k = 0; k < puffs; k++) {
      const a = Math.random() * Math.PI * 2;
      emit(
        c.x + Math.cos(a) * 1.2, water + 0.1, c.z + Math.sin(a) * 2.6,
        c.vx * 0.15 + Math.cos(a) * 1.8 * amount, rand(0.6, 2.4) * amount, c.vz * 0.15 + Math.sin(a) * 1.8 * amount,
        rand(1.4, 2.4), rand(0.35, 0.7) * (0.5 + amount), MIST, 1.1,
      );
    }
  };

  const keelDrip = (c: Craft, dt: number, fx: number, fz: number, burst: number) => {
    const n = burst + take('drip', 90 * scale * (dripLeft / 2.4) ** 1.5 * dripAmount, dt);
    for (let k = 0; k < n; k++) {
      const along = rand(HULL.keelFore, HULL.keelAft);
      const beam = rand(-0.25, 0.25);
      emit(
        c.x - fx * along - fz * beam, c.y + HULL.keelY + rand(-0.05, 0.05), c.z - fz * along + fx * beam,
        c.vx * rand(0.92, 1), c.vy * 0.6 + rand(-0.6, 0), c.vz * rand(0.92, 1),
        rand(0.8, 1.4), dropSize(0.012, 0.03), DROP, 0.35,
      );
    }
  };

  const upload = () => {
    if (dirtyFrom < 0) return;
    for (const attribute of attributes) {
      attribute.clearUpdateRanges();
      if (born >= capacity) {
        attribute.addUpdateRange(0, capacity * 4);
      } else if (dirtyTo < dirtyFrom) {
        attribute.addUpdateRange(dirtyFrom * 4, (capacity - dirtyFrom) * 4);
        attribute.addUpdateRange(0, (dirtyTo + 1) * 4);
      } else {
        attribute.addUpdateRange(dirtyFrom * 4, (dirtyTo - dirtyFrom + 1) * 4);
      }
      attribute.needsUpdate = true;
    }
    dirtyFrom = -1;
    dirtyTo = -1;
    born = 0;
  };

  return {
    update({ craft, time }) {
      const dt = clock(time);
      now = time;
      material.uniforms.uTime!.value = time;
      if (dt === 0 && splash === 0 && launch === 0) return;
      const speed = Math.hypot(craft.vx, craft.vz);
      const fx = -Math.sin(craft.yaw);
      const fz = -Math.cos(craft.yaw);
      const water = craft.y - craft.height;
      bowSheets(craft, speed, dt, fx, fz, water);
      sternPlume(craft, speed, dt, fx, fz, water);
      crestMist(craft, speed, dt, fx, fz, water);
      if (splash > 0) crown(craft, splash, ctx.game.sea.support(craft.x, craft.z, time));
      let burst = 0;
      if (launch > 0) {
        dripLeft = 2.4;
        dripAmount = 0.4 + 0.6 * launch;
        burst = Math.round(40 * launch * scale);
      }
      if (dripLeft > 0 || burst > 0) keelDrip(craft, dt, fx, fz, burst);
      dripLeft = Math.max(dripLeft - dt, 0);
      splash = 0;
      launch = 0;
      upload();
    },
    event(event) {
      if (event.kind === 'splash') splash = Math.max(splash, event.amount);
      if (event.kind === 'launch') launch = Math.max(launch, event.amount);
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
