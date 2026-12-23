import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector4,
  WebGLRenderTarget,
} from 'three';
import type { RealmDefinition } from '../realms/types';
import type { Stream } from '../sim/flow';
import { hash2, random } from '../sim/math';
import { AIR_GLSL, airUniforms, DEPTH_GLSL } from './atmosphere';
import { CLOUDS_GLSL, cloudUniforms } from './clouds';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';
import { createMirror, OVERSCAN } from './mirror';
import { createWake, WAKE_HEIGHT_GLSL, WAKE_SPEED, type Wake } from './wake';
import { NOISE_GLSL, RIPPLE_FRAGMENT, SEA_MAPS_GLSL, STREAMS_GLSL, WAVES_GLSL } from './water-glsl';
import { bakeSeaMaps, sampleSeaMaps, type SeaMaps, seaMapTexture, setWavePhases, waveUniforms } from './waves';

export interface Water extends Piece {
  /** Draws the mirrored scene. Called by the stage after the opaque pass, with only the opaque layer visible. */
  reflect(camera: PerspectiveCamera): void;
  /** The craft's ripple tank, for anything else that wants to ride or light the wake. */
  readonly wake: Wake;
}

/** Furthest ring of the sea mesh, inside the camera's far plane. */
const REACH = 8600;
const RIPPLE_SIZE = 256;
/** Metres from the craft's centre forward to where the bow cuts the water. */
const BOW = 2.4;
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

/**
 * Lacy foam: equalised clumps, a soft noise for breaking up coverage, wide bubble walls, and in alpha the distance to the
 * centre of the nearest pore of a finer bubble raft, which thresholds cleanly into round holes of any size. Tiles seamlessly.
 */
function bakeLace(size: number): DataTexture {
  const rand = random(5);
  /** Cellular noise: by default the distance between the two nearest seeds (walls), or with `round` to the nearest one (round pores). */
  const layer = (cells: number, round = false) => {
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
      return round ? f1 : f2 - f1;
    };
  };
  const big = layer(9);
  const small = layer(23);
  const pores = layer(14, true);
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
      data[k * 4 + 3] = Math.min(pores(u, v) / 0.8, 1) * 255;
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

/**
 * Bakes the sea maps on a worker while the page compiles its shaders. `now` waits for nobody: if the worker has not
 * answered by the first frame that needs the maps, they are baked here instead.
 */
