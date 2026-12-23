import {
  Color,
  DataTexture,
  DepthTexture,
  FloatType,
  Group,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  NearestFilter,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { AIR, GRADE } from './glsl';
import { noise2D, noise3D } from './noise';
import type { Standin } from './standins';
import type { Shared } from './surface';
import { Wake } from './wake';
import { WeatherLayer } from './weather';
import type { AirSettings, Quality } from './worlds';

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
varying vec3 vDir;
void main() {
  vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = mat3(inverse(viewMatrix)) * (v.xyz / v.w);
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

const SKY_FRAG = /* glsl */ `
${AIR}
uniform float uReflect;
uniform float uPx;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  vec3 col;
  if (uReflect > 0.5) {
    vec3 r = vec3(d.x, abs(d.y), d.z);
    vec3 w = vec3(cameraPosition.x, 0.0, cameraPosition.z);
    col = skyRadiance(r, w, uPx, false);
    float t = d.y < 0.0 ? min(cameraPosition.y / -d.y, 1.6e5) : 1.6e5;
    vec3 T, I;
    hazeSeg(cameraPosition, d, t, T, I);
    col = col * T + I;
  } else {
    col = skyRadiance(d, cameraPosition, uPx, true);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

const VOLUME = /* glsl */ `
${AIR}
precision highp sampler3D;
uniform sampler2D uDepth;
uniform sampler3D uNoise3;
uniform mat4 uInvVP;
uniform vec3 uCam;
uniform vec4 uBandA[2];
uniform vec4 uBandB[2];
uniform vec3 uBandAlb[2];
uniform int uBands;
uniform int uShaftSteps;
uniform int uCloudSteps;
uniform float uShaftOn;
uniform float uWaterOn;
varying vec2 vUv;

float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

float bandDensity(vec3 p, int i) {
  vec4 A = uBandA[i];
  vec4 B = uBandB[i];
  float h = (p.y - A.x) / (A.y - A.x);
  if (h <= 0.0 || h >= 1.0) return 0.0;
  float shape = smoothstep(0.0, 0.35, h) * smoothstep(1.0, 0.45, h);
  vec3 wind = vec3(cos(B.z), 0.0, sin(B.z)) * B.y * uTime;
  vec3 q = (p - wind) / (B.x * 8.0);
  q.y *= 2.6;
  float n = texture(uNoise3, q).r * 0.6 + texture(uNoise3, q * 2.93 + 0.31).r * 0.28 + texture(uNoise3, q * 7.71 + 0.7).r * 0.12;
  float d = n * shape - (1.0 - A.z) * 0.8;
  return max(d, 0.0) / max(A.z, 0.05) * A.w;
}

void main() {
  float z = texture(uDepth, vUv).r;
  vec4 wf = uInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize(wf.xyz / wf.w - uCam);
  float tScene = 1e9;
  if (z < 1.0) { vec4 w = uInvVP * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); tScene = distance(w.xyz / w.w, uCam); }
  float tW = (uWaterOn > 0.5 && uCam.y > 0.0 && dir.y < 0.0) ? uCam.y / -dir.y : 1e9;
  float tEnd = min(tScene, tW);
  float jit = ign(gl_FragCoord.xy);

  vec3 loss = vec3(0.0);
  if (uShaftOn > 0.5) {
    float tMax = min(tEnd, 26000.0);
    float mu = dot(dir, uSunDir);
    float ph0 = hg(mu, uG0) * 0.0796;
    float ph1 = rayleigh(mu) * 0.0796;
    vec3 od = vec3(0.0);
    float prev = 0.0;
    for (int i = 0; i < 64; i++) {
      if (i >= uShaftSteps) break;
      float f = (float(i) + jit) / float(uShaftSteps);
      float s = tMax * f * f;
      float ds = s - prev;
      prev = s;
      vec3 p = uCam + dir * s;
      float y = max(p.y, 0.0);
      float e0 = exp(-y / uH0);
      float e1 = exp(-y / uH1);
      od += (uB0 * e0 + uB1 * e1) * ds;
      float shade = 1.0 - shadowVis(p);
      if (shade > 0.0) loss += shade * uSunCol * (uB0 * uA0 * e0 * ph0 + uB1 * uA1 * e1 * ph1) * exp(-od) * ds;
    }
  }

  vec3 Ic = vec3(0.0);
  float Tc = 1.0;
  for (int b = 0; b < 2; b++) {
    if (b >= uBands) break;
    vec4 A = uBandA[b];
    float t0;
    float t1;
    if (abs(dir.y) < 1e-5) {
      if (uCam.y < A.x || uCam.y > A.y) continue;
      t0 = 0.0;
      t1 = 1e9;
    } else {
      float ta = (A.x - uCam.y) / dir.y;
      float tb = (A.y - uCam.y) / dir.y;
      t0 = max(min(ta, tb), 0.0);
      t1 = max(ta, tb);
    }
    t1 = min(min(t1, tEnd), t0 + 14000.0);
    if (t1 <= t0) continue;
    float ds = (t1 - t0) / float(uCloudSteps);
    for (int i = 0; i < 32; i++) {
      if (i >= uCloudSteps) break;
      float s = t0 + (float(i) + jit) * ds;
      vec3 p = uCam + dir * s;
      float d = bandDensity(p, b);
      if (d <= 0.0) continue;
      vec3 L = sunFrom(p);
      float vis = shadowVis(p);
      float self = exp(-bandDensity(p + L * 50.0, b) * 70.0);
      float mu = dot(dir, L);
      float hf = (p.y - A.x) / (A.y - A.x);
      vec3 light = uSunCol * vis * self * (0.35 + 0.2 * hg(mu, 0.5)) + uAmb * (0.55 + 0.6 * hf) + uGround * (1.0 - hf) * 0.8 + uFlash * vec3(0.6, 0.65, 0.8) * 0.6;
      vec3 c = uBandAlb[b] * light;
      vec3 Th;
      vec3 Ih;
      hazeSeg(uCam, dir, s, Th, Ih);
      c = c * Th + Ih;
      float a = 1.0 - exp(-d * ds);
      Ic += Tc * a * c;
      Tc *= 1.0 - a;
      if (Tc < 0.01) break;
    }
  }
  gl_FragColor = vec4(Ic - loss * Tc, Tc);
}
`;

const COMPOSITE = /* glsl */ `
${AIR}
uniform sampler2D uScene;
uniform sampler2D uDepth;
uniform sampler2D uRefl;
uniform sampler2D uVol;
uniform sampler2D uWake;
uniform mat4 uInvVP;
uniform mat4 uVPDir;
uniform vec3 uCam;
uniform float uPx;
uniform vec2 uVolTexel;
uniform vec4 uWaves[12];
uniform int uWaveCount;
uniform float uRipple;
uniform float uWind;
uniform vec3 uAbsorb;
uniform vec3 uScatter;
uniform vec3 uBedAlb;
uniform float uFloor;
uniform float uRain;
uniform vec4 uSwell;
uniform vec4 uWakeInfo;
uniform float uSunSpec;
uniform float uReflLod;
varying vec2 vUv;

vec3 worldAt(vec2 uv, float z) { vec4 w = uInvVP * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); return w.xyz / w.w; }
float distAt(vec2 uv) { float z = texture(uDepth, uv).r; return z >= 1.0 ? 1e9 : distance(worldAt(uv, z), uCam); }

