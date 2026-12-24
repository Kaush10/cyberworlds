import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, type Object3D, Group, HemisphereLight,
  LinearMipmapLinearFilter, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, TextureLoader, TorusGeometry, Vector3,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { RGB } from '../../render/hours';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import type { Place } from '../../render/pipeline';
import { DOOR, EAR, FOLD, HATCH, HOUSE, PLUMB, poolAt, SLIT, WHEEL } from './house';
import { onRing } from './ring';

/**
 * The governor's house from inside, as it is drawn: the room of the ending. It leans as the ring leans, so everything
 * that hangs or lies level in it, the plumb line, the rain and the low sun's three rounds, crosses the room as the ring
 * stands up. The stone and its light are one traced map (assets/blender/places/crown.py); what moves is lit here by the
 * same lamps. The house's own axes: x along the rim, y out from the ring's middle, z the way the lens looks.
 */

const BASE = `${import.meta.env.BASE_URL}places/`;
/** The room's lamps as the map was traced by them: place, colour, and watts over 4 pi squared. The last three are the slit. */
const slitLamp = (y: number): [number, number, number, RGB, number] => [0, y, 28.6, [0.55, 0.68, 1], 878];
const LAMPS: readonly [number, number, number, RGB, number][] = [
  [0, 2.5, 5, [0.22, 1, 0.72], 224], [-30, 30, 10, [0.55, 0.72, 0.95], 112], [30, 32, 12, [0.55, 0.72, 0.95], 112],
  [22, 24, -22, [0.6, 0.74, 0.9], 103], [-20, 12, 16, [0.35, 0.85, 0.72], 65], slitLamp(9), slitLamp(21), slitLamp(33),
];
const v = (n: number) => n.toFixed(4);
const vec = (a: readonly number[]) => `vec3(${a.map(v).join(', ')})`;
/** What the low sun is in here, over pi. */
const SUN = new Color(4.6, 3.3, 1.9);
/** Half the breadth of the air a shaft lights, as a share of its hole. */
const SHAFT = 0.94;

