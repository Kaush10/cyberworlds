import {
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector4,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import { smoothstep } from '../sim/math';

/**
 * The wake: a damped wave equation on a grid that follows the craft. The hull is a moving footprint; only the
 * change of footprint makes waves, so a craft at rest leaves the water still, a slow one spreads rings, and a fast
 * one draws a clean, narrow V whose angle closes with speed. Things that fall in make rings the same way.
 */
const SIM = /* glsl */ `
precision highp float;
uniform sampler2D uPrev;
uniform vec2 uShift;      // texels the grid moved since the last step
uniform float uCourant;   // (c dt / dx)^2
uniform float uTexel;
uniform vec2 uOrigin;     // world xz at the grid centre, after the move
uniform float uSize;
uniform vec4 uHull;       // x, z now; heading; half length
uniform vec4 uHullPrev;
uniform float uHullWidth;
uniform float uDepth;
uniform vec4 uDrop;       // x, z, radius, amount this step
varying vec2 vUv;

float footprint(vec2 p, vec4 h) {
  vec2 d = p - h.xy;
  vec2 f = vec2(cos(h.z), sin(h.z));
  float along = dot(d, f);
  float across = dot(d, vec2(-f.y, f.x));
  float a = along / h.w;
  float b = across / uHullWidth;
  return exp(-(a * a + b * b) * 2.0);
}

void main() {
  vec2 uv = vUv + uShift * uTexel;
  vec4 s = texture(uPrev, uv);
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  float h = s.r * inside;
  float hp = s.g * inside;
  float l = texture(uPrev, uv - vec2(uTexel, 0.0)).r;
  float r = texture(uPrev, uv + vec2(uTexel, 0.0)).r;
  float d = texture(uPrev, uv - vec2(0.0, uTexel)).r;
  float u = texture(uPrev, uv + vec2(0.0, uTexel)).r;
  float hn = 2.0 * h - hp + uCourant * (l + r + d + u - 4.0 * h);
  // Lose energy slowly, and fast near the edge so nothing comes back from it.
  vec2 e = min(vUv, 1.0 - vUv);
  float edge = smoothstep(0.0, 0.12, min(e.x, e.y));
  hn *= mix(0.94, 0.9985, edge);
  vec2 p = uOrigin + (vUv - 0.5) * uSize;
  hn += uDepth * (footprint(p, uHullPrev) - footprint(p, uHull));
  vec2 dd = p - uDrop.xy;
  hn -= uDrop.w * exp(-dot(dd, dd) / (uDrop.z * uDrop.z));
  gl_FragColor = vec4(hn, h, 0.0, 1.0);
}
`;

/** Reads the wake where a world's water is drawn: how high it stands there, and which way it leans. */
export const WAKE = /* glsl */ `
uniform sampler2D uWake;
uniform vec4 uWakeInfo;    // xz of the grid's middle, its size in metres, one cell of it
float wakeHeight(vec2 xz, out vec2 grad) {
  vec2 uv = (xz - uWakeInfo.xy) / uWakeInfo.z + 0.5;
  grad = vec2(0.0);
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return 0.0;
  float e = uWakeInfo.w;
  float h = textureLod(uWake, uv, 0.0).r;
  float hl = textureLod(uWake, uv - vec2(e, 0.0), 0.0).r;
  float hr = textureLod(uWake, uv + vec2(e, 0.0), 0.0).r;
  float hd = textureLod(uWake, uv - vec2(0.0, e), 0.0).r;
  float hu = textureLod(uWake, uv + vec2(0.0, e), 0.0).r;
  float fade = smoothstep(0.0, 0.12, min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y)));
  grad = vec2(hr - hl, hu - hd) / (2.0 * uWakeInfo.z * e) * fade;
  return h * fade;
}
`;

/** The white it leaves, and the sea at its edge. Needs AIR. */
export const FROTH = /* glsl */ `
/** Thin froth, as it lies on the water: a torn net whose holes open as it thins. */
float froth(vec2 x, float foot, float thick) {
  vec2 q = x * 0.42 + vec2(noiseAt(x * 0.21, foot * 0.21), noiseAt(x.yx * 0.23 + 3.0, foot * 0.23)) * 2.2;
  float a = noiseAt(q + vec2(0.05, 0.03) * uTime, foot * 0.42), b = noiseAt(q.yx * 1.31 + 5.0 - 0.04 * uTime, foot * 0.55);
  float web = 1.0 - abs(a - b) * 4.2;
  float fine = noiseAt(x * 2.3, foot * 2.3), broad = noiseAt(x * 0.9 + 11.0, foot * 0.9);
  float seen = 1.0 - smoothstep(0.7, 2.6, foot);
  float torn = smoothstep(1.02 - 0.95 * thick, 1.5 - 0.75 * thick, web * 0.55 + fine * 0.4 + broad * 0.35);
  return mix(thick * 0.5, torn, seen) * 0.86 * min(1.0, 9.0 * thick);
}
`;

export interface WakeState {
  texture: WebGLRenderTarget['texture'];
  /** xz of the grid centre, size in metres. */
  origin: Vector2;
  size: number;
}

export class Wake implements WakeState {
  readonly origin = new Vector2();
  private targets: [WebGLRenderTarget, WebGLRenderTarget];
  private material: ShaderMaterial;
  readonly scene = new Scene();
  private camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private cell: number;
  private accumulator = 0;
  private prevHull = new Vector4();
  private hasPrev = false;
  private drops: { x: number; z: number; r: number; amount: number }[] = [];
  readonly step = 1 / 60;

  constructor(
    private cells: number,
    readonly size: number,
    waveSpeed = 8,
  ) {
    this.cell = size / cells;
    const make = () =>
      new WebGLRenderTarget(cells, cells, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
    this.targets = [make(), make()];
    for (const t of this.targets) t.texture.generateMipmaps = false;
    this.material = new ShaderMaterial({
      uniforms: {
        uPrev: { value: null },
        uShift: { value: new Vector2() },
        uCourant: { value: ((waveSpeed * this.step) / this.cell) ** 2 },
        uTexel: { value: 1 / cells },
        uOrigin: { value: this.origin },
        uSize: { value: size },
        uHull: { value: new Vector4() },
        uHullPrev: { value: new Vector4() },
        uHullWidth: { value: 0.8 },
        uDepth: { value: 0.1 },
        uDrop: { value: new Vector4() },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: SIM,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  get texture() {
    return this.targets[0].texture;
  }

  /** Something falls into the water here. */
  drop(x: number, z: number, radius: number, amount: number) {
    this.drops.push({ x, z, r: radius, amount });
  }

  update(renderer: WebGLRenderer, dt: number, x: number, z: number, heading: number, halfLength: number, onWater: boolean) {
    this.accumulator = Math.min(this.accumulator + dt, this.step * 4);
    const u = this.material.uniforms;
    while (this.accumulator >= this.step) {
      this.accumulator -= this.step;
      const ox = Math.round(x / this.cell) * this.cell;
      const oz = Math.round(z / this.cell) * this.cell;
      const shift = u.uShift!.value as Vector2;
      shift.set((ox - this.origin.x) / this.cell, (oz - this.origin.y) / this.cell);
      if (Math.abs(shift.x) > this.cells / 2 || Math.abs(shift.y) > this.cells / 2) shift.set(this.cells, this.cells);
      this.origin.set(ox, oz);
      const hull = u.uHull!.value as Vector4;
      hull.set(x, z, heading, halfLength);
      if (!this.hasPrev || !onWater) this.prevHull.copy(hull);
      (u.uHullPrev!.value as Vector4).copy(this.prevHull);
      // The faster it goes the deeper it parts the water.
      u.uDepth!.value = 0.1 + 0.06 * smoothstep(26, 70, Math.hypot(x - this.prevHull.x, z - this.prevHull.y) / this.step);
      this.prevHull.copy(hull);
      this.hasPrev = true;
      const drop = this.drops.shift();
      (u.uDrop!.value as Vector4).set(drop?.x ?? 0, drop?.z ?? 0, drop?.r ?? 1, drop?.amount ?? 0);
      u.uPrev!.value = this.targets[0].texture;
      renderer.setRenderTarget(this.targets[1]);
      renderer.render(this.scene, this.camera);
      this.targets.reverse();
    }
  }

  dispose() {
    for (const t of this.targets) t.dispose();
    this.material.dispose();
  }
}