float wakeHeight(vec2 xz, out vec2 grad) {
  vec2 uv = (xz - uWakeInfo.xy) / uWakeInfo.z + 0.5;
  grad = vec2(0.0);
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return 0.0;
  float e = uWakeInfo.w;
  float h = texture(uWake, uv).r;
  float hl = texture(uWake, uv - vec2(e, 0.0)).r;
  float hr = texture(uWake, uv + vec2(e, 0.0)).r;
  float hd = texture(uWake, uv - vec2(0.0, e)).r;
  float hu = texture(uWake, uv + vec2(0.0, e)).r;
  float fade = smoothstep(0.0, 0.12, min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y)));
  grad = vec2(hr - hl, hu - hd) / (2.0 * uWakeInfo.z * e) * fade;
  return h * fade;
}

/** Slope of the surface: fine ripples that fade below a pixel, the long swell, rain rings. Lost slope variance becomes roughness. */
vec2 slope(vec2 x, float foot, out float lost) {
  vec2 g = vec2(0.0);
  lost = 0.0;
  float paws = 0.25 + 1.1 * smoothstep(0.25, 0.75, noise2(x / 260.0 + vec2(uTime * 0.004, 0.0)) * 0.7 + noise2(x / 61.0 - uTime * 0.01) * 0.3);
  for (int i = 0; i < 12; i++) {
    if (i >= uWaveCount) break;
    vec4 w = uWaves[i];
    float lambda = 6.2832 / w.z;
    float fade = 1.0 - smoothstep(lambda * 0.25, lambda * 0.9, foot);
    float amp = w.w * uRipple * paws;
    lost += amp * amp * 0.5 * (1.0 - fade);
    if (fade <= 0.0) continue;
    float ph = dot(w.xy, x) * w.z - sqrt(9.81 * w.z) * uTime + float(i) * 1.7;
    g += w.xy * (amp * cos(ph) * fade);
  }
  if (uSwell.x > 0.0) {
    vec2 d0 = vec2(cos(uSwell.z), sin(uSwell.z));
    vec2 d1 = vec2(cos(uSwell.z + 0.45), sin(uSwell.z + 0.45));
    float k0 = uSwell.y;
    float k1 = uSwell.y * 1.37;
    g += d0 * uSwell.x * k0 * cos(dot(d0, x) * k0 - sqrt(9.81 * k0) * uTime);
    g += d1 * uSwell.x * 0.6 * k1 * cos(dot(d1, x) * k1 - sqrt(9.81 * k1) * uTime + 1.3);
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

vec3 water(vec3 W, vec3 dir, float tW, float foot) {
  float lost;
  vec2 g = slope(W.xz, foot, lost);
  vec2 wg;
  wakeHeight(W.xz, wg);
  // A steep wake tilts the mirror toward the dark water below; past a gentle slope it only roughens.
  float wl = length(wg);
  g += wg * min(1.0, 0.09 / max(wl, 1e-4));
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 v = -dir;
  float ndv = max(dot(n, v), 1e-3);
  float F = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  // Exact for a flat mirror, then bent by the slope: the reflected ray tilts up and down by twice the slope along
  // the view, and only a little sideways at a grazing look, which is what stretches reflections into long streaks.
  vec3 dl = dir + vec3(2.0 * dir.y * g.x, -2.0 * dot(dir.xz, g), 2.0 * dir.y * g.y);
  vec4 clip = uVPDir * vec4(dl, 0.0);
  vec2 ruv = clamp(clip.xy / clip.w * 0.5 + 0.5, vec2(0.001), vec2(0.999));
  float lod = clamp(log2(1.0 + sqrt(lost) * 60.0) + uReflLod, 0.0, 5.0);
  vec3 refl = textureLod(uRefl, ruv, lod).rgb;

  vec3 L = sunFrom(W);
  float vis = shadowVis(W);
  vec3 spec = vec3(0.0);
  if (uSunSpec > 0.0 && L.y > -0.02) {
    float a = clamp(0.012 + sqrt(lost) * 1.6, 0.012, 0.5);
    float a2 = a * a;
    vec3 h = normalize(L + v);
    float ndh = max(dot(n, h), 0.0);
    float den = ndh * ndh * (a2 - 1.0) + 1.0;
    float D = a2 / (PI * den * den);
    float Fh = 0.02 + 0.98 * pow(1.0 - max(dot(h, v), 0.0), 5.0);
    spec = min(uSunCol * D * Fh / (4.0 * ndv), uSunCol * uSunDisc * 0.4) * vis * uSunSpec * smoothstep(-0.02, 0.03, L.y);
  }

  // What lies under: refracted a little, losing light along the bent path down through the water.
  vec2 uvR = vUv - vec2(dot(g, vec2(1.0, 0.0)), dot(g, vec2(0.0, 1.0))) * 0.02;
  float tR = distAt(uvR);
  if (tR < tW) { uvR = vUv; tR = distAt(vUv); }
  vec3 under = texture(uScene, uvR).rgb;
  float cosE = sqrt(max(1.0 - dir.y * dir.y, 0.0));
  float cosT = sqrt(max(1.0 - (cosE / 1.333) * (cosE / 1.333), 0.05));
  float depth = max(tR - tW, 0.0) * -dir.y;
  float path = min(depth / cosT, 1e4);
  vec3 Tw = exp(-uAbsorb * path);
  vec3 body = uScatter * (uAmb + uSunCol * max(L.y, 0.0) * vis) / max(uAbsorb, vec3(0.01));
  under = under * Tw + body * (1.0 - Tw);

  vec3 T;
  vec3 I;
  hazeSeg(uCam, dir, tW, T, I);
  return F * refl + (1.0 - F) * (under * T + I) + spec * T;
}

vec3 cloudFloor(vec3 W, vec3 dir, float tW, float foot) {
  vec2 drift = vec2(uTime * 3.0, uTime * 1.1);
  vec2 q = W.xz + drift;
  float fineOn = 1.0 - smoothstep(3.0, 18.0, foot);
  float big = fbm2(q / 2200.0);
  float mid = fbm2(q / 380.0 + 3.1);
  float fine = noise2(q / 45.0) * fineOn;
  float h = big * 0.55 + mid * 0.33 + (fine - 0.5) * 0.12;
  float gap = smoothstep(0.36, 0.44, big * 0.7 + mid * 0.3);
  float e = 30.0;
  float hx = fbm2((q + vec2(e, 0.0)) / 2200.0) * 0.55 + fbm2((q + vec2(e, 0.0)) / 380.0 + 3.1) * 0.33;
  float hz = fbm2((q + vec2(0.0, e)) / 2200.0) * 0.55 + fbm2((q + vec2(0.0, e)) / 380.0 + 3.1) * 0.33;
  float h0 = big * 0.55 + mid * 0.33;
  vec2 wg;
  float wh = wakeHeight(W.xz, wg);
  vec3 n = normalize(vec3(-(hx - h0) / e * 1100.0 - wg.x * 3.0, 1.0, -(hz - h0) / e * 1100.0 - wg.y * 3.0));
  vec3 L = sunFrom(W);
  float vis = shadowVis(W + vec3(0.0, 30.0 * h, 0.0));
  float wrap = clamp(dot(n, L) * 0.55 + 0.45, 0.0, 1.0);
  float mu = dot(dir, L);
  vec3 c = uBedAlb * (uSunCol * wrap * wrap * vis * smoothstep(0.3, 0.75, h) + uAmb * (0.5 + 1.4 * h));
  c = mix(uAmb * vec3(0.25, 0.45, 1.0) * 0.6, c, gap);
  c += uSunCol * vis * hg(mu, 0.75) * 0.02 * (1.0 - h);
  c *= 1.0 - clamp(abs(wh) * 1.2, 0.0, 0.2);
  return hazeTo(c, uCam, W);
}

void main() {
  float z = texture(uDepth, vUv).r;
  vec3 dir = normalize(worldAt(vUv, 1.0) - uCam);
  float tScene = z >= 1.0 ? 1e9 : distance(worldAt(vUv, z), uCam);
  vec3 col = texture(uScene, vUv).rgb;
  float tW = (uCam.y > 0.0 && dir.y < 0.0) ? uCam.y / -dir.y : 1e9;
  if (tW < tScene && tW < 5e5) {
    vec3 W = uCam + dir * tW;
    float foot = tW * uPx / max(-dir.y, 0.015);
    col = uFloor > 0.5 ? cloudFloor(W, dir, tW, foot) : water(W, dir, tW, foot);
  }
  vec2 o = uVolTexel * 0.5;
  vec4 vol = 0.25 * (texture(uVol, vUv + vec2(-o.x, -o.y)) + texture(uVol, vUv + vec2(o.x, -o.y)) + texture(uVol, vUv + vec2(-o.x, o.y)) + texture(uVol, vUv + vec2(o.x, o.y)));
  col = max(col * vol.a + vol.rgb, col * vol.a * 0.15);
  gl_FragColor = vec4(col, 1.0);
}
`;

const DOWN = /* glsl */ `
uniform sampler2D uSrc;
uniform vec2 uTexel;
uniform float uKaris;
varying vec2 vUv;
vec3 tap(vec2 o) { vec3 c = texture(uSrc, vUv + o * uTexel).rgb; return c; }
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
  vec3 s = vec3(0.0);
  s += texture(uSmall, vUv + vec2(-1.0, -1.0) * uTexel).rgb * 1.0;
  s += texture(uSmall, vUv + vec2(0.0, -1.0) * uTexel).rgb * 2.0;
  s += texture(uSmall, vUv + vec2(1.0, -1.0) * uTexel).rgb * 1.0;
  s += texture(uSmall, vUv + vec2(-1.0, 0.0) * uTexel).rgb * 2.0;
  s += texture(uSmall, vUv).rgb * 4.0;
  s += texture(uSmall, vUv + vec2(1.0, 0.0) * uTexel).rgb * 2.0;
  s += texture(uSmall, vUv + vec2(-1.0, 1.0) * uTexel).rgb * 1.0;
  s += texture(uSmall, vUv + vec2(0.0, 1.0) * uTexel).rgb * 2.0;
  s += texture(uSmall, vUv + vec2(1.0, 1.0) * uTexel).rgb * 1.0;
  gl_FragColor = vec4(texture(uSame, vUv).rgb + s / 16.0 * uWeight, 1.0);
}
`;

const FINAL = /* glsl */ `
${GRADE}
uniform sampler2D uHdr;
uniform sampler2D uBloom;
uniform float uBloomMix;
uniform float uExposure;
uniform float uContrast;
uniform float uSat;
uniform vec3 uShadowTint;
uniform vec3 uHighTint;
uniform float uVignette;
uniform vec2 uRes;
varying vec2 vUv;
float tri(vec2 p) { float a = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); float b = fract(sin(dot(p + 0.37, vec2(39.3468, 11.135))) * 24634.6345); return a + b - 1.0; }
void main() {
  vec3 c = texture(uHdr, vUv).rgb;
  vec3 b = texture(uBloom, vUv).rgb;
  c = mix(c, b, uBloomMix) * uExposure;
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVignette * dot(q, q) * 1.6;
  c = neutral(max(c, 0.0));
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

export type PassName = 'wake' | 'reflection' | 'main' | 'volume' | 'composite' | 'weather' | 'bloom+grade';
const PASSES: PassName[] = ['wake', 'reflection', 'main', 'volume', 'composite', 'weather', 'bloom+grade'];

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
    if (!this.ext) return;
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
  reset() {
    for (const p of PASSES) this.samples[p] = [];
  }
}

const bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

export class Pipeline {
  readonly shared: Shared;
  readonly scene = new Scene();
  /** Everything that is mirrored in the water: structure and craft. */
  readonly mirror = new Group();
  readonly timers: Timers;
  private sky: Mesh;
  private main!: WebGLRenderTarget;
  private refl!: WebGLRenderTarget;
  private vol!: WebGLRenderTarget;
  private hdr!: WebGLRenderTarget;
  private downs: WebGLRenderTarget[] = [];
  private ups: WebGLRenderTarget[] = [];
  private shadow: WebGLRenderTarget;
  private volume: Pass;
  private composite: Pass;
  private down: Pass;
  private up: Pass;
  private final: Pass;
  wake: Wake;
  private air!: AirSettings;
  private standin: Standin | null = null;
  private weather: WeatherLayer | null = null;
  private loading = 0;
  private generation = 0;
  private textures = new Map<string, Promise<Texture>>();
  /** One load per file for the life of the page: hours that share a sky share its texture. */
  private texture(file: string, setup: (t: Texture) => void): Promise<Texture> {
    let p = this.textures.get(file);
    if (!p) {
      p = new TextureLoader().loadAsync(import.meta.env.BASE_URL + file).then((t) => {
        setup(t);
        t.needsUpdate = true;
        return t;
      });
      this.textures.set(file, p);
    }
    return p;
  }
  /** True once the stored sky of the current world is on the GPU. */
  get ready() {
    return this.loading === 0;
  }
  private width = 1;
  private height = 1;
  private shadowCam = new OrthographicCamera();
  private invVP = new Matrix4();
  private vpDir = new Matrix4();

