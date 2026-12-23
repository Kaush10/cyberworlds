import { BackSide, BufferAttribute, BufferGeometry, IcosahedronGeometry, Mesh, Points, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { random, smoothstep } from '../sim/math';
import type { Pulse } from '../sim/world';
import { PULSE_RANGE, PULSE_SPEED } from '../sim/world';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';
import { ADDITIVE, fxMaterial, type Grab, NOISE_GLSL, OVER, SURFACE_GLSL, surfaceUniforms } from './fx';

/** How long the wave keeps spreading after the sim stops tracking it. */
const TAIL = 0.45;
const SPARK_LIFE = 1.7;
/** Spacing of the ripples trailing inside the wavefront. */
const HARMONIC = 7.5;

const SHELL_FRAGMENT = /* glsl */ `
  varying vec3 vWorld;
  uniform vec4 uShell;
  uniform float uLife;
  uniform float uRefract;
  uniform float uTime;
  uniform sampler2D uGrab;
  ${SURFACE_GLSL}
  ${NOISE_GLSL}

  /** Path length of the ray, from 0 to tEnd, through the spherical band between radius r - w and r, over its longest possible chord. */
  float band(float b, float d2, float tEnd, float r, float w) {
    float ri = max(r - w, 0.0);
    float ho = sqrt(max(r * r - d2, 0.0));
    float hi = sqrt(max(ri * ri - d2, 0.0));
    float lo = max(0.0, min(tEnd, -b + ho) - max(0.0, -b - ho));
    float li = ri * ri > d2 ? max(0.0, min(tEnd, -b + hi) - max(0.0, -b - hi)) : 0.0;
    return (lo - li) / (2.0 * sqrt(max(r * r - ri * ri, 1e-3)));
  }

  float wave(float x, float w) { return exp(-x * x / (w * w)); }

  void main() {
    vec2 uv = screenUv();
    vec3 dir = normalize(vWorld - cameraPosition);
    float tStone = stoneDistance(uv, dir);
    float tSea = seaDistance(dir);
    float tEnd = min(tStone, tSea);
    vec3 oc = cameraPosition - uShell.xyz;
    float b = dot(oc, dir);
    float d2 = dot(oc, oc) - b * b;
    float r = uShell.w;
    float w = 0.6 + r * 0.03;
    float cw = 0.45 + r * 0.012;
    float spacing = ${HARMONIC.toFixed(1)} + r * 0.05;

    // Seen from outside, the wavefront and the ripples trailing it gather light where the view grazes them.
    float front = band(b, d2, tEnd, r, w) * (1.0 - smoothstep(r - w * 0.4, r, sqrt(d2)));
    float ripples = 0.0;
    float rippleLight = 0.0;
    for (int k = 1; k <= 3; k++) {
      float rk = r - float(k) * spacing;
      if (rk < 1.0) break;
      float g = band(b, d2, tEnd, rk, w * 0.7) * (1.0 - smoothstep(rk - w * 0.3, rk, sqrt(d2)));
      ripples += g * pow(0.5, float(k));
      rippleLight += pow(g, 2.5) * pow(0.4, float(k));
    }

    // Where the ray leaves through the wavefront, the glass carries slow ripples that wobble the world behind.
    float h = sqrt(max(r * r - d2, 0.0));
    float tHit = -b - h > 0.0 ? -b - h : -b + h;
    float through = step(d2, r * r) * step(0.0, tHit) * step(tHit, tEnd);
    vec3 normal = (cameraPosition + dir * tHit - uShell.xyz) / max(r, 1e-3);
    vec2 sphere = vec2(atan(normal.z, normal.x) * 3.0, normal.y * 4.0);
    float swell = vnoise(sphere * 2.0 + vec2(uTime * 0.7, -uTime * 0.4)) - 0.5;

    // Where it sweeps over stone, a band of light rides across the surface. The sea draws its own.
    vec3 hitStone = cameraPosition + dir * tStone;
    float onStone = step(tStone, tSea) * step(tStone, 5000.0);
    float fromCentre = length(hitStone - uShell.xyz);
    float contact = wave(fromCentre - r, cw);
    for (int k = 1; k <= 3; k++) contact += wave(fromCentre - r + float(k) * spacing, cw * 0.8) * pow(0.35, float(k));
    contact *= onStone;

    float lens = front + ripples + through * swell * 0.5 + contact * 0.4;
    vec3 closest = cameraPosition + dir * max(-b, 0.0) - uShell.xyz;
    vec3 outward = through > 0.5 ? normal : normalize(closest + 1e-4);
    vec2 shift = (viewMatrix * vec4(outward, 0.0)).xy * lens * 0.03 * uLife * uRefract;
    vec3 seen = vec3(texture(uGrab, uv + shift * 1.06).r, texture(uGrab, uv + shift).g, texture(uGrab, uv + shift * 0.94).b);

    // A thin film: gold drifting toward pale verdigris and rose as the angle grazes.
    vec3 gold = vec3(1.0, 0.74, 0.42);
    vec3 film = 0.5 + 0.5 * cos(6.2831 * (front * 0.8 + swell * 0.6 + vec3(0.0, 0.13, 0.29)));
    vec3 sheen = mix(gold, film * 1.4, 0.4);
    vec3 light = sheen * gold * (1.4 * pow(front, 3.0) + 0.8 * rippleLight) + gold * contact * 1.4 + sheen * through * 0.006 * max(swell, 0.0);
    float cover = uRefract * step(0.002, lens + through);
    gl_FragColor = vec4(seen * cover + light * uLife, cover);
  }`;

const SPARK_VERTEX = /* glsl */ `
  attribute vec4 aSeed;
  attribute float aPool;
  uniform vec3 uOrigin[2];
  uniform vec2 uAge;
  uniform float uPixel;
  uniform float uTime;
  varying float vGlow;
  void main() {
    float age = aPool < 0.5 ? uAge.x : uAge.y;
    float life = ${SPARK_LIFE.toFixed(2)} * (0.55 + 0.45 * aSeed.w);
    float u = age / life;
    if (u <= 0.0 || u >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
    vec3 origin = aPool < 0.5 ? uOrigin[0] : uOrigin[1];
    // Lifted from the hull: a quick outward breath that slows, then a slow rise with a curl.
    vec3 burst = normalize(vec3(aSeed.x, 0.0, aSeed.z) + 1e-3) * (3.0 + 9.0 * aSeed.w);
    float spread = (1.0 - exp(-3.0 * age)) / 3.0;
    float swirl = aSeed.y * 6.2831 + age * (1.5 + aSeed.w);
    vec3 p = origin + vec3(0.0, 1.6, 0.0) + burst * spread
      + vec3(cos(swirl), 0.0, sin(swirl)) * 0.6 * age
      + vec3(0.0, (2.5 + 3.5 * aSeed.y) * age + 0.8 * age * age, 0.0);
    vec4 view = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    float twinkle = 0.55 + 0.45 * sin(uTime * (9.0 + 7.0 * aSeed.y) + aSeed.x * 40.0);
    vGlow = pow(1.0 - u, 1.6) * smoothstep(0.0, 0.06, u) * twinkle;
    gl_PointSize = clamp(uPixel * 0.16 / -view.z, 1.5, 7.0);
  }`;

const SPARK_FRAGMENT = /* glsl */ `
  varying float vGlow;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float d = dot(q, q);
    if (d > 1.0) discard;
    gl_FragColor = vec4(vec3(1.0, 0.8, 0.5) * vGlow * (exp(-d * 5.0) * 3.2 + 0.25), 1.0);
  }`;

/** The Resonance Pulse: a sphere of bending light leaving the craft, and fine sparks rising from where it began. */
export function createPulse(ctx: RenderContext, grab: Grab): Piece {
  const { shared, profile } = ctx;
  const refract = profile.name !== 'low';
  const centre = new Vector3();
  const shellMaterial = new ShaderMaterial({
    ...fxMaterial(OVER),
    side: BackSide,
    uniforms: {
      ...surfaceUniforms(shared),
      uShell: { value: new Vector4() },
      uLife: { value: 0 },
      uRefract: { value: refract ? 1 : 0 },
      uTime: shared.uTime,
      uGrab: grab.uniform,
    },
    vertexShader: 'varying vec3 vWorld; void main() { vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }',
    fragmentShader: SHELL_FRAGMENT,
  });
  const sphere = onLayer(new Mesh(new IcosahedronGeometry(1, 3), shellMaterial), LAYER.fx);
  sphere.frustumCulled = false;
  sphere.renderOrder = 20;
  sphere.visible = false;
  if (refract) sphere.onBeforeRender = (renderer) => grab.take(renderer);
  ctx.scene.add(sphere);

  const count = Math.max(24, Math.round(90 * profile.density));
  const seeds = new Float32Array(count * 2 * 4);
  const pools = new Float32Array(count * 2);
  const rand = random(7);
  for (let i = 0; i < count * 2; i++) {
    const a = rand() * Math.PI * 2;
    seeds.set([Math.cos(a), rand(), Math.sin(a), rand()], i * 4);
    pools[i] = i < count ? 0 : 1;
  }
  const sparkGeometry = new BufferGeometry();
  sparkGeometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 2 * 3), 3));
  sparkGeometry.setAttribute('aSeed', new BufferAttribute(seeds, 4));
  sparkGeometry.setAttribute('aPool', new BufferAttribute(pools, 1));
  const origins = [new Vector3(), new Vector3()];
  const age = new Vector2(1e3, 1e3);
  const sparkMaterial = new ShaderMaterial({
    ...fxMaterial(ADDITIVE),
    depthTest: true,
    uniforms: { uOrigin: { value: origins }, uAge: { value: age }, uPixel: { value: 1 }, uTime: shared.uTime },
    vertexShader: SPARK_VERTEX,
    fragmentShader: SPARK_FRAGMENT,
  });
  const sparks = onLayer(new Points(sparkGeometry, sparkMaterial), LAYER.fx);
  sparks.frustumCulled = false;
  sparks.visible = false;
  ctx.scene.add(sparks);

  let tracked: Pulse | null = null;
  let radius = 0;
  let tail = TAIL;
  let pool = 1;

  return {
    update({ dt }) {
      const pulse = ctx.game.world.pulse;
      if (pulse && pulse !== tracked) {
        tracked = pulse;
        pool = 1 - pool;
        origins[pool]!.set(pulse.x, pulse.y, pulse.z);
        age.setComponent(pool, 0);
        centre.set(pulse.x, pulse.y, pulse.z);
      }
      age.x += dt;
      age.y += dt;
      if (pulse && pulse === tracked) {
        radius = pulse.reach * (1 - Math.exp(-pulse.reach / 18));
        tail = 0;
      } else if (tail < TAIL) {
        tail += dt;
        radius += PULSE_SPEED * 0.55 * dt;
      }
      const fade = pulse === tracked && pulse ? 1 - 0.55 * smoothstep(0.6, 1, radius / PULSE_RANGE) : 0.45 * (1 - tail / TAIL) ** 2;
      const life = fade * smoothstep(0, 16, radius);
      sphere.visible = life > 0.003;
      const u = shellMaterial.uniforms;
      u.uLife!.value = life;
      (u.uShell!.value as Vector4).set(centre.x, centre.y, centre.z, radius);
      sphere.position.copy(centre);
      sphere.scale.setScalar(radius + 2);

      sparks.visible = Math.min(age.x, age.y) < SPARK_LIFE;
      sparkMaterial.uniforms.uPixel!.value = shared.uResolution.value.y * ctx.camera.projectionMatrix.elements[5]! * 0.5;
    },
    dispose() {
      sphere.removeFromParent();
      sparks.removeFromParent();
      shellMaterial.dispose();
      sphere.geometry.dispose();
      sparkMaterial.dispose();
      sparkGeometry.dispose();
    },
  };
}