const VERT = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
uniform mat4 uToRoom;
varying vec3 vRoom;
varying vec3 vNormalRoom;
varying vec3 vEye;
varying vec3 vOwn;
varying vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 n = mat3(modelMatrix) * normal;
  vec3 eye = cameraPosition;
  // In the mirror the room is drawn turned over: it is lit where it truly stands, and seen from under the water.
  vec3 t = w.xyz;
  if (uReflect > 0.5) { t.y = 2.0 * uPlane - t.y; n.y = -n.y; eye.y = 2.0 * uPlane - eye.y; }
  vRoom = (uToRoom * vec4(t, 1.0)).xyz;
  vNormalRoom = mat3(uToRoom) * n;
  vEye = (uToRoom * vec4(eye, 1.0)).xyz;
  vOwn = position;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const ROOM = /* glsl */ `
${AIR}
uniform float uReflect;
uniform float uPlane;
uniform mat4 uToRoom;
uniform vec3 uSunRoom;   // toward the low sun, in the room's axes
uniform vec3 uSunHere;
uniform vec3 uSpot;      // where the middle of its three rounds lies, and which way that stone faces
uniform vec3 uSpotFaces;
uniform float uEarLit;
varying vec3 vRoom;
varying vec3 vNormalRoom;
varying vec3 vEye;
varying vec3 vOwn;
varying vec2 vUv;
const vec3 HALF = vec3(${v(HOUSE.x)}, ${v(HOUSE.y)}, ${v(HOUSE.z)});

float under(vec3 world) { return uReflect > 0.5 ? step(world.y, uPlane - 0.02) : 0.0; }

vec3 lamp(vec3 p, vec3 n, vec3 at, vec3 col, float soft) {
  vec3 d = at - p;
  float r2 = dot(d, d);
  float c = dot(n, d) / sqrt(r2);
  return col * max((c + 0.25) / 1.25, 0.0) / (r2 + soft);
}
/** Light that reaches p, over pi, from the lamps the room was traced by; what the walls give back is a constant. */
vec3 lampsAt(vec3 p, vec3 n) {
  vec3 e = vec3(0.10, 0.15, 0.15) * (0.8 + 0.3 * n.y);
${LAMPS.map(([x, y, z, c, w], i) => `  e += lamp(p, n, vec3(${v(x)}, ${v(y)}, ${v(z)}), ${vec(c.map((k) => k * w))}, 12.0)${i > 4 ? ` * max((${v(z)} - p.z) / max(distance(p, vec3(${v(x)}, ${v(y)}, ${v(z)})), 0.1), 0.0)` : ''};`).join('\n')}
  return e;
}
/** The three rounds the low sun throws in through the hatch, wherever they fall. */
float rounds(vec3 p) {
  if (uSunRoom.y < 0.05) return 0.0;
  vec2 h = p.xz + uSunRoom.xz * ((HALF.y - p.y) / uSunRoom.y);
  float s = 0.0;
${HATCH.holes.map(([x, z]) => `  s += 1.0 - smoothstep(${v(HATCH.r - 0.75)}, ${v(HATCH.r + 0.45)}, distance(h, vec2(${v(x!)}, ${v(z!)})));`).join('\n')}
  return s;
}
/** The low sun, what it throws back off the stone it falls on, and the ear's own light when it is spoken to. */
vec3 comes(vec3 p, vec3 n) {
  vec3 e = uSunHere * max(dot(n, uSunRoom), 0.0) * rounds(p);
  vec3 d = uSpot - p;
  float r2 = dot(d, d);
  d /= sqrt(r2);
  e += uSunHere * vec3(0.5, 0.38, 0.27) * 52.0 * max(dot(uSpotFaces, uSunRoom), 0.0) * max(dot(n, d) * 0.9 + 0.1, 0.0) * max(-dot(uSpotFaces, d), 0.0) / (r2 + 30.0);
  return e + lamp(p, n, ${vec([EAR.x, EAR.y, EAR.z])}, vec3(0.45, 1.0, 0.75) * 40.0 * uEarLit, 6.0);
}
/** The slit as a dull sheen gives it back. */
vec3 sheen(vec3 p, vec3 r, float rough) {
  float t = (HALF.z - p.z) / max(r.z, 1e-3);
  vec3 q = p + r * t;
  float w = 0.6 + rough * t;
  float a = smoothstep(-w, w, ${v(SLIT.half)} - abs(q.x)) * smoothstep(-w, w, min(q.y - ${v(SLIT.from)}, ${v(SLIT.to)} - q.y));
  return step(0.0, r.z) * a * vec3(0.55, 0.68, 1.0) * 2.4 * ${v(SLIT.half)} / (${v(SLIT.half)} + w);
}
float glows(vec3 o, vec3 d, float t, vec3 at) {
  float b = dot(at - o, d);
  float h = sqrt(max(dot(at - o, at - o) - b * b, 4.0));
  return (atan((t - b) / h) + atan(b / h)) / h;
}
/** The room's air: dust that takes a little of what is far, and glows by the slit and over the wheel's slot. */
vec3 dusty(vec3 col) {
  vec3 d = vRoom - vEye;
  float t = length(d);
  d /= max(t, 1e-3);
  float T = exp(-0.0062 * t);
  vec3 air = vec3(0.030, 0.050, 0.052) * (1.0 - T);
  air += vec3(0.50, 0.68, 1.0) * 0.085 * (glows(vEye, d, t, vec3(0.0, 13.0, 29.0)) + glows(vEye, d, t, vec3(0.0, 29.0, 29.0)));
  air += vec3(0.32, 1.0, 0.80) * 0.030 * glows(vEye, d, t, vec3(0.0, 2.5, 5.0));
  air += uSunHere * vec3(1.0, 0.62, 0.35) * 0.013 * glows(vEye, d, t, uSpot);
  return col * T + air;
}
`;

