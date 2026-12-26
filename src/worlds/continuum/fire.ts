import { BufferAttribute, CustomBlending, DataTexture, DoubleSide, DynamicDrawUsage, FloatType, Group, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, NearestFilter, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, RGBAFormat, Scene, ShaderMaterial, Vector4, WebGLRenderTarget, type WebGLRenderer, ZeroFactor } from 'three';
import { PLACE, REALM, type Realm, SURFACE } from './air';
import { WEATHER } from './ground';
import type { Person } from './people';
import type { Shape } from './shape';

/** A bowl of coals on the ground. */
export interface Hearth {
  x: number;
  y: number;
  z: number;
  size: number;
  /** How brightly it burns this moment, as light on a white surface a metre off. */
  now: number;
}

/** Light of a hearth of size 1, from the locked pictures' lamps: 300 W all round, as radiance a metre off. */
const GLOW = 7.6;
/** Feet near a fire that throw shadows from it. */
const LEGS = 8;

export function hearths(shape: Shape): Hearth[] {
  const a = shape.floats('folk.fires');
  return Array.from({ length: a.length / 4 }, (_, i) => ({ x: a[i * 4]!, y: a[i * 4 + 2]!, z: -a[i * 4 + 1]!, size: a[i * 4 + 3]!, now: 0 }));
}

/** Turned round an upright axis. */
function lathe(profile: readonly (readonly [number, number])[], sides: number, kind: number, v: number[], index: number[], at: readonly [number, number, number] = [0, 0, 0], rough = 0) {
  const base = v.length / 4;
  profile.forEach(([r, h], i) => {
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const k = 1 + rough * Math.sin(i * 7.1 + j * 12.9 + at[0] * 40 + at[2] * 90);
      v.push(at[0] + r * k * Math.cos(a), at[1] + h * k, at[2] + r * k * Math.sin(a), kind);
    }
  });
  for (let i = 0; i < profile.length - 1; i++) for (let j = 0; j < sides; j++) {
    const a = base + i * sides + j;
    const b = base + i * sides + ((j + 1) % sides);
    index.push(a, b + sides, b, a, a + sides, b + sides);
  }
}

const BOWL_VERT = /* glsl */ `
${PLACE}
attribute vec4 aPart;
attribute vec4 iFire;
attribute vec2 iBurn;
varying float vCoal;
varying vec2 vBurn;
varying vec3 vOwn;
void main() {
  vCoal = aPart.w;
  vBurn = iBurn;
  vOwn = aPart.xyz;
  place(iFire.xyz + aPart.xyz * iFire.w);
}
`;
const BOWL_FRAG = /* glsl */ `
${REALM}
${SURFACE}
${WEATHER}
varying float vCoal;
varying vec2 vBurn;
varying vec3 vOwn;
void main() {
  drown();
  vec3 n = normalize(cross(dFdx(vMirror), dFdy(vMirror)));
  if (dot(n, toEye()) < 0.0) n = -n;
  if (uReflect > 0.5) n.y = -n.y;
  vec3 col = vec3(0.045, 0.044, 0.046) * (0.6 + 0.8 * texture(uHeights, vOwn.xz * 0.7 + vOwn.y).r);
  vec3 lit = skyLit(n) + uStarLit * max(dot(n, uStarWay), 0.0);
  if (uSunCol.r > 0.0) lit += uSunCol * max(dot(n, uSunDir), 0.0) / PI;
  // The inside of the bowl is lit by what lies in it.
  float r = length(vOwn.xz);
  float inside = step(r, min(0.93, 0.74 + 0.667 * vOwn.y)) * step(0.17, vOwn.y);
  lit += vec3(1.0, 0.42, 0.13) * vBurn.x * inside * 0.9;
  vec3 light = col * lit;
  if (vCoal > 0.5) {
    // Coals: bright in the seams, ash where they have burnt out, breathing with the draught.
    float a = texture(uHeights, vOwn.xz * 0.9 + vBurn.y).g, b = texture(uHeights, vOwn.xz * 0.5 + vBurn.y * 3.0 + uTime * 0.02).r;
    float heat = clamp(b * 1.7 - 0.35 + 0.25 * sin(uTime * 1.7 + vBurn.y * 40.0 + vOwn.x * 5.0) - part(a, 0.3, 0.8) * 0.4, 0.0, 1.0);
    light = mix(vec3(0.05, 0.045, 0.042), mix(vec3(1.0, 0.12, 0.015), vec3(1.0, 0.42, 0.11), heat) * mix(1.5, 26.0, heat * heat), part(heat, 0.05, 0.3)) * mix(0.4, 1.0, clamp(vBurn.x / 5.0, 0.0, 1.0));
  }
  gl_FragColor = vec4(airPath(light), 1.0);
}
`;

