import {
  CustomBlending,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type PerspectiveCamera,
  type Texture,
  Vector2,
  Vector3,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import type { Fall, Plume, Weather } from './hours';
import type { Shared } from './matter';
import { AIR } from './optics';

/**
 * Weather near the eye and over the world, from the sheet: what falls (rain, ash, dust) in a box that travels with the
 * camera, and plumes (smoke, steam) that rise from fixed places, bend in the wind and thin away. Both draw over the
 * finished frame and hide behind whatever stands nearer; plumes are also drawn into the mirror.
 */

// ---------------------------------------------------------------- falls
const FALL_VERT = /* glsl */ `
attribute vec4 iSeed;
uniform vec3 uBox;
uniform vec3 uVel;
uniform float uTime;
uniform float uStreak;
uniform float uSize;
uniform float uPxAngle;
varying vec2 vUv;
varying float vFade;
varying vec3 vP;
void main() {
  vec3 q = iSeed.xyz * uBox + uVel * uTime;
  vec3 p = cameraPosition + (fract((q - cameraPosition) / uBox) - 0.5) * uBox;
  vP = p;
  vec3 a = (viewMatrix * vec4(p, 1.0)).xyz;
  vec3 b = (viewMatrix * vec4(p - uVel * uStreak, 1.0)).xyz;
  float dist = max(-a.z, 0.05);
  float w = max(uSize, 1.4 * uPxAngle * dist);
  vec3 axis = b - a;
  if (length(axis) < w) axis = normalize(axis + vec3(0.0, 1e-4, 0.0)) * w;
  // Right-handed with the streak running up the screen, so the quad faces the eye and is not culled.
  vec3 side = normalize(cross(a, axis)) * w;
  vec3 v = a + axis * (position.y + 0.5) + side * position.x;
  gl_Position = projectionMatrix * vec4(v, 1.0);
  vUv = position.xy * 2.0;
  // A particle thinner than a pixel keeps its energy by fading, and the far ones fade into the haze.
  vFade = (uSize / w) * (1.0 - smoothstep(0.3, 0.5, dist / uBox.x));
}
`;

const FALL_FRAG = /* glsl */ `
${AIR}
uniform sampler2D uDepth;
uniform vec2 uRes;
uniform float uAlpha;
uniform sampler2D uBehind;
uniform float uBehindK;
varying vec2 vUv;
varying float vFade;
varying vec3 vP;
void main() {
  if (vP.y < 0.0) discard;
  if ((gl_FragCoord.z - texture(uDepth, gl_FragCoord.xy / uRes).r) * (1.0 - 2.0 * uReversed) > 0.0) discard;
  float edge = 1.0 - vUv.x * vUv.x;
  float alpha = uAlpha * vFade * edge;
  vec3 v = normalize(vP - cameraPosition);
  float mu = dot(v, uSunDir);
  // A drop shows the sky behind it, bent, and throws the sun forward.
  vec3 col = uAmb * 1.5 + uSunCol * 0.1 * hg(mu, 0.7);
  if (uBehindK > 0.0) {
    // One drop against the lens would be a pillar across the frame.
    // A moving streak has soft ends. Its brightest point stays well below the light it bends.
    alpha *= (1.0 - vUv.y * vUv.y) * 0.64 * smoothstep(5.0, 14.0, distance(vP, cameraPosition));
    gl_FragColor = vec4((texture(uBehind, gl_FragCoord.xy / uRes).rgb * uBehindK + uAmb * 0.12) * alpha, 0.0);
    return;
  }
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

class Falls {
  readonly scene = new Scene();
  private materials: ShaderMaterial[] = [];
  private sheets: { drops: InstancedBufferGeometry; all: number }[] = [];

  constructor(shared: Shared, falls: readonly Fall[]) {
    const quad = new PlaneGeometry(1, 1);
    for (const f of falls) {
      // Rain needs room to read as a sheet.
      const box = new Vector3(...(f.box ?? [60, 34, 60]));
      const n = Math.min(40000, Math.round(f.density * box.x * box.y * box.z));
      const g = new InstancedBufferGeometry();
      g.index = quad.index;
      g.setAttribute('position', quad.getAttribute('position'));
      const seed = new Float32Array(n * 4);
      for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
      g.setAttribute('iSeed', new InstancedBufferAttribute(seed, 4));
      g.instanceCount = n;
      this.sheets.push({ drops: g, all: n });
      const m = new ShaderMaterial({
        uniforms: {
          ...shared,
          uBox: { value: box },
          uVel: { value: new Vector3(f.wind[0], -f.speed, f.wind[1]) },
          uStreak: { value: f.streak },
          uSize: { value: f.size },
          uPxAngle: { value: 0.001 },
          uDepth: { value: null },
          uRes: { value: new Vector2(1, 1) },
          uAlpha: { value: 0.5 },
          uBehind: { value: null },
          uBehindK: { value: f.behind ?? 0 },
        },
        vertexShader: FALL_VERT,
        fragmentShader: FALL_FRAG,
        transparent: true,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        depthWrite: false,
        depthTest: false,
      });
      const mesh = new Mesh(g, m);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.materials.push(m);
    }
  }

  /** Lets only this share of the drops fall. */
  thin(share: number) {
    for (const s of this.sheets) s.drops.instanceCount = Math.round(s.all * share);
  }

  prepare(camera: PerspectiveCamera, target: WebGLRenderTarget, depth: Texture, behind: Texture) {
    const pxAngle = (2 * Math.tan(((camera.fov / 2) * Math.PI) / 180)) / target.height;
    for (const m of this.materials) {
      const u = m.uniforms;
      u.uPxAngle!.value = pxAngle;
      u.uDepth!.value = depth;
      u.uBehind!.value = behind;
      (u.uRes!.value as Vector2).set(target.width, target.height);
    }
  }
}

// ---------------------------------------------------------------- plumes
const PUFFS = 28;

const PLUME_VERT = /* glsl */ `
${AIR}
attribute vec4 iPos;     // centre, radius
attribute vec4 iLook;    // opacity, age, seed, plume
attribute vec3 iAlbedo;
attribute vec3 iGlow;
uniform float uReflect;
varying vec2 vUv;
varying vec3 vP;
varying vec4 vLook;
varying vec3 vAlbedo;
varying vec3 vGlow;
varying vec3 vT;
varying vec3 vI;
varying float vFade;
void main() {
  vec3 c = iPos.xyz;
  vec3 eye = c - cameraPosition;
  vec3 f = normalize(eye);
  vec3 right = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, f);
  vec3 p = c + (right * position.x + up * position.y) * iPos.w * 2.4;
  vP = p;
  vec3 w = p;
  if (uReflect > 0.5) w.y = -w.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  vUv = position.xy * 2.0;
  vLook = iLook;
  vAlbedo = iAlbedo;
  vGlow = iGlow;
  // Haze over one puff hardly changes across it: once per corner is enough.
  float s = length(eye) * (uReflect > 0.5 ? c.y / (c.y + cameraPosition.y) : 1.0);
  hazeSeg(uReflect > 0.5 ? vec3(0.0) : cameraPosition, uReflect > 0.5 ? vec3(f.x, abs(f.y), f.z) : f, s, vT, vI);
  vFade = iPos.w * 0.8;
}
`;

const PLUME_FRAG = /* glsl */ `
${AIR}
uniform sampler2D uDepth;
uniform mat4 uInvVP;
uniform vec2 uRes;
uniform float uReflect;
varying vec2 vUv;
varying vec3 vP;
varying vec4 vLook;
varying vec3 vAlbedo;
varying vec3 vGlow;
varying vec3 vT;
varying vec3 vI;
varying float vFade;
void main() {
  float d = length(vUv);
  if (d > 1.0) discard;
  float seed = vLook.z * 17.0;
  float n = fbm2(vUv * 2.3 + vec2(seed, seed * 0.7) + vec2(0.0, -uTime * 0.05));
  float body = (1.0 - smoothstep(0.2, 1.0, d + (n - 0.5) * 1.8)) * smoothstep(0.2, 0.55, n + 0.25 * (1.0 - d));
  float alpha = body * vLook.x;
  if (alpha < 0.003) discard;
  // A rough sphere: its face toward the sun is lit, its underside takes the ground's light.
  vec3 v = normalize(vP - cameraPosition);
  vec3 right = normalize(cross(v, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, v);
  vec3 nrm = normalize(right * vUv.x + up * vUv.y - v * sqrt(max(1.0 - d * d, 0.0)));
  vec3 L = uSunDir;
  float lit = max(dot(nrm, L), 0.0) * 0.7 + 0.3 * hg(dot(v, L), 0.5) * (1.0 - vAlbedo.g * 0.6);
  float shade = 0.55 + 0.45 * (n * 1.4 - 0.2);
  vec3 col = vAlbedo * (uSunCol * lit * shadowVis(vP) + uAmb * (0.65 + 0.35 * nrm.y) + uGround * (0.5 - 0.5 * nrm.y)) * shade;
  col += vGlow * (1.0 - vLook.y) * (1.0 - vLook.y);
  float keep = 1.0;
  if (uReflect < 0.5) {
    vec2 suv = gl_FragCoord.xy / uRes;
    float z = texture(uDepth, suv).r;
    if (!isOpen(z)) {
      vec4 w = uInvVP * vec4(suv * 2.0 - 1.0, clipZ(z), 1.0);
      keep = clamp((distance(w.xyz / w.w, cameraPosition) - distance(vP, cameraPosition)) / vFade, 0.0, 1.0);
    }
  }
  alpha *= keep;
  gl_FragColor = vec4(col * vT * alpha + vI * alpha, alpha);
}
`;

const NO_GLOW = [0, 0, 0] as const;

class Plumes {
  readonly scene = new Scene();
  readonly material: ShaderMaterial;
  private pos: InstancedBufferAttribute;
  private look: InstancedBufferAttribute;
  private albedo: InstancedBufferAttribute;
  private glow: InstancedBufferAttribute;
  private order: number[];
  private at: Float32Array;
  private dist: Float32Array;
  private readonly compare: (x: number, y: number) => number;
  private lastTime = NaN;
  private lastX = NaN;
  private lastY = NaN;
  private lastZ = NaN;

  constructor(
    shared: Shared,
    private plumes: readonly Plume[],
  ) {
    const n = plumes.length * PUFFS;
    const g = new InstancedBufferGeometry();
    const quad = new PlaneGeometry(1, 1);
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    this.pos = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.look = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.albedo = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.glow = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
    g.setAttribute('iPos', this.pos);
    g.setAttribute('iLook', this.look);
    g.setAttribute('iAlbedo', this.albedo);
    g.setAttribute('iGlow', this.glow);
    g.instanceCount = n;
    this.material = new ShaderMaterial({
      uniforms: { ...shared, uDepth: { value: null }, uInvVP: { value: new Matrix4() }, uRes: { value: new Vector2(1, 1) } },
      vertexShader: PLUME_VERT,
      fragmentShader: PLUME_FRAG,
      transparent: true,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      depthWrite: false,
      depthTest: false,
    });
    const mesh = new Mesh(g, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.order = Array.from({ length: n }, (_, i) => i);
    this.at = new Float32Array(n * 8);
    this.dist = new Float32Array(n);
    this.compare = (x: number, y: number) => this.dist[y]! - this.dist[x]!;
  }

  /** Every puff climbs the column once in height / rise seconds, widening, drifting, fading in and out. */
  place(camera: PerspectiveCamera, time: number) {
    const cx = camera.position.x;
    const cy = camera.position.y;
    const cz = camera.position.z;
    if (time === this.lastTime && cx === this.lastX && cy === this.lastY && cz === this.lastZ) return;
    this.lastTime = time;
    this.lastX = cx;
    this.lastY = cy;
    this.lastZ = cz;
    const a = this.at;
    const dist = this.dist;
    const plumes = this.plumes;
    for (let j = 0; j < plumes.length; j++) {
      const p = plumes[j]!;
      const life = p.height / p.rise;
      for (let i = 0; i < PUFFS; i++) {
        const k = j * PUFFS + i;
        const seed = ((k * 0.618034) % 1 + 1) % 1;
        const age = (((time / life + i / PUFFS + j * 0.37) % 1) + 1) % 1;
        const h = age * p.height;
        const t = age * life;
        const sway = Math.sin(time * 0.3 + seed * 9 + age * 4) * (p.radius + p.spread * h) * 0.35;
        const px = p.at[0] + p.wind[0] * t * (0.3 + age) + sway;
        const py = p.at[1] + h;
        const pz = p.at[2] + p.wind[1] * t * (0.3 + age) + sway * 0.6;
        const off = k * 8;
        a[off] = px;
        a[off + 1] = py;
        a[off + 2] = pz;
        a[off + 3] = p.radius + p.spread * h * (0.85 + 0.3 * seed);
        a[off + 4] = p.opacity * Math.min(1, age / 0.06) * (1 - smooth(0.45, 1, age)) * (0.7 + 0.3 * seed);
        a[off + 5] = age;
        a[off + 6] = seed;
        a[off + 7] = j;
        const dx = px - cx, dy = py - cy, dz = pz - cz;
        dist[k] = dx * dx + dy * dy + dz * dz;
      }
    }
    this.order.sort(this.compare);
    for (let slot = 0; slot < this.order.length; slot++) {
      const k = this.order[slot]!;
      const off = k * 8;
      const j = a[off + 7]!;
      const p = plumes[j]!;
      this.pos.setXYZW(slot, a[off]!, a[off + 1]!, a[off + 2]!, a[off + 3]!);
      this.look.setXYZW(slot, a[off + 4]!, a[off + 5]!, a[off + 6]!, j);
      this.albedo.setXYZ(slot, p.albedo[0], p.albedo[1], p.albedo[2]);
      const g = p.glow ?? NO_GLOW;
      this.glow.setXYZ(slot, g[0], g[1], g[2]);
    }
    this.pos.needsUpdate = this.look.needsUpdate = this.albedo.needsUpdate = this.glow.needsUpdate = true;
  }
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class WeatherLayer {
  private falls: Falls | null;
  private plumes: Plumes | null;

  constructor(shared: Shared, weather: Weather) {
    this.falls = weather.falls.length ? new Falls(shared, weather.falls) : null;
    this.plumes = weather.plumes.length ? new Plumes(shared, weather.plumes) : null;
  }

  get scenes(): Scene[] {
    return [this.falls?.scene, this.plumes?.scene].filter((s) => s !== undefined);
  }

  dispose() {
    for (const scene of this.scenes)
      scene.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          (o.material as ShaderMaterial).dispose();
        }
      });
  }

  /** Lets only this share of the rain fall, 0 to 1. */
  thin(share: number) {
    this.falls?.thin(share);
  }

  /** Plumes into the mirror, with plain depth testing. */
  drawMirror(renderer: WebGLRenderer, camera: PerspectiveCamera, time: number, target: WebGLRenderTarget) {
    if (!this.plumes) return;
    this.plumes.place(camera, time);
    const m = this.plumes.material;
    m.uniforms.uReflect!.value = 1;
    m.depthTest = true;
    renderer.setRenderTarget(target);
    renderer.render(this.plumes.scene, camera);
  }

  /** Over the finished frame, soft against its depth: the plumes, then what falls near the eye, lit by the last frame's blur. */
  draw(renderer: WebGLRenderer, camera: PerspectiveCamera, time: number, target: WebGLRenderTarget, depth: Texture, invVP: Matrix4, behind: Texture) {
    renderer.setRenderTarget(target);
    if (this.plumes) {
      this.plumes.place(camera, time);
      const u = this.plumes.material.uniforms;
      u.uReflect!.value = 0;
      u.uDepth!.value = depth;
      (u.uInvVP!.value as Matrix4).copy(invVP);
      (u.uRes!.value as Vector2).set(target.width, target.height);
      this.plumes.material.depthTest = false;
      renderer.render(this.plumes.scene, camera);
    }
    if (this.falls) {
      this.falls.prepare(camera, target, depth, behind);
      renderer.render(this.falls.scene, camera);
    }
  }
}
