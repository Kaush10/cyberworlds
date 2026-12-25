import {
  AdditiveBlending, BufferGeometry, CustomBlending, DataTexture, DoubleSide, Float32BufferAttribute, FloatType, Group, InstancedBufferAttribute, InstancedBufferGeometry, type IUniform, Mesh,
  NearestFilter, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, RGBAFormat, ShaderMaterial, Vector4,
} from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import type { Wind } from '../../sim/world/airs';
import { pathOf } from '../../sim/world/path';
import { rng, v3 } from '../../sim/world/space';
import type { WorldPlan } from '../../sim/world/types';
import { WATER_LIGHT } from './curtain';
import { HALF } from './panes';
import { lakeOf, LEAP, overLake } from './plan';
import { onRing } from './ring';

/**
 * Air and water that something has stirred: threads of spray drawn out along every wind, the plume where a blade goes
 * into the sea, and the light that runs along the highest lake's curb to where the way leaves it. The winds are the
 * plan's own, so what is seen to blow is what carries.
 */

/** Steps along a wind's path in its table. */
const STEPS = 128;
/** Threads to a wind, and segments to a thread. */
const THREADS = 70;
const SEGMENTS = 10;

const THREAD_VERT = /* glsl */ `
uniform sampler2D uPath;   // place and reach, every step along it
uniform float uLong;       // metres from end to end
uniform float uRun;        // metres the air has gone
uniform float uPxPerRad;
attribute vec4 aThread;    // where it began, its bearing round the middle, how far out, how long
varying vec3 vP;
varying float vAlong;
varying float vSide;
varying float vThin;
vec4 at(float d) {
  float k = clamp(d / uLong, 0.0, 1.0) * ${(STEPS - 1).toFixed(1)};
  float i = min(floor(k), ${(STEPS - 2).toFixed(1)});
  return mix(texelFetch(uPath, ivec2(int(i), 0), 0), texelFetch(uPath, ivec2(int(i) + 1, 0), 0), k - i);
}
vec3 thread(float d) {
  vec4 c = at(d);
  vec3 dir = normalize(at(d + 12.0).xyz - at(d - 12.0).xyz);
  vec3 side = normalize(cross(dir, vec3(0.0, 1.0, 0.02)));
  float a = aThread.y + 0.5 * sin(d * 0.011 + aThread.y * 5.0);
  return c.xyz + (side * cos(a) + cross(side, dir) * sin(a)) * c.w * aThread.z;
}
void main() {
  float d = mod(aThread.x * uLong + uRun * (0.8 + 0.4 * fract(aThread.y * 3.7)), uLong) + (uv.x - 0.5) * aThread.w;
  vec3 p = thread(d), q = thread(d + 2.0);
  float away = distance(p, cameraPosition), px = away / uPxPerRad;
  float half_ = max(0.42 * (0.4 + fract(aThread.y * 5.3)), px * 1.4);
  vP = p + normalize(cross(q - p, p - cameraPosition)) * (uv.y - 0.5) * 2.0 * half_;
  vAlong = uv.x;
  vSide = uv.y * 2.0 - 1.0;
  float ends = smoothstep(0.0, 0.08, d / uLong) * smoothstep(1.0, 0.9, d / uLong);
  vThin = ends * smoothstep(18.0, 90.0, away) * (1.0 - smoothstep(420.0, 1100.0, away)) * step(0.3, vP.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}
`;
const THREAD_FRAG = /* glsl */ `
${AIR}
${WATER_LIGHT}
uniform float uPower;
varying vec3 vP;
varying float vAlong;
varying float vSide;
varying float vThin;
void main() {
  float k = pow(sin(3.14159 * vAlong), 1.6) * (1.0 - vSide * vSide) * vThin * uPower;
  if (k < 0.002) discard;
  gl_FragColor = vec4(waterLight(vP, normalize(vP - cameraPosition)) * k, 1.0);
}
`;

/** One wind, drawn as threads of spray that go where it goes. */
class Threads {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private run = 0;
  private readonly power = { value: 0 };
  private readonly gone = { value: 0 };

