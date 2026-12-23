import {
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
} from 'three';
import { PULSE_RANGE } from '../sim/world';
import type { Piece, RenderContext, RenderFrame } from './contract';
import type { GameEvent } from '../sim/game';

/** Texels per side, and metres they cover. */
const SIZE = 512;
const SPAN = 170;
const TEXEL = SPAN / SIZE;
const STEP = 1 / 240;
const MAX_STEPS = 10;
/** Ripple speed in m/s. With a skiff at cruise this opens the wake to about twenty degrees. */
const WAVE_SPEED = 16;
/** At speed the patch slides back along the track, so the wake behind gets most of it. */
const TRAIL = 0.3 * SPAN;
const COURANT = ((WAVE_SPEED * STEP) / TEXEL) ** 2;
/** Height lost per step: ripples fade over about five seconds. */
const DAMPING = Math.exp(Math.log(0.12) / (5 / STEP));
const FOAM_LIFE = 4.2;

export interface Wake extends Piece {
  /** Slope x, slope z, height in metres, foam 0..1. Sample at (xz - origin.xy) / origin.z + 0.5. */
  readonly texture: Texture;
  /** World x and z of the texture's centre, and the metres it covers. */
  readonly origin: Vector3;
}

const STEP_FRAGMENT = /* glsl */ `
uniform sampler2D uState;
uniform ivec2 uShift;
/** Hull segment this step, in texels: from, to. */
uniform vec4 uHull;
/** Hull radius in texels, push down, foam deposit, unused. */
uniform vec4 uHullShape;
/** Splash at the hull: strength. Pulse ring: centre in texels, radius in texels, strength. */
uniform float uSplash;
uniform vec4 uRing;
uniform float uCourant;
uniform float uDamping;
uniform float uFoamDecay;

vec4 state(ivec2 p) {
  p += uShift;
  if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, ivec2(${SIZE})))) return vec4(0.0);
  return texelFetch(uState, p, 0);
}

float segmentDistance(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  float t = clamp(dot(p - a, e) / max(dot(e, e), 1e-4), 0.0, 1.0);
  return length(p - a - e * t);
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 s = state(p);
  vec4 n = state(p + ivec2(0, 1));
  vec4 so = state(p - ivec2(0, 1));
  vec4 e = state(p + ivec2(1, 0));
  vec4 w = state(p - ivec2(1, 0));
  float lap = n.r + so.r + e.r + w.r - 4.0 * s.r;
  // Sponge near the borders so nothing bounces back off the edge of the simulated patch.
  vec2 edge = min(vec2(p), vec2(${SIZE - 1}) - vec2(p));
  float sponge = smoothstep(0.0, 28.0, min(edge.x, edge.y));
  float h = (2.0 * s.r - s.g + uCourant * lap) * mix(0.96, uDamping, sponge);

  vec2 here = vec2(p) + 0.5;
  float hull = segmentDistance(here, uHull.xy, uHull.zw);
  float under = exp(-pow(hull / uHullShape.x, 2.0));
  h -= under * uHullShape.y;
  h -= exp(-pow(hull / (uHullShape.x * 2.2), 2.0)) * uSplash;
  float ring = uRing.w > 0.0 ? exp(-pow((length(here - uRing.xy) - uRing.z) / 2.5, 2.0)) * uRing.w : 0.0;
  h += ring;

  float spread = (n.b + so.b + e.b + w.b) * 0.25;
  float steep = length(vec2(e.r - w.r, n.r - so.r)) / ${(2 * TEXEL).toFixed(5)};
  float churn = smoothstep(0.08, 0.35, steep) * 0.02;
  float foam = mix(s.b, spread, 0.04) * uFoamDecay + under * uHullShape.z + churn + uSplash * 2.0 * exp(-pow(hull / (uHullShape.x * 3.0), 2.0));
  gl_FragColor = vec4(h, s.r, min(foam, 1.5), 0.0);
}
`;

const RESOLVE_FRAGMENT = /* glsl */ `
uniform sampler2D uState;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 hi = ivec2(${SIZE - 1});
  float e = texelFetch(uState, min(p + ivec2(1, 0), hi), 0).r;
  float w = texelFetch(uState, max(p - ivec2(1, 0), ivec2(0)), 0).r;
  float n = texelFetch(uState, min(p + ivec2(0, 1), hi), 0).r;
  float s = texelFetch(uState, max(p - ivec2(0, 1), ivec2(0)), 0).r;
  vec4 c = texelFetch(uState, p, 0);
  vec2 edge = min(vec2(p), vec2(hi - p));
  float fade = smoothstep(0.0, 40.0, min(edge.x, edge.y));
  gl_FragColor = vec4(vec2(e - w, n - s) / ${(2 * TEXEL).toFixed(5)}, c.r, min(c.b, 1.0)) * fade;
}
`;

const VERTEX = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';

/**
 * A ripple tank that travels with the craft. It scrolls in whole texels so the water never smears,
 * runs on a fixed step, and is stirred by the hull, by splashes and by the resonance pulse.
 */
