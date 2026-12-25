import { Color, GLSL3, HalfFloatType, LinearFilter, Matrix4, Mesh, NoBlending, type PerspectiveCamera, PlaneGeometry, OrthographicCamera, RepeatWrapping, RGFormat, ShaderMaterial, type Texture, UnsignedByteType, Vector2, Vector3, Vector4, WebGL3DRenderTarget, type WebGLRenderer, WebGLRenderTarget, Scene } from 'three';
import { GRADE } from '../../render/optics';
import { CLOUD_PARTS, type CloudLight } from './light';

const GRAIN = 96;
/** Metres after which the grain of the cloud comes round again. */
const TILE = 520;
/** Pixels of the cloud to a pixel of the screen, each way. */
const COARSE = 0.5;

const COVER = /* glsl */ `out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Billows in r, their fray in g, both joined at the edges of the box. */
const NOISE = /* glsl */ `
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 grain;
uniform float uLayer;
vec3 random(ivec3 c) {
  uvec3 v = uvec3(c) * uvec3(1597334673U, 3812015801U, 2798796415U);
  uint n = v.x ^ v.y ^ v.z;
  n = (n ^ (n >> 15)) * 2246822519U;
  return vec3(uvec3(n, n * 48271U, n * 69621U) >> 8) / 16777215.0;
}
float cells(vec3 p, int per) {
  p *= float(per);
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p);
  float d = 1.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    ivec3 o = ivec3(x, y, z);
    vec3 q = vec3(o) + random((i + o + per) % per) - f;
    d = min(d, dot(q, q));
  }
  return 1.0 - sqrt(d);
}
float slopes(vec3 p, int per) {
  p *= float(per);
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float c[8];
  for (int k = 0; k < 8; k++) {
    ivec3 o = ivec3(k & 1, (k >> 1) & 1, k >> 2);
    c[k] = dot(random((i + o) % per + 71) * 2.0 - 1.0, f - vec3(o));
  }
  return mix(mix(mix(c[0], c[1], u.x), mix(c[2], c[3], u.x), u.y), mix(mix(c[4], c[5], u.x), mix(c[6], c[7], u.x), u.y), u.z);
}
void main() {
  vec3 p = vec3(vUv, uLayer);
  float soft = 0.5 + 0.9 * (slopes(p, 4) + 0.5 * slopes(p, 8) + 0.25 * slopes(p, 16));
  float round_ = 0.625 * cells(p, 4) + 0.25 * cells(p, 8) + 0.125 * cells(p, 16);
  float fray = 0.6 * cells(p, 10) + 0.27 * cells(p, 20) + 0.13 * cells(p, 40);
  grain = vec4(clamp((soft - (1.0 - round_) * 0.62) / 0.62, 0.0, 1.0), fray, 0.0, 1.0);
}`;

/** What is lit, and by what: shared by the march and by the plain sky the Voyager's shell sees. */
const SKY = /* glsl */ `
uniform vec3 uSun, uHigh, uLow, uShade, uSunWay;
vec3 heaven(vec3 d) {
  float up = clamp(d.y, -1.0, 1.0);
  float near = max(dot(d, uSunWay), 0.0);
  vec3 sky = mix(uLow, uHigh, 1.0 - exp(-max(up, 0.0) * 4.2));
  sky = mix(sky, uShade, (1.0 - smoothstep(-0.35, 0.02, up)) * 0.75);
  return sky + uSun * (0.10 * pow(near, 6.0) + 0.35 * pow(near, 60.0) + 1.6 * pow(near, 900.0));
}`;

const MARCH = /* glsl */ `
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 seen;
uniform sampler3D uGrain;
uniform vec3 uEye;
uniform mat4 uFrom;
uniform vec2 uLens;
uniform vec4 uSpoke;
uniform float uTime, uPhase;
${SKY}
const int STEPS = 84;
const float FAR = 2600.0;
/** The way the Voyager flies: a floor of cloud under it, a broken roof over it, and heaps that stand up through both. */
float body(vec3 p, bool fine) {
  vec2 g = texture(uGrain, p / ${TILE.toFixed(1)} + vec3(0.0, uTime * 0.0012, 0.0)).rg;
  float wide = texture(uGrain, vec3(p.xz / 3900.0, 0.31).xzy).r;
  float ground = 1.0 - smoothstep(-120.0, -22.0, p.y + 46.0 * (wide - 0.5));
  float roof = smoothstep(120.0, 230.0, p.y) * (1.0 - smoothstep(260.0, 420.0, p.y)) * 0.50;
  float heaps = smoothstep(0.50, 0.74, wide) * (1.0 - smoothstep(40.0, 320.0, abs(p.y))) * 0.62;
  // Nothing thick within reach of the wings, only what drifts past.
  float reach = length(p - uEye - vec3(0.0, -4.0, 0.0));
  float full = max(max(ground, roof), heaps) * smoothstep(12.0, 120.0, reach);
  float d = g.r - 0.92 + 0.86 * full;
  if (d <= 0.0) return 0.0;
  if (fine) d -= (1.0 - texture(uGrain, p / 118.0 + vec3(uTime * 0.004, 0.0, 0.0)).g) * 0.30 * (1.0 - full * 0.4);
  return clamp(d * 3.2, 0.0, 1.0);
}
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec3 d = normalize((uFrom * vec4((vUv * 2.0 - 1.0) * uLens, -1.0, 0.0)).xyz);
  float lit = max(dot(d, uSunWay), 0.0);
  // Light goes on through a cloud the way it came: bright rims toward the sun, soft light away from it.
  float phase = mix(0.32, 2.2, pow(lit, 5.0)) + 5.0 * pow(lit, 40.0);
  float through_ = 1.0;
  vec3 light = vec3(0.0);
  float t = 6.0, dt = 6.0, grit = dither(gl_FragCoord.xy + uPhase * 5.588238);
  for (int i = 0; i < STEPS && t < FAR; i++) {
    vec3 p = uEye + d * (t + dt * grit);
    float n = body(p, t < 1400.0);
    if (n > 0.0) {
      float k = 0.030 * n;
      float shade = body(p + uSunWay * 34.0, false) * 1.9 + body(p + uSunWay * 110.0, false) * 1.7;
      float own = 1.0 - exp(-n * 5.0);
      vec3 sun = uSun * phase * (exp(-shade) + 0.22 * exp(-shade * 0.32)) * mix(0.55, 1.0, own);
      float open = clamp(0.5 + p.y / 260.0, 0.0, 1.0);
      vec3 round_ = mix(uShade, mix(uLow, uHigh, 0.55), open * 0.75 + 0.25 * (1.0 - n));
      vec3 c = sun + round_;
      // The signal runs out through it as a shell of its own light.
      float ring = length(p - uSpoke.xyz) - uSpoke.w * 210.0;
      c += vec3(1.0, 0.66, 0.34) * 3.2 * exp(-ring * ring / 900.0) * exp(-uSpoke.w * 0.9);
      float a = 1.0 - exp(-k * dt);
      // The air between takes the horizon's colour.
      c = mix(c, heaven(d) * 0.9, 1.0 - exp(-t / 1500.0));
      light += through_ * a * c;
      through_ *= 1.0 - a;
      if (through_ < 0.012) break;
    }
    t += dt;
    dt = max(6.0, t * 0.036) * (n > 0.0 ? 1.0 : 1.7);
  }
  seen = vec4(light + through_ * heaven(d), 1.0);
}`;

/** The thick of the cloud, close to the glass, and the whole of it put to the screen. */
const TOGETHER = /* glsl */ `
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 screen;
uniform sampler2D uFar, uNear;
uniform sampler3D uGrain;
uniform vec2 uTexel;
uniform float uAspect, uTime, uBank, uGone, uRun;
uniform mat4 uFrom;
uniform vec2 uLens;
${SKY}
${GRADE}
/** Billows coming at the eye: two of them, one fading in as the other passes. */
vec2 rush(vec2 p, float at, float grain) {
  vec2 n = vec2(0.0);
  for (int i = 0; i < 2; i++) {
    float f = fract(at + 0.5 * float(i));
    vec2 q = p * exp2(-1.7 * f);
    n += (1.0 - abs(2.0 * f - 1.0)) * texture(uGrain, vec3(q * grain, 0.37 * float(i) + floor(at + 0.5 * float(i)) * 0.173)).rg;
  }
  return n;
}
void main() {
  vec3 far = vec3(0.0);
  for (int i = 0; i < 9; i++) {
    vec2 o = vec2(i % 3 - 1, i / 3 - 1);
    far += texture(uFar, vUv + uTexel * o * 1.15).rgb * (2.0 - abs(o.x)) * (2.0 - abs(o.y)) / 16.0;
  }
  vec4 near = texture(uNear, vUv);
  vec3 col = near.rgb + far * (1.0 - near.a);
  vec2 p = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
  vec2 big = rush(p, uRun, 0.17), small = rush(p + 7.3, uRun * 1.6, 0.36);
  float form = clamp(0.52 * big.r + 0.30 * small.r + 0.34 * (small.g - 0.5) + 0.16 * (rush(p + 3.1, uRun * 2.3, 0.8).g - 0.5) + 0.1, 0.0, 1.0);
  vec3 d = normalize((uFrom * vec4((vUv * 2.0 - 1.0) * uLens, -1.0, 0.0)).xyz);
  float glow = pow(max(dot(d, uSunWay), 0.0), 3.0);
  vec3 thick = mix(uShade, mix(uLow, uHigh, 0.35), 0.25 + 1.15 * form) + uSun * (0.12 + glow) * (0.05 + 0.85 * form * form);
  float veil = 1.0 - exp(-7.0 * max(uBank * 1.5 - 0.62 * (1.0 - form), 0.0) * uBank);
  col = mix(col, thick, veil);
  // It opens from the middle, along its own billows, and the edge of each is thin enough to shine.
  float field = 0.46 * length(p) / length(vec2(uAspect, 1.0)) + 0.54 * form;
  float edge = mix(-0.16, 1.01, uGone * (1.3 - 0.3 * uGone));
  float left = smoothstep(edge, edge + 0.16, field);
  col += uSun * 0.25 * left * (1.0 - left) * step(0.001, uGone);
  vec3 c = toSrgb(agx(col, 1.18));
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  screen = vec4(c, 1.0) * left;
}`;

const BALL = /* glsl */ `out vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const BALL_SKY = { vertexShader: BALL, fragmentShader: /* glsl */ `precision highp float; in vec3 vWay; out vec4 c; ${SKY} void main() { c = vec4(heaven(normalize(vWay)), 1.0); }`, glslVersion: GLSL3 };

