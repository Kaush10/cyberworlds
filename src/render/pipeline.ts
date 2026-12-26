import {
  Color,
  DataTexture,
  DepthTexture,
  FloatType,
  Group,
  HalfFloatType,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  RGBFormat,
  UnsignedInt101111Type,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Object3D,
  PerspectiveCamera,
  type Box3,
  type Sphere,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { seenByShell } from '../voyager/light';
import { arrive, greatView, onArrival, plainThings, theRest } from './arrivals';
import { chopTexture } from './chop';
import { type AirSettings, type Quality, sunVector } from './hours';
import { DUST, type Shared } from './matter';
import { noise2D } from './noise';
import { AIR, GRADE } from './optics';
import { FROTH, Wake, WAKE } from './ripples';
import { NEARNESS, Samples, TONED } from './samples';
import { SHORE, type Shore, survey } from './shore';
import { UPSCALE } from './upscale';
import { WeatherLayer } from './weather';

const FULL_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** A full-screen pass. */
class Pass {
  readonly scene = new Scene();
  readonly material: ShaderMaterial;
  private static camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  constructor(fragmentShader: string, uniforms: Shared) {
    this.material = new ShaderMaterial({ uniforms, vertexShader: FULL_VERT, fragmentShader, depthTest: false, depthWrite: false });
    const quad = new Mesh(new PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }
  get u() {
    return this.material.uniforms as Record<string, { value: any }>;
  }
  render(renderer: WebGLRenderer, target: WebGLRenderTarget | null) {
    renderer.setRenderTarget(target);
    renderer.render(this.scene, Pass.camera);
  }
}

const SKY_VERT = /* glsl */ `
uniform float uReversed;
varying vec3 vDir;
void main() {
  vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = mat3(inverse(viewMatrix)) * (v.xyz / v.w);
  gl_Position = vec4(position.xy, 1.0 - uReversed, 1.0);  // as far as depth goes
}
`;

const SKY_FRAG = /* glsl */ `
${AIR}
uniform float uReflect;
uniform float uSea;
uniform float uPx;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  // Leave a hole only for the composite sea. With a finite lake mesh the
  // reflected sky must continue from the far clip plane to the horizon.
  if (uSea > 0.5 && uReflect < 0.5 && cameraPosition.y > 0.0 && d.y * -5e5 > cameraPosition.y) { gl_FragColor = vec4(0.0); return; }
  vec3 col;
  if (uReflect > 0.5 || (uSea < 0.5 && d.y < 0.0)) {
    vec3 up = vec3(d.x, abs(d.y), d.z);
    col = skyThrough(skyRadiance(up, uPx, false), vec3(0.0), up);
  } else col = skyThrough(skyRadiance(d, uPx, true), cameraPosition, d);
  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * Light shafts, marched against the shadow map: the air the structure shades loses its sun light, or, where nearly all of
 * it is shaded (uShafts below 0), the little the sun reaches gains it. What is taken away is positive.
 */
const VOLUME = /* glsl */ `
${AIR}
uniform sampler2D uDepth;
uniform mat4 uInvVP;
uniform vec3 uCam;
uniform int uShaftSteps;
varying vec2 vUv;

float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

void main() {
  float z = texture(uDepth, vUv).r;
  vec3 dir = normalize((uInvVP * vec4(vUv * 2.0 - 1.0, 0.0, 1.0)).xyz);
  float tScene = 1e9;
  if (!isOpen(z)) { vec4 w = uInvVP * vec4(vUv * 2.0 - 1.0, clipZ(z), 1.0); tScene = length(w.xyz) / w.w; }
  float tW = (uCam.y > 0.0 && dir.y < 0.0) ? uCam.y / -dir.y : 1e9;
  float tMax = min(min(tScene, tW), 26000.0);
  float jit = ign(gl_FragCoord.xy);
  float mu = dot(dir, uHazeDir);
  float ph0 = hg(mu, uG0) * 0.0796;
  vec3 od = vec3(0.0);
  vec3 loss = vec3(0.0);
  if (uShafts == 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float prev = 0.0;
  if (uShafts < 0.0) {
    // A slab of light in the dark can stand anywhere along the way: even steps, no farther than the shadow map knows.
    tMax = min(tMax, 8000.0);
    float ds = tMax / float(uShaftSteps);
    for (int i = 0; i < 64; i++) {
      if (i >= uShaftSteps) break;
      vec3 p = uCam + dir * (float(i) + jit) * ds;
      float e0 = exp(-max(p.y, 0.0) / uH0);
      od += uB0 * e0 * ds;
      // The smoke in it hangs in banks.
      float bank = 0.35 + 1.3 * smoothstep(0.25, 0.75, noise2(p.xz * 0.0031 + p.y * 0.0012) * 0.6 + noise2(p.zy * 0.0083 + p.x * 0.004 + uTime * 0.01) * 0.4);
      loss -= shadowVis(p) * inShadowMap(p) * bank * uSunCol * uB0 * uA0 * e0 * ph0 * exp(-od) * ds;
    }
  } else for (int i = 0; i < 64; i++) {
    if (i >= uShaftSteps) break;
    float f = (float(i) + jit) / float(uShaftSteps);
    float s = tMax * f * f;
    float ds = s - prev;
    prev = s;
    vec3 p = uCam + dir * s;
    float y = max(p.y, 0.0);
    float e0 = exp(-y / uH0);
    od += uB0 * e0 * ds;
    float shade = 1.0 - shadowVis(p);
    if (uSunPath > 0.0) {
      float mist = noise2(p.xz * 0.0023 + vec2(0.008 * uTime, p.y * 0.006));
      float drift = smoothstep(0.22, 0.79, mist) * exp(-y / 110.0);
      shade -= uSunPath * (1.0 - shade) * drift * 0.58 * inShadowMap(p);
    }
    loss += shade * uHazeSun * uB0 * uA0 * e0 * ph0 * exp(-od) * ds;
  }
  gl_FragColor = vec4(loss * abs(uShafts), 1.0);
}
`;

/**
 * The frame: the scene, then the sea where the eye meets it, then the shafts. The sea is a mirror bent by wind chop
 * that fades below a pixel into roughness, over a body of water with a bed: black in the basin, pale stone ribs under
 * the shallows. Wind lays rough patches and calm slicks across it; the structure's shadow darkens body and glitter.
 */
const COMPOSITE = /* glsl */ `
${AIR}
${TONED}
uniform sampler2D uScene;    // toned light, and how much of the pixel it covers of the sea
uniform sampler2D uDepth;
uniform sampler2D uRefl;
uniform sampler2D uTall;     // the mirror at a quarter of its height
uniform sampler2D uTaller;   // and at a sixteenth
uniform sampler2D uVol;
uniform mat4 uInvVP;
uniform mat4 uVPDir;
uniform vec3 uCam;
uniform float uPx;
uniform vec2 uVolTexel;
uniform sampler2D uChop;
uniform float uWind;
uniform float uRipple;
uniform float uGust;
uniform float uFilmed;
uniform vec3 uAbsorb;
uniform vec3 uScatter;
uniform vec4 uBasin;       // half length of its straight sides, radius, z of its middle, depth of the shallows
uniform float uRain;
uniform vec4 uSwell;
uniform vec4 uCalm;        // middle and half size of the water kept from the wind
uniform float uCalmBy;
uniform vec4 uHulls[3];       // place and heading of each hull under way; no heading, no hull
uniform float uReflSize;   // height of the mirror, pixels
uniform float uStreak;     // screen heights per radian
uniform float uSea;        // 0 where the world draws its own water
uniform float uSampled;    // 1 where a pixel of the scene is the mean of several samples
uniform float uFar;        // 1 where the whole structure is seen from outside, kilometres off
uniform vec4 uWave;        // one great swell: a place on its crest, and the way it runs
uniform vec3 uWaveSize;    // how high it stands now, half its width, how much it breaks
varying vec2 vUv;
#ifdef COVER
COVER_GLSL
#endif
#ifdef SHORE
SHORE_GLSL
#endif

${WAKE}
${FROTH}
vec3 offsetAt(vec2 uv, float z) { vec4 w = uInvVP * vec4(uv * 2.0 - 1.0, clipZ(z), 1.0); return w.xyz / w.w; }
float distAt(vec2 uv) { float z = textureLod(uDepth, uv, 0.0).r; return isOpen(z) ? 1e9 : length(offsetAt(uv, z)); }

/** Where the ground point x lies of the swell: metres ahead of its crest, and how much of its height it has across. */
vec2 waveAt(vec2 x) {
  vec2 d = x - uWave.xy;
  float side = dot(d, vec2(-uWave.w, uWave.z));
  // Its ends trail behind its middle.
  return vec2(dot(d, uWave.zw) + side * side * 0.0016, smoothstep(0.0, 0.5, 1.0 - abs(side) / uWaveSize.y));
}
float waveHeight(vec2 x) {
  vec2 w = waveAt(x);
  float e = w.x / (w.x > 0.0 ? 16.0 : 44.0);
  return uWaveSize.x * w.y * exp(-e * e);
}
/** Where the eye's ray meets the swell before it meets the flat sea, or the farthest there is. */
float waveHit(vec3 dir, float flat_) {
  float top = uWaveSize.x + 0.05;
  float t0 = 0.0, t1 = min(flat_, 3000.0);
  if (dir.y < 0.0) t0 = max((uCam.y - top) / -dir.y, 0.0);
  else if (uCam.y > top) return 1e9;
  else if (dir.y > 1e-4) t1 = min(t1, (top - uCam.y) / dir.y);
  // Only the stretch of the ray that crosses the band it stands in.
  float a0 = dot(uCam.xz - uWave.xy, uWave.zw), k = dot(dir.xz, uWave.zw);
  if (abs(k) > 1e-3) {
    float a = (-130.0 - a0) / k, b = (50.0 - a0) / k;
    t0 = max(t0, min(a, b));
    t1 = min(t1, max(a, b));
  } else if (a0 < -130.0 || a0 > 50.0) return 1e9;
  if (t1 <= t0) return 1e9;
  float was = t0;
  for (int i = 1; i <= 36; i++) {
    float t = mix(t0, t1, float(i) / 36.0);
    vec3 p = uCam + dir * t;
    if (p.y < waveHeight(p.xz)) {
      float lo = was, hi = t;
      for (int j = 0; j < 7; j++) {
        float m = 0.5 * (lo + hi);
        vec3 q = uCam + dir * m;
        if (q.y < waveHeight(q.xz)) hi = m; else lo = m;
      }
      return hi;
    }
    was = t;
  }
  return 1e9;
}

/** How hard the wind touches the water here: rough patches that drift, and glassy slicks between them. */
float gusts(vec2 x, float foot) {
  float g = noiseAt(x / uGust + vec2(uTime * 0.006, uTime * 0.002), foot / uGust) * 0.65 + noiseAt(x / (uGust * 0.27) - uTime * 0.012, foot / (uGust * 0.27)) * 0.35;
  return 0.35 + 1.15 * smoothstep(0.3, 0.7, g);
}

/** One octave of wind chop, tile metres across, rotated by cos/sin (ca, sa) and running with it. Adds to lost. */
vec2 chop(vec2 x, vec2 dx, vec2 dy, float tile, vec2 wcs, vec2 tcs, float speed, inout float lost) {
  float ca = wcs.x * tcs.x - wcs.y * tcs.y;
  float sa = wcs.y * tcs.x + wcs.x * tcs.y;
  mat2 R = mat2(ca, -sa, sa, ca);
  vec3 s = textureGrad(uChop, (R * x - vec2(uTime * speed, 0.0)) / tile, R * dx / tile, R * dy / tile).rgb;
  lost += max(s.b - dot(s.rg, s.rg), 0.0) * 0.5;
  return s.rg * R;
}

/** The mirror at uv, smeared up and down at precomputed mip level l in [0, 2]. */
vec4 mirrorAt(vec2 uv, float l) {
  if (l <= 0.0) return textureLod(uRefl, uv, 0.0);
  if (l >= 2.0) return textureLod(uTaller, uv, 0.0);
  vec4 tall = textureLod(uTall, uv, 0.0);
  return l < 1.0 ? mix(textureLod(uRefl, uv, 0.0), tall, l) : mix(tall, textureLod(uTaller, uv, 0.0), l - 1.0);
}

/** The darker of what is mirrored to the left and to the right. */
vec3 beside(vec2 uv) {
  return min(textureLod(uTaller, uv + vec2(0.1, 0.0), 0.0).rgb, textureLod(uTaller, uv - vec2(0.1, 0.0), 0.0).rgb);
}

/** How much of the mirrored light m water at that depth can catch: none of a lamp that floats nearer than the water. */
float beyondWater(vec4 m, float depth) {
  return smoothstep(0.7, 0.95, dot(m.rgb, vec3(0.3333)) * ${NEARNESS}.0 / (max(m.a - 1.0, 1e-6) * depth));
}

/** Slope of the surface: five octaves of chop, the long swell, rain rings. The slope a pixel cannot see is lost. */
vec2 slope(vec2 x, vec2 dx, vec2 dy, float foot, float paws, out float lost) {
  lost = 0.0;
  float amp = uRipple * paws;
  vec2 wcs = vec2(cos(uWind), sin(uWind));
  vec2 g = 0.7 * chop(x, dx, dy, 117.0, wcs, vec2(1.0, 0.0), 3.2, lost)
    + 0.8 * chop(x, dx, dy, 37.0, wcs, vec2(0.8775826, 0.4794255), 1.9, lost)
    + chop(x, dx, dy, 9.7, wcs, vec2(0.9393727, -0.3428978), 1.0, lost)
    + 1.3 * chop(x, dx, dy, 2.9, wcs, vec2(0.9800666, 0.1986693), 0.55, lost)
    + 1.2 * chop(x, dx, dy, 0.83, wcs, vec2(0.8253356, -0.5646425), 0.3, lost);
  g *= amp;
  // The finest wrinkles are never seen one by one, however near the eye: they only soften.
  lost = (lost + 0.35) * amp * amp;
  if (uSwell.x > 0.0) {
    vec2 d0 = vec2(cos(uSwell.z), sin(uSwell.z));
    vec2 d1 = vec2(cos(uSwell.z + 0.45), sin(uSwell.z + 0.45));
    float k0 = uSwell.y;
    float k1 = uSwell.y * 1.37;
    float a = uSwell.x * (1.0 - smoothstep(0.15, 0.6, foot * k1 * 0.15915));
    g += d0 * a * k0 * cos(dot(d0, x) * k0 - sqrt(9.81 * k0) * uTime);
    g += d1 * a * 0.6 * k1 * cos(dot(d1, x) * k1 - sqrt(9.81 * k1) * uTime + 1.3);
  }
  if (uRain > 0.0) {
    for (int l = 0; l < 3; l++) {
      float cell = 0.45 + float(l) * 0.31;
      float fade = 1.0 - smoothstep(cell * 0.12, cell * 0.5, foot);
      lost += uRain * 0.0015 * (1.0 - fade);
      if (fade <= 0.0) continue;
      vec2 q = x / cell + float(l) * 7.31;
      vec2 c = floor(q);
      vec2 f = fract(q) - 0.5;
      vec2 h = hash22(c + float(l) * 13.0);
      float t = fract(uTime * (0.8 + 0.5 * h.x) + h.y);
      vec2 d = f - (hash22(c + 3.7) - 0.5) * 0.4;
      float dist = length(d);
      float wv = dist - t * 0.55;
      float ring = sin(wv * 46.0) * exp(-wv * wv * 90.0) * (1.0 - t) * (1.0 - t);
      g += d / max(dist, 1e-3) * ring * 0.22 * fade * uRain;
    }
  }
  return g;
}

/** Depth of the bed: the basin, 1,100 m and black, cut into a shallow sea a few metres deep. */
float bedDepth(vec2 xz, float foot) {
  float bd = length(vec2(max(abs(xz.x) - uBasin.x, 0.0), xz.y - uBasin.z)) - uBasin.y;
  float shallow = uBasin.w + 2.0 * (noiseAt(xz * 0.004, foot * 0.004) - 0.5) * 2.0;
  return mix(1100.0, shallow, smoothstep(0.0, 24.0, bd));
}

/** Dark salt stone with the foundations' ribs every 140 m, lit by the sun through the water above it. */
vec3 bedLight(vec2 xz, float foot, float d, float vis, vec3 sky) {
  vec2 rib = abs(fract(xz / 140.0 + 0.5) - 0.5) * 140.0;
  float ribs = 1.0 - smoothstep(2.5, 3.5 + foot * 1.5, min(rib.x, rib.y));
  vec3 stone = vec3(0.2, 0.2, 0.18) * (0.75 + 0.5 * noiseAt(xz * 0.05, foot * 0.05)) * (1.0 + 0.35 * ribs);
  float down = max(uSunDir.y, 0.12);
  vec3 sunIn = uSunCol * down * vis * exp(-uAbsorb * d / down);
  return stone * (sunIn + sky * exp(-uAbsorb * d * 1.4));
}

uniform float uCanopyFront;
uniform vec4 uShelter;   // what stands round the water where the mirror does not reach: its light, and how much of the sky it hides
/**
 * The wake of a hull under way, some 4.5 m/s: astern a smooth lane, and at its two edges, 19 degrees out, short steep
 * waves that lean 35 degrees from the course. Waves finer than a pixel roughen it. Returns how calm the lane is, and how white
 * the water churned at the stern.
 */
vec2 hullWake(vec2 x, float foot, inout vec2 g, inout float lost) {
  float calm = 0.0;
  float foam = 0.0;
  for (int i = 0; i < 3; i++) {
    vec2 to = x - uHulls[i].xy, d = uHulls[i].zw;
    float astern = -dot(to, d) + 9.0;
    if (dot(d, d) < 0.5 || astern < 0.0 || astern > 900.0) continue;
    vec2 side = vec2(-d.y, d.x);
    float off = dot(to, side), out_ = abs(off);
    float age = exp(-astern / 320.0);
    float edge = (out_ - 0.35 * astern - 1.0) / (2.0 + 0.07 * astern);
    float arm = exp(-edge * edge) * age;
    float lane = 2.0 + 0.03 * astern;
    calm = max(calm, exp(-off * off / (lane * lane)) * age);
    float churned = (1.2 + 0.012 * astern) * (0.7 + 0.6 * noiseAt(x * 0.35, foot * 0.35));
    foam += exp(-off * off / (churned * churned)) * exp(-astern / 110.0) * smoothstep(8.0, 20.0, astern);
    float k = 0.72;
    vec2 way = d * 0.819 + side * sign(off) * 0.574;
    float seen = 1.0 - smoothstep(1.5, 5.0, foot);
    g += way * 0.13 * arm * seen * cos(k * dot(to, way));
    lost += 0.012 * arm * (1.0 - seen);
  }
  return vec2(calm, foam);
}

vec3 water(vec3 W, vec2 dx, vec2 dy, vec3 dir, float tW, float foot, float tScene) {
  // The last few kilometres dissolve into the same ray the sky draws.
  vec3 rim;
  if (tW > 24000.0) {
    rim = skyThrough(skyRadiance(dir, uPx, false), uCam, dir);
    if (tW >= 60000.0) return rim;
  }
  vec2 lee = abs(W.xz - uCalm.xy) - uCalm.zw;
  float lost;
  float roughen = 0.0;
  vec2 hg_ = vec2(0.0);
  vec2 hulls = hullWake(W.xz, foot, hg_, roughen);
  float paws = gusts(W.xz, foot) * (1.0 - 0.75 * hulls.x) * (1.0 - uCalmBy * (1.0 - smoothstep(-90.0, 60.0, max(lee.x, lee.y))));
  vec2 g = slope(W.xz, dx, dy, foot, paws, lost) + hg_;
  lost += roughen;
  vec2 wg;
  wakeHeight(W.xz, wg);
  // A steep wake tilts the mirror toward the dark water below; past a gentle slope it only roughens.
  float wl = length(wg);
  g += wg * min(1.0, 0.09 / max(wl, 1e-4));
  float foam = 0.0, stands = 0.0;
  if (uWaveSize.x > 0.05) {
    stands = waveHeight(W.xz);
    float e = 0.6;
    g += vec2(waveHeight(W.xz + vec2(e, 0.0)) - stands, waveHeight(W.xz + vec2(0.0, e)) - stands) / e;
    vec2 at = waveAt(W.xz);
    // It breaks along its lip, and the broken water runs down its face and lies in streaks behind it.
    float lace = fbm2(vec2(dot(W.xz, vec2(-uWave.w, uWave.z)) * 0.16, at.x * 0.05 + uTime * 0.7));
    float lip = exp(-pow(abs((at.x - 3.0) / 5.0), 2.0)), face = (1.0 - smoothstep(4.0, 26.0, at.x)) * step(0.0, at.x), wash = smoothstep(-90.0, -4.0, at.x) * step(at.x, 0.0) * smoothstep(4.0, 60.0, tW);
    foam = clamp((lip * 1.25 + face * 0.55 + wash * 0.36) * smoothstep(0.62 - 0.35 * lip, 0.86, lace + 0.24 * lip), 0.0, 1.0) * at.y * uWaveSize.z;
  }
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 v = -dir;
  float ndv = max(dot(n, v), 1e-3);
  // Exact for a flat mirror, then bent by the slope: the reflected ray tilts up and down by twice the slope along
  // the view, and only a little sideways at a grazing look, which is what stretches reflections into long streaks.
  vec3 dl = dir + vec3(2.0 * dir.y * g.x, -2.0 * dot(dir.xz, g), 2.0 * dir.y * g.y);
  // Ripples too small to see still tilt the mirror. Of their facets the eye sees most of those that lean toward it, so
  // a rough sea draws every light into a long streak that runs down toward the viewer.
  // Far off, the waves hide one another's steep faces, so the streak holds together.
  float hold = smoothstep(300.0, 1200.0, tW);
  float sig = sqrt(lost) * mix(0.9, 0.58, hold);
  float span = 12.0 / float(TAPS) * sig * uStreak * uReflSize;
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  vec3 far = vec3(dl.x, abs(dl.y) + 2.0 * sig, dl.z);
  float roof = roofCover(W, far);
  vec3 skyRay = normalize(far);
  vec3 beyond = panoAt(skyRay, 4.0) * mix(vec3(1.0), vec3(0.02, 0.05, 0.035), roof);
  float depth = tW * (uVPDir * vec4(dir, 0.0)).w;
  beyond = skyThrough(beyond, W, skyRay);
  beyond = mix(beyond, uShelter.rgb, uShelter.a);
  float ml = clamp(log2(max(span, 1.0)) * 0.5, 0.0, 2.0);
  float decay = mix(1.4, 0.5, hold);
  vec4 clipBase = uVPDir * vec4(dl.x, 0.0, dl.z, 0.0);
  vec3 refl = vec3(0.0);
  float F = 0.0;
  float wsum = 1e-4;
  for (int k = 0; k < TAPS; k++) {
    float t = (float(k) + 0.5 + jit * 0.7) / float(TAPS) * 6.0 - 3.0;
    float s = sig * t;
    float w = exp(-abs(t) * decay) * max(ndv + s, 0.0);
    if (w <= 0.0) continue;
    float f = uFilmed + (1.0 - uFilmed) * pow(1.0 - min(ndv + s, 1.0), 4.65);
    vec4 clip = clipBase - uVPDir[1] * abs(-dl.y + 2.0 * s);
    vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
    float inside = clip.w > 0.0 ? smoothstep(0.0, 0.06, min(uv.y, 1.0 - uv.y)) : 0.0;
    uv = clamp(uv, 0.001, 0.999);
    vec4 m = mirrorAt(uv, ml);
    float past = beyondWater(m, depth);
    if (past < 1.0) m.rgb = mix(beside(uv), m.rgb, past);
    refl += mix(beyond, m.rgb, inside) * f * w;
    F += f * w;
    wsum += w;
  }
  refl /= wsum;
  F /= wsum;
  // Far off, crests steep enough to catch what stands lit at the waterline are few but bright: against the dark they
  // carry it down the water in one long broken column.
  if (uFar > 0.0) {
    float fall = max(-dl.y, 0.0);
    vec3 lit = vec3(0.0);
    vec3 behind = panoAt(vec3(dl.x, 0.02, dl.z), 5.0) * 0.85;
    vec4 farBase = uVPDir * vec4(normalize(vec3(dl.x, 0.0, dl.z)), 0.0);
    for (int k = 0; k < 4; k++) {
      vec4 clip = farBase - uVPDir[1] * (0.006 + 0.012 * (float(k) + jit));
      vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
      vec3 dark = beside(uv);
      vec4 seen = textureLod(uTall, uv, 0.0);
      float l = dot(seen.rgb, vec3(0.3333));
      lit += beyondWater(seen, depth) * seen.rgb / max(l, 1e-3) * clamp(l - dot(max(dark, behind), vec3(0.3333)), 0.0, 0.4) * 0.25;
    }
    refl += lit * uFar * 2.3 * exp(-fall / 0.17) * smoothstep(0.0, 0.03, fall) * (0.35 + 1.3 * smoothstep(-1.0, 1.0, dot(normalize(dir.xz), g) / uRipple));
  }

  vec3 L = uSunDir;
  // The sun's own width softens the edge of a shadow this long; close by, what throws it stands near.
#if SHADES > 0
  vec3 reach = normalize(vec3(L.x, 1e-5, L.z)) * min(tW * 0.12, 130.0);
  float vis = 0.0;
  if (max(uSunCol.r, max(uSunCol.g, uSunCol.b)) > 0.0) for (int k = -SHADES; k <= SHADES; k++) {
    float t = float(k) / float(SHADES + 1);
    vis += (1.0 - t * t) * (1.0 - t * t) * 0.9375 / float(SHADES + 1) * shadowVis(W + reach * t);
  }
#else
  float vis = 1.0;
#endif
  vec3 sky = skyAt(W, vec3(0.0, 1.0, 0.0));
  vec3 spec = vec3(0.0);
  if (L.y > -0.02) {
    float a = clamp(0.009 + sqrt(lost) * 1.34, 0.009, 0.5);
    float a2 = a * a;
    vec3 h = normalize(L + v);
    float ndh = max(dot(n, h), 0.0);
    float den = ndh * ndh * (a2 - 1.0) + 1.0;
    float D = a2 / (PI * den * den);
    float fh1 = 1.0 - clamp(dot(h, v), 0.0, 1.0);
    float fh2 = fh1 * fh1;
    float Fh = 0.02 + 0.98 * fh2 * fh2 * fh1;
    spec = min(uSunCol * D * Fh / (4.0 * ndv + 2.0 * a), uSunCol * uSunDisc * 0.4) * vis * smoothstep(-0.02, 0.03, L.y) * (1.0 - uShelter.a);
  }

  // Preserve the dark gaps between wavelets when looking straight into the sunset.
  // The sightline through the wings is narrow even high above the water.
  if (uSunPath > 0.0) {
    vec3 sight = uLampAt - uCam;
    float miss = length(cross(dir, sight));
    float wing = (1.0 - smoothstep(3.0, 11.0, miss)) * step(0.0, dot(dir, sight));
    spec /= 1.0 + uSunPath * spec.r * (0.048 + 1.35 * wing);
  }
  // The light the Voyager carries, broken on the near ripples.
  if (distance(W, uLampAt) < 40.0) {
    vec3 l;
    vec3 e = lampAt(W, l) * 0.3;
    float a2 = 0.0009 + lost * 2.0;
    vec3 hv = normalize(l + v);
    float ndh = max(dot(n, hv), 0.0);
    float den = ndh * ndh * (a2 - 1.0) + 1.0;
    float fl1 = 1.0 - clamp(dot(hv, v), 0.0, 1.0);
    float fl2 = fl1 * fl1;
    spec += e * a2 / (PI * den * den) * (0.02 + 0.98 * fl2 * fl2 * fl1) / (4.0 * max(ndv, 0.15)) * max(dot(n, l), 0.0);
  }

  if (uGlint.g > 0.0) {
    vec3 h = normalize(uHazeDir + v);
    float ndh = max(dot(n, h), 0.0);
    float a2 = 0.003 + lost;
    float den = ndh * ndh * (a2 - 1.0) + 1.0;
    spec += uGlint * a2 / (PI * den * den) * F / (4.0 * ndv);
  }

  // What lies under: refracted a little, losing light along the bent path down through the water to the bed.
  vec2 uvR = vUv - g * 0.02;
  float tR = distAt(uvR);
  if (tR < tW) { uvR = vUv; tR = tScene; }
  float cosE = sqrt(max(1.0 - dir.y * dir.y, 0.0));
  float cosT = sqrt(max(1.0 - (cosE / 1.333) * (cosE / 1.333), 0.05));
  float bed = bedDepth(W.xz + dir.xz / max(cosT, 0.2) * 2.0, foot);
#ifdef SHORE
  vec2 strand = shoreAt(W.xz);
#endif
  float down = min(max(tR - tW, 0.0) * max(-dir.y, 0.1), bed);
  vec3 floorCol = down < bed - 0.01 ? untoned(textureLod(uScene, uvR, 0.0).rgb) : bedLight(W.xz, foot, bed, vis, sky);
  vec3 Tw = exp(-uAbsorb * min(down / cosT, 1e4));
  // Under the glass the low sky still comes in from the sides.
  vec3 body = uScatter * (sky + 0.35 * uAmb * roofCover(W, vec3(0.0, 1.0, 0.0)) + uSunCol * max(L.y, 0.0) * vis) / max(uAbsorb, vec3(0.01));
  vec3 under = mix(floorCol * Tw + body * (1.0 - Tw), 0.55 * (sky + 0.5 * uAmb + uSunCol * 0.3 * vis), hulls.y * 0.6);
  // Moving folds of sunlight just under the clear water of the Meridian.
#ifdef SHORE
  if (strand.x > -12.0 && tW < 900.0) {
    // Fine folds close by, and wide slow ones that carry the light on past them.
    vec2 q = W.xz * 0.36 + g * 3.5, wide = W.xz * 0.095 + g * 1.6;
    float ridge = tW < 250.0 ? abs(noiseAt(q + uTime * 0.13, foot * 0.28) - noiseAt(q.yx * 1.3 - uTime * 0.09, foot * 0.36)) : 1.0;
    float fold = abs(noiseAt(wide + uTime * 0.04, foot * 0.095) - noiseAt(wide.yx * 1.4 - uTime * 0.03, foot * 0.13));
    vec3 net = vec3(0.052, 0.094, 0.078) * exp(-ridge * ridge * 420.0) * (1.0 - smoothstep(50.0, 250.0, tW)) + vec3(0.040, 0.082, 0.064) * exp(-fold * fold * 260.0) * (1.0 - smoothstep(300.0, 900.0, tW));
    under += net * (0.3 + 0.7 * vis) * smoothstep(-12.0, -3.0, strand.x);
  }
#endif
  // Steep lips of the travelling wake entrain air. The old ripples keep their reflection.
  float white = 0.0;
  // A wake is young froth: patches still full of bubbles, so a finer net is torn out of the broad one.
  if (wl > 0.02) {
    float thick = smoothstep(0.02, 0.16, wl);
    white = froth(W.xz * 2.7, foot * 2.7, 0.8 * thick) * (0.42 + 0.68 * froth(W.xz * 11.0, foot * 11.0, 0.3 + 0.4 * thick));
  }
#ifdef SHORE
  if (strand.x > -6.0 || strand.y > 0.0) {
    float thick = breaking(W.xz, -strand.x, strand.y, foot);
    if (thick > 0.01) white = max(white, froth(W.xz, foot, thick));
  }
#else
  // Shallows use the unbent depth: refracted edges would put foam on the dry stone. A thin lip laps at what stands
  // in the water and draws back, and leaves a broken line behind it; the shoals themselves stay clear.
  float shoal = (tScene - tW) * max(-dir.y, 0.09);
  if (shoal < 0.6 && tW < 420.0) {
    float lap = 0.13 + 0.08 * sin(0.9 * uTime + 7.0 * noiseAt(W.xz * 0.11, foot * 0.11));
    float left = 1.0 - smoothstep(0.0, 0.07, abs(shoal - lap - 0.16));
    white = max(white, froth(W.xz * 1.8, foot * 1.8, (1.0 - smoothstep(140.0, 420.0, tW)) * max(0.7 * (1.0 - smoothstep(0.0, lap, shoal)), 0.45 * left)));
  }
#endif
  if (white > 0.0) {
    refl = mix(refl, (sky + uAmb + uSunCol * 0.19 * vis) * 0.72, white);
    spec *= 1.0 - white;
    under *= 1.0 - white;
  }
  // The low sun shines through the swell's thin top, and lies white on what has broken.
  if (stands > 0.05) {
    float thin = stands / 6.0;
    under += uSunCol * vec3(0.03, 0.2, 0.15) * thin * thin * (0.25 + pow(max(dot(dir, L), 0.0), 2.0)) * (0.3 + 0.7 * vis);
    under = mix(under, 0.75 * (sky + 0.6 * uAmb + uSunCol * (0.12 + 0.5 * vis)), foam);
    refl *= 1.0 - 0.8 * foam;
    spec *= 1.0 - foam;
  }

  vec3 T;
  vec3 I;
  hazeSeg(uCam, dir, tW, T, I);
  if (uCanopyFront > 0.0) {
    float distanceToLight = abs(length(W.xz) - uCanopyFront);
    float band = (1.0 - smoothstep(10.0, 90.0, distanceToLight)) * smoothstep(0.0, 80.0, uCanopyFront);
    // The first light comes over the ripples as a net of gold, never as a sheet.
    float net = abs(noiseAt(W.xz * 0.17 + uTime * 0.05, foot * 0.17) - noiseAt(W.zx * 0.23 - uTime * 0.045, foot * 0.23));
    refl += vec3(0.67, 0.37, 0.075) * band * (0.16 + 1.9 * exp(-net * mix(16.0, 3.0, smoothstep(0.3, 3.0, foot))));
    // From over the roof one sees the noon in the water itself.
    refl += uScatter * 3.4 * smoothstep(700.0, 1300.0, uCam.y) * smoothstep(0.0, 120.0, uCanopyFront - length(W.xz)) * exp(-length(W.xz) / 1500.0);
  }
  vec3 surface = (refl + (1.0 - F) * under + spec) * T + I;
  return tW > 24000.0 ? mix(surface, rim, smoothstep(24000.0, 60000.0, tW)) : surface;
}

/** Light added to dark air ends sharply at whatever stands before it: the small picture is taken up by depth, a wide soft tent of it. */
vec3 shaftsByDepth(float here) {
  vec2 g = vUv / uVolTexel - 0.5;
  vec2 i = floor(g + 0.5);
  vec3 sum = vec3(0.0);
  float all = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 at = i + vec2(x, y);
    vec2 uv = (at + 0.5) * uVolTexel;
    float z = texture(uDepth, uv).r;
    float d = isOpen(z) ? 2e4 : min(length(offsetAt(uv, z)), 2e4);
    vec2 t = max(1.5 - abs(at - g), 0.0);
    float w = t.x * t.y * (exp(-12.0 * abs(d - here) / here) + 1e-4);
    sum += texture(uVol, uv).rgb * w;
    all += w;
  }
  return sum / all;
}

/** One over the way to what stands at that depth, near enough to tell an edge by. */
float nearness(float z) { return uReversed > 0.5 ? z : 1.0 - z; }
bool apart(float a, float b) { return max(a, b) > 1.1 * min(a, b); }

/**
 * At the outline of what stands before drowned ground a pixel's samples hold both, and the sea would lie over all of it or
 * none. What is clear of the edge to either side tells how much is which: the ground is taken out, for the sea to fill.
 */
void parted(inout vec4 scene, inout float tScene, inout float tBed, vec3 dir, float z) {
  ivec2 at = ivec2(gl_FragCoord.xy);
  float here = nearness(z);
  for (int i = 0; i < 4; i++) {
    ivec2 o = ivec2(i < 2 ? i * 2 - 1 : 0, i < 2 ? 0 : i * 2 - 5);
    float zN = texelFetch(uDepth, at + o, 0).r;
    if (!apart(here, nearness(zN)) || isOpen(zN) || apart(here, nearness(texelFetch(uDepth, at - o, 0).r))) continue;
    float tN = length(offsetAt(vUv, zN));
    float front = min(tScene, tN), back = max(tScene, tN);
    if (uCam.y + dir.y * front <= 0.0 || uCam.y + dir.y * back > 0.0) continue;
    if (tN < tScene) o = -o;
    vec3 ground = texelFetch(uScene, at + o, 0).rgb, across = texelFetch(uScene, at - o, 0).rgb - ground;
    // The depth is that of one sample, so at least a quarter is of its kind; and it is all there is to go by where the two look alike.
    float low = tScene > front ? 0.0 : 0.25;
    float share = clamp((dot(scene.rgb - ground, across) + 0.004 * (low + 0.375)) / (dot(across, across) + 0.004), low, low + 0.75);
    scene = vec4(max(scene.rgb - ground * (1.0 - share), 0.0), share);
    tScene = front;
    tBed = back;
    return;
  }
}

void main() {
#ifndef COVER
  // The lake and the sanctuary already have water and atmosphere in the scene.
  if (uSea < 0.5) {
    gl_FragColor = vec4(untoned(texture(uScene, vUv).rgb), 1.0);
    return;
  }
#endif
  float z = texture(uDepth, vUv).r;
  vec3 dir = normalize((uInvVP * vec4(vUv * 2.0 - 1.0, 0.0, 1.0)).xyz);
  float tScene = isOpen(z) ? 1e9 : length(offsetAt(vUv, z));
  vec4 scene = texture(uScene, vUv);
  float tBed = tScene;
  if (uSampled * uSea > 0.5 && uCam.y > 0.0 && dir.y < 0.0 && !isOpen(z)) parted(scene, tScene, tBed, dir, z);
  vec3 col = scene.rgb;
#ifdef COVER
  // What hangs before the scene hides it here, and hides what is behind the scene below.
  float tEdge = tScene;
  if (isOpen(z) && scene.a > 0.002 && scene.a < 0.998) {
    for (int i = 0; i < 4; i++) tEdge = min(tEdge, distAt((gl_FragCoord.xy + vec2(i < 2 ? i * 2 - 1 : 0, i < 2 ? 0 : i * 2 - 5)) / vec2(textureSize(uDepth, 0))));
  }
  vec4 before = coverAt(vUv, tEdge), all = coverAt(vUv, 1e9);
  col = col * (1.0 - before.a) + toned(before.rgb / max(before.a, 1e-4)) * before.a * scene.a;
#endif
  float tW = (uCam.y > 0.0 && dir.y < 0.0) ? uCam.y / -dir.y : 1e9;
  bool swell = false;
  if (uWaveSize.x > 0.05 && uCam.y > 0.0) {
    float tS = waveHit(dir, tW);
    swell = tS < tW;
    tW = min(tW, tS);
  }
  vec3 W = uCam + dir * min(tW, 5e5);
  vec2 dx = dFdx(W.xz);
  vec2 dy = dFdy(W.xz);
  if (uSea > 0.5 && tW < 5e5) {
    // The sea fills what the scene leaves of the pixel, and lies over whatever stands below the waterline.
    float cover = scene.a;
    if (swell && tW < tScene) {
      cover = 0.0;
      col = vec3(0.0);
    } else if (!isOpen(z)) {
      float above = uCam.y + dir.y * tScene;
      float px = tScene * uPx;
      if (above < px * 0.5) {
        float dry = clamp(above / px + 0.5, 0.0, 1.0);
        cover *= dry;
        col *= dry;
      }
    } else if (cover > 0.002) {
      // A sliver of something drowned is no part of the picture.
      float drowned = 0.0, dry = 0.0;
      for (int i = 0; i < 4; i++) {
        float zN = texelFetch(uDepth, ivec2(gl_FragCoord.xy) + ivec2(i < 2 ? i * 2 - 1 : 0, i < 2 ? 0 : i * 2 - 5), 0).r;
        if (isOpen(zN)) continue;
        if (uCam.y + offsetAt(vUv, zN).y > 0.0) dry = 1.0; else drowned = 1.0;
      }
      if (drowned > dry) { cover = 0.0; col = vec3(0.0); }
    }
#ifdef COVER
    if (cover < 0.998) {
      vec3 sea = all.a > 0.995 ? vec3(0.0) : water(W, dx, dy, dir, tW, tW * uPx / max(-dir.y, 0.015), tBed);
      col += toned(sea * (1.0 - all.a) + all.rgb) * (1.0 - cover);
    }
#else
    // What the scene holds past its cover is added light, and the sea goes under that as a screen.
    if (cover < 0.998) col += toned(water(W, dx, dy, dir, tW, tW * uPx / max(-dir.y, 0.015), tBed)) * (1.0 - cover) * (1.0 - clamp(col - cover, 0.0, 1.0));
#endif
  }
  col = untoned(col);
  if (uShafts == 0.0) {
    gl_FragColor = vec4(col, 1.0);
    return;
  }
  vec2 o = uVolTexel * 0.5;
  vec3 loss = 0.25 * (texture(uVol, vUv + vec2(-o.x, -o.y)) + texture(uVol, vUv + vec2(o.x, -o.y)) + texture(uVol, vUv + vec2(-o.x, o.y)) + texture(uVol, vUv + vec2(o.x, o.y))).rgb;
  if (uShafts < 0.0) loss = shaftsByDepth(min(min(tScene, tW), 2e4));
  col = max(col - loss, col * 0.15);
  gl_FragColor = vec4(col, 1.0);
}
`;

/** A quarter of the height and all of the width: the mirror smeared up and down, which is how a rough sea smears it. */
const TALL = /* glsl */ `
uniform sampler2D uSrc;
uniform float uTexel;
varying vec2 vUv;
void main() {
  vec4 c = vec4(0.0);
  for (int i = 0; i < 4; i++) c += 0.25 * texture(uSrc, vUv + vec2(0.0, (float(i) - 1.5) * 1.5 * uTexel));
  gl_FragColor = c;
}
`;

const DOWN = /* glsl */ `
uniform sampler2D uSrc;
uniform vec2 uTexel;
uniform float uKaris;
varying vec2 vUv;
// One bad pixel must not spread through the bloom, nor through the rain that is lit by it, into every later frame.
vec3 tap(vec2 o) { return clamp(texture(uSrc, vUv + o * uTexel).rgb, 0.0, 6e4); }
float w(vec3 c) { return uKaris > 0.5 ? 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722))) : 1.0; }
void main() {
  vec3 a = tap(vec2(-1.0, -1.0)), b = tap(vec2(1.0, -1.0)), c = tap(vec2(-1.0, 1.0)), d = tap(vec2(1.0, 1.0));
  float wa = w(a), wb = w(b), wc = w(c), wd = w(d);
  gl_FragColor = vec4((a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd), 1.0);
}
`;

const UP = /* glsl */ `
uniform sampler2D uSmall;
uniform sampler2D uSame;
uniform vec2 uTexel;
uniform float uWeight;
varying vec2 vUv;
void main() {
  // Pair the taps of the 1:2:1 tent in each axis. At phase f the four
  // neighbouring texels contribute (1-f, 2-f, 1+f, f) / 4.
  vec2 f = fract(vUv / uTexel - 0.5);
  vec2 w = (1.0 + 2.0 * f) * 0.25;
  vec2 a = vUv - ((1.0 - f) / (3.0 - 2.0 * f) + f) * uTexel;
  vec2 b = vUv + (1.0 + f / (1.0 + 2.0 * f) - f) * uTexel;
  vec3 top = mix(texture(uSmall, a).rgb, texture(uSmall, vec2(b.x, a.y)).rgb, w.x);
  vec3 bottom = mix(texture(uSmall, vec2(a.x, b.y)).rgb, texture(uSmall, b).rgb, w.x);
  gl_FragColor = vec4(texture(uSame, vUv).rgb + mix(top, bottom, w.y) * uWeight, 1.0);
}
`;

const FINAL = /* glsl */ `
${GRADE}
uniform sampler2D uHdr;
uniform vec2 uFootprint;
uniform sampler2D uBloom;
uniform float uBloomMix;
uniform vec4 uGlare;         // the sun on the screen, the shape of the frame, how much it dazzles
uniform float uExposure;
uniform float uContrast;
uniform float uSat;
uniform vec3 uShadowTint;
uniform vec3 uHighTint;
uniform float uVignette;
uniform float uFilm;
varying vec2 vUv;
float tri(vec2 p) { float a = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); float b = fract(sin(dot(p + 0.37, vec2(39.3468, 11.135))) * 24634.6345); return a + b - 1.0; }
void main() {
  // On a single-sample target, soften one-pixel steps in the grade without another full-size pass.
  vec3 c;
  if (uFootprint.x > 0.0) {
    vec2 r = uFootprint * vec2(1.0, -1.0);
    c = (texture(uHdr, vUv - r).rgb + texture(uHdr, vUv + r).rgb
       + texture(uHdr, vUv - uFootprint).rgb + texture(uHdr, vUv + uFootprint).rgb) * 0.25;
  } else c = texture(uHdr, vUv).rgb;
  vec3 b = texture(uBloom, vUv).rgb;
  // Near the sun its light spills over every edge, and fades with distance from it.
  float glare = uGlare.w * exp(-length((vUv - uGlare.xy) * vec2(uGlare.z, 1.0)) / 0.11);
  c = (mix(c, b, uBloomMix) + b * glare) * uExposure;
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVignette * dot(q, q) * 1.6;
  c = uFilm > 0.0 ? agx(c, uFilm) : neutral(max(c, 0.0));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(uShadowTint, uHighTint, smoothstep(0.02, 0.5, l));
  c = mix(vec3(l), c, uSat);
  c = toSrgb(clamp(c, 0.0, 1.0));
  vec3 s = c * c * (3.0 - 2.0 * c);
  c = mix(c, s, uContrast);
  c += tri(gl_FragCoord.xy) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}