export function createWake(ctx: RenderContext): Wake {
  const { renderer, shared } = ctx;
  const target = () =>
    new WebGLRenderTarget(SIZE, SIZE, { type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
  let read = target();
  let write = target();
  const output = new WebGLRenderTarget(SIZE, SIZE, {
    type: HalfFloatType,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
  });

  const step = new ShaderMaterial({
    uniforms: {
      uState: { value: read.texture },
      uShift: { value: new Vector2() },
      uHull: { value: new Vector4() },
      uHullShape: { value: new Vector4() },
      uSplash: { value: 0 },
      uRing: { value: new Vector4() },
      uCourant: { value: COURANT },
      uDamping: { value: DAMPING },
      uFoamDecay: { value: Math.exp(-STEP / FOAM_LIFE) },
    },
    vertexShader: VERTEX,
    fragmentShader: STEP_FRAGMENT,
  });
  const resolve = new ShaderMaterial({ uniforms: { uState: { value: read.texture } }, vertexShader: VERTEX, fragmentShader: RESOLVE_FRAGMENT });
  const quad = new Mesh(new PlaneGeometry(2, 2), step);
  quad.frustumCulled = false;
  const scene = new Scene().add(quad);
  const camera = new OrthographicCamera();

  /** Integer texel of the patch centre. */
  const cell = new Vector2(Math.round(shared.uCraftPos.value.x / TEXEL), Math.round(shared.uCraftPos.value.z / TEXEL));
  const origin = new Vector3(cell.x * TEXEL, cell.y * TEXEL, SPAN);
  const last = new Vector2(shared.uCraftPos.value.x, shared.uCraftPos.value.z);
  const ring = { x: 0, z: 0, from: -1 };
  const back = new Vector2();
  let owed = 0;
  let splash = 0;

  const toTexel = (x: number, z: number, out: Vector4, offset: 0 | 2) => {
    const u = (x - origin.x) / TEXEL + SIZE / 2;
    const v = (z - origin.y) / TEXEL + SIZE / 2;
    if (offset === 0) out.set(u, v, out.z, out.w);
    else out.set(out.x, out.y, u, v);
  };

  const run = (frame: RenderFrame) => {
    const { craft } = frame;
    // A jump (a respawn, a staged shot) is not a wake.
    if (Math.hypot(craft.x - last.x, craft.z - last.y) > 30) last.set(craft.x, craft.z);
    const steps = Math.min(Math.floor((owed += frame.dt) / STEP), MAX_STEPS);
    owed = Math.min(owed - steps * STEP, STEP);
    const u = step.uniforms;
    const speed = Math.hypot(craft.vx, craft.vz);
    const skim = shared.uSkim.value;
    const pulse = shared.uPulse.value;
    const startX = last.x;
    const startZ = last.y;
    const lead = (TRAIL * Math.min(speed / 30, 1)) / Math.max(speed, 1e-3);
    back.set(craft.vx * lead, craft.vz * lead);
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const ax = startX + (craft.x - startX) * t0;
      const az = startZ + (craft.z - startZ) * t0;
      const bx = startX + (craft.x - startX) * t1;
      const bz = startZ + (craft.z - startZ) * t1;
      const nx = Math.round((bx - back.x) / TEXEL);
      const nz = Math.round((bz - back.y) / TEXEL);
      u.uShift!.value.set(nx - cell.x, nz - cell.y);
      cell.set(nx, nz);
      origin.set(nx * TEXEL, nz * TEXEL, SPAN);
      toTexel(ax, az, u.uHull!.value, 0);
      toTexel(bx, bz, u.uHull!.value, 2);
      const drive = skim * Math.min(speed / 30, 1.4);
      u.uHullShape!.value.set(2 / TEXEL, 0.006 * drive, 0.018 * Math.min(speed / 20, 1) * skim, 0);
      u.uSplash!.value = i === 0 ? splash : 0;
      if (pulse.w >= 0) {
        if (ring.from < 0) {
          ring.x = pulse.x;
          ring.z = pulse.z;
        }
        const reach = ring.from < 0 ? 0 : ring.from + (pulse.w - ring.from) * t1;
        u.uRing!.value.set((ring.x - origin.x) / TEXEL + SIZE / 2, (ring.z - origin.y) / TEXEL + SIZE / 2, reach / TEXEL, 0.05 * (1 - reach / PULSE_RANGE));
      } else u.uRing!.value.w = 0;
      u.uState!.value = read.texture;
      renderer.setRenderTarget(write);
      renderer.render(scene, camera);
      const done = write;
      write = read;
      read = done;
    }
    if (steps > 0) splash = 0;
    ring.from = pulse.w >= 0 ? pulse.w : -1;
    last.set(craft.x, craft.z);
  };

  return {
    texture: output.texture,
    origin,
    update(frame) {
      const previous = renderer.getRenderTarget();
      quad.material = step;
      run(frame);
      quad.material = resolve;
      resolve.uniforms.uState!.value = read.texture;
      renderer.setRenderTarget(output);
      renderer.render(scene, camera);
      renderer.setRenderTarget(previous);
    },
    event(event: GameEvent) {
      if (event.kind === 'splash') splash = 0.05 + 0.25 * event.amount;
    },
    dispose() {
      read.dispose();
      write.dispose();
      output.dispose();
      step.dispose();
      resolve.dispose();
      quad.geometry.dispose();
    },
  };
}