/** How the cloud stands at one instant. */
export interface Standing {
  time: number;
  /** 0 an open way, 1 nothing but cloud before the eye. */
  bank: number;
  /** 0 the whole screen is the crossing's, 1 nothing is left of it. */
  gone: number;
  spoke: { x: number; y: number; z: number; ago: number };
}

/** The cloud and the light in it, round one eye. */
export class Cloud {
  readonly light = { uSun: { value: new Color() }, uHigh: { value: new Color() }, uLow: { value: new Color() }, uShade: { value: new Color() }, uSunWay: { value: new Vector3(-0.34, 0.13, -1).normalize() } };
  /** Whatever flies in it, drawn at the screen's own fineness with its edge in alpha. */
  readonly near = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
  private readonly far = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  private readonly grain: Texture;
  private readonly march;
  private readonly together;
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly page = new Mesh(new PlaneGeometry(2, 2));
  private readonly scene = new Scene().add(this.page);
  private frames = 0;
  private aspect = 1;

  constructor(private readonly renderer: WebGLRenderer) {
    this.page.frustumCulled = false;
    this.grain = this.grind();
    const shared = { ...this.light, uGrain: { value: this.grain }, uFrom: { value: new Matrix4() }, uLens: { value: new Vector2() }, uTime: { value: 0 } };
    const over = { vertexShader: COVER, glslVersion: GLSL3, depthTest: false, depthWrite: false, blending: NoBlending };
    this.march = new ShaderMaterial({ ...over, fragmentShader: MARCH, uniforms: { ...shared, uEye: { value: new Vector3() }, uSpoke: { value: new Vector4() }, uPhase: { value: 0 } } });
    this.together = new ShaderMaterial({ ...over, fragmentShader: TOGETHER, uniforms: { ...shared, uFar: { value: this.far.texture }, uNear: { value: this.near.texture }, uTexel: { value: new Vector2() }, uAspect: { value: 1 }, uBank: { value: 0 }, uGone: { value: 0 }, uRun: { value: 0 } } });
  }