const STONE = /* glsl */ `
${ROOM}
#ifdef TRACED
uniform sampler2D uMap;
uniform float uRange;
#endif
uniform vec3 uAlbedo;
uniform float uGloss;
void main() {
  vec3 n = normalize(vNormalRoom);
  if (!gl_FrontFacing) n = -n;
  vec3 world = (inverse(uToRoom) * vec4(vRoom, 1.0)).xyz;
  if (under(world) > 0.5) discard;
  vec3 view = normalize(vRoom - vEye);
  // The map's texel is a hand wide: close to, the stone's own grain is laid over it.
  vec3 a = abs(n);
  vec2 q = a.x > a.y && a.x > a.z ? vRoom.zy : a.y > a.z ? vRoom.xz : vRoom.xy;
  float near = 1.0 - smoothstep(12.0, 45.0, distance(vRoom, vEye));
  float grain = 1.0 + near * ((noise2(q * 1.7) + noise2(vec2(q.x * 0.8 - q.y * 0.6, q.x * 0.6 + q.y * 0.8) * 2.9) - 1.0) * 0.22 + (noise2(q.yx * vec2(9.1, 2.3) + 3.7) * noise2(vec2(q.x * 0.5 - q.y * 0.87, q.x * 0.87 + q.y * 0.5) * 6.1) - 0.27) * 0.6);
  vec3 albedo = uAlbedo * grain * (0.7 + 0.6 * fbm2(q * 0.21));
#ifdef TRACED
  vec3 t = texture(uMap, vUv).rgb;
  vec3 col = t * t * uRange * grain;
  // The slot's light is the glass's green, but the stone it falls on is grey.
  col = mix(vec3(dot(col, vec3(0.25, 0.6, 0.15))), col, 0.6);
#else
  vec3 col = albedo * lampsAt(vRoom, n);
#endif
  col += albedo * (0.35 + 1.3 * fbm2(q * 0.55)) * comes(vRoom, n);
  float F = uGloss + (1.0 - uGloss) * pow(clamp(1.0 - dot(n, -view), 0.0, 1.0), 5.0);
  col += sheen(vRoom, reflect(view, n), 0.16) * F * (0.4 + 0.6 * fbm2(q * 0.4));
  gl_FragColor = vec4(dusty(col), 1.0);
}
`;

/** Outside, through the hatch and the way in: the dusk, and the sea under it. */
const OPEN = /* glsl */ `
${ROOM}
void main() {
  vec3 d = normalize(mat3(inverse(uToRoom)) * (vRoom - vEye));
  vec3 col = panoAt(vec3(d.x, abs(d.y), d.z), 1.0) * mix(0.12, 1.0, smoothstep(-0.03, 0.01, d.y));
  gl_FragColor = vec4(dusty(col * vec3(2.9, 2.3, 1.45)), 1.0);
}
`;

/** What the slit shows: the last stars along one side of it, and then none. The place the count was made from. */
const STARS = /* glsl */ `
${ROOM}
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  // Far beyond the glass: they stand still in the sky as the eye moves past the slit.
  vec3 d = normalize(vRoom - vEye);
  vec2 s = vec2(vRoom.x, vRoom.y - 21.0) * 0.35 + d.xy / max(d.z, 0.3) * 2.2;
  float across = s.x + 0.9 + 0.09 * s.y;
  float river = exp(-pow(across + 1.6 * (noise2(vec2(s.y * 0.35, 2.0)) - 0.5), 2.0) * 0.55);
  float dust = fbm2(s * 1.3 + 7.0);
  float last = smoothstep(1.4, -0.6, s.x - 0.1 * s.y + 2.4 * (noise2(s * 0.5) - 0.5));
  vec3 col = vec3(0.62, 0.42, 0.26) * river * smoothstep(0.42, 0.75, dust) * (0.35 + smoothstep(0.45, 0.7, noise2(s * 6.0)));
  for (int i = 0; i < 3; i++) {
    float k = 2.2 * pow(2.1, float(i));
    vec2 g = s * k;
    vec2 c = floor(g);
    float is = step(1.0 - (0.10 + 0.55 * river * dust), h2(c + float(i) * 19.0)) * pow(h2(c + 5.0), 4.0);
    vec2 o = vec2(h2(c + 3.1), h2(c + 7.7)) * 0.5 + 0.25;
    float px = max(length(fwidth(g)), 1e-4);
    float r = max(0.09, px);
    col += mix(vec3(1.0, 0.78, 0.52), vec3(0.75, 0.9, 1.0), h2(c + 1.7)) * is * (1.0 - smoothstep(0.0, r, distance(fract(g), o))) * min(1.0, 0.0081 / (r * r)) * 9.0;
  }
  col = col * last * last + vec3(0.008, 0.024, 0.040);
  gl_FragColor = vec4(dusty(col), 1.0);
}
`;

