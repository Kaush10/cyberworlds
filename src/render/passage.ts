import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three';
import { smoothstep } from '../sim/math';
import { airUniforms } from './atmosphere';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';
import { fxMaterial, NOISE_GLSL, OVER } from './fx';
import { type GateFrame, toGate } from './portal';
import type { WakeClock } from './waking';

/** What each instance of the passage's one draw is: drops that bead and fall from the rim, and what the crossing throws. */
const KIND = { rimDrop: 0, burstDrop: 1, petal: 2, leaf: 3 } as const;
/** Counts at density 1. */
const COUNTS: readonly (readonly [number, number])[] = [
  [KIND.rimDrop, 40],
  [KIND.burstDrop, 280],
  [KIND.petal, 460],
  [KIND.leaf, 140],
];
/** Seconds the last petal from the other side lingers in the air. */
const LINGER = 42;

const FLOOD_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uFrom;
  uniform float uAspect;
  uniform float uFlood;
  uniform float uLift;
  uniform float uStreaks;
  uniform float uSince;
  ${NOISE_GLSL}
  void main() {
    vec2 off = (vUv - uFrom) * vec2(uAspect, 1.0);
    float r = length(off);
    float reach = 0.2 + 0.55 * uFlood;
    float core = exp(-r * r / (reach * reach));
    // Light of the other morning streaming past, outward from the gate: never one flat white.
    float angle = atan(off.y, off.x);
    float streak = smoothstep(0.62, 1.0, vnoise(vec2(angle * 40.0, r * 1.5 - uSince * 2.5))) * smoothstep(0.04, 0.3, r) * uStreaks;
    vec3 heart = vec3(1.0, 0.9, 0.72);
    vec3 colour = mix(vec3(1.0, 0.5, 0.14), heart * 2.2, core) + heart * 0.9 * streak;
    // Partly light added on top, partly the frame replaced: the world stays there, drowned in gold.
    float a = clamp(uFlood * (0.15 + 0.5 * core + 0.1 * streak), 0.0, 0.7);
    gl_FragColor = vec4(colour * (a + 0.35 * uFlood) + vec3(1.0, 0.86, 0.62) * uLift, a);
  }`;

const MOTE_VERTEX = /* glsl */ `
  attribute vec4 aSeed;
  uniform vec3 uCentre;
  uniform vec3 uNormal;
  uniform vec3 uAcross;
  uniform float uRadius;
  uniform float uTime;
  uniform float uOpen;
  uniform float uSince;
  uniform float uSide;
  uniform float uCalm;
  uniform float uFlood;
  uniform vec2 uImpact;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uHorizon;
  varying vec2 vUv;
  varying vec3 vColour;
  varying float vAlpha;
  varying float vKind;

  vec3 onGate(vec2 local, float along) { return uCentre + uAcross * local.x + vec3(0.0, local.y, 0.0) + uNormal * along; }

  void main() {
    float kind = aSeed.x;
    vec3 h = aSeed.yzw;
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 world;
    vec3 ax = right;
    vec3 ay = up;
    float alpha = 0.0;
    vec3 colour = vec3(0.0);
    vec3 toEye;

    if (kind < 1.5) {
      vec3 velocity;
      if (kind < 0.5) {
        // A drop beads on the rim, swells, lets go and falls away from the face.
        float period = 4.0 + 4.0 * h.x;
        float u = fract(uTime / period + h.y);
        float a = mix(-0.95, 0.55, fract(h.z * 7.3));
        float theta = h.z < 0.5 ? 3.14159 - a : a;
        vec2 rim = vec2(cos(theta), sin(theta)) * uRadius * 0.995;
        float fall = max(u - 0.55, 0.0) * period;
        float side = fract(h.x * 13.1) > 0.5 ? 1.0 : -1.0;
        world = onGate(rim, side * (0.3 + 0.8 * fall)) - vec3(0.0, 4.9 * fall * fall, 0.0);
        velocity = uNormal * side * 0.8 - vec3(0.0, 9.8 * fall, 0.0);
        alpha = uOpen * smoothstep(0.0, 0.2, u) * (1.0 - smoothstep(1.1, 1.7, fall)) * step(0.4, world.y);
        alpha *= 1.0 - smoothstep(120.0, 260.0, distance(world, cameraPosition));
        ax *= 0.06 + 0.06 * smoothstep(0.0, 0.55, u);
      } else {
        // Torn from the edge of the burst as it races outward, flung off and falling.
        float emitted = h.x * 0.35;
        float t = uSince - emitted;
        float a = h.y * 6.2831;
        vec2 out2 = vec2(cos(a), sin(a));
        vec2 at = uImpact + out2 * uRadius * 1.5 * (1.0 - exp(-emitted * 4.5));
        float side = fract(h.z * 9.7) > 0.25 ? uSide : -uSide;
        vec3 v0 = (uAcross * out2.x + vec3(0.0, out2.y, 0.0)) * (5.0 + 12.0 * h.z) + uNormal * side * (2.0 + 9.0 * fract(h.x * 5.1)) + vec3(0.0, 1.0 + 4.0 * fract(h.y * 3.3), 0.0);
        v0 *= uCalm;
        world = onGate(at, 0.0) + v0 * t - vec3(0.0, 4.9 * t * t, 0.0);
        velocity = v0 - vec3(0.0, 9.8 * t, 0.0);
        alpha = step(0.0, t) * step(length(at), uRadius) * (1.0 - smoothstep(1.0, 2.2, t)) * step(0.3, world.y);
        // So close they would only smear across the lens.
        alpha *= smoothstep(2.0, 6.0, distance(world, cameraPosition));
        ax *= 0.05 + 0.04 * h.z;
      }
      // Stretched along its motion across the screen, like a drop caught by a slow shutter.
      toEye = normalize(cameraPosition - world);
      vec3 along = velocity - toEye * dot(velocity, toEye);
      float speed = length(along);
      ay = speed > 1e-3 ? along / speed : up;
      ax = normalize(cross(ay, toEye)) * length(ax);
      ay *= length(ax) * 1.6 + speed * 0.012;
      colour = vec3(1.5, 1.4, 1.2) + vec3(1.8, 1.4, 0.8) * uFlood;
    } else {
      // From the other side: petals and leaves on its air, thrown out by the burst, then drifting on our breeze.
      float t = uSince;
      float life = LINGER_MIN + (${LINGER.toFixed(1)} - LINGER_MIN) * h.x;
      float a = h.z * 6.2831;
      vec2 out2 = vec2(cos(a), sin(a));
      vec2 start = uImpact + out2 * h.y * h.y * uRadius * 0.35;
      float along0 = mix(-2.0, 70.0, fract(h.x * 7.13));
      vec3 v0 = (uAcross * out2.x + vec3(0.0, out2.y, 0.0)) * (2.0 + 7.0 * fract(h.y * 3.7)) + uNormal * uSide * (1.0 + 8.0 * fract(h.z * 5.3)) + vec3(0.0, 1.5 + 2.0 * fract(h.x * 9.1), 0.0);
      v0 *= uCalm;
      float drag = 0.8;
      world = onGate(start, uSide * along0) + v0 * (1.0 - exp(-drag * t)) / drag;
      world += vec3(0.7, 0.0, 0.35) * t * uCalm;
      world.y -= (0.45 + 0.5 * fract(h.y * 11.0)) * max(t - 0.8, 0.0);
      float f = 1.2 + h.x;
      world += uAcross * sin(t * f + h.y * 6.0) * 0.5 + uNormal * cos(t * f * 0.8 + h.x * 6.0) * 0.4;
      float afloat = step(world.y, 0.12);
      world.y = max(world.y, 0.12);
      // Tumbling as they fall; lying flat once they settle on the water.
      float a1 = t * (1.5 + 2.0 * h.x) * uCalm + h.y * 6.0;
      float a2 = t * (1.1 + 1.5 * h.z) * uCalm + h.x * 6.0;
      vec3 e1 = vec3(cos(a1), sin(a1) * cos(a2), sin(a1) * sin(a2));
      vec3 e2 = normalize(cross(e1, normalize(vec3(sin(a2), 0.4, cos(a2)))));
      float spin = h.y * 6.2831;
      e1 = mix(e1, vec3(cos(spin), 0.0, sin(spin)), afloat);
      e2 = mix(e2, vec3(-sin(spin), 0.0, cos(spin)), afloat);
      float size = kind < 2.5 ? 0.25 + 0.15 * h.z : 0.35 + 0.2 * h.z;
      ax = e1 * size;
      ay = e2 * size * (kind < 2.5 ? 1.0 : 1.7);
      toEye = normalize(cameraPosition - world);
      alpha = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(life - 6.0, life, t)) * step(0.0, t);
      // Too close to the lens they would only blur: let them pass.
      alpha *= smoothstep(0.4, 1.4, distance(world, cameraPosition));
      vec3 normal = normalize(cross(e1, e2));
      vec3 albedo = kind < 2.5
        ? mix(vec3(1.0, 0.84, 0.8), mix(vec3(1.0, 0.86, 0.56), vec3(1.0, 0.74, 0.6), h.y), fract(h.z * 3.1))
        : mix(vec3(0.16, 0.36, 0.13), vec3(0.42, 0.5, 0.2), fract(h.y * 5.7));
      float lit = abs(dot(normal, uSunDir));
      float through = max(dot(-toEye, uSunDir), 0.0);
      colour = albedo * (uSunColor * (0.15 + 0.3 * lit + 0.35 * through * through) + uHorizon * 0.35 + vec3(1.6, 1.3, 0.9) * uFlood);
    }
    vUv = position.xy + 0.5;
    vColour = colour;
    vAlpha = alpha;
    vKind = kind;
    vec3 corner = world + (ax * position.x + ay * position.y) * step(0.001, alpha);
    gl_Position = projectionMatrix * viewMatrix * vec4(corner, 1.0);
  }`;

const MOTE_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColour;
  varying float vAlpha;
  varying float vKind;
  void main() {
    vec2 q = vUv * 2.0 - 1.0;
    float a;
    if (vKind < 1.5) {
      // A bead of water: a bright core and a soft rim.
      float d = length(q);
      a = 1.0 - smoothstep(0.35, 1.0, d);
      gl_FragColor = vec4(vColour * (0.5 + 1.5 * exp(-d * d * 5.0)) * a * vAlpha, a * vAlpha * 0.85);
      return;
    }
    if (vKind < 2.5) {
      // A petal: rounded, narrowing to its base, a small notch at its tip.
      float d = length(vec2(q.x * (1.25 - 0.35 * q.y), q.y)) - 0.92 + 0.25 * (1.0 - smoothstep(0.0, 0.25, abs(q.x))) * step(0.6, q.y);
      a = 1.0 - smoothstep(-0.08, 0.08, d);
    } else {
      // A leaf: pointed at both ends, with a paler midrib.
      float w = 0.48 * (1.0 - q.y * q.y);
      a = 1.0 - smoothstep(-0.06, 0.06, abs(q.x) - w);
    }
    float rib = vKind > 2.5 ? 1.0 + 0.4 * (1.0 - smoothstep(0.0, 0.06, abs(q.x))) : 1.0 - 0.15 * length(q);
    gl_FragColor = vec4(vColour * rib * a * vAlpha, a * vAlpha);
  }`;

