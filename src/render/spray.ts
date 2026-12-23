import {
  Box3,
  BufferAttribute,
  CustomBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector2,
  Vector3,
  type Object3D,
} from 'three';
import type { Craft } from '../sim/craft';
import { clamp, smoothstep } from '../sim/math';
import { AIR_GLSL, airUniforms, DEPTH_GLSL } from './atmosphere';
import { frameClock } from './clock';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';

/** What a particle is drawn as. Water breaks up in this order: sheet, string, bead, mist. */
const BEAD = 0;
const STRING = 1;
const SHEET = 2;
const MIST = 3;
/** A ring on the water where a falling drop lands. */
const PRICK = 4;
type Kind = typeof BEAD | typeof STRING | typeof SHEET | typeof MIST | typeof PRICK;

const GRAVITY = -9.81;
/** Spray mist is warm and light: it settles to a slow rise. */
const BUOYANCY = 0.25;
/** The breeze the mist drifts on, the same one the realm's low mist rides. */
const WIND = new Vector2(1.3, 0.6);
/** Hull outline in its own frame: bow ahead of the centre, half beam, keel line. */
const HULL = { bow: 3.3, beam: 0.78, keelFore: -1.6, keelAft: 3.6, keelY: -0.38, sternZ: 2.85 };
/** Parts of the craft that shed water after a launch. */
const FOILS = ['wing_L', 'wing_R', 'wingtip_L', 'wingtip_R', 'vane_L', 'vane_R'];
/** Seconds the hull and foils keep dripping after leaving the water. */
const DRIP_TIME = 2.2;

/** The particle being written. Callers fill it, then spawn it. */
interface Spark {
  kind: Kind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  size: number;
  drag: number;
  /** Seconds from now until it appears. */
  delay: number;
  water: number;
  glow: number;
}

const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
/** Many fine drops and a few fat ones, spread over a decade of sizes. */
const dropSize = (fine: number, fat: number) => fine * (fat / fine) ** (Math.random() ** 2.2);
/** Small drops are slowed hard by the air, large ones carry. */
const dropDrag = (size: number) => clamp(0.45 + 0.012 / size, 0.6, 4);

/**
 * Water thrown by the hull: bow sheets that tear into strings, beads and mist, the crown of a landing,
 * the stream and drip after a launch, and the pricks where drops fall back.
 * Each particle is written once when born and flies on the GPU along an exact drag-and-gravity path.
 */
