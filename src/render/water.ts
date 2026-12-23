import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Plane,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
} from 'three';
import type { Stream } from '../sim/flow';
import { hash2, random } from '../sim/math';
import { AIR_GLSL, airUniforms, DEPTH_GLSL } from './atmosphere';
import { CLOUDS_GLSL, cloudUniforms } from './clouds';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';
import { createWake, type Wake } from './wake';
import { NOISE_GLSL, RIPPLE_FRAGMENT, SEA_MAPS_GLSL, STREAMS_GLSL, WAVES_GLSL } from './water-glsl';
import { bakeSeaMaps, setWavePhases, waveUniforms } from './waves';

export interface Water extends Piece {
  /** Draws the mirrored scene. Called by the stage after the opaque pass, with only the opaque layer visible. */
  reflect(camera: PerspectiveCamera): void;
  /** The craft's ripple tank, for anything else that wants to ride or light the wake. */
  readonly wake: Wake;
}

/** Furthest ring of the sea mesh, inside the camera's far plane. */
const REACH = 8600;
const RIPPLE_SIZE = 256;
const RIPPLE_WAVES = 24;
/** The fine ripple tile is animated as if it were this many metres across. */
const RIPPLE_METRES = 4;
/** Ripple tiles in metres, each turned so their repeats never line up. */
const RIPPLE_LAYERS = [
  { size: 11.3, turn: 0, gain: 0.55 },
  { size: 3.7, turn: 1.1, gain: 0.5 },
  { size: 1.23, turn: 2.3, gain: 0.4 },
];