const FLAME_VERT = /* glsl */ `
${PLACE}
attribute vec4 iFire;
attribute vec2 iBurn;
varying vec2 vAt;
varying vec2 vBurn;
varying float vPx;
uniform float uPxPerRad;
void main() {
  vAt = position.xy;
  vBurn = iBurn;
  vec3 c = iFire.xyz;
  vec3 eye = cameraPosition;
  float far = distance(c, eye);
  vec3 to = normalize(vec3(eye.x - c.x, 0.0, eye.z - c.z));
  vec3 side = vec3(to.z, 0.0, -to.x);
  // Far off a flame is smaller than a pixel: it is drawn as large as one, and as much dimmer.
  float grow = max(1.0, 3.0 * far / uPxPerRad / iFire.w);
  vPx = 1.0 / (grow * grow);
  float w = iFire.w * grow;
  place(c + side * position.x * 0.95 * w + vec3(0.0, 0.30 * iFire.w + (position.y * 1.05 + 0.75) * w, 0.0) + to * 0.1);
}
`;
const FLAME_FRAG = /* glsl */ `
${REALM}
${SURFACE}
varying vec2 vAt;
varying vec2 vBurn;
varying float vPx;
void main() {
  if (uReflect > 0.5 && vP.y < uPlane) discard;
  float x = vAt.x, y = vAt.y * 0.5 + 0.5;
  float t = uTime * 0.95 + vBurn.y * 50.0;
  // Tongues: the draught lifts and splits them, more the higher they are.
  float sway = (texture(uHeights, vec2(vBurn.y, t * 0.10 - y * 0.16)).r - 0.5) * 1.5 * y;
  float lick = texture(uHeights, vec2((x + sway) * 0.21 + vBurn.y, y * 0.16 - t * 0.30)).r;
  float lick2 = texture(uHeights, vec2((x + sway) * 0.52 + vBurn.y * 3.0, y * 0.30 - t * 0.55)).r;
  float shape = 1.0 - abs(x + sway * 0.8) * (1.35 + 2.0 * y);
  float d = shape * (1.0 - y * 0.55) - 0.10 - y * 0.42 + (lick - 0.5) * (0.7 + 1.9 * y) + (lick2 - 0.5) * (0.15 + 1.0 * y);
  d *= smoothstep(0.0, 0.10, y);
  float body = smoothstep(0.02, 0.22, d);
  float core = smoothstep(0.16, 0.62, d) * (1.0 - 0.6 * y);
  vec3 col = mix(vec3(1.0, 0.115, 0.012) * 1.1, vec3(1.0, 0.30, 0.055) * 4.2, body);
  col = mix(col, vec3(1.0, 0.56, 0.20) * 11.0, core);
  float a = body * (1.0 - smoothstep(0.80, 1.0, y));
  // Far off, a whole row of them would run together into one glare.
  float power = clamp(vBurn.x / 6.0, 0.0, 1.4) * mix(1.0, 0.3, smoothstep(60.0, 240.0, distance(vP, cameraPosition)));
  // The thin air round it is lit too.
  float halo = exp(-dot(vec2(x, (y - 0.30) * 1.6), vec2(x, (y - 0.30) * 1.6)) * 5.0) * 0.045 * (1.0 - smoothstep(0.7, 1.0, abs(x))) * (1.0 - smoothstep(0.8, 1.0, y)) * smoothstep(0.0, 0.12, y);
  vec3 light = airPath(col * power) * a * vPx + vec3(1.0, 0.34, 0.08) * halo * power * vPx;
  gl_FragColor = vec4(light, a * 0.55 * vPx);
}
`;