  constructor(
    readonly renderer: WebGLRenderer,
    readonly quality: Quality,
  ) {
    this.timers = new Timers(renderer.getContext() as WebGL2RenderingContext);
    const n2 = noise2D();
    const n3 = noise3D();
    this.shadow = new WebGLRenderTarget(quality.shadowMap, quality.shadowMap, { depthBuffer: true });
    this.shadow.depthTexture = new DepthTexture(quality.shadowMap, quality.shadowMap, FloatType);
    this.shadow.depthTexture.minFilter = this.shadow.depthTexture.magFilter = NearestFilter;
    this.shared = {
      uSunDir: { value: new Vector3(0, 1, 0) },
      uSunCol: { value: new Color() },
      uSunPos: { value: new Vector4() },
      uSunSize: { value: 0.01 },
      uSunDisc: { value: 1 },
      uSunMode: { value: 0 },
      uAmb: { value: new Color() },
      uGround: { value: new Color() },
      uSpace: { value: new Color() },
      uStars: { value: 0 },
      uStarless: { value: new Vector3() },
      uB0: { value: new Vector3() },
      uH0: { value: 1000 },
      uA0: { value: new Color() },
      uG0: { value: 0.7 },
      uB1: { value: new Vector3() },
      uH1: { value: 8000 },
      uA1: { value: new Color() },
      uDeck: { value: new Vector4() },
      uDeckAlb: { value: new Color() },
      uDeckGlow: { value: new Color() },
      uFlash: { value: 0 },
      uGrime: { value: 0 },
      uTime: { value: 0 },
      uNoise2: { value: n2 },
      uShadow: { value: this.shadow.depthTexture },
      uShadowMat: { value: new Matrix4() },
      uShadowOn: { value: 0 },
      uShadowTexel: { value: 1 / quality.shadowMap },
      uShadowBias: { value: 0.0001 },
      uReflect: { value: 0 },
      uAbsorb: { value: new Vector3() },
      uPxPerRad: { value: 1000 },
      uGlowPos: { value: new Vector4(0, 0, 0, 1) },
      uGlowCol: { value: new Color(0, 0, 0) },
      uPano: { value: new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1) },
      uPanoInfo: { value: new Vector4(0, 0, 1, 1) },
      uPanoTint: { value: new Vector4(1, 1, 1, 0) },
      uPanoOn: { value: 0 },
      uPanoW: { value: 1 },
      uSunDraw: { value: 1 },
    };
    (this.shared.uPano!.value as DataTexture).needsUpdate = true;
    this.sky = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({ uniforms: { ...this.shared, uPx: { value: 0.001 } }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, depthTest: false, depthWrite: false }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1000;
    this.scene.add(this.sky, this.mirror);
    this.volume = new Pass(VOLUME, {
      ...this.shared,
      uDepth: { value: null },
      uNoise3: { value: n3 },
      uInvVP: { value: this.invVP },
      uCam: { value: new Vector3() },
      uBandA: { value: [new Vector4(), new Vector4()] },
      uBandB: { value: [new Vector4(), new Vector4()] },
      uBandAlb: { value: [new Color(), new Color()] },
      uBands: { value: 0 },
      uShaftSteps: { value: quality.shaftSteps },
      uCloudSteps: { value: quality.cloudSteps },
      uShaftOn: { value: 0 },
      uWaterOn: { value: 1 },
    });
    const waves = Array.from({ length: 12 }, () => new Vector4());
    this.composite = new Pass(COMPOSITE, {
      ...this.shared,
      uScene: { value: null },
      uDepth: { value: null },
      uRefl: { value: null },
      uVol: { value: null },
      uWake: { value: null },
      uInvVP: { value: this.invVP },
      uVPDir: { value: this.vpDir },
      uCam: { value: new Vector3() },
      uPx: { value: 0.001 },
      uVolTexel: { value: new Vector2() },
      uWaves: { value: waves },
      uWaveCount: { value: quality.waves },
      uRipple: { value: 1 },
      uWind: { value: 0 },
      uScatter: { value: new Vector3() },
      uBedAlb: { value: new Color() },
      uFloor: { value: 0 },
      uRain: { value: 0 },
      uSwell: { value: new Vector4() },
      uWakeInfo: { value: new Vector4() },
      uSunSpec: { value: 1 },
      uReflLod: { value: quality.name === 'high' ? 0 : -1 },
    });
    this.down = new Pass(DOWN, { uSrc: { value: null }, uTexel: { value: new Vector2() }, uKaris: { value: 0 } });
    this.up = new Pass(UP, { uSmall: { value: null }, uSame: { value: null }, uTexel: { value: new Vector2() }, uWeight: { value: 1 } });
    this.final = new Pass(FINAL, {
      uHdr: { value: null },
      uBloom: { value: null },
      uBloomMix: { value: 0.05 },
      uExposure: { value: 1 },
      uContrast: { value: 0.3 },
      uSat: { value: 1 },
      uShadowTint: { value: new Color(1, 1, 1) },
      uHighTint: { value: new Color(1, 1, 1) },
      uVignette: { value: 0.3 },
      uRes: { value: new Vector2() },
    });
    this.wake = new Wake(quality.wakeCells, quality.wakeCells === 512 ? 384 : 256);
  }