/** Rings that grow geometrically, so cells stay square: dense under the camera, sparse at the horizon. */
function radialMesh(segments: number): BufferGeometry {
  const grow = 1 + (2 * Math.PI) / segments;
  const radii: number[] = [];
  for (let r = 0.35; r < REACH; r *= grow) radii.push(r);
  radii.push(REACH);
  const positions = new Float32Array((1 + radii.length * segments) * 3);
  radii.forEach((r, i) => {
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * Math.PI * 2;
      positions.set([r * Math.cos(a), 0, r * Math.sin(a)], (1 + i * segments + j) * 3);
    }
  });
  const index: number[] = [];
  const at = (ring: number, j: number) => 1 + ring * segments + (j % segments);
  for (let j = 0; j < segments; j++) index.push(0, at(0, j + 1), at(0, j));
  for (let i = 0; i + 1 < radii.length; i++) {
    for (let j = 0; j < segments; j++) {
      index.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
}

/** A periodic spectrum of short wind waves, leaning with the swell. */
function rippleSpectrum(heading: number) {
  const rand = random(11);
  const waves: Vector4[] = [];
  const omega: number[] = [];
  let variance = 0;
  while (waves.length < RIPPLE_WAVES) {
    const n = 2 + (waves.length / (RIPPLE_WAVES - 1)) ** 1.3 * 21;
    const angle = heading + (rand() - 0.5) * 2.4 + (rand() < 0.2 ? Math.PI : 0);
    const m = Math.round(n * Math.cos(angle));
    const l = Math.round(n * Math.sin(angle));
    if (m === 0 && l === 0) continue;
    const k = Math.PI * 2 * Math.hypot(m, l);
    const amplitude = (0.034 / k) * (0.7 + 0.6 * rand());
    waves.push(new Vector4(m, l, amplitude, 0));
    omega.push(Math.sqrt((9.81 * k) / RIPPLE_METRES));
    variance += (amplitude * k) ** 2 / 4;
  }
  return { waves, omega, variance };
}

/** Lacy foam: bubble walls at two scales, plus a soft noise for breaking up coverage. Tiles seamlessly. */
function bakeLace(size: number): DataTexture {
  const rand = random(5);
  const layer = (cells: number) => {
    const points = Array.from({ length: cells * cells }, () => [rand(), rand()] as const);
    return (u: number, v: number) => {
      const cx = Math.floor(u * cells);
      const cy = Math.floor(v * cells);
      let f1 = 9;
      let f2 = 9;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ix = cx + dx;
          const iy = cy + dy;
          const p = points[(((iy % cells) + cells) % cells) * cells + (((ix % cells) + cells) % cells)]!;
          const d = Math.hypot(ix + p[0] - u * cells, iy + p[1] - v * cells);
          if (d < f1) [f1, f2] = [d, f1];
          else if (d < f2) f2 = d;
        }
      }
      return f2 - f1;
    };
  };
  const big = layer(9);
  const small = layer(23);
  const noise = (u: number, v: number, period: number) => {
    const x = u * period;
    const y = v * period;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const h = (i: number, j: number) => hash2(((i % period) + period) % period, ((j % period) + period) % period);
    const s = (t: number) => t * t * (3 - 2 * t);
    const tx = s(x - xi);
    const ty = s(y - yi);
    return (h(xi, yi) * (1 - tx) + h(xi + 1, yi) * tx) * (1 - ty) + (h(xi, yi + 1) * (1 - tx) + h(xi + 1, yi + 1) * tx) * ty;
  };
  const count = size * size;
  const clumps = new Float32Array(count);
  const data = new Uint8Array(count * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = (i + 0.5) / size;
      const v = (j + 0.5) / size;
      const k = j * size + i;
      const soft = 0.5 * noise(u, v, 4) + 0.3 * noise(u, v, 8) + 0.2 * noise(u, v, 16);
      const grain = 0.6 * noise(u, v, 32) + 0.4 * noise(u, v, 64);
      clumps[k] = 0.45 * grain + 0.35 * Math.exp(-big(u, v) * 4) + 0.2 * Math.exp(-small(u, v) * 5) + 0.25 * soft;
      data[k * 4 + 1] = soft * 255;
      data[k * 4 + 2] = Math.exp(-big(u, v) * 11) * 255;
      data[k * 4 + 3] = 255;
    }
  }
  // Equalised, so a foam coverage of c turns exactly a fraction c of the water white.
  const order = Array.from(clumps.keys()).sort((a, b) => clumps[a]! - clumps[b]!);
  order.forEach((k, rank) => (data[k * 4] = (rank / count) * 255));
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Water streams flattened into segments, with the path length where each one starts. */
function streamSegments(streams: readonly Stream[]) {
  const water = streams.filter((s) => s.medium === 'water');
  const segments: { stream: Stream; seg: Vector4; info: Vector4 }[] = [];
  for (const stream of water) {
    let along = 0;
    for (let i = 0; i + 1 < stream.path.length; i++) {
      const a = stream.path[i]!;
      const b = stream.path[i + 1]!;
      segments.push({ stream, seg: new Vector4(a.x, a.z, b.x, b.z), info: new Vector4(along, stream.radius, stream.push, 0) });
      along += Math.hypot(b.x - a.x, b.z - a.z);
    }
  }
  if (segments.length === 0) segments.push({ stream: water[0]!, seg: new Vector4(0, 0, 1, 0), info: new Vector4() });
  return segments;
}