export function createSpray(ctx: RenderContext): Piece {
  const capacity = Math.round(4200 * (0.4 + 0.6 * ctx.profile.density));
  const scale = 0.4 + 0.6 * ctx.profile.density;
  const origin = new Float32Array(capacity * 4);
  const motion = new Float32Array(capacity * 4);
  const look = new Float32Array(capacity * 4);
  const shape = new Float32Array(capacity * 2);
  // Born dead: a birth far in the past hides every slot until it is used.
  for (let i = 0; i < capacity; i++) origin[i * 4 + 3] = -1e6;

  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const attributes = [
    new InstancedBufferAttribute(origin, 4).setUsage(DynamicDrawUsage),
    new InstancedBufferAttribute(motion, 4).setUsage(DynamicDrawUsage),
    new InstancedBufferAttribute(look, 4).setUsage(DynamicDrawUsage),
    new InstancedBufferAttribute(shape, 2).setUsage(DynamicDrawUsage),
  ] as const;
  geometry.setAttribute('aOrigin', attributes[0]);
  geometry.setAttribute('aMotion', attributes[1]);
  geometry.setAttribute('aLook', attributes[2]);
  geometry.setAttribute('aShape', attributes[3]);
  geometry.instanceCount = capacity;

  const { shared } = ctx;
  const material = new ShaderMaterial({
    uniforms: {
      ...airUniforms(shared),
      uTime: { value: 0 },
      uWind: { value: WIND },
      uAwaken: shared.uAwaken,
      uWaterShallow: shared.uWaterShallow,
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
      uniform vec2 uWind;
      uniform float uAwaken;
      uniform vec2 uResolution;
      uniform vec3 uCraftVel;
      uniform vec3 uWaterShallow;
      attribute vec4 aOrigin;
      attribute vec4 aMotion;
      attribute vec4 aLook;
      attribute vec2 aShape;
      varying vec2 vQuad;
      varying float vKind;
      varying float vLife;
      varying float vSeed;
      varying float vDepth;
      varying float vAspect;
      varying vec4 vLight;
      varying vec3 vClear;
      varying vec3 vAir;
      ${AIR_GLSL}
      /** Henyey-Greenstein, 1 for light scattered evenly. */
      float hg(float mu, float g) {
        float d = 1.0 + g * g - 2.0 * g * mu;
        return (1.0 - g * g) / (d * sqrt(d));
      }
      void hide() {
        gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      }
      void main() {
        float age = uTime - aOrigin.w;
        float span = aMotion.w;
        if (age < 0.0 || age > span) { hide(); return; }
        float life = age / span;
        float size = aLook.x;
        float drag = aLook.y;
        float seed = aLook.z;
        float kind = aLook.w;
        float water = aShape.x;
        bool prick = kind > 3.5;
        bool mist = kind > 2.5 && !prick;
        vec3 p = aOrigin.xyz;
        vec3 v = vec3(0.0);
        if (!prick) {
          // Linear drag toward the air's own motion: wind across, gravity or lift along the vertical.
          vec3 terminal = vec3(uWind.x, (mist ? ${BUOYANCY.toFixed(2)} : ${GRAVITY.toFixed(2)}) / drag, uWind.y);
          float decay = exp(-drag * age);
          p += terminal * age + (aMotion.xyz - terminal) * (1.0 - decay) / drag;
          v = terminal + (aMotion.xyz - terminal) * decay;
          // Water that reaches the sea is gone; the prick it leaves is its own particle.
          if (!mist && p.y < water && v.y < 0.0) { hide(); return; }
        }
        vec3 toEye = cameraPosition - p;
        float dist = length(toEye);
        vec3 view = -toEye / max(dist, 1e-3);
        float mu = dot(view, uSunDir);
        // Spray throws its light forward: gold and bright against the sun, the sky's grey-blue away from it.
        float broad = hg(mu, 0.5);
        float tight = hg(mu, 0.86);
        vec3 sky = skyRadiance(vec3(0.0, 1.0, 0.0)) * 0.5 + uHorizon * 0.22;
        vec3 world;
        vec4 eye;
        float alpha;
        vec3 light;
        if (prick) {
          float radius = size * (0.18 + 0.82 * sqrt(life));
          world = p + vec3(position.x, 0.0, position.y) * radius;
          eye = viewMatrix * vec4(world, 1.0);
          vec3 mirror = reflect(view, vec3(0.0, 1.0, 0.0));
          light = skyRadiance(mirror) * 1.1 + uSunColor * 0.25 * hg(dot(mirror, uSunDir), 0.9);
          float pixels = radius * projectionMatrix[1][1] * uResolution.y * 0.5 / max(-eye.z, 0.1);
          alpha = 0.5 * (1.0 - life) * (1.0 - life) * smoothstep(1.5, 5.0, pixels) * aShape.y;
          vAspect = 1.0;
        } else {
          eye = viewMatrix * vec4(p, 1.0);
          float depth = max(-eye.z, 0.1);
          float perMetre = projectionMatrix[1][1] * uResolution.y * 0.5 / depth;
          // A drop is drawn as the streak it paints across an eye that rides along with the craft; mist as it drifts.
          vec2 flow = (viewMatrix * vec4(mist ? v : v - uCraftVel, 0.0)).xy;
          float speed = length(flow);
          vec2 along = speed > 1e-3 ? flow / speed : vec2(0.0, 1.0);
          // Clockwise from the flow, so the quad keeps its front-facing winding.
          vec2 across = vec2(along.y, -along.x);
          float wide;
          float reach;
          if (kind < 0.5) {
            wide = size;
            reach = size;
          } else if (kind < 1.5) {
            // A string draws itself in toward the bead it becomes.
            wide = size * mix(0.4, 0.85, life);
            reach = size * mix(6.0, 1.3, life * (2.0 - life));
          } else if (kind < 2.5) {
            // A sheet is drawn out along its flight and narrows as it tears.
            wide = size * mix(0.75, 0.4, life);
            reach = size * mix(1.0, 1.4, life);
          } else {
            float grow = 1.0 + 2.4 * sqrt(life);
            wide = size * grow;
            reach = size * grow * 1.8;
          }
          float cover = 1.0;
          if (!mist) {
            // Keep a thin thing a pixel and a half across, and dim it to hold its light.
            float pixels = wide * perMetre;
            cover = min(pixels / 0.75, 1.0);
            wide /= max(cover, 1e-3);
            reach = max(reach, wide);
            // A 12 ms shutter: a fast drop spreads the same light along a longer streak.
            float still = reach;
            reach += speed * 0.006;
            cover *= pow(still / reach, 0.6);
          }
          vec2 offset = across * position.x * wide + along * position.y * reach;
          eye.xy += offset;
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          world = p + right * offset.x + up * offset.y;
          vAspect = reach / wide;
          float near = kind > 1.5 && !mist ? smoothstep(1.5, 5.0, depth) : smoothstep(mist ? 2.5 : 0.5, mist ? 7.0 : 1.6, depth);
          float ending = smoothstep(0.0, mist ? 0.6 : 0.12, span - age);
          if (mist) {
            light = sky * 0.95 + uSunColor * (0.1 + 0.16 * broad + 0.03 * tight);
            alpha = 0.055 * smoothstep(0.0, 0.18, life) * ending * near;
          } else if (kind > 1.5) {
            // A torn film of water: the sea's own colour in it, the sun through it.
            light = sky * 0.65 + uWaterShallow * 0.22 + uSunColor * (0.06 + 0.08 * broad + 0.045 * tight);
            alpha = 0.6 * smoothstep(0.0, 0.05, age) * (1.0 - life * life) * cover * near;
          } else {
            light = sky * 0.72 + uSunColor * (0.05 + 0.07 * broad + 0.05 * tight);
            // Now and then a drop catches the sun as a hard little star.
            float twinkle = pow(max(sin(uTime * (19.0 + seed * 23.0) + seed * 91.0), 0.0), 8.0);
            light += uSunColor * step(0.82, seed) * twinkle * (0.15 + 0.12 * tight) * mix(0.6, 1.3, uAwaken) / max(cover, 0.2);
            alpha = mix(0.6, 0.45, float(kind > 0.5)) * cover * ending * near;
          }
          alpha *= aShape.y;
        }
        vAir = throughAir(vec3(0.0), cameraPosition, world);
        vClear = throughAir(vec3(1.0), cameraPosition, world) - vAir;
        vLight = vec4(light, alpha);
        vQuad = position.xy;
        vKind = kind;
        vLife = life;
        vSeed = seed;
        vDepth = -eye.z;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec2 uResolution;
      varying vec2 vQuad;
      varying float vKind;
      varying float vLife;
      varying float vSeed;
      varying float vDepth;
      varying float vAspect;
      varying vec4 vLight;
      varying vec3 vClear;
      varying vec3 vAir;
      ${DEPTH_GLSL}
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
      /** Distance from the core of a capsule whose half length is the aspect, in half widths. */
      float capsule() {
        float y = vQuad.y * vAspect;
        return length(vec2(vQuad.x, max(abs(y) - (vAspect - 1.0), 0.0)));
      }
      void main() {
        float form;
        float soft = 0.2;
        float tone = 1.0;
        if (vKind < 0.5) {
          form = 1.0 - smoothstep(0.45, 1.0, capsule());
        } else if (vKind < 1.5) {
          // Late in its life a string swells into the beads it is breaking into.
          float beads = 0.7 + 0.3 * sin(vQuad.y * vAspect * 2.2 + vSeed * 40.0);
          form = (1.0 - smoothstep(0.35, 1.0, capsule() / mix(1.0, beads, smoothstep(0.2, 0.7, vLife))));
        } else if (vKind < 2.5) {
          vec2 q = vQuad * vec2(1.6, 1.1) + vSeed * 37.0;
          float n = noise(q) * 0.6 + noise(q * 2.7) * 0.4;
          // Holes open as the film thins, until only its strands are left.
          float hole = vLife * 0.8 - 0.12;
          float film = smoothstep(hole - 0.03, hole + 0.03, n);
          // A ragged rounded outline, crisp like the edge of thrown water, with a thick bright rim round a thin film.
          float edge = length(vQuad) + (noise(q * 3.1) - 0.5) * 0.5;
          float rim = 1.0 - smoothstep(0.66, 0.74, edge);
          float lip = 1.0 - smoothstep(0.0, 0.16, min(abs(edge - 0.7), abs(n - hole)));
          // Flow lines run along the sheet the way it was thrown: the film is thick in them and all but clear between.
          float streaks = noise(vec2(vQuad.x * 4.5, vQuad.y * 0.7) + vSeed * 11.0);
          form = film * rim * max(lip, 0.15 + 0.85 * streaks * streaks);
          tone = 0.75 + 0.35 * streaks + 0.6 * lip;
          soft = 0.4;
        } else if (vKind < 3.5) {
          vec2 q = vQuad * 1.7 + vSeed * 31.0 + vec2(vLife * 0.6, 0.0);
          float n = noise(q) * 0.55 + noise(q * 2.3 + 4.1) * 0.3 + noise(q * 5.1) * 0.15;
          float body = exp(-dot(vQuad, vQuad) * 2.6);
          // Wisps, not puffs: the veil is eaten from its edges inward as it thins.
          form = body * smoothstep(0.3 + 0.3 * vLife, 0.75, n);
          soft = 1.5;
        } else {
          float r = length(vQuad);
          float ring = exp(-pow((r - 0.78) / 0.1, 2.0));
          form = ring * (0.65 + 0.35 * noise(vQuad * 5.0 + vSeed * 9.0)) + (1.0 - smoothstep(0.0, 0.3, r)) * 0.8 * (1.0 - smoothstep(0.0, 0.25, vLife));
          soft = 0.1;
        }
        float alpha = vLight.a * form;
        alpha *= clamp((sceneDepth(gl_FragCoord.xy / uResolution) - vDepth) / soft, 0.0, 1.0);
        if (alpha < 0.002) discard;
        gl_FragColor = vec4((vLight.rgb * tone * vClear + vAir) * alpha, alpha);
      }`,
  });
  const mesh = onLayer(new Mesh(geometry, material), LAYER.fx);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  ctx.scene.add(mesh);

  const foils = FOILS.map((name) => ctx.scene.getObjectByName(name)).filter((n): n is Object3D => n !== undefined).map(foilEdges);

  const clock = frameClock();
  let cursor = 0;
  let dirtyFrom = -1;
  let dirtyTo = -1;
  let born = 0;
  let now = 0;
  const carry = { sheetL: 0, sheetR: 0, fineL: 0, fineR: 0, carve: 0, stern: 0, mist: 0, drip: 0 };
  let dripLeft = 0;
  let dripAmount = 0;
  let splash = 0;
  let launch = 0;
  /** Recent dive, held for a few seconds: a landing out of one throws water for the speed it brings. */
  let dive = 0;
  /** The bow's extra throw while the hull bursts out of its own landing. */
  let surge = 0;

  const s: Spark = { kind: BEAD, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, size: 0.01, drag: 1, delay: 0, water: 0, glow: 1 };
  /** The spark's state, carried forward along its path; reused so the hot path never allocates. */
  const path = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  const at = new Vector3();

  const spawn = () => {
    const i = cursor * 4;
    origin[i] = s.x;
    origin[i + 1] = s.y;
    origin[i + 2] = s.z;
    origin[i + 3] = now + s.delay;
    motion[i] = s.vx;
    motion[i + 1] = s.vy;
    motion[i + 2] = s.vz;
    motion[i + 3] = s.life;
    look[i] = s.size;
    look[i + 1] = Math.max(s.drag, 0.05);
    look[i + 2] = Math.random();
    look[i + 3] = s.kind;
    shape[cursor * 2] = s.water;
    shape[cursor * 2 + 1] = s.glow;
    if (dirtyFrom < 0) dirtyFrom = cursor;
    dirtyTo = cursor;
    cursor = (cursor + 1) % capacity;
    born++;
  };

  /** Where the spark is `t` seconds after it appears, on the same path the shader draws. */
  const follow = (t: number) => {
    const k = Math.max(s.drag, 0.05);
    const lift = s.kind === MIST ? BUOYANCY : GRAVITY;
    const decay = Math.exp(-k * t);
    const reach = (1 - decay) / k;
    path.vx = WIND.x + (s.vx - WIND.x) * decay;
    path.vy = lift / k + (s.vy - lift / k) * decay;
    path.vz = WIND.y + (s.vz - WIND.y) * decay;
    path.x = s.x + WIND.x * t + (s.vx - WIND.x) * reach;
    path.y = s.y + (lift / k) * t + (s.vy - lift / k) * reach;
    path.z = s.z + WIND.y * t + (s.vz - WIND.y) * reach;
  };

  /** Seconds until a falling spark meets its water, or Infinity if it would not within `limit`. */
  const landing = (limit: number): number => {
    follow(limit);
    if (path.y > s.water) return Infinity;
    let lo = 0;
    let hi = limit;
    for (let n = 0; n < 10; n++) {
      const mid = (lo + hi) / 2;
      follow(mid);
      // Before the top of its arc a spark is still rising, so keep looking later.
      if (path.y > s.water || path.vy > 0) lo = mid;
      else hi = mid;
    }
    return hi;
  };

  /** Spawns a falling spark that lives until it lands, and leaves a prick where it does if it is big enough to see. */
  const fall = (limit: number, prickChance: number) => {
    const t = landing(limit);
    s.life = Math.min(t + 0.05, limit);
    spawn();
    if (t === Infinity || Math.random() > prickChance) return;
    follow(t);
    const size = s.size;
    s.kind = PRICK;
    s.x = path.x;
    s.y = s.water + 0.04;
    s.z = path.z;
    s.delay += t;
    s.life = rand(0.3, 0.55);
    s.size = clamp(size * rand(9, 14), 0.08, 0.45);
    spawn();
  };

  /** Carries the spark forward `t` seconds along its path, to start what it breaks into there. */
  const breakAt = (t: number) => {
    follow(t);
    s.x = path.x;
    s.y = path.y;
    s.z = path.z;
    s.vx = path.vx;
    s.vy = path.vy;
    s.vz = path.vz;
    s.delay += t;
  };

  const take = (key: keyof typeof carry, rate: number, dt: number): number => {
    carry[key] += rate * dt;
    const n = Math.floor(carry[key]);
    carry[key] -= n;
    return n;
  };

  /**
   * One piece of sheet thrown from the hull, and what it becomes: it tears into strings, the strings into beads,
   * and the finest of it hangs as mist. The pieces scale with the sheet; `spread` jitters their paths.
   * The spark's drag says how hard the air holds the sheet back.
   */
  const sheet = (size: number, life: number, spread: number, strings: number, beads: number, mist: number) => {
    const x = s.x, y = s.y, z = s.z, vx = s.vx, vy = s.vy, vz = s.vz, water = s.water, delay = s.delay, drag = s.drag;
    s.kind = SHEET;
    s.size = size;
    s.life = life;
    s.glow = 1;
    spawn();
    const restore = () => {
      s.x = x; s.y = y; s.z = z; s.vx = vx; s.vy = vy; s.vz = vz; s.water = water; s.delay = delay; s.drag = drag; s.kind = SHEET;
    };
    for (let k = 0; k < strings + beads; k++) {
      restore();
      breakAt(life * rand(0.45, 1));
      s.vx += rand(-spread, spread);
      s.vy += rand(-spread, spread) * 0.7;
      s.vz += rand(-spread, spread);
      s.kind = k < strings ? STRING : BEAD;
      s.size = k < strings ? dropSize(size * 0.06, size * 0.14) : dropSize(size * 0.025, size * 0.11);
      s.drag = dropDrag(s.size);
      fall(3, s.size > 0.012 ? 0.6 : 0.15);
    }
    if (Math.random() < mist) {
      restore();
      breakAt(life * rand(0.5, 1));
      veil(rand(0.35, 0.7), rand(1.2, 2.2), 0.3);
    }
  };

  /** A wisp of mist starting where the spark is, keeping `keep` of its speed. */
  const veil = (size: number, life: number, keep: number) => {
    s.kind = MIST;
    s.vx *= keep;
    s.vy = s.vy * keep * 0.5 + rand(0.2, 0.8);
    s.vz *= keep;
    s.size = size;
    s.life = life;
    s.drag = 2.4;
    s.glow = 1;
    spawn();
  };

  /** The two sheets that peel off the bow, flying higher and wider on the side the turn loads. */
  const bowSheets = (c: Craft, speed: number, dt: number, fx: number, fz: number, water: number) => {
    const going = c.skim * smoothstep(5, 30, speed);
    if (going <= 0) return;
    const turn = clamp((c.yawRate * speed) / 28, -1, 1);
    const burst = 1 + 1.2 * surge;
    for (let side = -1; side <= 1; side += 2) {
      // Turning left (positive yaw rate) loads the right side of the hull.
      const load = (1 + 1.4 * Math.max(0, side * turn) - 0.6 * Math.max(0, -side * turn)) * (1 + 0.5 * surge);
      const sheets = take(side < 0 ? 'sheetL' : 'sheetR', 50 * scale * going * load * burst, dt);
      const fine = take(side < 0 ? 'fineL' : 'fineR', 160 * scale * going * load * burst, dt);
      for (let k = 0; k < sheets + fine; k++) {
        const ahead = rand(0.7, HULL.bow - 0.6);
        const beam = HULL.beam * Math.sqrt(clamp(1 - (ahead / (HULL.bow + 0.4)) ** 2, 0.05, 1)) + 0.04;
        const out = (1.1 + speed * 0.13) * rand(0.6, 1.1) * load;
        const up = (0.9 + speed * 0.1) * rand(0.45, 1.05) * Math.sqrt(load);
        const keep = rand(0.6, 0.85);
        s.x = c.x + fx * ahead - fz * side * beam;
        s.y = water + 0.05;
        s.z = c.z + fz * ahead + fx * side * beam;
        s.vx = c.vx * keep - fz * side * out;
        s.vy = up;
        s.vz = c.vz * keep + fx * side * out;
        s.water = water;
        s.delay = 0;
        s.glow = 1;
        if (k < sheets) {
          s.drag = 1.1;
          sheet(rand(0.1, 0.22) * Math.sqrt(load), rand(0.16, 0.3), 0.9, 1, 3, 0.1);
        } else {
          s.kind = Math.random() < 0.25 ? STRING : BEAD;
          s.size = s.kind === STRING ? dropSize(0.01, 0.03) : dropSize(0.004, 0.028);
          s.drag = dropDrag(s.size);
          fall(1.6, 0.25);
        }
      }
    }
  };

  /** In a hard carve the outside chine throws a tall fan of water up and away into the light. */
  const carveFan = (c: Craft, speed: number, dt: number, fx: number, fz: number, water: number) => {
    const turn = clamp((c.yawRate * speed) / 28, -1, 1);
    const hard = smoothstep(0.25, 0.9, Math.abs(turn)) * c.skim * smoothstep(14, 34, speed);
    const n = take('carve', 100 * scale * hard, dt);
    const side = turn > 0 ? 1 : -1;
    for (let k = 0; k < n; k++) {
      const ahead = rand(-1.6, 1.2);
      const out = (3 + speed * 0.16) * rand(0.6, 1.1) * (0.6 + 0.6 * hard);
      const keep = rand(0.45, 0.75);
      s.x = c.x + fx * ahead - fz * side * HULL.beam;
      s.y = water + 0.05;
      s.z = c.z + fz * ahead + fx * side * HULL.beam;
      s.vx = c.vx * keep - fz * side * out;
      s.vy = (2.2 + speed * 0.1) * rand(0.5, 1.15) * (0.7 + 0.5 * hard);
      s.vz = c.vz * keep + fx * side * out;
      s.water = water;
      s.delay = 0;
      s.drag = 1.1;
      sheet(rand(0.2, 0.42), rand(0.3, 0.5), 1.2, 2, 3, 0.08);
    }
  };

  /** A low rooster tail of strings and beads behind the transom, and the mist it leaves on the air. */
  const stern = (c: Craft, speed: number, dt: number, fx: number, fz: number, water: number) => {
    const going = c.skim * smoothstep(10, 40, speed);
    const n = take('stern', 200 * scale * going, dt);
    for (let k = 0; k < n; k++) {
      const across = rand(-1, 1);
      const keep = rand(0.5, 0.8);
      const out = across * rand(0.8, 2.6);
      s.x = c.x - fx * HULL.sternZ - fz * across * 0.35;
      s.y = water + 0.05;
      s.z = c.z - fz * HULL.sternZ + fx * across * 0.35;
      s.vx = c.vx * keep - fz * out;
      s.vy = (0.8 + speed * 0.075) * rand(0.35, 1);
      s.vz = c.vz * keep + fx * out;
      s.water = water;
      s.delay = 0;
      s.glow = 1;
      s.kind = Math.random() < 0.3 ? STRING : BEAD;
      s.size = s.kind === STRING ? dropSize(0.008, 0.02) : dropSize(0.003, 0.018);
      s.drag = dropDrag(s.size);
      fall(1.4, 0.2);
    }
    const wisps = take('mist', 22 * scale * going, dt);
    for (let k = 0; k < wisps; k++) {
      const across = rand(-1.4, 1.4);
      s.x = c.x - fx * rand(HULL.sternZ, HULL.sternZ + 2) - fz * across;
      s.y = water + rand(0.2, 0.6);
      s.z = c.z - fz * rand(HULL.sternZ, HULL.sternZ + 2) + fx * across;
      s.vx = c.vx;
      s.vy = 0;
      s.vz = c.vz;
      s.delay = 0;
      veil(rand(0.5, 0.9), rand(1.4, 2.4), rand(0.15, 0.3));
    }
  };

  /**
   * The landing: a crown of sheet rising round the hull, a column that climbs out of the hole it leaves,
   * mist rolling out across the water, and drops raining down for a second after. The craft bursts on out of it.
   */
  const crown = (c: Craft, amount: number, water: number, fx: number, fz: number) => {
    const a = amount;
    const walls = Math.round((40 + 110 * a) * scale);
    const reachX = 1.3 * (1 + 0.4 * a);
    const reachZ = 3.0 * (1 + 0.3 * a);
    for (let k = 0; k < walls; k++) {
      const angle = Math.random() * Math.PI * 2;
      const spread = rand(0.75, 1.3);
      const lx = Math.cos(angle) * reachX * spread;
      const lz = Math.sin(angle) * reachZ * spread;
      const ox = lx * -fz + lz * -fx;
      const oz = lx * fx + lz * -fz;
      const reach = Math.hypot(ox, oz);
      const out = (1 + 2 * a) * rand(0.7, 1.1);
      // The wall leans out, and climbs highest at the bow where the hull drove in.
      const up = (6 + 12 * a) * rand(0.45, 1.1) * (1 + 0.35 * Math.max(0, -Math.sin(angle)));
      const keep = rand(0.1, 0.25);
      s.x = c.x + ox;
      s.y = water + 0.05;
      s.z = c.z + oz;
      s.vx = c.vx * keep + (ox / reach) * out;
      s.vy = up;
      s.vz = c.vz * keep + (oz / reach) * out;
      s.water = water;
      s.delay = rand(0, 0.06);
      s.drag = 0.7;
      sheet(rand(0.35, 0.7) * (0.75 + 0.5 * a), rand(0.5, 0.8), 1.6, 3, 4, 0.06);
    }
    // The column: the hole the hull punched closes and throws a jet straight up, which falls back as rain.
    const column = Math.round((50 + 120 * a) * scale);
    for (let k = 0; k < column; k++) {
      const r = rand(0, 0.6);
      const angle = Math.random() * Math.PI * 2;
      const x = c.x + Math.cos(angle) * r;
      const z = c.z + Math.sin(angle) * r;
      const vx = Math.cos(angle) * rand(0.2, 1.2) + c.vx * 0.05;
      const vy = (8 + 10 * a) * rand(0.5, 1.05);
      const vz = Math.sin(angle) * rand(0.2, 1.2) + c.vz * 0.05;
      const delay = rand(0.18, 0.32);
      for (let piece = 0; piece < 3; piece++) {
        s.x = x; s.y = water; s.z = z; s.vx = vx; s.vy = vy; s.vz = vz; s.water = water; s.delay = delay; s.glow = 1;
        s.kind = STRING;
        s.drag = 0.5;
        if (piece > 0) {
          // Near the top of its climb the jet breaks into the drops that rain back down.
          breakAt(rand(0.35, 0.8) * vy / 9.81);
          s.vx += rand(-0.8, 0.8);
          s.vz += rand(-0.8, 0.8);
          s.kind = BEAD;
        }
        s.size = piece === 0 ? dropSize(0.05, 0.12) * (0.8 + 0.4 * a) : dropSize(0.015, 0.05);
        if (piece > 0) s.drag = dropDrag(s.size);
        fall(3.5, piece === 0 ? 0 : 0.7);
      }
    }
    const cloud = Math.round((5 + 10 * a) * scale);
    for (let k = 0; k < cloud; k++) {
      s.x = c.x + rand(-2, 2);
      s.y = water + rand(1, 3.5) * (0.5 + a);
      s.z = c.z + rand(-3, 3);
      s.vx = c.vx * 0.15;
      s.vy = rand(0.5, 1.5);
      s.vz = c.vz * 0.15;
      s.delay = rand(0.2, 0.5);
      veil(rand(1, 1.8) * (0.7 + 0.5 * a), rand(2.2, 3.4), 1);
    }
    for (let k = 0; k < 2; k++) {
      s.kind = PRICK;
      s.x = c.x;
      s.y = water + 0.05;
      s.z = c.z;
      s.delay = k * 0.25;
      s.life = 1.1 + k * 0.4;
      s.size = (3.5 + 4 * a) * (1 + k * 0.7);
      s.glow = 0.7 - k * 0.3;
      spawn();
    }
    surge = Math.max(surge, a);
  };

  /** The skin of water torn off the hull as it lifts clear, and the drip from keel and foils that follows. */
  const shed = (c: Craft, dt: number, fx: number, fz: number, amount: number) => {
    const water = c.y - c.height;
    if (amount > 0) {
      const n = Math.round((110 + 150 * amount) * scale);
      for (let k = 0; k < n; k++) {
        const along = rand(HULL.keelFore, HULL.keelAft);
        const side = rand(-1, 1);
        s.x = c.x - fx * along - fz * side * HULL.beam * 0.8;
        s.y = c.y + HULL.keelY + rand(0, 0.25);
        s.z = c.z - fz * along + fx * side * HULL.beam * 0.8;
        s.vx = c.vx * rand(0.82, 0.97) - fz * side * rand(0.5, 1.8);
        s.vy = c.vy * rand(0.3, 0.7);
        s.vz = c.vz * rand(0.82, 0.97) + fx * side * rand(0.5, 1.8);
        s.water = water;
        s.delay = rand(0, 0.12);
        s.glow = 1;
        s.kind = Math.random() < 0.6 ? STRING : BEAD;
        s.size = s.kind === STRING ? dropSize(0.014, 0.035) : dropSize(0.006, 0.03);
        s.drag = dropDrag(s.size) * 1.4;
        fall(3, 0.5);
      }
    }
    if (dripLeft <= 0) return;
    const n = take('drip', 300 * scale * (dripLeft / DRIP_TIME) ** 1.5 * dripAmount, dt);
    for (let k = 0; k < n; k++) {
      const foil = foils.length > 0 && Math.random() < 0.55 ? foils[Math.floor(Math.random() * foils.length)]! : null;
      if (foil) {
        trailingEdge(foil, fx, fz);
        s.x = at.x;
        s.y = at.y;
        s.z = at.z;
      } else {
        const along = rand(HULL.keelFore * 0.6, HULL.keelAft);
        const beam = rand(-0.25, 0.25);
        s.x = c.x - fx * along - fz * beam;
        s.y = c.y + HULL.keelY + rand(-0.05, 0.05);
        s.z = c.z - fz * along + fx * beam;
      }
      s.vx = c.vx * rand(0.9, 1);
      s.vy = c.vy * 0.6 + rand(-0.8, 0);
      s.vz = c.vz * rand(0.9, 1);
      s.water = water;
      s.delay = 0;
      s.glow = 1;
      s.kind = Math.random() < 0.35 ? STRING : BEAD;
      s.size = s.kind === STRING ? dropSize(0.01, 0.026) : dropSize(0.007, 0.03);
      s.drag = dropDrag(s.size) * 1.6;
      fall(3.5, 0.7);
    }
  };

  /** A random point on the aft edge of a foil, as the air streams the water off it. */
  const trailingEdge = (foil: FoilEdges, fx: number, fz: number) => {
    const { node, box } = foil;
    const u = Math.random();
    const x = box.min.x + (box.max.x - box.min.x) * u;
    const y = box.min.y;
    node.localToWorld(at.set(x, y, box.min.z));
    const ax = at.x, ay = at.y, az = at.z;
    node.localToWorld(at.set(x, y, box.max.z));
    // Of the panel's two long edges, take whichever lies further aft just now.
    if ((ax - at.x) * -fx + (az - at.z) * -fz > 0) at.set(ax, ay, az);
  };

  const upload = () => {
    if (dirtyFrom < 0) return;
    for (const attribute of attributes) {
      const size = attribute.itemSize;
      attribute.clearUpdateRanges();
      if (born >= capacity) {
        attribute.addUpdateRange(0, capacity * size);
      } else if (dirtyTo < dirtyFrom) {
        attribute.addUpdateRange(dirtyFrom * size, (capacity - dirtyFrom) * size);
        attribute.addUpdateRange(0, (dirtyTo + 1) * size);
      } else {
        attribute.addUpdateRange(dirtyFrom * size, (dirtyTo - dirtyFrom + 1) * size);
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
      dive = Math.max(dive * Math.exp(-0.25 * dt), clamp(-craft.vy / 30, 0, 1));
      surge *= Math.exp(-3 * dt);
      bowSheets(craft, speed, dt, fx, fz, water);
      carveFan(craft, speed, dt, fx, fz, water);
      stern(craft, speed, dt, fx, fz, water);
      if (splash > 0) {
        // The sim flares a dive into a soft touchdown; the water still answers the speed the dive brought.
        const amount = Math.max(splash, dive * smoothstep(15, 45, speed));
        crown(craft, amount, ctx.game.sea.support(craft.x, craft.z, time), fx, fz);
        dive = 0;
      }
      if (launch > 0) {
        dripLeft = DRIP_TIME;
        dripAmount = 0.5 + 0.5 * launch;
      }
      if (dripLeft > 0 || launch > 0) shed(craft, dt, fx, fz, launch);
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

interface FoilEdges {
  node: Object3D;
  /** The node's own meshes, in its frame. */
  box: Box3;
}

function foilEdges(node: Object3D): FoilEdges {
  const box = new Box3();
  for (const part of [node, ...node.children]) {
    if (!(part instanceof Mesh) || (part !== node && FOILS.includes(part.name))) continue;
    part.geometry.computeBoundingBox();
    box.union(part.geometry.boundingBox!);
  }
  return { node, box };
}