const PATH_VERT = /* glsl */ `
${PLACE}
attribute vec4 iFire;
attribute vec2 iBurn;
uniform float uPxPerRad;
uniform vec3 uSunCol;
varying vec2 vAt;       // metres across, metres toward the eye
varying vec3 vPath;     // half its width, metres from fire to eye, how far along it, 0 to 1
varying float vPower;
varying float vHigh;
void main() {
  vec3 c = iFire.xyz;
  vec2 to = cameraPosition.xz - c.xz;
  // The sea or the basin, whichever it burns on.
  float water = c.y < -8.0 ? -16.0 : 0.0;
  float far = length(to), high = cameraPosition.y - water;
  to /= max(far, 1e-3);
  float s = (position.y * 0.5 + 0.5) * min(far * 0.6, 120.0);
  float wide = max(iFire.w * 0.9, 3.4 * far / uPxPerRad) * (1.0 - s / max(far, 1.0));
  vAt = vec2(position.x * wide, s);
  vPath = vec3(wide, far, s / min(far * 0.6, 120.0));
  vHigh = high;
  // Only a fire that burns at the water's own level has one, and by day the sky outshines it.
  vPower = iBurn.x * step(abs(c.y - water), 0.8) * step(uSunCol.r, 0.0) * step(2.0, high) * iFire.w * 0.8 / wide;
  vec2 p = c.xz + to * s + vec2(-to.y, to.x) * vAt.x;
  place(vPower > 0.0 ? vec3(p.x, water + 0.05 + 0.0015 * far, p.y) : vec3(0.0, -1e5, 0.0));
}
`;
/** The long path a fire lays on water toward the eye: each wave that leans the right way gives back a piece of it. */
const PATH_FRAG = /* glsl */ `
${REALM}
${SURFACE}
varying vec2 vAt;
varying vec3 vPath;
varying float vPower;
varying float vHigh;
void main() {
  if (uReflect > 0.5) discard;
  float s = max(vAt.y, 0.3);
  float seen = vHigh / max(vPath.y - s, 1.0), sent = 1.3 / s;
  float lean = (seen - sent) * 0.5, graze = (seen + sent) * 0.5;
  float F = 0.02 + 0.98 * pow(1.0 - min(graze, 1.0), 5.0);
  float share = exp(-lean * lean / 0.02) * F;
  vec2 q = vec2(vAt.x + vPath.y, vAt.y);
  float a = texture(uHeights, q / vec2(9.0, 5.2) + vec2(uTime * 0.013, uTime * 0.05)).r, b = texture(uHeights, q / vec2(3.7, 1.7) - vec2(uTime * 0.03, -uTime * 0.09)).r;
  float wave = smoothstep(0.42, 0.66, a * 0.55 + b * 0.5) * 1.7;
  // Each wave pushes it a little to one side.
  float edge = 1.0 - smoothstep(0.1, 0.9, abs(vAt.x / vPath.x + (a - 0.5) * 1.3));
  edge *= smoothstep(0.0, 1.5, vAt.y) * (1.0 - smoothstep(0.55, 1.0, vPath.z));
  vec3 through = max(airPath(vec3(8.0)) - airPath(vec3(0.0)), 0.0) / 8.0;
  gl_FragColor = vec4(vec3(1.0, 0.40, 0.12) * min(vPower * 0.6 * share * wave * edge, 1.5) * through, 0.0);
}
`;