  constructor(shared: Shared, readonly wind: Wind, private readonly most: number, seed: number) {
    const path = pathOf(wind.points.map((p) => p.at));
    const table = new Float32Array(STEPS * 4);
    for (let i = 0; i < STEPS; i++) {
      const s = (path.total * i) / (STEPS - 1);
      let k = 0;
      while (k < wind.points.length - 2 && path.lengths[k + 1]! < s) k++;
      const [a, b] = [wind.points[k]!, wind.points[k + 1]!];
      const t = (s - path.lengths[k]!) / (path.lengths[k + 1]! - path.lengths[k]!);
      const mix = (p: number, q: number) => p + (q - p) * t;
      table.set([mix(a.at.x, b.at.x), mix(a.at.y, b.at.y), mix(a.at.z, b.at.z), mix(a.reach, b.reach)], i * 4);
    }
    const map = new DataTexture(table, STEPS, 1, RGBAFormat, FloatType);
    map.minFilter = map.magFilter = NearestFilter;
    map.needsUpdate = true;
    const random = rng(seed);
    // Most of them near the middle, where the Voyager goes.
    const own = Float32Array.from({ length: THREADS * 4 }, (_, i) => [random(), random() * 2 * Math.PI, 0.03 + 0.2 * random() ** 1.4, 70 + 130 * random()][i % 4]!);
    const quad = new PlaneGeometry(1, 1, SEGMENTS, 1);
    const g = new InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('uv', quad.getAttribute('uv'));
    g.setAttribute('aThread', new InstancedBufferAttribute(own, 4));
    g.instanceCount = THREADS;
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({ uniforms: { ...shared, uPath: { value: map }, uLong: { value: path.total }, uRun: this.gone, uPower: this.power }, vertexShader: THREAD_VERT, fragmentShader: THREAD_FRAG, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 14;
  }

  update(blows: boolean, dt: number): void {
    this.power.value = Math.min(this.most, Math.max(0, this.power.value + (blows ? dt : -dt) * this.most * 0.6));
    this.mesh.visible = this.power.value > 0.002;
    const { points } = this.wind;
    this.run += dt * points[points.length >> 1]!.speed;
    this.gone.value = this.run;
  }
}

/** Jets to a splash, and how many splashes are drawn at once. */
const JETS = 26;
const SPLASHES = 4;
const PLUME_VERT = /* glsl */ `
uniform vec4 uSplash[${SPLASHES}];   // x, z, seconds since, size
attribute vec4 aJet;                 // whose, how far out and which way, seed
varying vec3 vP;
varying vec4 vOwn;
varying float vAge;
void main() {
  vec4 s = uSplash[int(aJet.x)];
  float t = s.z, up = 1.0 - aJet.y;
  // Thrown up at once, highest in the middle, hanging, and falling back; the mist it leaves drifts wide.
  float v = 54.0 * sqrt(s.w) * mix(0.42, 1.0, up * up) * (0.75 + 0.25 * aJet.w), high = max(v * t - 4.9 * t * t, 0.0);
  float mist = smoothstep(1.0, 6.0, t);
  high = max(high, 16.0 * s.w * mist * (0.5 + aJet.w));
  float wide = s.w * (10.0 + 5.5 * t) * (0.7 + 0.8 * aJet.w);
  vec2 out_ = vec2(cos(aJet.z), sin(aJet.z)) * aJet.y * s.w * (20.0 + 8.0 * t);
  vec3 foot = vec3(s.x + out_.x, 0.0, s.y + out_.y);
  vec2 to = normalize(cameraPosition.xz - foot.xz);
  vP = foot + vec3(-to.y, 0.0, to.x) * (uv.x - 0.5) * wide * (0.55 + 0.6 * uv.y) + vec3(0.0, uv.y * high, 0.0);
  vOwn = vec4(uv, aJet.w, high);
  vAge = s.w > 0.0 ? t : 99.0;
  gl_Position = vAge < 14.0 ? projectionMatrix * viewMatrix * vec4(vP, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;
const PLUME_FRAG = /* glsl */ `
${AIR}
${WATER_LIGHT}
varying vec3 vP;
varying vec4 vOwn;
varying float vAge;
void main() {
  float y = vOwn.y * vOwn.w;
  // Its water is thrown past the eye fast at first, and slows as it hangs.
  vec2 q = vec2((vOwn.x - 0.5) * 2.4 + vOwn.z * 17.0, y * 0.035 - 1.1 * vAge + 0.055 * vAge * vAge);
  float n = fbm2(q * 1.3 + 0.35 * fbm2(q * 3.1)) * 0.65 + 0.35 * noise2(vec2(q.x * 9.0, q.y * 1.7));
  float side = 1.0 - pow(abs(vOwn.x - 0.5) * 2.0, 2.0);
  float top = 1.0 - smoothstep(0.55, 1.0, vOwn.y + 0.35 * (n - 0.5));
  float k = smoothstep(0.34, 0.66, n + 0.2 * side - 0.1) * side * top * (1.0 - smoothstep(4.0, 14.0, vAge)) * smoothstep(0.0, 0.25, vAge) * 0.95;
  if (k < 0.004) discard;
  gl_FragColor = vec4(hazeTo(waterLight(vP, normalize(vP - cameraPosition)), cameraPosition, vP) * k, k);
}
`;

const CURB_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPower;
varying vec2 vAt;
void main() {
  // A quiet line, and over and over a light that runs along it toward the mullion and is gone off its end.
  float run = fract(uTime * 0.42) * 1.35, d = run - vAt.x;
  float pulse = d > 0.0 ? exp(-d * 9.0) : exp(d * 60.0);
  float soft = 1.0 - vAt.y * vAt.y;
  gl_FragColor = vec4(vec3(1.0, 0.66, 0.32) * (0.5 + 5.0 * pulse) * soft * uPower * smoothstep(0.0, 0.1, vAt.x), 1.0);
}
`;

/** What the picture says of all this at one instant. */
export interface Stirring {
  /** Winds that blow now, by name. */
  blows(id: string): boolean;
  splashes: readonly { at: { x: number; z: number }; age: number; size: number }[];
  /** The way on is off the highest lake's curb. */
  leap: boolean;
}

export class Stirred {
  readonly group = new Group();
  private readonly threads: Threads[];
  private readonly plume: Mesh;
  private readonly at = Array.from({ length: SPLASHES }, () => new Vector4(0, 0, 99, 0));
  private readonly curb: Mesh;
  private readonly curbPower: IUniform<number> = { value: 0 };

  constructor(shared: Shared, plan: WorldPlan) {
    // Off the highest lake's curb the air goes up the mullion with the line that is laid there. It is only seen: a wind
    // that rises as fast as this one would lift a body off the line.
    const climb = plan.lines.find((l) => l.id === 'm900')!.points;
    const rising: Wind = { id: 'leap', points: climb.filter((p) => p.y < 1080).map((p, i) => ({ at: onRing(p.x, p.y, p.z + 3), speed: 46, reach: i < 4 ? 5 : 13 })) };
    this.threads = [...(plan.winds ?? []).map((w, i) => new Threads(shared, w, 0.055, 41 + i)), new Threads(shared, rising, 0.55, 47)];

    const quad = new PlaneGeometry(1, 1).translate(0, 0, 0);
    const random = rng(5);
    const g = new InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('uv', quad.getAttribute('uv'));
    g.setAttribute('aJet', new InstancedBufferAttribute(Float32Array.from({ length: SPLASHES * JETS * 4 }, (_, i) => [Math.floor(i / 4 / JETS), Math.sqrt(random()), random() * 2 * Math.PI, random()][i % 4]!), 4));
    g.instanceCount = SPLASHES * JETS;
    this.plume = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, uSplash: { value: this.at } }, vertexShader: PLUME_VERT, fragmentShader: PLUME_FRAG, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    this.plume.frustumCulled = false;
    this.plume.renderOrder = 13;

    const lake = lakeOf(LEAP.row, LEAP.x0);
    const pos: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    // Two faces, over the curb and before it, so it is seen from the water and from the lake below.
    for (const [a, b] of [[v3(0, 0.36, -HALF + 0.55), v3(0, 0.36, -HALF - 0.25)], [v3(0, 0.36, -HALF - 0.27), v3(0, -0.5, -HALF - 0.27)]] as const) {
      const base = pos.length / 3;
      for (const x of [LEAP.x0, LEAP.x1])
        for (const [k, p] of [a, b].entries()) {
          const at = overLake(lake, x, p.z, p.y);
          const w = onRing(at.x, at.y, at.z);
          pos.push(w.x, w.y, w.z);
          uv.push((x - LEAP.x0) / (LEAP.x1 - LEAP.x0), k * 2 - 1);
        }
      index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
    const strip = new BufferGeometry();
    strip.setAttribute('position', new Float32BufferAttribute(pos, 3));
    strip.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    strip.setIndex(index);
    this.curb = new Mesh(strip, new ShaderMaterial({
      uniforms: { ...shared, uPower: this.curbPower },
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
      fragmentShader: CURB_FRAG, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    }));
    this.curb.frustumCulled = false;
    this.curb.renderOrder = 14;
    this.group.add(...this.threads.map((t) => t.mesh), this.plume, this.curb);
  }

  update(s: Stirring, dt: number): void {
    for (const t of this.threads) t.update(t.wind.id === 'leap' ? s.leap : s.blows(t.wind.id), dt);
    this.at.forEach((v, i) => {
      const p = s.splashes[s.splashes.length - 1 - i];
      if (p) v.set(p.at.x, p.at.z, p.age, p.size);
      else v.set(0, 0, 99, 0);
    });
    this.plume.visible = s.splashes.length > 0;
    this.curbPower.value = Math.min(1, Math.max(0, this.curbPower.value + (s.leap ? dt : -dt)));
    this.curb.visible = this.curbPower.value > 0;
  }
}