`;

/** `shell` is the Voyager's picture of what stands round it, which whoever draws the frame asks for: `voyager.light`. */
export type PassName = 'shell' | 'cover' | 'wake' | 'reflection' | 'floor' | 'main' | 'volume' | 'composite' | 'weather' | 'bloom+grade';
const PASSES: PassName[] = ['shell', 'cover', 'wake', 'reflection', 'floor', 'main', 'volume', 'composite', 'weather', 'bloom+grade'];

/** GPU time per pass from EXT_disjoint_timer_query_webgl2, kept as rolling samples. */
class Timers {
  private ext: any;
  private pending: { name: PassName; query: WebGLQuery }[] = [];
  readonly samples: Record<PassName, number[]> = Object.fromEntries(PASSES.map((p) => [p, []])) as any;
  private open: WebGLQuery | null = null;
  enabled = false;
  constructor(private gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  }
  get available() {
    return !!this.ext;
  }
  begin(name: PassName) {
    if (!this.enabled || !this.ext) return;
    const q = this.gl.createQuery()!;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.open = q;
    this.pending.push({ name, query: q });
  }
  end() {
    if (!this.open) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.open = null;
  }
  poll() {
    if (!this.waiting) return;
    const disjoint = this.gl.getParameter(this.ext.GPU_DISJOINT_EXT);
    while (this.pending.length) {
      const { name, query } = this.pending[0]!;
      if (!this.gl.getQueryParameter(query, this.gl.QUERY_RESULT_AVAILABLE)) break;
      const ns = this.gl.getQueryParameter(query, this.gl.QUERY_RESULT) as number;
      if (!disjoint) this.samples[name].push(ns / 1e6);
      this.gl.deleteQuery(query);
      this.pending.shift();
    }
  }
  get waiting() {
    return this.pending.length > 0;
  }
  reset() {
    for (const p of PASSES) this.samples[p] = [];
  }
}


/** What a world hands the pipeline: everything drawn and mirrored, and where its structure stands. */
export interface Scenery {
  group: Object3D;
  /** What the Voyager's shell mirrors and is lit by, in its own small picture of the world: the few great shapes, the sea's stand-in and the lamps. The sky is there already. */
  shell: Object3D[];
  /** Holds every mesh that throws a shadow; it is drawn on layer CASTS. */
  bounds: Sphere;
  /** Height of the eye above which nobody can read the mirror in the water, and it is not drawn; never when left out. */
  mirrorBelow?: number;
  /** The basin: half length of its straight sides, radius, z of its middle; and the depth of the shallow sea. */
  basin: readonly [number, number, number, number];
  /** The world draws its own water and its own air: the height its mirror lies at. The pipeline then lays no sea and no
   * shafts, and hands the mirror to every material as uMirror, uMirrorTall and uMirrorTaller, read through uMirrorVP. */
  waterline?: number;
  /** The water it draws itself shows the wake. */
  wakes?: boolean;
  /** An opaque dome fills the sky in both the main view and the reflection. */
  ownSky?: boolean;
  /** A wet floor, the height it lies at, the ground it covers, and from how near (in metres) it gets a mirror of its own. */
  floor?: { y: number; over: Box3; near: number };
  /** Called with true before a mirror in water is drawn and with false after: a world may leave out what the water is too rough to show. */
  mirrors?: (on: boolean) => void;
  /** The water is so rough that where mirrors take turns its own may rest every second frame. */
  rough?: boolean;
  /** Water that something standing in it keeps from the wind: middle, half its size, and the share of the chop it loses. */
  calm?: { x: number; z: number; half: readonly [number, number]; share: number };
  /** Told where the eye is before a frame is drawn, to leave out what only an eye elsewhere can see. */
  meet?: (eye: Vector3) => void;
  /** How far the eye opens where it stands, 1 for the hour's own exposure. */
  opens?: (eye: Vector3) => number;
  cover?: Cover;
  /** Islands and walls the sea breaks on. */
  shore?: Shore;
}

/**
 * A place closed off from the world: a room, or the water under the sea. While the eye is in it, it alone is drawn, by
 * surfaces that carry their own light and air, in two passes at most and the grade. The world's sun does not reach it: a
 * thing that comes in from the world is lit by what stands round it here.
 */
export interface Place {
  root: Object3D;
  /** What the Voyager's shell mirrors here; all of it when left out. */
  shell?: readonly Object3D[];
  /** Height of a level mirror in it: its surfaces find their upside-down picture in uFloor, pixel for pixel. */
  mirror?: number | undefined;
  /** A window on the world it is closed off from: the world is drawn into `to`, as light, from `camera`, whenever that is stale. */
  window?: { camera: PerspectiveCamera; to: WebGLRenderTarget; stale: boolean };
  grade: AirSettings['grade'];
}

/**
 * A body of cloud or fog that a world draws itself, before the frame is put together. `glsl` defines
 * `vec4 coverAt(vec2 uv, float t)`: the light of it, premultiplied, and how much it hides, between the eye and t metres off.
 */
export interface Cover {
  glsl: string;
  uniforms: Shared;
  setSize(width: number, height: number): void;
  draw(renderer: WebGLRenderer, camera: PerspectiveCamera): void;
}

/** How much taller than the frame a floor's mirror looks: what hangs over the frame still shows underfoot. */
const FLOOR_VIEW = 1.35;

const NO_SUN = new Color(0, 0, 0);

/** Meshes on this layer throw the sun's shadow. */
export const CASTS = 1;

/** Whether the eye is still so nearly where it was that a mirror drawn then serves. The higher it is, or the rougher the water, the less a step shows. */
function near(then: Matrix4 | null, camera: PerspectiveCamera, rough = false): boolean {
  if (!then) return false;
  const a = then.elements;
  const b = camera.matrixWorld.elements;
  return Math.hypot(a[12]! - b[12]!, a[13]! - b[13]!, a[14]! - b[14]!) < (rough ? 20 : 0.02 * Math.max(b[13]!, 25)) && a[8]! * b[8]! + a[9]! * b[9]! + a[10]! * b[10]! > 0.99;
}

export class Pipeline {
  readonly shared: Shared;
  readonly scene = new Scene();
  /** Everything that is mirrored in the water: structure and craft. */
  readonly mirror = new Group();
  /** Light that hangs in the air. It is laid on the finished picture, where no sea can be drawn over it. */
  readonly aloft = new Scene();
  /** How far the picture stands above the rules, metres. */
  lift = 0;
  readonly timers: Timers;
  readonly wake: Wake;
  private samples = new Samples();
  private sky: Mesh;
  private main!: WebGLRenderTarget;
  private refl!: WebGLRenderTarget;
  private talls: WebGLRenderTarget[] = [];
  private floor!: WebGLRenderTarget;
  private floorTalls: WebGLRenderTarget[] = [];
  private floorCam = new PerspectiveCamera();
  private vol!: WebGLRenderTarget;
  private hdr!: WebGLRenderTarget;
  private downs: WebGLRenderTarget[] = [];
  private ups: WebGLRenderTarget[] = [];
  private shadow: WebGLRenderTarget;
  private volume: Pass;
  private composite: Pass;
  private tall: Pass;
  private down: Pass;
  private up: Pass;
  private final: Pass;
  private upscale: Pass;
  /** The finished picture, where it is drawn smaller than the screen. */
  private picture: WebGLRenderTarget | null = null;
  private scenery: Scenery | null = null;
  /** The plan of its shore, from above. */
  private plan: WebGLRenderTarget | null = null;
  private grade: AirSettings['grade'] | null = null;
  /** How finely the sea is worked out. */
  private readonly sea: { TAPS: number; SHADES: number };
  private readonly placeScene = new Scene();
  private readonly placeMirror = new Group();
  private weather: WeatherLayer | null = null;
  private loading = 0;
  private failed: unknown;
  private beginning: Promise<void> | null = null;
  private begun = false;
  private after: Promise<unknown> | null = null;
  private plain: (wear: boolean) => void = () => {};
  private shadowStale = false;
  private generation = 0;
  private skyReady = false;
  private nextSky: string | null = null;
  private textures = new Map<string, Promise<Texture>>();
  private readonly takes: (texture: Texture) => void;
  private width = 1;
  private height = 1;
  private shadowCam = new OrthographicCamera();
  private shadowDepth = new MeshDepthMaterial();
  private readonly shadowDir = new Vector3();
  private readonly shadowMeshes: Mesh[] = [];
  private readonly shadowMaterials: Mesh['material'][] = [];
  private readonly scratchV = new Vector3();
  private invVP = new Matrix4();
  private vpDir = new Matrix4();
  /** Where the eye was when each mirror was last drawn, and whose turn it is. */
  private seaEye: Matrix4 | null = null;
  private floorEye: Matrix4 | null = null;
  private odd = false;
  private readonly glare = new Vector3();
  /** Set when the first whole picture is with the card, null once it is marked as shown. */
  private shown: WebGLSync | null | undefined;

  constructor(
    readonly renderer: WebGLRenderer,
    readonly quality: Quality,
  ) {
    renderer.autoClear = false;
    this.takes = onArrival((t) => {
      t.anisotropy = Math.min(t.anisotropy, quality.surface);
      renderer.initTexture(t);
      const { width, height } = t.image as ImageBitmap;
      (t.image as ImageBitmap).close();
      t.image = { width, height };
    });
    this.timers = new Timers(renderer.getContext() as WebGL2RenderingContext);
    this.shadow = new WebGLRenderTarget(quality.shadowMap, quality.shadowMap, { depthBuffer: true });
    this.shadow.depthTexture = new DepthTexture(quality.shadowMap, quality.shadowMap, FloatType);
    this.shadow.depthTexture.minFilter = this.shadow.depthTexture.magFilter = NearestFilter;
    this.shadowCam.layers.set(CASTS);
    this.shared = {
      uSea: { value: 1 },
      uSunDir: { value: new Vector3(0, 1, 0) },
      uSunCol: { value: new Color() },
      uSunSize: { value: 0.01 },
      uSunDisc: { value: 1 },
      uSunDraw: { value: 1 },
      uHazeDir: { value: new Vector3(0, 1, 0) },
      uHazeSun: { value: new Color() },
      uSunPath: { value: 0 },
      uCanopyFront: { value: -85 },
      uGlint: { value: new Color(0, 0, 0) },
      uShafts: { value: quality.shaftSteps ? 1 : 0 },
      uAmb: { value: new Color() },
      uGround: { value: new Color() },
      uB0: { value: new Vector3() },
      uH0: { value: 1000 },
      uA0: { value: new Color() },
      uG0: { value: 0.7 },
      uGlow0: { value: new Color(0, 0, 0) },
      uB1: { value: new Vector3() },
      uGlow1: { value: new Color(0, 0, 0) },
      uCast: { value: new Vector4(0, 1, 0, 1) },
      uToward: { value: new Color(1, 1, 1) },
      uAway: { value: new Color(1, 1, 1) },
      uSkyRim: { value: 0 },
      uShelter: { value: new Vector4(0, 0, 0, 0) },
      uTime: { value: 0 },
      uReversed: { value: renderer.capabilities.reversedDepthBuffer ? 1 : 0 },
      uStands: { value: null },
      uNoise2: { value: noise2D() },
      uShadow: { value: this.shadow.depthTexture },
      uShadowMat: { value: new Matrix4() },
      uShadowTexel: { value: 1 / quality.shadowMap },
      uShadowBias: { value: 0.0001 },
      uReflect: { value: 0 },
      uPlane: { value: 0 },
      uWake: { value: null },
      uWakeInfo: { value: new Vector4() },
      uMirror: { value: null },
      uMirrorTall: { value: null },
      uMirrorTaller: { value: null },
      uMirrorVP: { value: this.vpDir },
      uFloor: { value: null },
      uFloorTall: { value: null },
      uFloorVP: { value: new Matrix4() },
      uFloorOn: { value: 0 },
      uAbsorb: { value: new Vector3() },
      uPxPerRad: { value: 1000 },
      uPano: { value: new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) },
      uNextSky: { value: null },
      uSkyMix: { value: new Vector3() },
      uPanoInfo: { value: new Vector4(0, 0, 1, 1) },
      uPanoTint: { value: new Vector4(1, 1, 1, 0) },
      uPanoW: { value: 1 },
      uBake: { value: 1 },
      uBaked: { value: 0 },
      uRise: { value: 0 },
      uRoof: { value: new Vector4(1, 0, 0, 0) },
      uDust: { value: null },
      uWave: { value: new Vector4(0, 0, 1, 0) },
      uWaveSize: { value: new Vector3() },
      uHulls: { value: [new Vector4(), new Vector4(), new Vector4()] },
      uLampAt: { value: new Vector3(0, -1e4, 0) },
      uLampWay: { value: new Vector3(0, 0, 1) },
      uLampCol: { value: new Color(0, 0, 0) },
      uBody: { value: new Vector4(0, -1e4, 0, 1) },
    };
    (this.shared.uPano!.value as DataTexture).needsUpdate = true;
    const dust = new WebGLRenderTarget(2048, 2048, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
    const lay = new Pass(DUST, {});
    lay.render(renderer, dust);
    lay.material.dispose();
    this.shared.uDust!.value = dust.texture;
    this.sky = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({ uniforms: { ...this.shared, uPx: { value: 0.001 } }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, depthWrite: false }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 1000;  // after all that is solid, so it is worked out only where it shows
    this.scene.add(this.sky, this.mirror);
    this.placeScene.add(this.placeMirror);
    this.volume = new Pass(VOLUME, {
      ...this.shared,
      uDepth: { value: null },
      uInvVP: { value: this.invVP },
      uCam: { value: new Vector3() },
      uShaftSteps: { value: quality.shaftSteps },
    });
    this.sea = { TAPS: quality.sea.mirror, SHADES: quality.sea.shade };
    this.composite = new Pass(COMPOSITE, {
      ...this.shared,
      uScene: { value: null },
      uDepth: { value: null },
      uRefl: { value: null },
      uTall: { value: null },
      uTaller: { value: null },
      uVol: { value: null },
      uInvVP: { value: this.invVP },
      uVPDir: { value: this.vpDir },
      uCam: { value: new Vector3() },
      uPx: { value: 0.001 },
      uVolTexel: { value: new Vector2() },
      uChop: { value: chopTexture(quality.anisotropy) },
      uWind: { value: 0 },
      uRipple: { value: 1 },
      uGust: { value: 300 },
      uFilmed: { value: 0.02 },
      uScatter: { value: new Vector3() },
      uBasin: { value: new Vector4() },
      uRain: { value: 0 },
      uSwell: { value: new Vector4() },
      uCalm: { value: new Vector4() },
      uCalmBy: { value: 0 },
      uReflSize: { value: 1 },
      uStreak: { value: 1 },
      uFar: { value: 0 },
      uSampled: { value: 0 },
    });
    this.composite.material.defines = this.sea;
    this.tall = new Pass(TALL, { uSrc: { value: null }, uTexel: { value: 1 } });
    this.down = new Pass(DOWN, { uSrc: { value: null }, uTexel: { value: new Vector2() }, uKaris: { value: 0 } });
    this.up = new Pass(UP, { uSmall: { value: null }, uSame: { value: null }, uTexel: { value: new Vector2() }, uWeight: { value: 1 } });
    this.final = new Pass(FINAL, {
      uHdr: { value: null },
      uFootprint: { value: new Vector2() },
      uBloom: { value: null },
      uBloomMix: { value: 0.05 },
      uGlare: { value: new Vector4() },
      uExposure: { value: 1 },
      uContrast: { value: 0.3 },
      uSat: { value: 1 },
      uShadowTint: { value: new Color(1, 1, 1) },
      uHighTint: { value: new Color(1, 1, 1) },
      uVignette: { value: 0.3 },
      uFilm: { value: 0 },
    });
    this.upscale = new Pass(UPSCALE, { uPicture: { value: null } });
    this.wake = new Wake(quality.wakeCells, quality.wakeCells === 512 ? 384 : 256);
  }

  /** One load per file for the life of the page: hours that share a sky share its texture. */
  private texture(file: string): Promise<Texture> {
    let p = this.textures.get(file);
    if (!p) {
      p = arrive(import.meta.env.BASE_URL + file, { flipY: true, repeat: 'across' }, this.takes).come;
      this.textures.set(file, p);
    }
    return p;
  }

  /** True once the great view can be drawn whole and the stored sky of the current hour is there. */
  get ready() {
    if (this.failed) throw this.failed;
    return this.begun && this.loading === 0;
  }

  /** Fetches the near things too, for a camera that takes one picture and must not miss them. */
  async whole() {
    await this.beginning;
    await this.afterFirst();
  }

  /** After the first view: builds what the world keeps hidden, puts the full materials on, and fetches the near things. */
  private afterFirst() {
    return (this.after ??= (() => {
      this.plain(false);
      const built = this.build(this.scene, this.aloft);
      this.plain(true);
      return Promise.all([built.then(() => this.plain(false)), theRest()]);
    })());
  }

  /** Builds the shaders of all that hangs from these, side by side. */
  private build(...things: Object3D[]): Promise<unknown> {
    const r = this.renderer;
    const eye = new PerspectiveCamera();
    const target = r.getRenderTarget();
    r.setRenderTarget(this.shadow);  // any but the screen, whose shaders differ
    const built = things.map((o) => r.compileAsync(o, eye));
    r.setRenderTarget(target);
    return Promise.all(built);
  }

  /**
   * Builds the shaders of the first view at once, while its pictures are still on their way: the card's driver does many
   * side by side, and one after another only when each is first drawn with. Nothing is drawn before. What the world
   * keeps hidden is built after that view.
   */
  private async begin() {
    this.samples.adopt(this.scene);
    this.plain = plainThings();
    this.plain(true);
    const shown: Object3D[] = [];
    this.scene.traverseVisible((o) => 'material' in o && shown.push(o));
    const shadows = new Scene().add(new Mesh(new PlaneGeometry(), this.shadowDepth), new InstancedMesh(new PlaneGeometry(), this.shadowDepth, 1));
    const passes = [this.volume, this.composite, this.tall, this.down, this.up, ...(this.quality.scale < 1 ? [this.final] : [])];
    const built = this.build(...shown, shadows, this.aloft, this.wake.scene, ...(this.weather?.scenes ?? []), ...passes.map((p) => p.scene));
    this.renderer.setRenderTarget(null);
    const last = this.renderer.compileAsync((this.quality.scale < 1 ? this.upscale : this.final).scene, new PerspectiveCamera());
    await Promise.all([built, last, greatView()]);
    this.begun = true;
  }

  setSize(width: number, height: number) {
    this.width = Math.max(1, Math.round(width * this.quality.scale));
    this.height = Math.max(1, Math.round(height * this.quality.scale));
    this.seaEye = this.floorEye = null;
    for (const t of [this.main, this.refl, this.floor, this.vol, this.hdr, this.picture, ...this.floorTalls, ...this.talls, ...this.downs, ...this.ups]) t?.dispose();
    const hf = { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false } as const;
    // At native 4K a four-sample colour and depth target alone takes nearly 400 MB.
    this.main = new WebGLRenderTarget(this.width, this.height, { ...hf, samples: this.width * this.height > 5_000_000 ? 0 : this.quality.msaa, depthBuffer: true });
    const spread = this.main.samples ? 0 : 0.23;
    this.composite.u.uSampled!.value = this.main.samples ? 1 : 0;
    this.final.u.uFootprint!.value.set(spread / this.width, spread / this.height);
    this.main.depthTexture = new DepthTexture(this.width, this.height, FloatType);
    const reflection = Math.min(this.quality.reflection, 640 / this.height);
    const rw = Math.round(this.width * reflection);
    const rh = Math.round(this.height * reflection);
    this.refl = new WebGLRenderTarget(rw, rh, { ...hf, depthBuffer: true });
    this.talls = [4, 16].map((k) => new WebGLRenderTarget(rw, Math.ceil(rh / k), { ...hf, depthBuffer: false }));
    const fw = Math.round(this.width * this.quality.floor);
    const fh = Math.round(this.height * this.quality.floor * FLOOR_VIEW);
    this.floor = new WebGLRenderTarget(fw, fh, { ...hf, depthBuffer: true });
    this.floorTalls = [4, 16].map((k) => new WebGLRenderTarget(fw, Math.ceil(fh / k), { ...hf, depthBuffer: false }));
    this.vol = new WebGLRenderTarget(Math.round(this.width * this.quality.volume), Math.round(this.height * this.quality.volume), { ...hf, depthBuffer: false });
    this.hdr = new WebGLRenderTarget(this.width, this.height, { ...hf, depthBuffer: false });
    this.picture = this.quality.scale < 1 ? new WebGLRenderTarget(this.width, this.height, { ...hf, depthBuffer: false }) : null;
    // Bloom carries light only. A packed floating-point pixel halves the traffic through the pyramid.
    const bloom = this.renderer.extensions.has('EXT_color_buffer_float')
      ? { ...hf, type: UnsignedInt101111Type, format: RGBFormat, depthBuffer: false } as const
      : { ...hf, depthBuffer: false };
    this.downs = [];
    this.ups = [];
    const skip = this.height > 1600 ? 1 : 0;
    let w = this.width >> skip;
    let h = this.height >> skip;
    for (let i = 0; i < this.quality.bloomLevels - skip; i++) {
      w = Math.max(1, w >> 1);
      h = Math.max(1, h >> 1);
      this.downs.push(new WebGLRenderTarget(w, h, bloom));
      if (i + 1 < this.quality.bloomLevels - skip) this.ups.push(new WebGLRenderTarget(w, h, bloom));
    }
    (this.composite.u.uVolTexel!.value as Vector2).set(1 / this.vol.width, 1 / this.vol.height);
    this.scenery?.cover?.setSize(this.width, this.height);
  }

  /** Teaches the composite a world's own cover and shore, or takes them out again. */
  private teach({ cover, shore }: Scenery) {
    const m = this.composite.material;
    if (cover) Object.assign(m.uniforms, cover.uniforms);
    this.plan?.dispose();
    this.plan = shore ? survey(this.renderer, shore) : null;
    if (shore) Object.assign(m.uniforms, { uShore: { value: this.plan!.texture }, uShoreOver: { value: new Vector3(...shore.over) } });
    m.defines = { ...this.sea, ...(cover && { COVER: 1 }), ...(shore && { SHORE: 1 }) };
    m.fragmentShader = COMPOSITE.replace('COVER_GLSL', cover?.glsl ?? '').replace('SHORE_GLSL', shore ? SHORE : '');
    m.needsUpdate = true;
    cover?.setSize(this.width, this.height);
  }

  /** Puts a world in at an hour; call again with the same scenery whenever the hour or weather changes. */
  setWorld(air: AirSettings, scenery: Scenery) {
    if (this.scenery) this.mirror.remove(this.scenery.group);
    if (this.scenery?.cover !== scenery.cover || this.scenery?.shore !== scenery.shore) this.teach(scenery);
    this.scenery = scenery;
    this.shared.uSea!.value = scenery.waterline === undefined ? 1 : 0;
    if (scenery.ownSky) this.sky.removeFromParent();
    else if (!this.sky.parent) this.scene.add(this.sky);
    this.mirror.add(scenery.group);
    seenByShell(this.sky, ...scenery.shell);
    scenery.group.traverse((o) => {
      for (const u of Object.values((o as Mesh<any, any>).material?.uniforms ?? {}) as Shared[string][]) if (u.value?.isTexture) u.value.anisotropy = Math.min(u.value.anisotropy, this.quality.surface);
    });
    const s = this.shared as Record<string, { value: any }>;
    const sun = air.sun;
    this.tune(air);
    // The stored sky stays up until the next hour's is loaded, so a change of hour never flashes.
    const gen = ++this.generation;
    this.weather?.dispose();
    const weather = air.weather;
    this.weather = weather && (weather.falls.length || weather.plumes.length) ? new WeatherLayer(this.shared, weather) : null;
    const sky = air.sky;
    this.loading++;
    this.texture(sky.file).then((t) => {
      this.loading--;
      if (gen !== this.generation) return;
      s.uPano!.value = t;
      this.skyReady = true;
      this.nextSky = null;
      s.uNextSky!.value = null;
      s.uSkyMix!.value.set(0, 0, 0);
      s.uPanoInfo!.value.set(sky.sunU, sun.azimuth, 90 / (90 + sky.below), sky.gain);
      s.uPanoTint!.value.set(...(sky.tint ?? [1, 1, 1]), sky.grey ?? 0);
      s.uPanoW!.value = (t.image as HTMLImageElement).width;
    }).catch((error) => { this.failed = error; });
    const c = this.composite.u;
    c.uBasin!.value.set(...scenery.basin);
    const calm = scenery.calm;
    c.uCalmBy!.value = calm?.share ?? 0;
    if (calm) c.uCalm!.value.set(calm.x, calm.z, ...calm.half);
    this.reshadow();
    this.beginning ??= this.begin().catch((error) => { this.failed = error; });
  }

  /** Lays a sheet's sun, light, haze, water and grade on, and leaves its sky, weather and shadows as they are. */
  private tune(air: AirSettings) {
    const s = this.shared as Record<string, { value: any }>;
    const sun = air.sun;
    s.uSunDir!.value.set(...sunVector(sun));
    s.uSunCol!.value.setRGB(...sun.color);
    s.uHazeDir!.value.copy(s.uSunDir!.value);
    s.uHazeSun!.value.copy(s.uSunCol!.value);
    s.uSunSize!.value = sun.size;
    s.uSunDisc!.value = sun.disc;
    s.uSunDraw!.value = sun.hidden ? 0 : 1;
    s.uAmb!.value.setRGB(...air.ambient);
    s.uGround!.value.setRGB(...air.ground);
    s.uB0!.value.set(...air.haze.extinction);
    s.uH0!.value = air.haze.height;
    s.uA0!.value.setRGB(...air.haze.albedo);
    s.uG0!.value = air.haze.g;
    s.uGlow0!.value.setRGB(...(air.haze.glow ?? [0, 0, 0]));
    s.uB1!.value.set(...(air.veil?.extinction ?? [0, 0, 0]));
    s.uGlow1!.value.setRGB(...(air.veil?.glow ?? [0, 0, 0]));
    const cast = air.haze.cast;
    if (cast?.way) {
      this.scratchV.set(cast.way[0], cast.way[1], cast.way[2]).normalize();
      s.uCast!.value.set(this.scratchV.x, this.scratchV.y, this.scratchV.z, cast.close);
    } else s.uCast!.value.set(...sunVector(sun), cast?.close ?? 1);
    s.uToward!.value.setRGB(...(cast?.toward ?? [1, 1, 1]));
    s.uAway!.value.setRGB(...(cast?.away ?? [1, 1, 1]));
    s.uSkyRim!.value = air.veil?.rim ?? 0;
    s.uAbsorb!.value.set(...air.water.absorb);
    s.uBake!.value = air.bake;
    const c = this.composite.u;
    const w = air.water;
    c.uRipple!.value = w.ripple;
    c.uGust!.value = w.gust;
    c.uFilmed!.value = w.film ?? 0.02;
    c.uScatter!.value.set(...w.scatter);
    c.uRain!.value = w.rain;
    c.uSwell!.value.set(w.swell.amplitude, (Math.PI * 2) / w.swell.length, w.swell.heading, 0);
    c.uWind!.value = w.wind;
    this.grade = air.grade;
  }

  /**
   * An hour that turns while the player watches: the light of `air` over the sky that is up. Call it with `between` two
   * hours of one world that share a stored sky; the sun may change colour but not its place.
   */
  relight(air: AirSettings) {
    if (!this.skyReady) return;
    this.tune(air);
    const s = this.shared as Record<string, { value: any }>;
    s.uPanoInfo!.value.w = air.sky.gain;
    s.uPanoTint!.value.set(...(air.sky.tint ?? [1, 1, 1]), air.sky.grey ?? 0);
  }

  /**
   * Runs the hour's stored sky into another's and thins the rain, for a change the player watches. Call it as `k` goes
   * from 0 to 1.
   */
  turn(to: AirSettings['sky'], k: number, rain: number) {
    this.weather?.thin(rain);
    const blend = this.shared.uSkyMix!.value as Vector3;
    blend.set(k, this.shared.uNextSky!.value ? to.gain : 0, to.sunU - this.shared.uPanoInfo!.value.x);
    if (this.nextSky === to.file) return;
    this.nextSky = to.file;
    blend.y = 0;
    this.loading++;
    const gen = this.generation;
    void this.texture(to.file).then((sky) => {
      this.loading--;
      if (this.generation !== gen || this.nextSky !== to.file) return;
      this.shared.uNextSky!.value = sky;
      blend.y = to.gain;
    }).catch((error) => { this.failed = error; });
  }

  /** Has the sun's shadow of every caster drawn again: once per world and hour, and whenever the structure moves. */
  reshadow() {
    this.shadowStale = true;
  }

  private drawShadow() {
    this.shadowStale = false;
    const b = this.scenery!.bounds;
    const dir = this.shadowDir.copy(this.shared.uSunDir!.value as Vector3);
    const cam = this.shadowCam;
    const r = b.radius;
    const far = 2 * r + 20;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 0;
    cam.far = far;
    cam.position.copy(b.center).addScaledVector(dir, r + 10);
    cam.up.set(0, 1, 0);
    cam.lookAt(b.center);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    const s = this.shared as Record<string, { value: any }>;
    s.uShadowBias!.value = 3 / far;
    // A caster whose own shader places it says how to draw its shadow, as three has it: customDepthMaterial.
    const meshes = this.shadowMeshes;
    const materials = this.shadowMaterials;
    meshes.length = 0;
    materials.length = 0;
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh) || !o.layers.isEnabled(CASTS)) return;
      meshes.push(o);
      materials.push(o.material);
      o.material = o.customDepthMaterial ?? this.shadowDepth;
    });
    this.sky.visible = false;
    this.scene.updateMatrixWorld(true);
    this.renderer.setRenderTarget(this.shadow);
    this.renderer.setClearColor(0xffffff, 1);
    this.renderer.clear(true, true, true);
    this.renderer.render(this.scene, cam);
    const rev = s.uReversed!.value;
    s.uShadowMat!.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, rev ? 1 : 0.5, rev ? 0 : 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    for (let i = 0; i < meshes.length; i++) meshes[i]!.material = materials[i]!;
    meshes.length = 0;
    materials.length = 0;
    this.sky.visible = true;
    this.renderer.setRenderTarget(null);
  }

  /**
   * What a frame costs, drawn `frames` times by `draw`: the usual GPU time of each pass, the page's own time, and the
   * time from one frame to the next, which with the browser's frame limit off is all of it: the page, the card and
   * showing the picture. One frame in twenty costs the card `late` or more. As in play, the page may be one frame ahead of the card and no more.
   */
  async profile(draw: () => void, frames = 60) {
    /** The mean without the lowest and highest tenth: two mirrors that take turns each count by half. */
    const usual = (a: number[]) => {
      const cut = Math.floor(a.length / 10);
      const kept = [...a].sort((x, y) => x - y).slice(cut, a.length - cut);
      return kept.reduce((x, y) => x + y, 0) / Math.max(kept.length, 1);
    };
    const next = () => new Promise<number>((r) => requestAnimationFrame(r));
    const { port1, port2 } = new MessageChannel();
    const soon = () => new Promise<void>((r) => {
      port1.onmessage = () => r();
      port2.postMessage(0);
    });
    this.timers.enabled = true;
    this.timers.reset();
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const between: number[] = [];
    const page: number[] = [];
    let fence: WebGLSync | null = null;
    await next();
    let last = performance.now();
    for (let i = 0; i < frames; i++) {
      const start = performance.now();
      draw();
      page.push(performance.now() - start);
      const drawn = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!;
      gl.flush();
      await next();
      while (fence && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) await soon();
      if (fence) gl.deleteSync(fence);
      fence = drawn;
      const now = performance.now();
      between.push(now - last);
      last = now;
    }
    for (let i = 0; i < 600 && this.timers.waiting; i++) {
      await next();
      this.timers.poll();
    }
    this.timers.enabled = false;
    port1.close();
    const ms = Object.fromEntries(PASSES.map((p) => [p, +usual(this.timers.samples[p]).toFixed(3)])) as Record<PassName, number>;
    const each = this.timers.samples.main.map((_, i) => PASSES.reduce((sum, p) => sum + (this.timers.samples[p][i] ?? 0), 0));
    const total = +Object.values(ms).reduce((a, b) => a + b, 0).toFixed(3);
    const { info } = this.renderer;
    info.autoReset = false;
    info.reset();
    draw();
    info.autoReset = true;
    return { available: this.timers.available, ms: { ...ms, total }, frame: +usual(between).toFixed(2), late: +(each.sort((a, b) => a - b)[Math.floor(each.length * 0.95)] ?? 0).toFixed(2), page: +usual(page).toFixed(2), calls: info.render.calls, triangles: info.render.triangles };
  }

  /** Leaves the mark `first view` in the page's timeline when the card has finished the first picture with its sky. */
  private markFirst() {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (this.shown && gl.getSyncParameter(this.shown, gl.SYNC_STATUS) === gl.SIGNALED) {
      gl.deleteSync(this.shown);
      this.shown = null;
      performance.mark('first view');
      void this.afterFirst();
    }
  }

  /** Turns the world over in a level mirror at height y, or sets it upright again. */
  private flip(y: number | null, turned = this.mirror) {
    this.shared.uReflect!.value = y === null ? 0 : 1;
    this.shared.uPlane!.value = y ?? 0;
    turned.scale.y = y === null ? 1 : -1;
    turned.position.y = 2 * (y ?? 0);
    turned.updateMatrixWorld(true);
  }

  /** A quarter of the height: the image smeared up and down. */
  private smear(from: WebGLRenderTarget, to: WebGLRenderTarget) {
    this.tall.u.uSrc!.value = from.texture;
    this.tall.u.uTexel!.value = 1 / from.height;
    this.tall.render(this.renderer, to);
  }

  /** One great swell on the sea, or none: a place on its crest, the way it runs, how high it stands and half its width. */
  setSwell(w?: { x: number; z: number; dx: number; dz: number; height: number; reach: number }) {
    if (w) this.shared.uWave!.value.set(w.x, w.z, w.dx, w.dz);
    this.shared.uWaveSize!.value.set(w?.height ?? 0, w?.reach ?? 1, Math.min(1, (w?.height ?? 0) / 3));
  }

  render(camera: PerspectiveCamera, time: number, dt: number, craft: { x: number; z: number; heading: number; onWater: boolean; halfLength: number }) {
    if (!this.begun) return;
    this.timers.poll();
    this.markFirst();
    this.timers.begin('wake');
    if (this.scenery?.waterline === undefined || this.scenery.wakes) this.wake.update(this.renderer, dt, craft.x, craft.z, craft.heading, craft.halfLength, craft.onWater);
    this.timers.end();
    this.expose(camera, time, dt === 0);
    this.finish(this.hdr.texture, this.grade!, camera);
  }

  /** The world as light, before the eye has made a picture of it: into `hdr`. */
  private expose(camera: PerspectiveCamera, time: number, still = false) {
    const s = this.shared as Record<string, { value: any }>;
    this.scenery?.meet?.(camera.position);
    if (this.shadowStale) this.drawShadow();
    const r = this.renderer;
    s.uTime!.value = time;
    s.uWake!.value = this.wake.texture;
    s.uWakeInfo!.value.set(this.wake.origin.x, this.wake.origin.y, this.wake.size, 1 / this.quality.wakeCells);
    camera.updateMatrixWorld();
    const pxPerRad = this.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    s.uPxPerRad!.value = pxPerRad;
    (this.sky.material as ShaderMaterial).uniforms.uPx!.value = 1 / pxPerRad;
    this.samples.adopt(this.scene);
    r.setClearColor(0x000000, 1);

    const cover = this.scenery?.cover;
    if (cover) {
      this.timers.begin('cover');
      cover.draw(r, camera);
      this.timers.end();
    }

    const floor = this.scenery?.floor;
    s.uFloorOn!.value = floor && camera.position.y > floor.y ? 1 - MathUtils.smoothstep(floor.over.distanceToPoint(camera.position), floor.near, floor.near * 1.5) : 0;
    const floorOn = floor && s.uFloorOn!.value > 0;
    this.odd = !this.odd;
    const drawSea = still || !this.quality.turns || this.odd || !near(this.seaEye, camera, this.scenery?.rough);
    const drawFloor = floorOn && (still || !this.quality.turns || !this.odd || !near(this.floorEye, camera));

    // Unproject relative to the eye. With conventional depth, subtracting the
    // camera after a far-plane divide makes the horizon jump as the eye drifts.
    this.invVP.copy(camera.matrixWorld).setPosition(0, 0, 0).multiply(camera.projectionMatrixInverse);

    const waterline = this.scenery?.waterline;
    s.uMirror!.value = s.uMirrorTall!.value = s.uMirrorTaller!.value = null;
    this.timers.begin('reflection');
    if (drawSea) {
      this.flip(waterline ?? 0);
      r.setRenderTarget(this.refl);
      r.clear(true, true, false);
      this.scenery!.group.visible = camera.position.y < (this.scenery!.mirrorBelow ?? Infinity);
      this.scenery!.mirrors?.(true);
      this.samples.mirrored(() => r.render(this.scene, camera));
      this.scenery!.mirrors?.(false);
      this.scenery!.group.visible = true;
      this.weather?.drawMirror(r, camera, time, this.refl);
      this.smear(this.refl, this.talls[0]!);
      this.smear(this.talls[0]!, this.talls[1]!);
      (this.seaEye ??= new Matrix4()).copy(camera.matrixWorld);
      this.vpDir.copy(camera.matrixWorldInverse).setPosition(0, 0, 0).premultiply(camera.projectionMatrix);
    }
    s.uMirror!.value = this.refl.texture;
    s.uMirrorTall!.value = this.talls[0]!.texture;
    s.uMirrorTaller!.value = this.talls[1]!.texture;
    this.timers.end();

    this.timers.begin('floor');
    if (floor && drawFloor) {
      const f = this.floorCam;
      f.copy(camera, false);
      f.fov = (Math.atan(Math.tan((camera.fov * Math.PI) / 360) * FLOOR_VIEW) * 360) / Math.PI;
      f.aspect = camera.aspect / FLOOR_VIEW;
      f.updateProjectionMatrix();
      f.updateMatrixWorld();
      s.uFloorVP!.value.copy(f.projectionMatrix).multiply(f.matrixWorldInverse);
      s.uFloor!.value = s.uFloorTall!.value = null;
      this.flip(floor.y);
      r.setRenderTarget(this.floor);
      r.clear(true, true, false);
      this.scenery!.mirrors?.(true);
      r.render(this.scene, f);
      this.scenery!.mirrors?.(false);
      this.smear(this.floor, this.floorTalls[0]!);
      this.smear(this.floorTalls[0]!, this.floorTalls[1]!);
      (this.floorEye ??= new Matrix4()).copy(camera.matrixWorld);
      s.uFloor!.value = this.floor.texture;
      s.uFloorTall!.value = this.floorTalls[1]!.texture;
    }
    if (drawSea || drawFloor) this.flip(null);
    this.timers.end();

    this.timers.begin('main');
    r.setRenderTarget(this.main);
    r.clear(true, true, false);
    this.samples.begin();
    r.render(this.scene, camera);
    this.samples.end();
    this.timers.end();

    this.timers.begin('volume');
    const v = this.volume.u;
    v.uDepth!.value = this.main.depthTexture;
    v.uCam!.value.copy(camera.position);
    if (waterline === undefined && s.uShafts!.value !== 0) this.volume.render(r, this.vol);
    this.timers.end();

    this.timers.begin('composite');
    const c = this.composite.u;
    c.uScene!.value = this.main.texture;
    c.uDepth!.value = this.main.depthTexture;
    c.uRefl!.value = this.refl.texture;
    c.uTall!.value = this.talls[0]!.texture;
    c.uTaller!.value = this.talls[1]!.texture;
    c.uVol!.value = this.vol.texture;
    c.uCam!.value.copy(camera.position);
    c.uPx!.value = 1 / pxPerRad;
    c.uStreak!.value = pxPerRad / this.height;
    const bounds = this.scenery?.bounds;
    c.uFar!.value = bounds && waterline === undefined ? MathUtils.smoothstep(bounds.center.distanceTo(camera.position), bounds.radius * 0.8, bounds.radius * 1.4) : 0;
    c.uReflSize!.value = this.refl.height;
    this.composite.render(r, this.hdr);
    s.uStands!.value = this.main.depthTexture;
    r.render(this.aloft, camera);
    this.timers.end();

    this.timers.begin('weather');
    this.weather?.draw(r, camera, time, this.hdr, this.main.depthTexture!, this.invVP, this.ups[0]!.texture);
    this.timers.end();
  }

  /** The scene that holds a place alone. */
  sceneOf(place: Place): Scene {
    if (place.root.parent !== this.placeMirror) {
      this.placeMirror.clear().add(place.root);
      seenByShell(...(place.shell ?? [place.root]));
    }
    return this.placeScene;
  }

  /** Draws a place by itself, as the frame. */
  renderPlace(place: Place, camera: PerspectiveCamera, time: number) {
    const s = this.shared as Record<string, { value: any }>;
    const r = this.renderer;
    this.timers.poll();
    const { window } = place;
    if (window?.stale) {
      window.stale = false;
      this.expose(window.camera, time);
      this.down.u.uSrc!.value = this.hdr.texture;
      this.down.u.uTexel!.value.set(1 / this.width, 1 / this.height);
      this.down.u.uKaris!.value = 0;
      this.down.render(r, window.to);
    }
    s.uTime!.value = time;
    camera.updateMatrixWorld();
    s.uPxPerRad!.value = this.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    const scene = this.sceneOf(place);
    const sun = s.uSunCol!.value;
    s.uSunCol!.value = NO_SUN;
    r.setClearColor(0x000000, 1);
    this.timers.begin('reflection');
    const outdoorFloor = s.uFloor!.value;
    s.uFloor!.value = null;
    s.uMirror!.value = null;
    if (place.mirror !== undefined) {
      this.flip(place.mirror, this.placeMirror);
      r.setRenderTarget(this.refl);
      r.clear(true, true, false);
      r.render(scene, camera);
      s.uFloor!.value = this.refl.texture;
    }
    this.flip(null, this.placeMirror);
    this.timers.end();
    this.timers.begin('main');
    r.setRenderTarget(this.main);
    r.clear(true, true, false);
    r.render(scene, camera);
    this.timers.end();
    // A room borrows the sea's target. No outdoor surface may read it while the sea writes its next reflection.
    s.uFloor!.value = outdoorFloor;
    s.uSunCol!.value = sun;
    this.finish(this.main.texture, place.grade);
  }

  /** Bloom, tone and grade: from a frame of light to the screen. Under the open sky the eye opens where it stands, and the sun glares in it. */
  private finish(frame: Texture, gr: AirSettings['grade'], camera?: PerspectiveCamera) {
    const r = this.renderer;
    this.timers.begin('bloom+grade');
    let src = frame;
    let sw = this.width;
    let sh = this.height;
    this.downs.forEach((t, i) => {
      this.down.u.uSrc!.value = src;
      this.down.u.uTexel!.value.set(1 / sw, 1 / sh);
      this.down.u.uKaris!.value = i === 0 ? 1 : 0;
      this.down.render(r, t);
      src = t.texture;
      sw = t.width;
      sh = t.height;
    });
    let small: Texture = this.downs[this.downs.length - 1]!.texture;
    for (let i = this.downs.length - 2; i >= 0; i--) {
      const smaller = this.downs[i + 1]!;
      this.up.u.uSmall!.value = small;
      this.up.u.uSame!.value = this.downs[i]!.texture;
      this.up.u.uTexel!.value.set(1 / smaller.width, 1 / smaller.height);
      this.up.u.uWeight!.value = 0.85;
      this.up.render(r, this.ups[i]!);
      small = this.ups[i]!.texture;
    }
    const f = this.final.u;
    f.uBloomMix!.value = gr.bloom;
    f.uExposure!.value = gr.exposure * ((camera && this.scenery?.opens?.(camera.position)) ?? 1);
    f.uContrast!.value = gr.contrast;
    f.uSat!.value = gr.saturation;
    f.uShadowTint!.value.setRGB(...gr.shadows);
    f.uHighTint!.value.setRGB(...gr.highlights);
    f.uVignette!.value = gr.vignette;
    f.uFilm!.value = gr.film ?? 0;
    f.uHdr!.value = frame;
    f.uBloom!.value = small;
    f.uGlare!.value.set(0, 0, 1, 0);
    if (camera) {
      const s = this.shared as Record<string, { value: any }>;
      const sun = this.glare.copy(s.uSunDir!.value).transformDirection(camera.matrixWorldInverse);
      const ahead = s.uSunDraw!.value * MathUtils.smoothstep(-sun.z, 0.1, 0.4);
      sun.applyMatrix4(camera.projectionMatrix);
      f.uGlare!.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5, camera.aspect, ahead * 0.1);
    }
    this.final.render(r, this.picture);
    if (this.picture) {
      this.upscale.u.uPicture!.value = this.picture.texture;
      this.upscale.render(r, null);
    }
    this.timers.end();
    const gl = r.getContext() as WebGL2RenderingContext;
    if (this.shown === undefined && this.ready) this.shown = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }
}