  setSize(width: number, height: number) {
    this.width = Math.max(1, Math.round(width * this.quality.scale));
    this.height = Math.max(1, Math.round(height * this.quality.scale));
    for (const t of [this.main, this.refl, this.vol, this.hdr, ...this.downs, ...this.ups]) t?.dispose();
    const hf = { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false } as const;
    this.main = new WebGLRenderTarget(this.width, this.height, { ...hf, samples: this.quality.msaa, depthBuffer: true });
    this.main.depthTexture = new DepthTexture(this.width, this.height, FloatType);
    const rw = Math.round(this.width * this.quality.reflection);
    const rh = Math.round(this.height * this.quality.reflection);
    this.refl = new WebGLRenderTarget(rw, rh, { ...hf, depthBuffer: true, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
    this.vol = new WebGLRenderTarget(Math.round(this.width * this.quality.volume), Math.round(this.height * this.quality.volume), { ...hf, depthBuffer: false });
    this.hdr = new WebGLRenderTarget(this.width, this.height, { ...hf, depthBuffer: false });
    this.downs = [];
    this.ups = [];
    let w = this.width;
    let h = this.height;
    for (let i = 0; i < this.quality.bloomLevels; i++) {
      w = Math.max(1, w >> 1);
      h = Math.max(1, h >> 1);
      this.downs.push(new WebGLRenderTarget(w, h, { ...hf, depthBuffer: false }));
      this.ups.push(new WebGLRenderTarget(w, h, { ...hf, depthBuffer: false }));
    }
    (this.composite.u.uVolTexel!.value as Vector2).set(1 / this.vol.width, 1 / this.vol.height);
  }

  setWorld(air: AirSettings, standin: Standin) {
    this.air = air;
    if (this.standin) this.mirror.remove(this.standin.group);
    this.standin = standin;
    this.mirror.add(standin.group);
    const s = this.shared as Record<string, { value: any }>;
    const sun = air.sun;
    const dir = new Vector3(Math.cos(sun.elevation) * Math.cos(sun.azimuth), Math.sin(sun.elevation), Math.cos(sun.elevation) * Math.sin(sun.azimuth));
    s.uSunDir!.value.copy(dir);
    s.uSunCol!.value.setRGB(...sun.color);
    s.uSunPos!.value.set(...(sun.point ?? [0, 0, 0]), sun.point ? 1 : 0);
    s.uSunSize!.value = sun.size;
    s.uSunDisc!.value = sun.disc;
    s.uSunMode!.value = { disc: 0, eclipse: 1, ember: 2, none: 3 }[sun.mode];
    s.uAmb!.value.setRGB(...air.ambient);
    s.uGround!.value.setRGB(...air.ground);
    s.uSpace!.value.setRGB(...air.space);
    s.uStars!.value = air.stars;
    s.uStarless!.value.set(...air.starless);
    s.uB0!.value.set(...air.haze.extinction);
    s.uH0!.value = air.haze.height;
    s.uA0!.value.setRGB(...air.haze.albedo);
    s.uG0!.value = air.haze.g;
    s.uB1!.value.set(...air.air.extinction);
    s.uH1!.value = air.air.height;
    s.uA1!.value.setRGB(...air.air.albedo);
    const deck = air.deck;
    s.uDeck!.value.set(deck?.altitude ?? 0, deck?.coverage ?? 0, deck?.size ?? 1, deck?.speed ?? 0);
    s.uDeckAlb!.value.setRGB(...(deck?.albedo ?? [0, 0, 0]));
    s.uDeckGlow!.value.setRGB(...(deck?.glow ?? [0, 0, 0]));
    s.uAbsorb!.value.set(...air.water.absorb);
    s.uGlowPos!.value.set(...(air.glow?.position ?? [0, 0, 0]), air.glow?.radius ?? 1);
    s.uGlowCol!.value.setRGB(...(air.glow?.color ?? [0, 0, 0]));
    s.uSunDraw!.value = sun.hidden ? 0 : 1;
    s.uGrime!.value = air.grime ?? 0;
    // The stored sky stays up until the next hour's is loaded, so a change of hour never flashes.
    const gen = ++this.generation;
    this.weather?.dispose();
    const weather = air.weather;
    this.weather = weather && (weather.falls.length || weather.plumes.length) ? new WeatherLayer(this.shared, weather) : null;
    const sky = air.sky;
    if (!sky) s.uPanoOn!.value = 0;
    else {
      this.loading++;
      this.texture(sky.file, (t) => {
        t.wrapS = RepeatWrapping;
        t.minFilter = LinearMipmapLinearFilter;
        t.generateMipmaps = true;
      }).then((t) => {
        this.loading--;
        if (gen !== this.generation) return;
        s.uPano!.value = t;
        s.uPanoInfo!.value.set(sky.sunU, sun.azimuth, 90 / (90 + sky.below), sky.gain);
        s.uPanoTint!.value.set(...(sky.tint ?? [1, 1, 1]), sky.grey ?? 0);
        s.uPanoW!.value = (t.image as HTMLImageElement).width;
        s.uPanoOn!.value = 1;
      });
    }
    const v = this.volume.u;
    v.uBands!.value = Math.min(air.bands.length, 2);
    air.bands.slice(0, 2).forEach((b, i) => {
      v.uBandA!.value[i].set(b.bottom, b.top, b.coverage, b.density);
      v.uBandB!.value[i].set(b.size, b.speed, b.heading, 0);
      v.uBandAlb!.value[i].setRGB(...b.albedo);
    });
    v.uWaterOn!.value = 1;
    const c = this.composite.u;
    const w = air.water;
    c.uRipple!.value = w.ripple;
    c.uScatter!.value.set(...w.scatter);
    c.uBedAlb!.value.setRGB(...w.bed);
    c.uFloor!.value = w.floor === 'cloud' ? 1 : 0;
    c.uRain!.value = w.rain;
    c.uSwell!.value.set(w.swell.amplitude, (Math.PI * 2) / w.swell.length, w.swell.heading, 0);
    c.uSunSpec!.value = sun.mode === 'disc' ? 1 : sun.mode === 'ember' ? 0.5 : 0;
    // Fine ripples: wavelengths from a quarter metre to nine, fanned about the wind.
    const waves = c.uWaves!.value as Vector4[];
    let r = 3;
    const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    waves.forEach((wv, i) => {
      const lambda = 0.22 * Math.pow(9 / 0.22, i / 11);
      const a = w.wind + (rnd() - 0.5) * 0.9;
      wv.set(Math.cos(a), Math.sin(a), (Math.PI * 2) / lambda, 0.032 * (0.7 + 0.6 * rnd()));
    });
    const f = this.final.u;
    const gr = air.grade;
    f.uBloomMix!.value = gr.bloom;
    f.uExposure!.value = gr.exposure;
    f.uContrast!.value = gr.contrast;
    f.uSat!.value = gr.saturation;
    f.uShadowTint!.value.setRGB(...gr.shadows);
    f.uHighTint!.value.setRGB(...gr.highlights);
    f.uVignette!.value = gr.vignette;
    this.bakeShadow(dir);
  }

  /** The structure never moves, so its sun shadow is drawn once per world. */
  private bakeShadow(dir: Vector3) {
    const s = this.shared as Record<string, { value: any }>;
    const point = !!this.air.sun.point || this.air.sun.mode === 'none' || !this.standin;
    s.uShadowOn!.value = point ? 0 : 1;
    this.volume.u.uShaftOn!.value = point || this.air.sun.mode === 'eclipse' ? 0 : 1;
    if (point) return;
    const b = this.standin!.bounds;
    const cam = this.shadowCam;
    const r = b.radius;
    const far = 2 * r + 80000;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 0;
    cam.far = far;
    cam.position.copy(b.center).addScaledVector(dir, r + 10);
    cam.up.set(0, 1, 0);
    if (Math.abs(dir.y) > 0.95) cam.up.set(0, 0, 1);
    cam.lookAt(b.center);
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    s.uShadowMat!.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    s.uShadowBias!.value = 4 / far;
    const scene = new Scene();
    scene.overrideMaterial = new MeshDepthMaterial();
    const casters = this.standin!.casters;
    const parent = casters.parent;
    scene.add(casters);
    scene.updateMatrixWorld(true);
    this.renderer.setRenderTarget(this.shadow);
    this.renderer.setClearColor(0xffffff, 1);
    this.renderer.clear(true, true, true);
    this.renderer.render(scene, cam);
    parent?.add(casters);
    scene.overrideMaterial.dispose();
    this.renderer.setRenderTarget(null);
  }

  render(camera: PerspectiveCamera, time: number, dt: number, craft: { x: number; z: number; heading: number; onWater: boolean; halfLength: number }) {
    const s = this.shared as Record<string, { value: any }>;
    const r = this.renderer;
    s.uTime!.value = time;
    this.flash(time);
    camera.updateMatrixWorld();
    const pxPerRad = this.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    s.uPxPerRad!.value = pxPerRad;
    (this.sky.material as ShaderMaterial).uniforms.uPx!.value = 1 / pxPerRad;
    if (this.standin?.eclipse) {
      const e = this.standin.eclipse;
      const d = e.center.clone().sub(camera.position);
      const dist = d.length();
      s.uSunDir!.value.copy(d.normalize());
      s.uSunSize!.value = Math.asin(Math.min(e.radius / dist, 0.99));
    }
    this.timers.poll();
    r.setClearColor(0x000000, 1);

    this.timers.begin('wake');
    this.wake.update(r, dt, craft.x, craft.z, craft.heading, craft.halfLength, craft.onWater);
    this.timers.end();

    const water = this.air.water.floor === 'water';
    if (water) {
      this.timers.begin('reflection');
      s.uReflect!.value = 1;
      this.mirror.scale.y = -1;
      this.mirror.updateMatrixWorld(true);
      r.setRenderTarget(this.refl);
      r.clear(true, true, false);
      r.render(this.scene, camera);
      this.weather?.drawMirror(r, camera, time, this.refl);
      this.mirror.scale.y = 1;
      this.mirror.updateMatrixWorld(true);
      s.uReflect!.value = 0;
      this.timers.end();
    }

    this.timers.begin('main');
    r.setRenderTarget(this.main);
    r.clear(true, true, false);
    r.render(this.scene, camera);
    this.timers.end();

    this.invVP.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse).invert();
    const view = camera.matrixWorldInverse.clone();
    view.setPosition(0, 0, 0);
    this.vpDir.copy(camera.projectionMatrix).multiply(view);

    this.timers.begin('volume');
    const v = this.volume.u;
    v.uDepth!.value = this.main.depthTexture;
    v.uCam!.value.copy(camera.position);
    v.uWaterOn!.value = 1;
    this.volume.render(r, this.vol);
    this.timers.end();

    this.timers.begin('composite');
    const c = this.composite.u;
    c.uScene!.value = this.main.texture;
    c.uDepth!.value = this.main.depthTexture;
    c.uRefl!.value = this.refl.texture;
    c.uVol!.value = this.vol.texture;
    c.uWake!.value = this.wake.texture;
    c.uCam!.value.copy(camera.position);
    c.uPx!.value = 1 / pxPerRad;
    c.uWakeInfo!.value.set(this.wake.origin.x, this.wake.origin.y, this.wake.size, 1 / this.quality.wakeCells);
    this.composite.render(r, this.hdr);
    this.timers.end();

    this.timers.begin('weather');
    this.weather?.draw(r, camera, time, this.hdr, this.main.depthTexture!, this.invVP);
    this.timers.end();

    this.timers.begin('bloom+grade');
    let src: Texture = this.hdr.texture;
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
    f.uHdr!.value = this.hdr.texture;
    f.uBloom!.value = small;
    this.final.u.uBloomMix!.value = this.air.grade.bloom;
    this.final.render(r, null);
    this.timers.end();
  }

  private flashUntil = 0;
  private flash(time: number) {
    const s = this.shared as Record<string, { value: any }>;
    const rate = this.air.flashes / 60;
    if (rate > 0 && time > this.flashUntil + 1.5) {
      const h = Math.sin(Math.floor(time * 2) * 91.7) * 43758.5;
      if (h - Math.floor(h) < rate / 2) this.flashUntil = time + 0.5;
    }
    const k = time < this.flashUntil ? Math.max(0, Math.sin((this.flashUntil - time) * 40) * 0.5 + 0.5) * ((this.flashUntil - time) / 0.5) : 0;
    s.uFlash!.value = k * 0.6;
  }
}