/** The ear: a ball of dark glass. It shows the room turned over through it, and the room's lamps on its skin. */
const GLASS = /* glsl */ `
${ROOM}
vec3 wallAt(vec3 p, vec3 d) {
  vec3 lo = vec3(-HALF.x, 0.0, -HALF.z), hi = HALF;
  vec3 t = max((lo - p) / d, (hi - p) / d);
  float k = min(t.x, min(t.y, t.z));
  vec3 q = p + d * k;
  vec3 n = k == t.x ? vec3(-sign(d.x), 0.0, 0.0) : k == t.y ? vec3(0.0, -sign(d.y), 0.0) : vec3(0.0, 0.0, -sign(d.z));
  return vec3(0.36, 0.35, 0.31) * (lampsAt(q, n) + comes(q, n));
}
void main() {
  vec3 n = normalize(vNormalRoom);
  vec3 d = normalize(vRoom - vEye);
  vec3 r = reflect(d, n);
  float F = 0.04 + 0.6 * pow(clamp(1.0 - dot(n, -d), 0.0, 1.0), 5.0);
  vec3 in_ = refract(d, n, 0.66);
  vec3 out_ = vRoom + in_ * 2.0 * 1.5 * max(-dot(in_, n), 0.0);
  vec3 through = wallAt(out_, normalize(in_ * 2.0 - d)) * vec3(0.12, 0.17, 0.16);
  float core = pow(max(dot(n, -d), 0.0), 3.0);
  vec3 col = mix(through, wallAt(vRoom, r) * 0.6 + sheen(vRoom, r, 0.02) * 2.0, F) + vec3(0.35, 1.0, 0.72) * uEarLit * (0.35 + 1.6 * core);
  gl_FragColor = vec4(dusty(col), 1.0);
}
`;

/** Air lit by the low sun, as deep as the eye looks through it. */
const SHAFT_FRAG = /* glsl */ `
${ROOM}
varying vec3 vLocalEye;
void main() {
  vec3 d = vOwn - vLocalEye;
  float a = dot(d.xz, d.xz);
  float b = dot(vLocalEye.xz, d.xz);
  float miss = dot(vLocalEye.xz, vLocalEye.xz) - b * b / max(a, 1e-6);
  float deep = sqrt(max(1.0 - miss, 0.0));
  float dusts = 0.65 + 0.7 * noise2(vec2(vOwn.y * 3.0, uTime * 0.03) + vOwn.xz * 0.3);
  gl_FragColor = vec4(uSunHere * 0.0056 * deep * deep * dusts, 1.0);
}
`;
const SHAFT_VERT = VERT.replace('void main() {', 'varying vec3 vLocalEye;\nvoid main() {').replace('  vOwn = position;', '  vOwn = position;\n  vLocalEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;');

/** Old rain, lying level however the floor lies: what is under it shows near its edge, and it holds the room upside down. */
const POOL = /* glsl */ `
${ROOM}
uniform sampler2D uFloor;
varying vec4 vClip;
void main() {
  if (uReflect > 0.5) discard;
  vec3 world = (inverse(uToRoom) * vec4(vRoom, 1.0)).xyz;
  vec3 d = vRoom - vEye;
  float far = length(d);
  d /= far;
  vec3 up = vNormalRoom;
  float ndv = max(dot(up, -d), 0.02);
  float px = 1.0 - smoothstep(0.05, 0.4, length(fwidth(world.xz)));
  vec2 g = (vec2(noise2(world.xz * 0.55 + uTime * 0.05), noise2(world.zx * 0.55 - uTime * 0.04)) - 0.5) * 0.035
         + (vec2(noise2(world.xz * 2.6 - uTime * 0.13), noise2(world.zx * 2.6 + uTime * 0.11)) - 0.5) * 0.03 * px;
  vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5 + vec2(g.x * 0.5, g.y * 1.1) * min(1.0, 14.0 / far);
  vec3 seen = texture(uFloor, clamp(uv, 0.002, 0.998)).rgb;
  float F = 0.2 + 0.8 * pow(1.0 - ndv, 3.0);
  // Down the bent way to the floor or the wall it lies against.
  vec3 w = refract(d, up, 0.752);
  float deep = min(w.y < 0.0 ? -vRoom.y / w.y : 1e3, w.z < 0.0 ? (-HALF.z - vRoom.z) / w.z : 1e3);
  float T = exp(-0.21 * max(deep, 0.0)) * 0.86;
  vec3 col = seen * F + vec3(0.012, 0.030, 0.029) * (1.0 - T) * (1.0 - F);
  gl_FragColor = vec4(col, 1.0 - (1.0 - F) * T);
}
`;
const POOL_VERT = VERT.replace('void main() {', 'varying vec4 vClip;\nvoid main() {').replace('  gl_Position =', '  vClip = projectionMatrix * viewMatrix * w;\n  gl_Position =');