const VERTEX = /* glsl */ `
uniform vec2 uCentre;
uniform float uSpacing;
uniform sampler2D uWake;
uniform vec3 uWakeOrigin;
varying vec3 vWorld;
varying vec2 vRest;
${SEA_MAPS_GLSL}
${WAVES_GLSL}
void main() {
  vec2 local = position.xz;
  vec2 rest = uCentre + local;
  vec3 offset = waveOffset(rest, max(length(local), 0.35) * uSpacing);
  // Like \`Sea.height\`, the swell is read where the surface ends up, not where it started.
  offset *= seaMaps(rest + offset.xz * seaMaps(rest).x).x;
  vec2 wakeUv = (rest - uWakeOrigin.xy) / uWakeOrigin.z + 0.5;
  if (all(greaterThan(wakeUv, vec2(0.0))) && all(lessThan(wakeUv, vec2(1.0)))) offset.y += textureLod(uWake, wakeUv, 0.0).z;
  vWorld = vec3(rest.x, 0.0, rest.y) + offset;
  vRest = rest;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uAwaken;
uniform float uCloud;
uniform vec3 uWaterDeep;
uniform vec3 uWaterShallow;
uniform vec4 uPulse;
uniform vec2 uResolution;
uniform sampler2D uSceneColor;
uniform sampler2D uRipple;
uniform sampler2D uLace;
uniform sampler2D uWake;
uniform vec3 uWakeOrigin;
uniform sampler2D uReflection;
uniform mat4 uReflectMatrix;
varying vec3 vWorld;
varying vec2 vRest;
${AIR_GLSL}
${CLOUDS_GLSL}
${DEPTH_GLSL}
${NOISE_GLSL}
${SEA_MAPS_GLSL}
${WAVES_GLSL}
${STREAMS_GLSL}

const float PI = 3.14159265;

vec4 ripple(vec2 p, float size, float turn) {
  mat2 m = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
  vec4 r = texture(uRipple, m * p / size);
  r.xy = r.xy * m;
  r.z /= size;
  return r;
}

/** Adds one ripple layer, fading it into roughness once the pixel is too coarse to show it. */
void rippleLayer(vec2 p, float size, float turn, float gain, float footprint, inout vec2 slope, inout float variance) {
  float keep = 1.0 - smoothstep(size / 64.0, size / 16.0, footprint);
  slope += ripple(p, size, turn).xy * gain * keep;
  variance += (1.0 - keep * keep) * gain * gain * RIPPLE_VARIANCE;
}

/** Two drifting nets of light; where their strands cross the bed burns brightest. */
float caustics(vec2 p) {
  float a = texture(uLace, p * 0.21 + uTime * vec2(0.011, 0.017)).b;
  float b = texture(uLace, p * 0.17 + vec2(0.37, 0.71) - uTime * vec2(0.014, 0.008)).b;
  return min(a, b) * 3.0;
}

void main() {
  vec3 toSurface = vWorld - cameraPosition;
  float dist = length(toSurface);
  vec3 V = toSurface / dist;
  float footprint = max(length(dFdx(vRest)), length(dFdy(vRest)));
  vec4 maps = seaMaps(vWorld.xz);
  float swell = maps.x;
  float ground = maps.y;
  float open = maps.z;
  float offshore = maps.w;

  WaveSurface wave = waveSurface(vRest, swell, footprint);
  vec2 slope = -wave.normal.xz / wave.normal.y;
  float variance = wave.variance;

  // Wind arrives in gusts and lulls. Inside the shelter the lulls are glass.
  float gust = smoothstep(0.2, 0.85, vnoise(vRest * 0.012 + uTime * vec2(0.011, 0.005)));
  float wind = mix(0.12, 1.0, open) * mix(0.3, 1.2, gust) * (0.85 + 0.3 * uAwaken);

  StreamSample stream = streamAt(vRest);
  float threads = 0.0;
  if (stream.strength > 0.0) {
    // Long glassy ribbons sliding downstream, bending as they go, with foam drawn out into threads.
    float drift = stream.along - uTime * stream.push * 0.45;
    float lines = stream.across * 0.32 + (vnoise(vec2(stream.across * 0.09, drift * 0.012)) - 0.5) * 3.0;
    float streak = smoothstep(0.2, 0.75, vnoise(vec2(stream.across * 0.45, drift * 0.022)));
    float resolve = 1.0 - smoothstep(0.2, 0.9, footprint);
    vec2 across = vec2(-stream.dir.y, stream.dir.x);
    float band = smoothstep(0.15, 0.85, sin(lines * 6.2831853) * 0.5 + 0.5) * streak;
    vec2 q = vec2(stream.across * 2.4, drift * 0.22);
    float combed = vnoise(q + vec2(0.3, 0.0)) - vnoise(q - vec2(0.3, 0.0));
    slope += across * (sin(lines * 6.2831853) * 0.06 * streak + combed * 0.35 * band) * stream.strength * resolve;
    variance += (1.0 - resolve) * 0.002 * stream.strength;
    float thread = texture(uLace, vec2(stream.across * 0.09, drift * 0.011)).r;
    threads = smoothstep(0.955, 0.995, thread) * streak * stream.strength * 0.45 * resolve;
    wind *= 1.0 - 0.85 * stream.strength;
  }

  ${RIPPLE_LAYERS.map((l) => `rippleLayer(vRest, ${l.size.toFixed(2)}, ${l.turn.toFixed(2)}, ${l.gain.toFixed(2)} * wind, footprint, slope, variance);`).join('\n  ')}

  vec2 wakeUv = (vRest - uWakeOrigin.xy) / uWakeOrigin.z + 0.5;
  vec4 wake = all(greaterThan(wakeUv, vec2(0.0))) && all(lessThan(wakeUv, vec2(1.0))) ? texture(uWake, wakeUv) : vec4(0.0);
  slope += wake.xy;

  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
  float a2 = clamp(2.0 * variance + 0.0005 + footprint * 0.0003, 0.0005, 0.4);
  float NoV = max(dot(N, -V), 0.02);
  float fresnel = 0.02 + 0.98 * pow(1.0 - NoV, 5.0);

  // Reflection: the mirrored scene, bent by the normal as far as the things it shows are away.
  vec3 R = reflect(V, N);
  R.y = abs(R.y) + 0.002;
  R = normalize(R);
#ifdef PLANAR
  vec4 clip = uReflectMatrix * vec4(vWorld + R * (30.0 + dist * 0.4), 1.0);
  vec2 ruv = clip.xy / clip.w;
  float lod = log2(1.0 + sqrt(a2) * 60.0);
  float smear = sqrt(a2) * 0.05;
  vec3 mirrored = textureLod(uReflection, ruv, lod).rgb * 0.5
    + textureLod(uReflection, ruv + vec2(0.0, smear), lod).rgb * 0.25
    + textureLod(uReflection, ruv - vec2(0.0, smear), lod).rgb * 0.25;
  vec2 inside = min(ruv, 1.0 - ruv);
  vec3 reflected = mix(skyWithClouds(R, sqrt(a2)), mirrored, smoothstep(0.0, 0.02, min(inside.x, inside.y)));
#else
  vec3 reflected = skyWithClouds(R, sqrt(a2));
#endif

  // The sun, as a microfacet lobe that widens with every wave the pixel can no longer resolve.
  vec3 L = uSunDir;
  vec3 H = normalize(L - V);
  float NoL = max(dot(N, L), 0.0);
  float NoH = max(dot(N, H), 0.0);
  float d = NoH * NoH * (a2 - 1.0) + 1.0;
  float D = a2 / (PI * d * d);
  float vis = 0.5 / (NoL * sqrt(NoV * NoV * (1.0 - a2) + a2) + NoV * sqrt(NoL * NoL * (1.0 - a2) + a2) + 1e-5);
  float FH = 0.02 + 0.98 * pow(1.0 - max(dot(H, L), 0.0), 5.0);
  // Facets too small to resolve still flash: a sparse twinkle carrying the lobe's energy.
  float facets = vnoise(vRest * 5.3 + uTime * vec2(1.7, 0.6)) * vnoise(vRest * 3.1 - uTime * vec2(0.5, 1.9));
  facets = max(facets, vnoise(vRest * 23.0 + uTime * vec2(2.9, 1.3)) * vnoise(vRest * 17.0 - uTime * vec2(1.1, 3.1)) * (1.0 - smoothstep(0.01, 0.05, footprint)));
  float glint = pow(facets * 1.6, 6.0) * 7.0;
  vec3 sun = uSunColor * D * vis * FH * NoL * mix(1.0, glint, mix(0.4, 0.85, smoothstep(0.01, 0.12, footprint))) * (1.0 - 0.55 * uCloud);

  // Refraction: what lies below, absorbed red first, never sampling things that stand in front of the water.
  vec2 screen = gl_FragCoord.xy / uResolution;
  float viewZ = -(viewMatrix * vec4(vWorld, 1.0)).z;
  float sceneZ0 = sceneDepth(screen);
  float column0 = max(vWorld.y - (cameraPosition.y + toSurface.y * sceneZ0 / viewZ), 0.0);
  vec2 bend = N.xz * 0.045 * clamp(column0 * 0.4, 0.0, 1.0) / (1.0 + dist * 0.02);
  vec2 uvR = clamp(screen + bend, vec2(0.001), vec2(0.999));
  float sceneZ = sceneDepth(uvR);
  if (sceneZ < viewZ) {
    uvR = screen;
    sceneZ = sceneZ0;
  }
  vec3 below = texture(uSceneColor, uvR).rgb;
  float stretch = min(sceneZ / viewZ, 400.0);
  vec3 bed = cameraPosition + toSurface * stretch;
  float pathView = min(dist * (stretch - 1.0), 300.0);
  float column = max(vWorld.y - bed.y, 0.0);

  float sunUp = max(uSunDir.y, 0.0);
  float caustic = caustics(bed.xz) * exp(-column * 0.12) * smoothstep(0.0, 0.25, column) * (1.0 - 0.6 * uCloud);
  below *= 1.0 + caustic * (0.6 + 1.2 * uAwaken) * sunUp * 2.0;

  vec3 sigma = mix(vec3(0.42, 0.11, 0.085), vec3(0.3, 0.06, 0.045), uAwaken);
  vec3 transmitted = below * exp(-sigma * (pathView + column));
  vec3 light = uSunColor * sunUp * 0.7 + (uZenith + uMid) * 0.55;
  vec3 body = mix(uWaterShallow, uWaterDeep, 1.0 - exp(-column / 5.0)) * light;
  vec3 refracted = transmitted + body * (1.0 - exp(-(0.1 + 0.05 * (1.0 - uAwaken)) * pathView));

  // Light through the thin tops of waves seen against the sun.
  vec3 sunFlat = normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + 1e-5);
  float against = pow(max(dot(V, sunFlat), 0.0), 3.0) * smoothstep(-0.3, 1.0, wave.crest);
  refracted += uWaterShallow * uSunColor * against * (0.1 + 0.22 * uAwaken) * swell;

  vec3 color = mix(refracted, reflected, fresnel) + sun;

  // Foam: lapping at the shore, clinging to whatever breaks the surface, lace in the wake, caps on folding crests.
  float depth = vWorld.y - ground;
  vec4 lace = texture(uLace, vRest * 0.045 + vec2(0.0, uTime * 0.002));
  vec4 fine = texture(uLace, vRest * 0.12 - vec2(uTime * 0.003, 0.0));
  float shore = (1.0 - smoothstep(0.0, 0.15, depth)) * 0.6;
  // Lapping lines roll in toward the beach: a crisp leading edge that frays into lace behind it.
  float roll = fract(offshore * 0.16 + uTime * 0.12 + lace.g * 0.5);
  float swash = smoothstep(0.0, 0.05, roll) * (1.0 - smoothstep(0.05, 0.45, roll)) * (1.0 - smoothstep(2.0, 16.0, offshore)) * 0.5;
  float contact = (1.0 - smoothstep(0.05, 0.9, column0)) * 0.5;
  float caps = smoothstep(0.84, 0.7, wave.jacobian) * open * open * (1.0 - smoothstep(0.5, 4.0, footprint)) * 0.7;
  float coverage = max(max(shore, swash), contact) + caps + wake.w * wake.w * 0.75;
  float pattern = mix(fine.r, lace.r, 0.35);
  float foam = smoothstep(1.0 - coverage, 1.2 - coverage, pattern) * mix(0.6, 1.0, min(coverage, 1.0));
  foam = max(mix(foam, coverage * 0.6, smoothstep(0.2, 2.0, footprint)), threads);
  vec3 foamLight = uSunColor * (0.35 + 0.65 * NoL) * 0.55 + (uZenith + uMid + uHorizon) * 0.42;
  color = mix(color, vec3(0.9, 0.93, 0.92) * foamLight, clamp(foam, 0.0, 1.0) * 0.92);

  // The resonance pulse runs out across the water as a ring of light.
  if (uPulse.w >= 0.0) {
    float r = distance(vWorld.xz, uPulse.xz);
    float edge = r - uPulse.w;
    float glow = exp(-edge * edge / 0.5) * 1.8 + exp(-edge * edge / 16.0) * 0.3 + (edge < 0.0 ? exp(edge / 10.0) * 0.1 : 0.0);
    float life = 1.0 - smoothstep(45.0, 105.0, uPulse.w);
    vec3 tint = mix(vec3(0.45, 0.85, 0.8), vec3(1.0, 0.72, 0.38), uAwaken);
    color += tint * glow * life * (0.7 + 0.5 * lace.r);
  }

  gl_FragColor = vec4(throughAir(color, cameraPosition, vWorld), 1.0);
}
`;