function bakeOffThread(realm: RealmDefinition, done: (maps: SeaMaps) => void) {
  let finished = false;
  let settle = () => {};
  const ready = new Promise<void>((resolve) => (settle = resolve));
  const finish = (maps: SeaMaps) => {
    finished = true;
    worker.terminate();
    done(maps);
    settle();
  };
  const worker = new Worker(new URL('./sea-maps.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }: MessageEvent<SeaMaps>) => {
    // Bounds cross as plain objects.
    for (const map of [data.far, data.near]) map.bounds = new Vector4().copy(map.bounds);
    finish(data);
  };
  worker.postMessage(realm.id);
  return {
    ready,
    now() {
      if (!finished) finish(bakeSeaMaps(realm.sea, realm.ground));
    },
    cancel: () => worker.terminate(),
  };
}

const VERTEX = /* glsl */ `
uniform vec2 uCentre;
uniform float uSpacing;
uniform vec3 uWakeOrigin;
varying vec3 vWorld;
varying vec2 vRest;
${SEA_MAPS_GLSL}
${WAVES_GLSL}
${WAKE_HEIGHT_GLSL}
void main() {
  vec2 local = position.xz;
  vec2 rest = uCentre + local;
  vec3 offset = waveOffset(rest, max(length(local), 0.35) * uSpacing);
  // Like \`Sea.height\`, the swell is read where the surface ends up, not where it started.
  offset *= seaMaps(rest + offset.xz * seaMaps(rest).x).x;
  vec2 wakeUv = (rest - uWakeOrigin.xy) / uWakeOrigin.z + 0.5;
  if (all(greaterThan(wakeUv, vec2(0.0))) && all(lessThan(wakeUv, vec2(1.0)))) offset.y += wakeHeight(wakeUv);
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
uniform mat4 projectionMatrix;
uniform sampler2D uSceneColor;
uniform sampler2D uRipple;
uniform sampler2D uLace;
uniform sampler2D uWake;
uniform vec3 uWakeOrigin;
uniform vec3 uCraftPos;
uniform vec3 uCraftVel;
uniform float uSkim;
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

/**
 * Two drifting nets of light; where their strands cross the bed burns brightest. The deeper the bed, the further the
 * light has come from the waves that focused it, so the net softens. The water owns all caustics: it lights whatever
 * lies below it, sand, reef or sunken stone.
 */
float caustics(vec2 p, float column) {
  float blur = clamp(column * 0.3, 0.0, 3.0);
  float a = texture(uLace, p * 0.21 + uTime * vec2(0.011, 0.017), blur).b;
  float b = texture(uLace, p * 0.17 + vec2(0.37, 0.71) - uTime * vec2(0.014, 0.008), blur).b;
  return min(a, b) * 3.0;
}

/**
 * Sea lace: a net of bubble walls at two scales. Dense foam fattens the walls until only pores of water remain,
 * thin foam leaves bare threads. Where the cells are too small to see it settles to the share of white it would show.
 * Returns how much of the water it covers, how thick it lies there, and how far that side of it faces the sun, -1..1.
 */
vec3 lacework(vec2 p, float density, float footprint) {
  vec2 q = p + (vec2(vnoise(p * 0.8), vnoise(p * 0.8 + 17.0)) - 0.5) * 0.7;
  float a = texture(uLace, q * 0.27).a;
  float b = texture(uLace, mat2(0.8, 0.6, -0.6, 0.8) * q * 0.63 + 0.37).a;
  float clump = texture(uLace, q * 0.08).r;
  // Round pores of two sizes open in the raft: small where the foam is dense, merging into big holes where it is thin,
  // until only the junctions between them remain as threads.
  float hole = mix(0.95, 0.38, density) * (1.25 - 0.5 * clump);
  float soft = 0.04 + fwidth(a) * 0.75;
  float net = smoothstep(hole - soft, hole + soft, a) * smoothstep(hole * 0.85 - soft, hole * 0.85 + soft, b);
  net *= smoothstep(0.0, 0.3, clump - (1.0 - density) * 0.85);
  // Froth is a heap of bubbles: a thin wet film at its edges, piled up along the middle of every strand.
  float body = smoothstep(hole, hole + 0.3, a) * smoothstep(hole * 0.85, hole * 0.85 + 0.35, b);
  float toSun = texture(uLace, (q + normalize(uSunDir.xz) * 0.16) * 0.27).a;
  float lit = clamp((a - toSun) * 3.5, -1.0, 1.0);
  float far = smoothstep(0.04, 0.2, footprint);
  return mix(vec3(net, body, lit), vec3(density * density * 0.8, 0.6, 0.0), far);
}

/** Froth over what lies under it: a film the water still shows through, up to white heaps lit on the side of the sun. */
vec3 frothOver(vec3 under, vec3 tone, vec3 lace, float strength) {
  vec3 heap = tone * (0.82 + 0.18 * lace.y) * (1.0 + (lace.z > 0.0 ? 0.22 : 0.42) * lace.z * (1.0 - 0.5 * lace.y));
  return mix(under, heap, lace.x * strength * mix(0.45, 1.0, lace.y));
}

/** The bow wave peeling off either side of the hull: a crisp bright V that frays into lace a few lengths astern. */
float bowWave(vec2 p) {
  vec2 vel = uCraftVel.xz;
  float speed = length(vel);
  if (speed < 3.0 || uSkim <= 0.0) return 0.0;
  vec2 ahead = vel / speed;
  vec2 rel = p - uCraftPos.xz;
  float behind = BOW - dot(rel, ahead);
  float side = abs(ahead.x * rel.y - ahead.y * rel.x);
  float sine = clamp(WAKE_SPEED / speed, 0.3, 0.9);
  float arm = side - 0.3 - max(behind, 0.0) * sine / sqrt(1.0 - sine * sine);
  float width = 0.1 + 0.035 * max(behind, 0.0);
  // Sharp on the outside where the crest breaks, feathered inside where it spills down the back.
  float line = exp(-arm * arm / (width * width * (arm > 0.0 ? 0.5 : 4.0)));
  return line * smoothstep(-0.6, 0.4, behind) * exp(-max(behind, 0.0) / 9.0) * smoothstep(4.0, 16.0, speed) * uSkim;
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

  // Wind over the water, drifting downwind: gusts roughen it in cat's paws, calm lanes lie glassy along the wind,
  // and the swell runs in groups that build and fade. Seen from the sky this breaks the regular swell into weather.
  vec2 drift = vRest - WIND * uTime * 1.5;
  vec2 rows = vec2(dot(drift, WIND), dot(drift, vec2(-WIND.y, WIND.x)));
  float paws = smoothstep(0.42, 0.82, vnoise(drift * 0.0085) * 0.6 + vnoise(drift * 0.029 + 7.0) * 0.4);
  float slick = smoothstep(0.6, 0.78, vnoise(vec2(rows.x / 240.0, rows.y / 30.0))) * (1.0 - paws) * (1.0 - 0.6 * uAwaken * open);
  float groups = 0.4 + 0.85 * smoothstep(0.15, 0.85, vnoise(vec2(rows.x / 300.0, rows.y / 520.0) + uTime * vec2(0.004, -0.003)));

  // Away from the hull, where whole trains of swell come into view, their long straight crests are bent and broken into
  // short ones: the finest first, or where two trains cross the sun's path is woven like cloth.
  vec2 stray = vec2(vnoise(vRest / 85.0), vnoise(vRest / 85.0 + 31.0)) + 0.5 * vec2(vnoise(vRest / 34.0 + 7.0), vnoise(vRest / 34.0 + 59.0)) - 0.75;
  vec2 fray = vec2(vnoise(vRest / 9.0 + 3.0), vnoise(vRest / 9.0 + 43.0)) - 0.5;
  WaveSurface wave = waveSurface(vRest + stray * 36.0 * smoothstep(60.0, 360.0, dist) + fray * 6.0 * smoothstep(25.0, 90.0, dist), swell, footprint);
  vec2 slope = -wave.normal.xz / wave.normal.y * groups;
  float variance = wave.variance * groups * groups;

  // Inside the shelter the lulls are glass.
  float wind = mix(0.12, 1.0, open) * mix(0.3, 1.25, paws) * (1.0 - 0.85 * slick) * (0.85 + 0.3 * uAwaken);
  variance += paws * open * 0.006;

  StreamSample stream = streamAt(vRest);
  // Silk: threads of light that braid downstream, swell, thin out and end, between lanes of glass and lanes of ripple.
  float silk = 0.0;
  if (stream.strength > 0.0) {
    float drift = stream.along - uTime * stream.push * 0.45;
    vec2 q = vec2(stream.across * 0.12 + (vnoise(vRest * 0.02) - 0.5) * 2.4, drift * 0.013);
    float fold = vnoise(q) * 0.6 + vnoise(q * vec2(2.3, 1.9) + 11.0) * 0.4;
    float cross = max(abs(dot(dFdx(vRest), vec2(-stream.dir.y, stream.dir.x))), abs(dot(dFdy(vRest), vec2(-stream.dir.y, stream.dir.x))));
    float fine = 1.0 - smoothstep(0.25, 2.0, cross);
    float width = 0.035 + 0.05 * vnoise(vec2(q.x + 5.0, drift * 0.03));
    float thread = smoothstep(width, 0.0, abs(fold - 0.5)) * smoothstep(0.35, 0.7, vnoise(vec2(q.x * 0.6 + 21.0, drift * 0.009)));
    float glass = smoothstep(0.4, 0.62, fold);
    silk = (thread * fine + (glass - 0.5) * 0.3) * stream.strength * smoothstep(3.0, 30.0, dist);
    slope += vec2(-stream.dir.y, stream.dir.x) * (vnoise(q + vec2(0.12, 0.0)) - vnoise(q - vec2(0.12, 0.0))) * 0.12 * fine * stream.strength;
    wind *= 1.0 - stream.strength * mix(0.35, 0.92, glass);
  }

  ${RIPPLE_LAYERS.map((l) => `rippleLayer(vRest, ${l.size.toFixed(2)}, ${l.turn.toFixed(2)}, ${l.gain.toFixed(2)} * wind, footprint, slope, variance);`).join('\n  ')}

  vec2 wakeUv = (vRest - uWakeOrigin.xy) / uWakeOrigin.z + 0.5;
  vec4 wake = all(greaterThan(wakeUv, vec2(0.0))) && all(lessThan(wakeUv, vec2(1.0))) ? texture(uWake, wakeUv) : vec4(0.0);
  slope += wake.xy;
  // Behind the hull the water still boils, too finely to draw.
  float churn = wake.z + wake.w;
  variance += 0.03 * smoothstep(0.0, 0.4, churn) + 0.3 * dot(wake.xy, wake.xy);

  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
  // A normal that swings across a pixel widens the lobe by as much: a crest thinner than a pixel then glints as one soft
  // streak instead of a dotted line, and the mirror blurs it instead of combing it.
  vec3 dNx = dFdx(N);
  vec3 dNy = dFdy(N);
  float swing = min(0.5 * (dot(dNx, dNx) + dot(dNy, dNy)), 0.2);
  float a2 = clamp(2.0 * variance + 0.0005 + footprint * 0.0003 + swing, 0.0005, 0.4);
  float NoV = max(dot(N, -V), 0.02);
  float fresnel = 0.02 + 0.98 * pow(1.0 - NoV, 5.0);

  // Reflection: the mirrored scene, bent by the normal as far as the things it shows are away. Around a skiff on the
  // water that is the skiff itself, a couple of metres off: bent like the far shore it would shatter into loose scraps.
  vec3 R = reflect(V, N);
  R.y = abs(R.y) + 0.002;
  R = normalize(R);
#ifdef PLANAR
  float byCraft = (1.0 - smoothstep(5.0, 13.0, distance(vWorld.xz, uCraftPos.xz))) * (1.0 - smoothstep(1.0, 5.0, uCraftPos.y));
  vec4 clip = uReflectMatrix * vec4(vWorld + R * mix(30.0 + dist * 0.4, 3.0, byCraft), 1.0);
  vec2 ruv = clip.xy / clip.w;
  // Where the surface bends sharply, neighbouring pixels look up texels far apart and hard edges in the mirror break
  // into dotted combs: filter over the span once it passes two texels, never sooner, so calm water stays crisp.
  vec2 size = vec2(textureSize(uReflection, 0));
  float span = sqrt(length(dFdx(ruv) * size) * length(dFdy(ruv) * size));
  float lod = max(log2(1.0 + sqrt(a2) * 60.0), log2(max(span, 1.0)) - 1.0);
  float smear = sqrt(a2) * 0.05;
  vec3 mirrored = textureLod(uReflection, ruv, lod).rgb * 0.5
    + textureLod(uReflection, ruv + vec2(0.0, smear), lod).rgb * 0.25
    + textureLod(uReflection, ruv - vec2(0.0, smear), lod).rgb * 0.25;
  // Boiling water keeps no image of the wings over it, which would lie on the sea as a brown stain.
  vec2 inside = min(ruv, 1.0 - ruv);
  float holds = smoothstep(0.0, 0.02, min(inside.x, inside.y)) * (1.0 - byCraft * smoothstep(0.0, 0.08, churn));
  vec3 reflected = mix(skyWithClouds(R, sqrt(a2)), mirrored, holds);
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
  float stretch = min(sceneDepth(screen) / viewZ, 400.0);
  vec3 bed = cameraPosition + toSurface * stretch;
  float column0 = max(vWorld.y - bed.y, 0.0);
  float solid = smoothstep(0.6, 2.0, bed.y - seaMaps(bed.xz).g);
  vec2 bend = N.xz * 0.045 * clamp(column0 * 0.4, 0.0, 1.0) / (1.0 + dist * 0.02);
  vec2 uvR = clamp(screen + bend, vec2(0.001), vec2(0.999));
  vec3 below = texture(uSceneColor, sceneDepth(uvR) < viewZ ? screen : uvR).rgb;
  float pathView = min(dist * (stretch - 1.0), 300.0);
  // Stone standing in the water is seen straight through it. The seabed is not: the ray dives as it enters, so even
  // from a boat the shallows read clear down to their rim, where a straight ray would skim over the edge of the shelf.
  vec3 dive = refract(V, normalize(vec3(N.x * 0.5, 1.0, N.z * 0.5)), 0.75);
  float fall = max(vWorld.y - ground, 0.0);
  for (int i = 0; i < 3; i++) {
    vec3 p = vWorld - dive * (fall / dive.y);
    fall = mix(fall, max(vWorld.y - seaMaps(p.xz).g, 0.0), 0.7);
  }
  vec3 landing = vWorld - dive * (fall / dive.y);
  vec4 seen = projectionMatrix * viewMatrix * vec4(landing, 1.0);
  vec2 uvBed = seen.xy / seen.w * 0.5 + 0.5;
  // The landing always lies lower in the picture. Near the foot of the frame the shift eases off, so it never leaves it.
  uvBed.y = screen.y * exp(min(uvBed.y / screen.y - 1.0, 0.0));
  uvBed = clamp(uvBed, vec2(0.001), vec2(0.999));
  if (sceneDepth(uvBed) > viewZ) below = mix(texture(uSceneColor, uvBed).rgb, below, solid);
  pathView = mix(distance(vWorld, landing), pathView, solid);
  bed = mix(landing, bed, solid);
  float column = max(vWorld.y - bed.y, 0.0);

  float sunUp = max(uSunDir.y, 0.0);
  float caustic = caustics(bed.xz, column) * exp(-column * 0.12) * smoothstep(0.0, 0.25, column) * (1.0 - 0.6 * uCloud);
  below *= 1.0 + caustic * (0.6 + 1.2 * uAwaken) * sunUp * 2.0;

  vec3 sigma = mix(vec3(0.42, 0.11, 0.085), vec3(0.3, 0.06, 0.045), uAwaken);
  vec3 transmitted = below * exp(-sigma * (pathView + column));
  vec3 light = uSunColor * sunUp * 0.7 + (uZenith + uMid) * 0.55;
  vec3 body = mix(uWaterShallow, uWaterDeep, 1.0 - exp(-column / 5.0)) * light;
  vec3 refracted = transmitted + body * (1.0 - exp(-(0.1 + 0.05 * (1.0 - uAwaken)) * pathView));

  // Light through the thin tops of waves seen against the sun.
  vec3 sunFlat = normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + 1e-5);
  // Only the crests of the tallest groups light up, or from the sky the glow ruled the sea into stripes.
  float against = pow(max(dot(V, sunFlat), 0.0), 3.0) * smoothstep(0.2, 1.4, wave.crest * groups) * groups;
  refracted += uWaterShallow * uSunColor * against * (0.1 + 0.22 * uAwaken) * swell;

  // Asleep, the sea is polished pewter under the mist: what lies below shows only as a cool grey-green ghost.
  float lum = dot(refracted, vec3(0.2126, 0.7152, 0.0722));
  refracted = mix(refracted, lum * vec3(0.86, 1.0, 1.0), 0.45 * (1.0 - uAwaken));
  vec3 color = mix(refracted, reflected, fresnel) + sun;
  color = mix(color, color * (1.0 - 0.18 * uWaterShallow / max(uWaterShallow.g, 1e-3)), max(-silk, 0.0))
    + uWaterShallow * light * max(silk, 0.0) * 0.42;

  // Foam: lapping at the shore, clinging to whatever breaks the surface, lace in the wake, caps on folding crests.
  float depth = vWorld.y - ground;
  vec4 lace = texture(uLace, vRest * 0.045 + vec2(0.0, uTime * 0.002));
  vec4 fine = texture(uLace, vRest * 0.12 - vec2(uTime * 0.003, 0.0));
  float shore = (1.0 - smoothstep(0.0, 0.25, depth)) * 0.8;
  // Lapping lines roll in toward the beach: a crisp leading edge that frays into lace behind it.
  float roll = fract(offshore * 0.16 + uTime * 0.12 + lace.g * 0.5);
  float swash = smoothstep(0.0, 0.05, roll) * (1.0 - smoothstep(0.05, 0.45, roll)) * (1.0 - smoothstep(2.0, 16.0, offshore)) * 0.7;
  // Whatever stands in the water and is not the seabed wears a collar of foam. The seabed's own waterline is drawn by
  // the smooth shore above, never by the facets of the land mesh.
  float contact = (1.0 - smoothstep(0.05, 0.9, column0)) * smoothstep(0.4, 1.4, depth) * 0.55;
  float caps = (1.0 - smoothstep(0.7, 0.84, wave.jacobian)) * open * open * (1.0 - smoothstep(0.5, 4.0, footprint)) * 0.7;
  float coverage = max(max(shore, swash), contact) + caps;
  vec3 foam = lacework(vRest * 1.25 + lace.g * 3.0, min(coverage * 1.15, 1.0), footprint);

  // The water thins to nothing where it meets the land, so the mesh's polygons never show as a hard waterline.
  color = mix(texture(uSceneColor, screen).rgb, color, smoothstep(0.0, 0.3, column0));
  vec3 foamLight = uSunColor * (0.35 + 0.65 * NoL) * 0.55 + (uZenith + uMid + uHorizon) * 0.42;
  vec3 white = vec3(0.9, 0.93, 0.92) * foamLight;

  // The wake: milky aerated water under the lace, the lace itself thinning into threads astern, fresh froth at the hull.
  float froth = max(wake.w, bowWave(vRest));
  float aerated = wake.z;
  if (aerated + froth > 0.01) {
    vec3 milk = mix(uWaterShallow * light * 1.5, white, 0.35);
    color = mix(color, milk, smoothstep(0.0, 0.9, aerated) * 0.5);
    float density = clamp(froth * 0.9 + aerated * 0.55, 0.0, 1.0);
    // Old foam tears: the net survives only along the streaks the hull combed into the track.
    float tear = smoothstep(0.15, 0.55, aerated + froth * 0.6 + (fine.g - 0.5) * 0.5);
    vec3 net = lacework(vRest, density, footprint);
    net.x *= tear;
    vec3 tone = mix(mix(white, milk, 0.45), white * 1.08, smoothstep(0.2, 0.9, froth));
    color = frothOver(color, tone, net, mix(0.8, 0.98, froth));
  }
  color = frothOver(color, white, foam, 0.92);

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

const RIPPLE_VERTEX = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';

export function createWater(ctx: RenderContext): Water {
  const { renderer, shared, profile, game, realm } = ctx;
  const sea = game.sea;
  const planar = profile.reflection > 0;

  let maps: SeaMaps | null = null;
  const waves = waveUniforms(sea);
  const windHeading = realm.sea.waves[0]?.heading ?? 0;
  const spectrum = rippleSpectrum(windHeading);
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
  const mirror = createMirror(ctx, (x, z) => !maps || sampleSeaMaps(maps, 1, x, z) < 0.1);
  const wake = createWake(ctx);
  const lace = bakeLace(256);

  const segmentsTheta = profile.name === 'low' ? 128 : 192;
  const material = new ShaderMaterial({
    defines: {
      WAVES: sea.terms.length,
      STREAM_SEGMENTS: segments.length,
      RIPPLE_VARIANCE: spectrum.variance.toFixed(6),
      WAKE_SPEED: WAKE_SPEED.toFixed(1),
      WIND: `vec2(${Math.cos(windHeading).toFixed(4)}, ${Math.sin(windHeading).toFixed(4)})`,
      BOW: BOW.toFixed(2),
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
      uSeaNear: { value: null },
      uSeaFar: { value: null },
      uSeaNearBounds: { value: new Vector4() },
      uSeaFarBounds: { value: new Vector4() },
      uStreamSeg: { value: segments.map((s) => s.seg) },
      uStreamInfo: { value: segments.map((s) => s.info) },
      uRipple: { value: ripples.texture },
      uLace: { value: lace },
      uWake: { value: wake.texture },
      uWakeState: wake.state,
      uCraftPos: shared.uCraftPos,
      uCraftVel: shared.uCraftVel,
      uSkim: shared.uSkim,
      uWakeOrigin: { value: wake.origin },
      uReflection: { value: reflection.texture },
      uReflectMatrix: { value: mirror.matrix },
      uCentre: { value: new Vector2() },
      uSpacing: { value: (2 * Math.PI) / segmentsTheta },
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  const finishBake = bakeOffThread(realm, (baked) => {
    maps = baked;
    const u = material.uniforms;
    u.uSeaNear!.value = seaMapTexture(baked.near);
    u.uSeaFar!.value = seaMapTexture(baked.far);
    u.uSeaNearBounds!.value = baked.near.bounds;
    u.uSeaFarBounds!.value = baked.far.bounds;
  });
  // Baking on this thread instead would freeze the veil.
  ctx.hold(finishBake.ready);
  const surface = onLayer(new Mesh(radialMesh(segmentsTheta), material), LAYER.sea);
  surface.frustumCulled = false;
  ctx.scene.add(surface);

  return {
    wake,
    reflect(camera) {
      if (!planar || camera.position.y <= 0.05) return;
      const w = Math.max(1, Math.round(shared.uResolution.value.x * profile.reflection * OVERSCAN));
      const h = Math.max(1, Math.round(shared.uResolution.value.y * profile.reflection));
      if (reflection.width !== w || reflection.height !== h) reflection.setSize(w, h);
      mirror.render(camera, reflection);
    },
    update(frame) {
      finishBake.now();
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
      mirror.dispose();
      lace.dispose();
      finishBake.cancel();
      material.uniforms.uSeaNear!.value?.dispose();
      material.uniforms.uSeaFar!.value?.dispose();
      surface.removeFromParent();
    },
  };
}