const SMOKE_VERT = /* glsl */ `
${PLACE}
attribute vec4 iFire;
attribute vec2 iBurn;
varying vec2 vAt;
varying vec2 vBurn;
varying vec3 vLight;
uniform float uTime;
void main() {
  float t = position.y, own = iBurn.y;
  float h = mix(7.0, 17.0, fract(own * 13.7)) * (0.6 + 0.5 * iFire.w), w = mix(0.9, 1.9, fract(own * 7.9)) * step(0.62, fract(own * 5.3));
  vec3 c = iFire.xyz + vec3(h * 0.55 * pow(t, 1.7), 0.9 * iFire.w + h * pow(t, 0.9), h * 0.25 * pow(t, 1.7));
  float wave = uTime * 0.35 + own * 60.0;
  c.xz += h * 0.05 * t * vec2(sin(t * 8.0 - wave), cos(t * 6.0 - wave * 0.8));
  vec3 up = normalize(vec3(0.5 * t, 1.0, 0.25 * t));
  vec3 side = normalize(cross(c - cameraPosition, up));
  vAt = vec2(position.x, t);
  vBurn = iBurn;
  place(c + side * position.x * w * (0.10 + 0.90 * pow(t, 0.75)));
}
`;
const SMOKE_FRAG = /* glsl */ `
${REALM}
${SURFACE}
varying vec2 vAt;
varying vec2 vBurn;
void main() {
  if (uReflect > 0.5) discard;
  float t = vAt.y, u = vAt.x;
  float a = texture(uHeights, vec2(u * 0.05 + vBurn.y, t * 0.30 - uTime * 0.021)).a, b = texture(uHeights, vec2(u * 0.16 + vBurn.y * 2.0, t * 0.75 - uTime * 0.05)).r;
  float edge = clamp(1.0 - pow(abs(u), 1.6), 0.0, 1.0);
  float d = edge * smoothstep(0.34, 0.74, a * 0.6 + b * 0.5) * (1.0 - smoothstep(0.15, 1.0, t)) * smoothstep(0.0, 0.05, t);
  float near_ = smoothstep(2.0, 7.0, distance(vP, cameraPosition));
  vec3 light = (skyLit(vec3(0.0, 1.0, 0.0)) * 0.6 + skyLit(vec3(uHighWay.x, 0.1, uHighWay.z)) * 0.5 + uStarLit * 0.5) * vec3(0.80, 0.82, 0.86);
  light += vec3(1.0, 0.40, 0.12) * vBurn.x * 0.16 * exp(-t * 9.0);
  gl_FragColor = vec4(airPath(light), d * 0.24 * near_);
}
`;

const MAP_VERT = /* glsl */ `
attribute vec4 iFire;
attribute vec2 iBurn;
attribute float iRow;
attribute float iCount;
uniform vec4 uHearthsAt;
varying vec2 vOff;
varying vec2 vBurn;
varying float vSize;
varying float vRow;
varying float vCount;
void main() {
  vOff = position.xy * 17.0 * (0.4 + 0.6 * iFire.w);
  vBurn = iBurn;
  vSize = iFire.w;
  vRow = iRow;
  vCount = iCount;
  vec2 uv = (iFire.xz + vOff - uHearthsAt.xy) * uHearthsAt.z;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}
`;
const MAP_FRAG = /* glsl */ `
uniform sampler2D uFeet;
varying vec2 vOff;
varying vec2 vBurn;
varying float vSize;
varying float vRow;
varying float vCount;
void main() {
  float r2 = dot(vOff, vOff);
  float h = 1.05 * vSize;
  float far = 17.0 * (0.4 + 0.6 * vSize);
  if (r2 >= far * far || r2 <= 0.5625 * vSize * vSize) discard;
  float e = vBurn.x * h / pow(r2 + h * h, 1.5) * (1.0 - smoothstep(0.55, 1.0, sqrt(r2) / far));
  // Its own bowl hides the ground next to it.
  e *= smoothstep(0.75, 1.5, sqrt(r2) / vSize);
  for (int i = 0; i < int(vCount + 0.5); i++) {
    vec4 f = texelFetch(uFeet, ivec2(i, int(vRow + 0.5)), 0);
    for (int k = 0; k < 2; k++) {
      vec2 foot = k == 0 ? f.xy : f.zw;
      float d2 = dot(foot, foot);
      if (d2 < 0.3 || d2 > 90.0) continue;
      float t = dot(vOff, foot) / d2;
      if (t < 0.7) continue;
      float wide = (k == 0 ? 0.42 : 0.24) * t;
      float off = length(vOff - foot * t);
      e *= 1.0 - 0.88 * (1.0 - smoothstep(0.55, 1.35, off / wide)) * smoothstep(0.75, 1.1, t) * exp(-max(t - 1.0, 0.0) * 0.22);
    }
  }
  gl_FragColor = vec4(vec3(1.0, 0.42, 0.13) * e, 1.0);
}
`;

