import { CustomBlending, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { rng } from '../../sim/world/space';
import { ROW_PITCH, rowAt, TEAR, tearEnd } from './ring';

/**
 * The curtain of the restart: all the rain the leaning glass has held comes off the upper lip of the tear and off the
 * broken ends of its rows, 1.9 km wide. The lip rides the ring, so everything here is a function of the lean: the water
 * lands 913 m out at sea at 40 degrees, 600 at 25, 246 at 10, thinner all the way, and dies when the ring stands.
 * Numbers from the picture of the rise (`7-rise-40`, `-25`, `-10`).
 */

/** How much water is left at a lean in degrees: 1 at 40, 0.62 at 25, 0.12 at 10. */
export function flowAt(lean: number): number {
  const keys = [[10, 0.12], [25, 0.62], [40, 1], [50, 1]] as const;
  if (lean <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [a, fa] = keys[i - 1]!;
    const [b, fb] = keys[i]!;
    if (lean <= b) return fa + ((fb - fa) * (lean - a)) / (b - a);
  }
  return 1;
}
/** How far north of the axle the water off the lip lands. */
export const landsAt = (lean: number, s = LIP): number => s * Math.sin((lean * Math.PI) / 180);
/** Seconds after it began by which the last threads have run dry. */
const DRY = [85, 135] as const;

/** The upper lip: the lowest whole row over the tear, just under its blade. */
const LIP = 1420;
function lipOver(x: number): number {
  for (let k = 0; rowAt(k) < TEAR.to + ROW_PITCH; k++) {
    const s = rowAt(k);
    const end = tearEnd(s);
    if (s > (TEAR.from + 0.28 * (TEAR.to - TEAR.from)) && (end === null || end > x)) return s - ROW_PITCH / 2;
  }
  return LIP;
}

const VERT = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
uniform vec2 uTurn;      // sine and cosine of the lean
uniform float uFlow;
uniform float uFront;    // metres the first of it has fallen
attribute vec4 aFall;    // x of its middle, width, height up the ring, off the plane
attribute vec4 aOwn;     // when it thins out, strength, how far it widens, drift
varying vec3 vP;
varying vec3 vMirror;
varying vec2 vAt;        // metres across from its middle, seconds since it left the lip
varying vec4 vHow;       // share across, share down, strength, own seed
void main() {
  float down = 1.0 - uv.y;
  float top = aFall.z * uTurn.y + aFall.w * uTurn.x;
  float land = -(aFall.z * uTurn.x - aFall.w * uTurn.y);
  float across = (uv.x - 0.5) * aFall.y * mix(1.0, aOwn.z, down);
  float fallen = top * down;
  // It hangs in the air as rain does: gathering speed for five seconds, then 55 m/s to the sea.
  float t = 5.6 * log(exp(fallen / 308.0) + sqrt(max(exp(fallen / 154.0) - 1.0, 0.0)));
  vec4 w = vec4(aFall.x + across + aOwn.w * down * down, top - fallen, land + 22.0 * down * down, 1.0);
  w = modelMatrix * w;
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vAt = vec2(aFall.x + across, t);
  float here = smoothstep(aOwn.x - 0.06, aOwn.x + 0.02, uFlow);
  vHow = vec4(uv.x, down, aOwn.y * pow(uFlow, 1.5) * here * step(fallen, uFront + 40.0) * (1.0 - smoothstep(uFront - 60.0, uFront + 30.0, fallen)), fract(aFall.x * 0.137));
  gl_Position = here > 0.0 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const WATER_LIGHT = /* glsl */ `
/** Falling water and spray show the light behind them and all round: white against the dark, warm toward the sun. */
vec3 waterLight(vec3 p, vec3 v) {
  float mu = dot(v, uSunDir);
  return uAmb * 1.25 + uSunCol * (0.16 + 0.5 * hg(mu, 0.55) * 0.0796 * 4.0) * (0.35 + 0.65 * shadowVis(p));
}
`;

const FRAG = /* glsl */ `
${AIR}
${PATH.replace('varying vec3 vN;\n', '').replace('varying vec2 vUv;\n', '')}
${WATER_LIGHT}
varying vec2 vAt;
varying vec4 vHow;
float range(float x, float a, float b) { return clamp((x - a) / (b - a), 0.0, 1.0); }
void main() {
  if (vP.y < uPlane || vHow.z < 0.004) discard;
  float x = vAt.x + vHow.w * 97.0, t = vAt.y - uTime;
  float px = fwidth(vAt.x);
  // Long threads, thick and slow at the lip, torn to mist on the way down. What a pixel cannot show goes to its mean.
  float n = 0.0, sum = 0.0, a = 1.0, cell = 9.0;
  for (int i = 0; i < 5; i++) {
    float keep = 1.0 - smoothstep(0.25, 0.8, px / cell);
    n += a * mix(0.5, noise2(vec2(x / cell, t * (0.35 + 0.22 * float(i)) + vHow.w * 31.0 + float(i) * 3.7)), keep);
    sum += a;
    a *= 0.66;
    cell *= 0.47;
  }
  n /= sum;
  float slow = noise2(vec2(x * 0.02, t * 0.16 + vHow.w * 13.0));
  float side = sqrt(clamp(4.0 * vHow.x * (1.0 - vHow.x), 0.0, 1.0));
  float k = (range(n, 0.42, 0.68) + 0.35 * range(slow, 0.35, 0.7)) * side * mix(1.0, 0.3, vHow.y);
  k = clamp(k * vHow.z * 1.5, 0.0, 0.96);
  vec3 col = airPath(waterLight(vP, eyeTo()), vP);
  gl_FragColor = vec4(col * k, k);
}
`;

const SPRAY_VERT = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
uniform vec2 uTurn;
uniform float uFlow;
attribute vec2 aBank;   // how far from the landing line, seed
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vOwn;
void main() {
  float high = (190.0 * uFlow + 30.0) * (0.6 + 0.4 * aBank.y);
  vec4 w = modelMatrix * vec4(mix(-640.0, 1420.0, uv.x), uv.y * high, -1240.0 * uTurn.x + aBank.x, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vOwn = vec3(uv, aBank.y);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const SPRAY_FRAG = /* glsl */ `
${AIR}
${PATH.replace('varying vec3 vN;\n', '').replace('varying vec2 vUv;\n', '')}
${WATER_LIGHT}
uniform float uFlow;
uniform float uLanded;
varying vec3 vOwn;
void main() {
  vec2 q = vec2(vP.x * 0.011 + vOwn.z * 9.0, vP.y * 0.016 - uTime * 0.09);
  float n = fbm2(q + 0.4 * fbm2(q * 1.7 + uTime * 0.03));
  float up = 1.0 - vOwn.y;
  float ends = smoothstep(0.0, 0.16, vOwn.x) * (1.0 - smoothstep(0.86, 1.0, vOwn.x));
  // Near the eye a bank of mist is air, not a wall.
  float k = smoothstep(0.32, 0.78, n * (0.55 + 0.75 * up)) * up * up * ends * uFlow * uLanded * 0.7 * smoothstep(8.0, 160.0, distance(cameraPosition, vMirror));
  if (k < 0.003 || vP.y < uPlane) discard;
  vec3 col = airPath(waterLight(vP, eyeTo()), vP);
  gl_FragColor = vec4(col * k, k);
}
`;

export class Curtain {
  readonly object = new Group();
  private readonly u;

  constructor(shared: Shared) {
    this.u = { ...shared, uTurn: { value: new Vector2(0, 1) }, uFlow: { value: 0 }, uFront: { value: 0 }, uLanded: { value: 0 } };
    const random = rng(12);
    const fall: number[] = [];
    const own: number[] = [];
    const strip = (x: number, wide: number, s: number, thins: number, strength: number) => {
      // Two sheets, one a few metres before the other, so it has depth as you pass it.
      for (const [off, k] of [[-6 + 5 * random(), 1], [1 + 5 * random(), 0.7]] as const) {
        fall.push(x, wide, s, off);
        own.push(thins, strength * k, 1 + 0.25 * random(), 10 + 24 * random());
      }
    };
    for (let x = TEAR.point + 10; x < TEAR.east; ) {
      const wide = 16 + 54 * random();
      strip(x + wide / 2, wide * 1.15, lipOver(x + wide / 2), Math.max(0, (random() - 0.25) / 0.75), 0.35 + 0.65 * random());
      x += wide;
    }
    // Thinner veils off the broken end of every other row.
    for (let k = 21; rowAt(k) < TEAR.to; k += 2) {
      const end = tearEnd(rowAt(k));
      if (end !== null && end > -500) strip(end - 32, 56, rowAt(k) + 14, 0.5, 0.5);
    }
    const material = (vertexShader: string, fragmentShader: string) =>
      new ShaderMaterial({ uniforms: this.u, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    const add = (quad: PlaneGeometry, count: number, attributes: Record<string, InstancedBufferAttribute>, m: ShaderMaterial, order: number) => {
      const g = new InstancedBufferGeometry();
      g.index = quad.index;
      for (const name of ['position', 'uv']) g.setAttribute(name, quad.getAttribute(name));
      for (const [name, a] of Object.entries(attributes)) g.setAttribute(name, a);
      g.instanceCount = count;
      const mesh = new Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.object.add(mesh);
    };
    const per = (list: number[], n: number) => new InstancedBufferAttribute(new Float32Array(list), n);
    add(new PlaneGeometry(1, 1, 1, 18), fall.length / 4, { aFall: per(fall, 4), aOwn: per(own, 4) }, material(VERT, FRAG), 12);
    add(new PlaneGeometry(1, 1), 4, { aBank: per([-45, 0.9, -10, 0.2, 25, 0.65, 60, 0.4], 2) }, material(SPRAY_VERT, SPRAY_FRAG), 13);
    this.object.visible = false;
  }

  /** `lean` in degrees, crown to the north; `since` seconds since the water let go, or undefined while the glass still holds it. */
  update(lean: number, since: number | undefined): void {
    const dry = since === undefined ? 0 : 1 - Math.min(Math.max((since - DRY[0]) / (DRY[1] - DRY[0]), 0), 1);
    this.object.visible = dry > 0;
    if (!this.object.visible) return;
    const a = (lean * Math.PI) / 180;
    this.u.uTurn.value.set(Math.sin(a), Math.cos(a));
    this.u.uFlow.value = flowAt(lean) * dry;
    const t = since!;
    this.u.uFront.value = 308 * Math.log(Math.cosh(Math.min(t, 60) / 5.6));
    this.u.uLanded.value = Math.min(Math.max((this.u.uFront.value - LIP * Math.cos(a)) / 200 + 0.3, 0), 1);
  }
}