/** From the ring, the way in is a dark round with the room's cold light deep in it. */
const DOORWAY = /* glsl */ `
varying vec2 vUv;
void main() {
  vec2 q = vUv * 2.0 - 1.0;
  float r = length(q);
  vec3 col = mix(vec3(0.10, 0.16, 0.17), vec3(0.02, 0.045, 0.045), smoothstep(-0.6, 0.7, q.y + 0.4 * q.x));
  gl_FragColor = vec4(col * (1.0 - 0.6 * smoothstep(0.6, 1.0, r)), 1.0);
}
`;

export interface HouseState {
  time: number;
  /** The ring's tilt, radians: -50 degrees as it was found. */
  tilt: number;
  /** How far the governor's wheel has turned, radians. */
  wheel: number;
  /** How lit the ear is, 0 to 1. */
  ear: number;
  voyager: { x: number; y: number; z: number };
}

export class House {
  readonly place: Place;
  /** Its way in, to hang on the ring's outside. */
  readonly doorway: Object3D;
  private readonly u;
  private readonly room = new Group();
  private readonly toRoom = new Matrix4();
  private readonly wheel = new Group();
  private readonly bob: Object3D;
  private readonly line: Mesh;
  private readonly pool: Mesh;
  private readonly shafts: Mesh[];
  private readonly sun = new DirectionalLight();
  private readonly sky = new HemisphereLight(0x000000, 0x000000, 1);
  /** The plumb line's own swing off the upright, radians: how far, how fast, and what its hook last did. */
  private swing = { off: 0, rate: 0, z: NaN, going: 0, time: NaN };