/** How much the crossing's light fills the frame, `t` seconds after: a quick swell, a held breath, a long fade. */
const flood = (t: number, calm: boolean) =>
  t < 0 ? 0 : calm ? 0.45 * smoothstep(0, 0.8, t) * (1 - smoothstep(1.2, 3.6, t)) : t < 0.15 ? smoothstep(0, 0.15, t) : Math.exp(-(t - 0.15) * 2.2) * (1 - smoothstep(1.4, 2.1, t));
/** The warmth the realm keeps for a while after. */
const afterglow = (t: number) => (t < 0 ? 0 : 0.04 * smoothstep(0.3, 1.2, t) * (1 - smoothstep(2, 10, t)));

/**
 * The instant of flying through the Meridian Gate, and what stays after it: the light of the other side floods
 * the frame and drains away, the burst throws droplets, and petals and leaves from the other morning stream past
 * and linger on the air. Drops bead on the open rim and fall. Honours reduced motion with a gentler flood.
 */
export function createPassage(ctx: RenderContext, clock: WakeClock, gate: GateFrame): Piece {
  const { shared, profile, game, camera } = ctx;
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const impact = new Vector2();
  const since = { value: -1 };
  const side = { value: -1 };
  const floodLevel = { value: 0 };
  const open = { value: 0 };

  const floodMaterial = new ShaderMaterial({
    ...fxMaterial(OVER),
    uniforms: {
      uFrom: { value: new Vector2(0.5, 0.5) },
      uAspect: { value: 1 },
      uFlood: floodLevel,
      uLift: { value: 0 },
      uStreaks: { value: calm ? 0 : 1 },
      uSince: since,
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: FLOOD_FRAGMENT,
  });
  const veil = onLayer(new Mesh(new PlaneGeometry(2, 2), floodMaterial), LAYER.fx);
  veil.frustumCulled = false;
  veil.renderOrder = 100;
  ctx.scene.add(veil);

  const seeds: number[] = [];
  let n = 0;
  for (const [kind, count] of COUNTS) {
    for (let i = 0, total = Math.max(1, Math.round(count * profile.density)); i < total; i++) {
      const r = (k: number) => {
        const x = Math.sin(++n * 12.9898 + k * 78.233) * 43758.5453;
        return x - Math.floor(x);
      };
      seeds.push(kind, r(1), r(2), r(3));
    }
  }
  const quad = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(quad.index);
  geometry.setAttribute('position', quad.getAttribute('position'));
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(seeds), 4));
  geometry.instanceCount = seeds.length / 4;
  const motesMaterial = new ShaderMaterial({
    ...fxMaterial(OVER),
    // Particles are small: the opaque depth and the membrane's own hide them where they should be hidden.
    depthTest: true,
    defines: { LINGER_MIN: (LINGER * 0.45).toFixed(1) },
    uniforms: {
      ...airUniforms(shared),
      uCentre: { value: gate.centre },
      uNormal: { value: gate.normal },
      uAcross: { value: gate.across },
      uRadius: { value: gate.radius },
      uTime: shared.uTime,
      uOpen: open,
      uSince: since,
      uSide: side,
      uCalm: { value: calm ? 0.45 : 1 },
      uFlood: floodLevel,
      uImpact: { value: impact },
    },
    vertexShader: MOTE_VERTEX,
    fragmentShader: MOTE_FRAGMENT,
  });
  const motes = onLayer(new Mesh(geometry, motesMaterial), LAYER.fx);
  motes.frustumCulled = false;
  motes.renderOrder = 101;
  ctx.scene.add(motes);

  const eye = new Vector3();
  const projected = new Vector3();
  return {
    update() {
      const { world } = game;
      open.value = world.gate === 'open' || world.gate === 'crossed' ? 1 : 0;
      since.value = clock.crossed;
      motes.visible = profile.name !== 'low' && (open.value > 0 || since.value >= 0);

      // Near the open film its light reaches the lens before the crossing does.
      toGate(gate, camera.position.x, camera.position.y, camera.position.z, eye);
      const facing = Math.hypot(eye.x, eye.y) < gate.radius ? 1 : 0;
      const close = 1 - smoothstep(3, 35, Math.abs(eye.z));
      floodLevel.value = Math.max(flood(clock.crossed, calm), 0.3 * close * close * facing * open.value);
      const lift = afterglow(clock.crossed);
      veil.visible = floodLevel.value > 0.002 || lift > 0.002;
      if (!veil.visible) return;
      projected.copy(gate.centre).project(camera);
      const ahead = projected.z < 1 && Math.abs(projected.x) < 1.5 && Math.abs(projected.y) < 1.5;
      const u = floodMaterial.uniforms;
      (u.uFrom!.value as Vector2).set(ahead ? projected.x * 0.5 + 0.5 : 0.5, ahead ? projected.y * 0.5 + 0.5 : 0.5);
      u.uAspect!.value = camera.aspect;
      u.uLift!.value = lift;
    },
    event(e) {
      if (e.kind !== 'gate-cross') return;
      const { craft } = game;
      toGate(gate, craft.x, craft.y, craft.z, eye);
      impact.set(eye.x, eye.y);
      side.value = craft.vx * gate.normal.x + craft.vz * gate.normal.z < 0 ? -1 : 1;
    },
    dispose() {
      for (const mesh of [veil, motes]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        (mesh.material as ShaderMaterial).dispose();
      }
    },
  };
}