const UP = new Vector3(0, 1, 0);
const RIPPLE_VERTEX = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';

export function createWater(ctx: RenderContext): Water {
  const { renderer, shared, profile, game, realm } = ctx;
  const sea = game.sea;
  const planar = profile.reflection > 0;

  const maps = bakeSeaMaps(realm.sea, realm.ground);
  const waves = waveUniforms(sea);
  const spectrum = rippleSpectrum(realm.sea.waves[0]?.heading ?? 0);
  const segments = streamSegments(realm.streams);
  for (const s of segments) s.info.w = game.world.isOpen(s.stream.opens) ? 1 : 0;

  const ripples = new WebGLRenderTarget(RIPPLE_SIZE, RIPPLE_SIZE, {
    type: HalfFloatType,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
    anisotropy: 4,
  });
  const rippleMaterial = new ShaderMaterial({
    defines: { RIPPLES: RIPPLE_WAVES },
    uniforms: {
      uRippleWave: { value: spectrum.waves },
      uRipplePhase: { value: new Float32Array(RIPPLE_WAVES) },
      uRippleSize: { value: RIPPLE_SIZE },
    },
    vertexShader: RIPPLE_VERTEX,
    fragmentShader: RIPPLE_FRAGMENT,
  });
  const rippleQuad = new Mesh(new PlaneGeometry(2, 2), rippleMaterial);
  const rippleScene = new Scene().add(rippleQuad);
  const rippleCamera = new OrthographicCamera();

  const reflection = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
  });
  const reflectMatrix = new Matrix4();
  const wake = createWake(ctx);
  const lace = bakeLace(256);

  const segmentsTheta = profile.name === 'low' ? 128 : 192;
  const material = new ShaderMaterial({
    defines: {
      WAVES: sea.terms.length,
      STREAM_SEGMENTS: segments.length,
      RIPPLE_VARIANCE: spectrum.variance.toFixed(6),
      ...(planar ? { PLANAR: '' } : {}),
    },
    uniforms: {
      ...airUniforms(shared),
      ...cloudUniforms(shared),
      ...waves,
      uTime: shared.uTime,
      uAwaken: shared.uAwaken,
      uCloud: shared.uCloud,
      uWaterDeep: shared.uWaterDeep,
      uWaterShallow: shared.uWaterShallow,
      uPulse: shared.uPulse,
      uResolution: shared.uResolution,
      uSceneColor: shared.uSceneColor,
      uSceneDepth: shared.uSceneDepth,
      uClip: shared.uClip,
      uSeaNear: { value: maps.near.texture },
      uSeaFar: { value: maps.far.texture },
      uSeaNearBounds: { value: maps.near.bounds },
      uSeaFarBounds: { value: maps.far.bounds },
      uStreamSeg: { value: segments.map((s) => s.seg) },
      uStreamInfo: { value: segments.map((s) => s.info) },
      uRipple: { value: ripples.texture },
      uLace: { value: lace },
      uWake: { value: wake.texture },
      uWakeOrigin: { value: wake.origin },
      uReflection: { value: reflection.texture },
      uReflectMatrix: { value: reflectMatrix },
      uCentre: { value: new Vector2() },
      uSpacing: { value: (2 * Math.PI) / segmentsTheta },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  const surface = onLayer(new Mesh(radialMesh(segmentsTheta), material), LAYER.sea);
  surface.frustumCulled = false;
  ctx.scene.add(surface);

  const mirror = new PerspectiveCamera();
  const eye = new Vector3();
  const ahead = new Vector3();
  const waterline = new Plane();
  const plane = new Vector4();
  const corner = new Vector4();
  const bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  /** Mirrors the camera in the still waterline, then tilts its near plane onto the water so nothing below it is drawn. */
  const placeMirror = (camera: PerspectiveCamera) => {
    eye.setFromMatrixPosition(camera.matrixWorld);
    ahead.set(0, 0, -1).transformDirection(camera.matrixWorld).add(eye);
    mirror.position.set(eye.x, -eye.y, eye.z);
    mirror.up.set(0, 1, 0).transformDirection(camera.matrixWorld);
    mirror.up.y = -mirror.up.y;
    mirror.lookAt(ahead.x, -ahead.y, ahead.z);
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    reflectMatrix.multiplyMatrices(bias, mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);

    // Lengyel's oblique near plane, with the water plane y = 0 taken into the mirror's view space.
    waterline.set(UP, 0).applyMatrix4(mirror.matrixWorldInverse);
    plane.set(waterline.normal.x, waterline.normal.y, waterline.normal.z, waterline.constant);
    const p = mirror.projectionMatrix.elements;
    corner.set((Math.sign(plane.x) + p[8]!) / p[0]!, (Math.sign(plane.y) + p[9]!) / p[5]!, -1, (1 + p[10]!) / p[14]!);
    plane.multiplyScalar(2 / plane.dot(corner));
    p[2] = plane.x;
    p[6] = plane.y;
    p[10] = plane.z + 1 - 0.003;
    p[14] = plane.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    mirror.layers.mask = camera.layers.mask;
  };

  return {
    wake,
    reflect(camera) {
      if (!planar || camera.position.y <= 0.05) return;
      const w = Math.max(1, Math.round(shared.uResolution.value.x * profile.reflection));
      const h = Math.max(1, Math.round(shared.uResolution.value.y * profile.reflection));
      if (reflection.width !== w || reflection.height !== h) reflection.setSize(w, h);
      placeMirror(camera);
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(reflection);
      renderer.render(ctx.scene, mirror);
    },
    update(frame) {
      setWavePhases(sea, frame.time, waves.uWavePhase.value);
      const phases = rippleMaterial.uniforms.uRipplePhase!.value as Float32Array;
      for (let i = 0; i < phases.length; i++) phases[i] = (spectrum.omega[i]! * frame.time) % (Math.PI * 2);
      material.uniforms.uCentre!.value.set(frame.view.position.x, frame.view.position.z);
      const rate = Math.min(frame.dt / 2.5, 1);
      for (const s of segments) s.info.w += ((game.world.isOpen(s.stream.opens) ? 1 : 0) - s.info.w) * rate;

      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(ripples);
      renderer.render(rippleScene, rippleCamera);
      renderer.setRenderTarget(previous);
      wake.update(frame);
    },
    event: (event) => wake.event?.(event),
    dispose() {
      wake.dispose();
      material.dispose();
      surface.geometry.dispose();
      rippleMaterial.dispose();
      rippleQuad.geometry.dispose();
      ripples.dispose();
      reflection.dispose();
      lace.dispose();
      maps.near.texture.dispose();
      maps.far.texture.dispose();
      surface.removeFromParent();
    },
  };
}