  /** The grain is ground on the card, a layer at a time: it takes a few milliseconds and no file. */
  private grind(): Texture {
    const { renderer } = this;
    const box = new WebGL3DRenderTarget(GRAIN, GRAIN, GRAIN, { format: RGFormat, type: UnsignedByteType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping });
    box.texture.wrapR = RepeatWrapping;
    const material = new ShaderMaterial({ vertexShader: COVER, fragmentShader: NOISE, glslVersion: GLSL3, uniforms: { uLayer: { value: 0 } }, depthTest: false, depthWrite: false, blending: NoBlending });
    this.page.material = material;
    for (let i = 0; i < GRAIN; i++) {
      material.uniforms.uLayer!.value = (i + 0.5) / GRAIN;
      renderer.setRenderTarget(box, i);
      renderer.render(this.scene, this.flat);
    }
    renderer.setRenderTarget(null);
    material.dispose();
    return box.texture;
  }

  shine(light: CloudLight, share = 1): void {
    const to = { sun: this.light.uSun, high: this.light.uHigh, low: this.light.uLow, shade: this.light.uShade };
    for (const part of CLOUD_PARTS) to[part].value.lerp(new Color(...light[part]), share);
  }

  setSize(width: number, height: number): void {
    this.aspect = width / height;
    this.near.setSize(width, height);
    const [w, h] = [Math.ceil(width * COARSE), Math.ceil(height * COARSE)];
    this.far.setSize(w, h);
    this.together.uniforms.uTexel!.value.set(1 / w, 1 / h);
  }

  draw(camera: PerspectiveCamera, { time, bank, gone, spoke }: Standing): void {
    const { march, together, renderer, page } = this;
    const m = march.uniforms, t = together.uniforms;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    m.uEye!.value.copy(camera.position);
    m.uFrom!.value.copy(camera.matrixWorld);
    m.uLens!.value.set(tan * this.aspect, tan);
    m.uTime!.value = time;
    m.uSpoke!.value.set(spoke.x, spoke.y, spoke.z, spoke.ago);
    m.uPhase!.value = this.frames++ % 8;
    // Nothing of the way is seen through the thick of it.
    if (bank < 0.98) {
      page.material = march;
      renderer.setRenderTarget(this.far);
      renderer.render(this.scene, this.flat);
    }
    t.uAspect!.value = this.aspect;
    t.uBank!.value = bank;
    t.uGone!.value = gone;
    t.uRun!.value = time * 0.42;
    page.material = together;
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.flat);
  }
}