const ROOM = 240;
/** Metres the map of firelight covers. */
const WIDE = 260;

/** Bowls of coals: their flames and smoke, and the light they throw on the ground between everyone's feet. */
export class Fires {
  readonly group = new Group();
  readonly map: WebGLRenderTarget;
  readonly mapAt = new Vector4();
  private readonly fire = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4);
  private readonly burn = new InstancedBufferAttribute(new Float32Array(ROOM * 2), 2);
  private readonly geometries: InstancedBufferGeometry[] = [];
  private readonly bowls: InstancedBufferGeometry[];
  private readonly patches: InstancedBufferGeometry;
  private readonly sources = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4);
  private readonly powers = new InstancedBufferAttribute(new Float32Array(ROOM * 2), 2);
  private readonly count = new InstancedBufferAttribute(new Float32Array(ROOM), 1);
  private readonly feet = new DataTexture(new Float32Array(LEGS * ROOM * 4), LEGS, ROOM, RGBAFormat, FloatType);
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private list: readonly Hearth[] = [];
  private about: (readonly Person[])[] = [];

  constructor(realm: Realm, size: number) {
    this.map = new WebGLRenderTarget(size, size, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false });
    this.feet.minFilter = this.feet.magFilter = NearestFilter;
    const v: number[] = [];
    const index: number[] = [];
    lathe([[0.02, 0], [0.8, 0], [1, 0.3], [1.02, 0.52], [0.98, 0.6], [0.8, 0.55], [0.66, 0.22], [0.02, 0.16]], 24, 0, v, index);
    for (let i = 0; i < 17; i++) {
      const a = i * 2.39996;
      const q = 0.62 * Math.sqrt((i + 0.4) / 17);
      const s = 0.13 + 0.1 * ((i * 0.37) % 1);
      lathe([[0.01, -0.6 * s], [0.7 * s, -0.45 * s], [s, 0], [0.7 * s, 0.5 * s], [0.01, 0.62 * s]], 6, 1, v, index, [q * Math.cos(a), 0.36 - 0.1 * q, q * Math.sin(a)], 0.16);
    }
    // Beyond forty bowl radii, a single bed of embers replaces the seventeen individual coals.
    const rim: number[] = [], faces: number[] = [];
    lathe([[0.8, 0], [1, 0.55], [0.8, 0.54], [0.66, 0.22]], 10, 0, rim, faces);
    lathe([[0.71, 0.3], [0.02, 0.45]], 10, 1, rim, faces);
    this.burn.setUsage(DynamicDrawUsage);
    this.sources.setUsage(DynamicDrawUsage);
    this.powers.setUsage(DynamicDrawUsage);
    this.count.setUsage(DynamicDrawUsage);
    const pottery = new ShaderMaterial({ uniforms: realm, vertexShader: BOWL_VERT, fragmentShader: BOWL_FRAG, side: DoubleSide });
    this.bowls = [this.instanced('aPart', new Float32Array(v), 4, index), this.instanced('aPart', new Float32Array(rim), 4, faces)];
    for (const g of this.bowls) {
      const bf = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4);
      const bb = new InstancedBufferAttribute(new Float32Array(ROOM * 2), 2);
      bf.setUsage(DynamicDrawUsage);
      bb.setUsage(DynamicDrawUsage);
      g.setAttribute('iFire', bf);
      g.setAttribute('iBurn', bb);
      this.group.add(this.mesh(g, pottery, 0));
    }
    const quad = () => this.instanced('position', new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3, [0, 1, 2, 0, 2, 3]);
    const over = { transparent: true, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, depthWrite: false, side: DoubleSide } as const;
    this.group.add(this.mesh(quad(), new ShaderMaterial({ uniforms: realm, vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, ...over }), 20));
    this.group.add(this.mesh(quad(), new ShaderMaterial({ uniforms: realm, vertexShader: PATH_VERT, fragmentShader: PATH_FRAG, ...over }), 19));
    const ribbon: number[] = [];
    const strips: number[] = [];
    for (let i = 0; i <= 14; i++) for (const x of [-1, 0, 1]) ribbon.push(x, i / 14, 0);
    for (let i = 0; i < 14; i++) for (let k = 0; k < 2; k++) strips.push(i * 3 + k, i * 3 + k + 1, i * 3 + k + 4, i * 3 + k, i * 3 + k + 4, i * 3 + k + 3);
    this.group.add(this.mesh(this.instanced('position', new Float32Array(ribbon), 3, strips), new ShaderMaterial({ uniforms: realm, vertexShader: SMOKE_VERT, fragmentShader: SMOKE_FRAG, transparent: true, depthWrite: false, side: DoubleSide }), 21));
    const light = this.patches = quad();
    light.setAttribute('iFire', this.sources);
    light.setAttribute('iBurn', this.powers);
    light.setAttribute('iCount', this.count);
    light.setAttribute('iRow', new InstancedBufferAttribute(new Float32Array(ROOM).map((_, i) => i), 1));
    this.scene.add(this.mesh(light, new ShaderMaterial({ uniforms: { uFeet: { value: this.feet }, uHearthsAt: { value: this.mapAt } }, vertexShader: MAP_VERT, fragmentShader: MAP_FRAG, depthTest: false, depthWrite: false, side: DoubleSide, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor }), 0));
  }

  private instanced(name: string, data: Float32Array, width: number, index: number[]) {
    const g = new InstancedBufferGeometry();
    g.setAttribute(name, new BufferAttribute(data, width));
    if (name !== 'position') g.setAttribute('position', new BufferAttribute(new Float32Array((data.length / width) * 3), 3));
    g.setIndex(index);
    g.setAttribute('iFire', this.fire);
    g.setAttribute('iBurn', this.burn);
    this.geometries.push(g);
    return g;
  }

  private mesh(g: InstancedBufferGeometry, material: ShaderMaterial, order: number) {
    const m = new Mesh(g, material);
    m.frustumCulled = false;
    m.renderOrder = order;
    return m;
  }

  /** Lights a scene's fires, with the people about each. */
  enter(list: readonly Hearth[], folk: readonly Person[]) {
    this.list = list.slice(0, ROOM);
    this.about = this.list.map((h) => folk.filter((p) => p.fires.some((f) => f.hearth === h) && (p.x - h.x) ** 2 + (p.z - h.z) ** 2 < 60).slice(0, LEGS));
    this.list.forEach((h, i) => this.fire.setXYZW(i, h.x, h.y, h.z, h.size));
    this.fire.needsUpdate = true;
    for (const g of this.geometries) g.instanceCount = this.list.length;
  }

  /** How bright each burns now. Call before the people are stood, who are lit by them. `low` lets them burn down. */
  flicker(time: number, low: number, eye: { x: number; y: number; z: number }) {
    const b0 = this.bowls[0]!, b1 = this.bowls[1]!;
    b0.instanceCount = b1.instanceCount = 0;
    const f0 = b0.getAttribute('iFire') as InstancedBufferAttribute, br0 = b0.getAttribute('iBurn') as InstancedBufferAttribute;
    const f1 = b1.getAttribute('iFire') as InstancedBufferAttribute, br1 = b1.getAttribute('iBurn') as InstancedBufferAttribute;
    const list = this.list;
    for (let i = 0; i < list.length; i++) {
      const h = list[i]!;
      const own = (i * 0.61803) % 1;
      const f = 1 + 0.10 * Math.sin(time * 7.3 + own * 50) + 0.08 * Math.sin(time * 11.9 + own * 90) + 0.10 * Math.sin(time * 2.1 + own * 30);
      h.now = GLOW * h.size * h.size * f * (1 - 0.35 * low) * (0.75 + 0.5 * own);
      this.burn.setXY(i, h.now, own);
      const dx = h.x - eye.x, dy = h.y - eye.y, dz = h.z - eye.z;
      const near = dx * dx + dy * dy + dz * dz < (30 * h.size) ** 2;
      if (near) {
        const j = b0.instanceCount++;
        f0.setXYZW(j, h.x, h.y, h.z, h.size);
        br0.setXY(j, h.now, own);
      } else {
        const j = b1.instanceCount++;
        f1.setXYZW(j, h.x, h.y, h.z, h.size);
        br1.setXY(j, h.now, own);
      }
    }
    if (b0.instanceCount > 0) {
      f0.clearUpdateRanges(); f0.addUpdateRange(0, b0.instanceCount * 4); f0.needsUpdate = true;
      br0.clearUpdateRanges(); br0.addUpdateRange(0, b0.instanceCount * 2); br0.needsUpdate = true;
    }
    if (b1.instanceCount > 0) {
      f1.clearUpdateRanges(); f1.addUpdateRange(0, b1.instanceCount * 4); f1.needsUpdate = true;
      br1.clearUpdateRanges(); br1.addUpdateRange(0, b1.instanceCount * 2); br1.needsUpdate = true;
    }
    if (list.length > 0) {
      this.burn.clearUpdateRanges();
      this.burn.addUpdateRange(0, list.length * 2);
      this.burn.needsUpdate = true;
    }
  }

  /** Draws the light they throw about the eye, round the feet of whoever stands there. */
  throwLight(renderer: WebGLRenderer, eye: { x: number; z: number }, ahead: { x: number; z: number }, feet: ReadonlyMap<Person, readonly [number, number, number, number]>) {
    const data = this.feet.image.data as unknown as Float32Array;
    const texel = WIDE / this.map.width;
    const snap = (v: number) => Math.round(v / texel) * texel;
    this.mapAt.set(snap(eye.x + ahead.x * WIDE * 0.36 - WIDE / 2), snap(eye.z + ahead.z * WIDE * 0.36 - WIDE / 2), 1 / WIDE, 0);
    // Pack only hearths that reach the snapped patch. The flames themselves still show at a distance.
    let n = 0;
    for (let i = 0; i < this.list.length; i++) {
      const h = this.list[i]!;
      const reach = WIDE / 2 + 17 * (0.4 + 0.6 * h.size);
      if (Math.abs(h.x - this.mapAt.x - WIDE / 2) > reach || Math.abs(h.z - this.mapAt.y - WIDE / 2) > reach) continue;
      this.sources.setXYZW(n, h.x, h.y, h.z, h.size);
      this.powers.setXY(n, h.now, this.burn.getY(i));
      let k = 0;
      for (const person of this.about[i]!) {
        const f = feet.get(person);
        if (!f) continue;
        const j = (n * LEGS + k++) * 4;
        data[j] = f[0] - h.x;
        data[j + 1] = f[1] - h.z;
        data[j + 2] = f[2] - h.x;
        data[j + 3] = f[3] - h.z;
      }
      this.count.setX(n++, k);
    }
    if (!n && !this.patches.instanceCount) return;
    this.patches.instanceCount = n;
    if (n > 0) {
      this.sources.clearUpdateRanges(); this.sources.addUpdateRange(0, n * 4); this.sources.needsUpdate = true;
      this.powers.clearUpdateRanges(); this.powers.addUpdateRange(0, n * 2); this.powers.needsUpdate = true;
      this.count.clearUpdateRanges(); this.count.addUpdateRange(0, n); this.count.needsUpdate = true;
      this.feet.needsUpdate = true;
    }
    const kept = renderer.getRenderTarget();
    renderer.setRenderTarget(this.map);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    if (n) renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(kept);
  }
}