  private constructor(private readonly shared: Shared, scene: Object3D, map: { texture: import('three').Texture; range: number }) {
    this.u = { ...shared, uToRoom: { value: this.toRoom }, uSunRoom: { value: new Vector3(0, 1, 0) }, uSunHere: { value: new Color() }, uSpot: { value: new Vector3() }, uSpotFaces: { value: new Vector3(0, 1, 0) }, uEarLit: { value: 0 } };
    const surface = (fragmentShader: string, more: Record<string, { value: unknown }> = {}, o: Partial<ShaderMaterial> = {}) => new ShaderMaterial({ uniforms: { ...this.u, ...more }, vertexShader: VERT, fragmentShader, ...o } as ConstructorParameters<typeof ShaderMaterial>[0]);
    const matter = (albedo: RGB, gloss: number) => surface(STONE, { uAlbedo: { value: new Color(...albedo) }, uGloss: { value: gloss } });
    const iron = matter([0.2, 0.195, 0.18], 0.1);
    const traced = surface(STONE, { uAlbedo: { value: new Color(0.42, 0.4, 0.36) }, uGloss: { value: 0.03 }, uMap: { value: map.texture }, uRange: { value: map.range } }, { defines: { TRACED: 1 } });
    const root = new Group().add(this.room, this.sun, this.sun.target, this.sky);
    const inside = new Group();
    inside.position.y = HOUSE.base;
    this.room.add(inside);
    const named = (name: string) => scene.getObjectByName(name)!;
    const dressed = (o: Object3D, m: ShaderMaterial) => {
      o.traverse((c) => c instanceof Mesh && (c.material = m));
      return o;
    };
    this.wheel.add(dressed(named('wheel'), iron), dressed(named('wheel-pale'), matter([0.3, 0.29, 0.26], 0.03)));
    this.wheel.position.set(0, WHEEL.y, WHEEL.z);
    this.bob = dressed(named('bob'), matter([0.17, 0.118, 0.066], 0.3));
    this.line = new Mesh(new CylinderGeometry(0.07, 0.07, 1, 8).translate(0, -0.5, 0), matter([0.1, 0.095, 0.085], 0.05));
    this.line.position.set(PLUMB.top.x, PLUMB.top.y, PLUMB.top.z);
    const ear = new Mesh(new SphereGeometry(1.5, 48, 32), surface(GLASS));
    ear.position.set(EAR.x, EAR.y, EAR.z);
    const open = surface(OPEN);
    const holes = HATCH.holes.map(([x, z]) => {
      const m = new Mesh(new CircleGeometry(HATCH.r, 40).rotateX(Math.PI / 2), open);
      m.position.set(x!, HOUSE.y - 0.42, z!);
      return m;
    });
    const out = new Mesh(new CircleGeometry(DOOR.r, 48).rotateY(-Math.PI / 2), open);
    out.position.set(HOUSE.x - 0.02, DOOR.y, DOOR.z);
    const collar = new Mesh(new TorusGeometry(DOOR.r + 0.3, 0.45, 10, 64).rotateY(Math.PI / 2), iron);
    collar.position.copy(out.position);
    const glass = new Mesh(new PlaneGeometry(2 * SLIT.half, SLIT.to - SLIT.from).rotateY(Math.PI), surface(STARS));
    glass.position.set(0, (SLIT.from + SLIT.to) / 2, HOUSE.z + 1.9);
    inside.add(dressed(named('room'), traced), this.wheel, this.bob, this.line, ear, ...holes, out, collar, glass);
    this.shafts = HATCH.holes.map(() => {
      const m = new Mesh(new CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, 0.5, 0), surface(SHAFT_FRAG, {}, { vertexShader: SHAFT_VERT, side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending }));
      m.matrixAutoUpdate = false;
      m.renderOrder = 10;
      inside.add(m);
      return m;
    });
    const water = new BufferGeometry();
    water.setAttribute('position', new BufferAttribute(new Float32Array(12), 3));
    water.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    water.setAttribute('uv', new BufferAttribute(new Float32Array(8), 2));
    water.setIndex([0, 1, 2, 0, 2, 3]);
    this.pool = new Mesh(water, surface(POOL, {}, { vertexShader: POOL_VERT, transparent: true, premultipliedAlpha: true, side: DoubleSide }));
    this.pool.renderOrder = 5;
    root.add(this.pool);
    for (const o of [...inside.children, this.pool]) o.traverse((c) => (c.frustumCulled = false));
    this.place = { root, grade: { exposure: 1.35, contrast: 0.5, saturation: 1.05, shadows: [0.93, 1.02, 1.02], highlights: [1.0, 1.0, 1.0], bloom: 0.08, vignette: 0.35 } };

    const face = new Mesh(new CircleGeometry(DOOR.r, 48).rotateY(Math.PI / 2), new ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: DOORWAY }));
    face.position.set(HOUSE.x + 0.12, HOUSE.base + DOOR.y, DOOR.z);
    this.doorway = face;
  }

  static async load(shared: Shared): Promise<House> {
    const [gltf, texture, info] = await Promise.all([
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(BASE + 'crown.glb'),
      new TextureLoader().loadAsync(BASE + 'crown.webp'),
      fetch(BASE + 'places.json').then((r) => r.json() as Promise<{ crown: { range: number } }>),
    ]);
    texture.flipY = false;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.anisotropy = 8;
    return new House(shared, gltf.scene, { texture, range: info.crown.range });
  }

  /** Whether an eye there, in the world, is inside the room at that tilt. */
  static holds(eye: { x: number; y: number; z: number }, tilt: number): boolean {
    const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
    const y = eye.y * c + eye.z * s - HOUSE.base;
    const z = -eye.y * s + eye.z * c;
    return Math.abs(eye.x) < HOUSE.x && y > 0 && y < HOUSE.y && Math.abs(z) < HOUSE.z;
  }

  update(state: HouseState): void {
    const { tilt } = state;
    this.room.rotation.x = tilt;
    this.toRoom.makeRotationX(-tilt).premultiply(new Matrix4().makeTranslation(0, -HOUSE.base, 0));
    this.wheel.rotation.z = state.wheel;
    this.u.uEarLit!.value = state.ear;

    // The low sun stands still in the world, so in here it moves.
    const sun = (this.u.uSunRoom!.value as Vector3).copy(this.shared.uSunDir!.value as Vector3).transformDirection(this.toRoom);
    const comes = this.shared.uSunDraw!.value ? Math.min(Math.max((sun.y - 0.05) / 0.1, 0), 1) : 0;
    (this.u.uSunHere!.value as Color).copy(SUN).multiplyScalar(comes);
    const falls = (x: number, z: number): [number, Vector3] => {
      const ways: [number, Vector3][] = [[HOUSE.y / Math.max(sun.y, 1e-3), new Vector3(0, 1, 0)], [(HOUSE.z - z) / Math.max(-sun.z, 1e-3), new Vector3(0, 0, -1)], [(HOUSE.x - x) / Math.max(-sun.x, 1e-3), new Vector3(-1, 0, 0)]];
      return ways.reduce((a, b) => (b[0] < a[0] ? b : a));
    };
    HATCH.holes.forEach(([x, z], i) => {
      const [far, faces] = falls(x!, z!);
      const r = HATCH.r * SHAFT;
      const m = this.shafts[i]!;
      m.visible = comes > 0;
      m.matrix.set(r, -sun.x * far, 0, x!, 0, -sun.y * far, 0, HOUSE.y, 0, -sun.z * far, r, z!, 0, 0, 0, 1);
      if (i > 0) return;
      (this.u.uSpot!.value as Vector3).set(x! - sun.x * far, HOUSE.y - sun.y * far, z! - sun.z * far);
      (this.u.uSpotFaces!.value as Vector3).copy(faces);
    });

    this.hang(state.time, tilt);

    const { floor, wall, high } = poolAt(tilt);
    const fold = onRing(FOLD.x, FOLD.y, FOLD.z, tilt);
    const y = fold.y + high;
    const [back, front] = [fold.z - wall * Math.sin(-tilt), fold.z + floor * Math.cos(tilt)];
    const at = this.pool.geometry.getAttribute('position') as BufferAttribute;
    [[-HOUSE.x, back], [-HOUSE.x, front], [HOUSE.x, front], [HOUSE.x, back]].forEach(([x, z], i) => at.setXYZ(i, x!, y, z!));
    at.needsUpdate = true;
    this.place.mirror = y;

    this.light(state.voyager);
  }

  /** The line hangs true to the world and not to the house; carried by the ring, it lags, and swings a while after. */
  private hang(time: number, tilt: number): void {
    const s = this.swing;
    const hook = onRing(PLUMB.top.x, HOUSE.base + PLUMB.top.y, PLUMB.top.z, tilt);
    const dt = time - s.time;
    if (!(dt > 0 && dt < 0.5)) Object.assign(s, { off: 0, rate: 0, going: 0 });
    else {
      const going = (hook.z - s.z) / dt;
      const pushed = Math.min(Math.max((going - s.going) / dt, -3), 3);
      for (let k = 0; k < 4; k++) {
        s.rate += ((-9.81 * Math.sin(s.off) - pushed * Math.cos(s.off)) / PLUMB.length - 0.09 * s.rate) * (dt / 4);
        s.off += s.rate * (dt / 4);
      }
      s.going = going;
    }
    s.z = hook.z;
    s.time = time;
    // Down, in the room's axes.
    const a = -tilt - s.off;
    const down = new Vector3(0, -Math.cos(a), -Math.sin(a));
    this.line.scale.y = PLUMB.length;
    this.line.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), down);
    this.bob.quaternion.copy(this.line.quaternion);
    this.bob.position.copy(this.line.position).addScaledVector(down, PLUMB.length);
  }

  /** The Voyager is lit by three's own lights: here one, from where most of the room's light reaches it. */
  private light(at: HouseState['voyager']): void {
    const p = new Vector3(at.x, at.y, at.z).applyMatrix4(this.toRoom);
    const from = new Vector3();
    const all = new Color(0, 0, 0);
    for (const [x, y, z, c, watts] of LAMPS) {
      const d = new Vector3(x, y, z).sub(p);
      const e = watts / (d.lengthSq() + 20);
      from.addScaledVector(d.normalize(), e);
      all.add(new Color(...c).multiplyScalar(e));
    }
    this.sun.target.position.set(at.x, at.y, at.z);
    this.sun.position.copy(from.normalize().transformDirection(this.room.matrixWorld)).multiplyScalar(50).add(this.sun.target.position);
    this.sun.color.copy(all).multiplyScalar(0.75);
    this.sky.color.setRGB(0.36, 0.5, 0.52);
    this.sky.groundColor.setRGB(0.16, 0.25, 0.24);
  }
}
