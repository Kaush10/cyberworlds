import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, type Object3D, Group, HalfFloatType, LatheGeometry, LinearFilter, LinearMipmapLinearFilter,
  Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, ShaderMaterial, Shape, ShapeGeometry, TextureLoader, CircleGeometry, Vector2, Vector3, WebGLRenderTarget,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { RGB } from '../../render/hours';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import type { Place } from '../../render/pipeline';
import { full } from '../../sim/people';
import { ARC, DOOR, FOLD, GLASS, HOUSE, PLUMB, poolAt, SEAT, sideAt, SLIT } from './house';
import { onRing, ringOf, TILT_NOW } from './ring';
import { CAST } from './stone';

/**
 * The governor's house from inside, as it is drawn: the room the world turns on. It leans as the ring leans, so all that
 * hangs or lies level in it, the plumb line, the rain and the low sun, crosses the room as the ring stands up. The light
 * that is always there is one traced map (assets/blender/places/crown.py). The stone it falls on, the sun in by the door,
 * the print's own shadow and the air are worked out here, so they are as sharp as the eye is near. The room's own axes: x
 * along the rim, y out from the ring's middle, z the way the lens looks.
 */

const BASE = `${import.meta.env.BASE_URL}places/`;
const v = (n: number) => n.toFixed(4);
const vec = (a: readonly number[]) => `vec3(${a.map(v).join(', ')})`;
const at = (p: { x: number; y: number; z: number }) => vec([p.x, p.y, p.z]);
/** What the low sun is in here, over pi. */
const SUN = new Color(2.9, 2.0, 1.32);

/** What the glass in the floor shows: the harbour's lamps and the fallen glass, from the rim's edge under the house. */
const LOOKS = { from: ringOf({ x: 0, y: 1284, z: -1660 }), to: new Vector3(743, 0, -529), fov: 44, size: [1024, 640] } as const;
/** The ring moves on this far, radians, before the glass is drawn again. */
const REDRAW = 0.0009;

const VERT = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
uniform mat4 uToRoom;
varying vec3 vRoom;
varying vec3 vNormalRoom;
varying vec3 vEye;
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
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const ROOM = /* glsl */ `
${AIR}
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
uniform mat4 uToRoom;
uniform vec3 uSunRoom;   // toward the low sun, in the room's axes
uniform vec3 uSunHere;
uniform float uEarLit;
varying vec3 vRoom;
varying vec3 vNormalRoom;
varying vec3 vEye;
varying vec2 vUv;
const float WEST = ${v(-HOUSE.x)};
const vec2 DOOR = vec2(${v(DOOR.y)}, ${v(DOOR.z)});
const vec3 FOOT = ${vec([SEAT.x, 0, SEAT.z])}, UP = ${at(SEAT.up)}, OUT = ${at(SEAT.out)};
const vec3 GLASS = ${vec([GLASS.x, 0, GLASS.z])};

float under(vec3 world) { return uReflect > 0.5 ? step(world.y, uPlane - 0.02) : 0.0; }
float fullAt(float u) { return pow(max(1.0 - pow(abs(u), 2.3), 0.0), 0.62) * (1.0 - 0.12 * u); }
/** How far inside the way in's outline a point of the west end lies, metres; the outline may be grown. */
float inDoor(vec2 yz, float grown) {
  float u = (yz.x - DOOR.x) / (${v(DOOR.half)} * (1.0 + (grown - 1.0) * 0.3));
  return ${v(DOOR.wide)} * grown * fullAt(u) - abs(yz.y - DOOR.y);
}
/** Where the stone is worn on its face: the bed of the body, and the three grooves its legs lay in. */
float pressed(float x, float l) {
  float u = (l - ${v(SEAT.print.at)}) / ${v(SEAT.print.half)};
  float bed = 0.0, legs = 0.0;
  if (abs(u) < 1.12) {
    float k = u / 1.12;
    float w = ${v(SEAT.print.wide)} * pow(max(1.0 - pow(abs(k), 2.3), 0.0), 0.62) * (1.0 - 0.12 * u);
    float q = min(abs(x) / max(w, 1e-3), 1.0);
    float t = min((1.0 - q * q) * 1.35, 1.0);
    bed = ${v(SEAT.print.deep)} * t * t * (3.0 - 2.0 * t) * max(1.0 - k * k * k * k, 0.0);
  }
  if (u < -0.35) {
    float down = min((-0.35 - u) / 1.5, 1.0), s = 0.42 + 0.62 * down;
    float o = min(abs(x), abs(abs(x) - s)) / 0.27;
    legs = 0.24 * exp(-o * o) * min(down * 4.0, 1.0);
  }
  return max(bed, legs) + 0.35 * min(bed, legs);
}
vec3 inSeat(vec3 p) { vec3 a = p - FOOT; return vec3(a.x, dot(a, UP), dot(a, OUT)); }
/** The standing stone between p and the sun, and, on its own face, the lip of the print. */
float shaded(vec3 p) {
  vec3 a = inSeat(p), d = vec3(uSunRoom.x, dot(uSunRoom, UP), dot(uSunRoom, OUT));
  if (p.y > 0.06 && a.y > -0.2 && a.y < 8.1 && abs(a.x) < 2.6 && a.z > -1.8 && a.z < 1.35) {
    float lit = 1.0;
    if (a.z > 0.1 && a.z < 1.0 && d.z > 0.02) {
      float far = min((1.0 - a.z) / d.z, 3.0);
      for (int i = 1; i <= 9; i++) {
        vec3 q = a + d * far * (float(i) - 0.5) / 9.0;
        lit = min(lit, max(smoothstep(-0.11, 0.05, q.z - (${v(SEAT.face)} - pressed(q.x, q.y))), smoothstep(1.7, 1.95, abs(q.x))));
      }
    }
    return lit;
  }
  vec3 lo = (vec3(-2.05, -1.0, -1.15) - a) / d, hi = (vec3(2.05, 7.75, 0.9) - a) / d;
  vec3 n = min(lo, hi), f = max(lo, hi);
  float t0 = max(n.x, max(n.y, n.z)), t1 = min(f.x, min(f.y, f.z));
  return 1.0 - smoothstep(0.0, 0.3, t1 - max(t0, 0.0));
}
/** How much of the low sun comes in by the door as far as p. */
float sunAt(vec3 p) {
  if (uSunRoom.x > -0.05) return 0.0;
  float t = (p.x - WEST) / -uSunRoom.x;
  vec3 q = p + uSunRoom * t, o = p + uSunRoom * (t + ${v(HOUSE.wall)} / -uSunRoom.x);
  float soft = 0.03 + 0.0045 * t;
  float s = smoothstep(-soft, soft, min(inDoor(q.yz, 1.0), inDoor(o.yz, 1.45)));
  return s > 0.0 ? s * shaded(p) : 0.0;
}
vec3 lamp(vec3 p, vec3 n, vec3 to, vec3 col, float soft) {
  vec3 d = to - p;
  float r2 = dot(d, d);
  return col * max((dot(n, d) / sqrt(r2) + 0.25) / 1.25, 0.0) / (r2 + soft);
}
const vec3 LIES = vec3(-14.5, 0.3, -5.0);   // the middle of what the evening lights on the floor, as the ring was found
/** The low sun, what it throws back off the floor and the stone, and the glass's own light when it is spoken to. */
vec3 comes(vec3 p, vec3 n) {
  vec3 e = uSunHere * max(dot(n, uSunRoom), 0.0) * sunAt(p);
  vec3 warm = uSunHere * vec3(0.42, 0.34, 0.26);
  e += lamp(p, n, LIES + vec3(0.0, 1.2, 0.0), warm * 4.6, 12.0) + lamp(p, n, FOOT + UP * 4.5 + OUT * 2.6, warm * 2.2, 5.0);
  return e + lamp(p, n, GLASS + vec3(0.0, 0.5, 0.0), vec3(0.45, 1.0, 0.75) * 30.0 * uEarLit, 6.0);
}
/** The slit and the way in, as wet or worn stone gives them back. */
vec3 sheen(vec3 p, vec3 r, float rough) {
  float t = (24.0 - p.z) / max(r.z, 1e-3), w = 0.5 + rough * t;
  vec3 q = p + r * t;
  vec3 c = step(0.0, r.z) * step(0.0, t) * smoothstep(-w, w, ${v(SLIT.half)} - abs(q.x - ${v(SLIT.x)})) * smoothstep(-w, w, min(q.y - 6.0, 34.0 - q.y)) * vec3(0.55, 0.68, 1.0) * 1.5 * ${v(SLIT.half)} / (${v(SLIT.half)} + w);
  t = (WEST - p.x) / min(r.x, -1e-3);
  w = 0.3 + rough * t;
  q = p + r * t;
  return c + step(r.x, 0.0) * smoothstep(-w, w, inDoor(q.yz, 1.0)) * vec3(1.25, 0.84, 0.66) * 3.0 / (3.0 + w);
}
float glows(vec3 o, vec3 d, float t, vec3 to) {
  float b = dot(to - o, d);
  float h = sqrt(max(dot(to - o, to - o) - b * b, 4.0));
  return (atan((t - b) / h) + atan(b / h)) / h;
}
/** The evening in the air: how much of the way d from o, t long, lies in the shaft that comes in by the door. */
float shaft(vec3 o, vec3 d, float t) {
  if (uSunRoom.x > -0.05) return 0.0;
  vec2 k = uSunRoom.yz / uSunRoom.x, size = vec2(${v(DOOR.half * 0.97)}, ${v(DOOR.wide * 0.94)});
  vec2 a = (o.yz - k * (o.x - WEST) - DOOR) / size, b = (d.yz - k * d.x) / size;
  float bb = max(dot(b, b), 1e-6), ab = dot(a, b);
  float h = ab * ab - bb * (dot(a, a) - 1.0);
  if (h <= 0.0) return 0.0;
  h = sqrt(h);
  float t0 = max((-ab - h) / bb, 0.0), t1 = min((-ab + h) / bb, t);
  if (d.x < 0.0) t1 = min(t1, (WEST - o.x) / d.x);
  float miss = dot(a, a) - ab * ab / bb;   // 0 through its middle, 1 at its edge
  vec3 m = o + d * 0.5 * (t0 + t1);
  float motes = 0.72 + 0.56 * noise2(vec2(dot(m, vec3(0.0, 0.35, 0.94)) * 0.9, m.x * 0.05 + uTime * 0.02));
  return max(t1 - t0, 0.0) * sqrt(max(1.0 - miss, 0.0)) * motes;
}
/** The room's air: dust that takes a little of what is far, glows under the slit, and shows the shaft. */
vec3 dusty(vec3 col) {
  vec3 d = vRoom - vEye;
  float t = length(d);
  d /= max(t, 1e-3);
  float T = exp(-0.0058 * t);
  vec3 air = vec3(0.034, 0.047, 0.058) * (1.0 - T);
  air += vec3(0.45, 0.64, 1.0) * 0.050 * (glows(vEye, d, t, vec3(${v(SLIT.x)}, 13.0, 25.0)) + glows(vEye, d, t, vec3(${v(SLIT.x)}, 27.0, 19.0)));
  float toward = max(dot(d, uSunRoom), 0.0);
  air += uSunHere * vec3(1.0, 0.80, 0.62) * 0.0044 * (0.5 + 1.2 * toward * toward) * shaft(vEye, d, t);
  return col * T + air;
}
`;

const STONE = /* glsl */ `
${ROOM}
${CAST}
uniform sampler2D uMap;
uniform float uRange;
const vec3 DOWN = vec3(0.0, ${v(-Math.cos(TILT_NOW))}, ${v(Math.sin(TILT_NOW))});   // the way the rain has run
void main() {
  vec3 n = normalize(vNormalRoom);
  if (!gl_FrontFacing) n = -n;
  vec3 p = vRoom;
  vec3 world = (inverse(uToRoom) * vec4(p, 1.0)).xyz;
  if (under(world) > 0.5) discard;
  vec3 view = normalize(p - vEye);
  vec3 t = texture(uMap, vUv).rgb;
  vec3 a = inSeat(p);
  bool seat = a.y > 0.12 && a.y < 8.2 && abs(a.x) < 3.0 && a.z > -2.2 && a.z < 1.5 && p.y > 0.06;
  bool floor_ = !seat && n.y > 0.7 && p.y < 1.0;
  // Along the stone and up it: round the arch for the sides, so that a pour runs level from the floor to the ridge.
  vec2 q = seat ? (abs(n.x) > 0.75 ? vec2(a.z, a.y) : a.xy) : floor_ ? p.xz : abs(n.x) > 0.75 ? p.zy : vec2(p.x, ${v(ARC.r)} * asin(min(p.y / ${v(ARC.r)}, 1.0)));
  float px = distance(p, vEye) / uPxPerRad / clamp(-dot(n, view), 0.3, 1.0);
  Cast s = castOf(q, px, seat ? 0.0 : floor_ ? 7.5 : 1.55, n.x > 0.5 ? 1.7 : n.x < -0.5 ? 4.1 : sign(p.z) * 2.3 + (seat ? 9.0 : 0.0));
  vec3 albedo = seat ? mix(vec3(0.27, 0.262, 0.238), vec3(0.40, 0.378, 0.33), smoothstep(0.1, 0.9, a.y)) : floor_ ? vec3(0.27, 0.262, 0.238) : vec3(0.345, 0.335, 0.30);
  albedo *= s.tone;
  albedo = mix(albedo, albedo * vec3(0.36, 0.34, 0.30), s.stain * 0.28);
  // What has run down it since it leaned goes the way the world goes, across the old streaks.
  vec3 across = cross(n, DOWN);
  float lies = length(across);
  across /= max(lies, 1e-3);
  vec2 r = vec2(dot(p, across), dot(p, DOWN));
  float runs = smoothstep(0.55, 0.80, noise2(vec2(r.x * 0.21, r.y * 0.022 + 0.3)) * 0.55 + noise2(vec2(r.x * 0.9, r.y * 0.05)) * 0.30 + noise2(vec2(r.x * 4.1, r.y * 0.16)) * 0.15) * smoothstep(0.2, 0.6, lies) * (seat ? 0.25 : floor_ ? 0.5 : 0.85);
  albedo = mix(albedo, vec3(0.052, 0.062, 0.056), runs * 0.72);
  // The old rain's edge: dark and wet under it, a line of salt over it.
  float high = dot(p, -DOWN) + ${v(HOUSE.z * Math.sin(-TILT_NOW) - poolAt(TILT_NOW).high)} + (noise2(p.xz * 0.6 + p.y) - 0.5) * 0.35;
  float wet = smoothstep(1.2, 0.25, high);
  albedo = mix(albedo, albedo * vec3(0.24, 0.29, 0.27), wet * 0.85);
  albedo += vec3(0.26, 0.25, 0.23) * smoothstep(0.22, 0.02, abs(high - 1.30)) * (0.25 + 0.75 * noise2(q * 3.0));
  // Worn: the floor where they came and where three feet stood, and the bed the body lay in, dark and smooth with it.
  float worn = floor_ ? clamp(-p.y * 5.0, 0.0, 1.0) * 0.55 : seat && a.z > 0.0 ? smoothstep(0.05, 0.42, ${v(SEAT.face)} - a.z) : 0.0;
  albedo = mix(albedo, floor_ ? albedo * 1.12 : vec3(0.158, 0.128, 0.098) * (0.8 + 0.2 * s.tone), worn);
  // Where the stone meets the floor its casting ends and the floor's begins.
  float met = abs(a.x) < 3.4 && abs(a.z) < 2.8 ? smoothstep(0.0, 0.3, seat ? a.y - 0.12 : length(max(abs(a.xz) - vec2(2.4, 1.4), 0.0))) : 1.0;
  vec3 b = roughened(n, p, s.high * met, 0.032 * (1.0 - 0.85 * worn) * (1.0 - 0.6 * wet));
  vec3 e = t * t * uRange;
  // The map does not know which way its light came; most of it comes down from the slit.
  e *= max(1.0 + 1.5 * dot(b - n, normalize(vec3(${v(SLIT.x)}, 22.0, 23.0) - p)), 0.0);
  vec3 col = albedo * (e + vec3(0.012, 0.015, 0.018) + comes(p, b));
  float gloss = clamp(0.02 + 0.10 * worn + 0.10 * wet + 0.05 * runs, 0.0, 0.3);
  float F = gloss + gloss * 6.0 * pow(clamp(1.0 - dot(b, -view), 0.0, 1.0), 5.0);
  col += sheen(p, reflect(view, normalize(mix(b, n, 0.5))), 0.22) * F;
  vec3 h = normalize(uSunRoom - view);
  col += uSunHere * sunAt(p) * (worn + wet) * 0.10 * pow(max(dot(b, h), 0.0), 40.0);
  gl_FragColor = vec4(dusty(col), 1.0);
}
`;

/** The plumb line and its bob: small, and always moving, so their light is worked out here. */
const HANGING = /* glsl */ `
${ROOM}
uniform vec3 uAlbedo;
uniform float uGloss;
void main() {
  vec3 n = normalize(vNormalRoom);
  vec3 world = (inverse(uToRoom) * vec4(vRoom, 1.0)).xyz;
  if (under(world) > 0.5) discard;
  vec3 view = normalize(vRoom - vEye);
  vec3 e = vec3(0.05, 0.07, 0.09) * (0.8 + 0.4 * n.y) + lamp(vRoom, n, vec3(${v(SLIT.x)}, 14.0, 25.0), vec3(0.45, 0.66, 1.0) * 60.0, 12.0) + lamp(vRoom, n, vec3(12.0, 24.0, 2.0), vec3(0.5, 0.72, 0.82) * 40.0, 12.0);
  vec3 col = uAlbedo * (e + comes(vRoom, n)) + sheen(vRoom, reflect(view, n), 0.12) * uGloss * (0.4 + 2.0 * pow(1.0 - max(dot(n, -view), 0.0), 3.0));
  gl_FragColor = vec4(dusty(col), 1.0);
}
`;

/** Outside, by the way in: the evening, and the sea it lies on, thirteen hundred metres down. */
const OPEN = /* glsl */ `
${ROOM}
void main() {
  vec3 d = normalize(mat3(inverse(uToRoom)) * (vRoom - vEye));
  vec3 up = panoAt(vec3(d.x, max(d.y, 0.0), d.z), 0.0);
  float cosine = dot(normalize(d.xz), normalize(uSunDir.xz));
  if (d.y < 0.0) {
    vec2 x = d.xz / max(-d.y, 0.004) * 1.27;     // kilometres off
    float px = length(fwidth(x));
    float F = 0.03 + 0.97 * pow(1.0 - min(-d.y, 1.0), 6.0);
    vec3 sea = vec3(0.004, 0.022, 0.027) + panoAt(normalize(vec3(d.x, 0.10 - d.y, d.z)), 3.0) * F * 0.62;
    sea *= 0.86 + 0.28 * noise2(x * 1.7) * (1.0 - smoothstep(0.2, 1.0, px));
    float waves = mix(noise2(x * 21.0) * noise2(x.yx * 47.0) * 3.2, 0.8, smoothstep(0.01, 0.06, px));
    sea += vec3(2.6, 1.3, 0.55) * exp(-(1.0 - cosine) * 260.0) * waves * 0.55 * (0.4 + F);
    up = mix(sea, up, smoothstep(-0.012, 0.0, d.y) * 0.8);
  }
  up += vec3(1.0, 0.55, 0.26) * 0.9 * exp(-acos(clamp(dot(d, uSunDir), -1.0, 1.0)) * 9.0);
  gl_FragColor = vec4(dusty(up * vec3(1.15, 1.0, 0.92)), 1.0);
}
`;

/** What the slit shows: the last stars along one side of it, and then none. The place the count was made from. */
const STARS = /* glsl */ `
${ROOM}
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  // Far beyond the glass: they stand still in the sky as the eye moves past the slit.
  vec3 d = normalize(vRoom - vEye);
  vec2 s = vec2(vRoom.x - ${v(SLIT.x)}, vRoom.y - 21.0) * 0.35 + d.xy / max(d.z, 0.3) * 2.2;
  float across = s.x + 0.9 + 0.09 * s.y;
  float river = exp(-pow(across + 1.6 * (noise2(vec2(s.y * 0.35, 2.0)) - 0.5), 2.0) * 0.55);
  float dust = fbm2(s * 1.3 + 7.0);
  float last = smoothstep(1.4, -0.6, s.x - 0.1 * s.y + 2.4 * (noise2(s * 0.5) - 0.5));
  vec3 col = vec3(0.62, 0.45, 0.32) * 0.38 * river * smoothstep(0.42, 0.75, dust) * (0.35 + smoothstep(0.45, 0.7, noise2(s * 6.0)));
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

/** The glass in the floor: what the governor leaned here to look at. The world itself, from under the house. */
const WINDOW = /* glsl */ `
${ROOM}
uniform sampler2D uFar;
void main() {
  vec3 d = normalize(vRoom - vEye);
  vec2 o = (vRoom.xz - GLASS.xz) / ${v(GLASS.r)};
  float r = length(o);
  // A thick lens: it holds the harbour still and whole, and gives a little as the eye moves over it.
  vec2 q = o * (0.90 + 0.10 * r * r) + d.xz / max(-d.y, 0.35) * 0.10;
  vec2 uv = 0.5 + vec2(q.x * ${v(LOOKS.size[1] / LOOKS.size[0])}, -q.y) * 0.40;
  vec3 col = texture(uFar, uv).rgb * vec3(1.55, 1.5, 1.4) * (1.0 - 0.55 * smoothstep(0.72, 1.0, r));
  vec3 n = normalize(vec3(o.x * 0.10, 1.0, o.y * 0.10));
  col += sheen(vRoom, reflect(d, n), 0.02) * (0.03 + 0.7 * pow(1.0 - max(dot(n, -d), 0.0), 5.0));
  col += uSunHere * sunAt(vRoom) * 0.010;
  // It answers from its rim inward.
  col += vec3(0.35, 1.0, 0.72) * uEarLit * (0.10 + 1.5 * smoothstep(0.55, 1.0, r) * smoothstep(0.55, 1.0, r));
  gl_FragColor = vec4(dusty(col), 1.0);
}
`;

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
  vec2 g = (vec2(noise2(world.xz * 0.55 + uTime * 0.05), noise2(world.zx * 0.55 - uTime * 0.04)) - 0.5) * 0.016
         + (vec2(noise2(world.xz * 2.6 - uTime * 0.13), noise2(world.zx * 2.6 + uTime * 0.11)) - 0.5) * 0.010 * px;
  vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5 + vec2(g.x * 0.5, g.y * 1.1) * min(1.0, 14.0 / far);
  vec3 seen = texture(uFloor, clamp(uv, 0.002, 0.998)).rgb;
  float F = 0.2 + 0.8 * pow(1.0 - ndv, 3.0);
  // Down the bent way to the floor or the wall it lies against.
  vec3 w = refract(d, up, 0.752);
  float deep = min(w.y < 0.0 ? -vRoom.y / w.y : 1e3, w.z < 0.0 ? (-${v(HOUSE.z - 2)} - vRoom.z) / w.z : 1e3);
  float T = exp(-0.34 * max(deep, 0.0)) * 0.86;
  vec3 col = seen * F + vec3(0.007, 0.014, 0.015) * (1.0 - T) * (1.0 - F);
  // The air before the water, as much of it as the water covers.
  float covers = 1.0 - (1.0 - F) * T;
  gl_FragColor = vec4(dusty(col) - dusty(vec3(0.0)) * (1.0 - covers), covers);
}
`;
const POOL_VERT = VERT.replace('void main() {', 'varying vec4 vClip;\nvoid main() {').replace('  gl_Position =', '  vClip = projectionMatrix * viewMatrix * w;\n  gl_Position =');

/** The standing stone roughly, in its own axes: across, up its face, out of it. */
const STONE_FAR = /* glsl */ `
float stoneFar(vec3 q) {
  vec3 b = abs(q - vec3(0.0, 3.2, 0.0)) - vec3(1.25, 3.6, 0.15);
  float stone = length(max(b, 0.0)) + min(max(b.x, max(b.y, b.z)), 0.0) - 0.8;
  float print_ = (length((q - vec3(0.0, ${v(SEAT.print.at)}, ${v(SEAT.face + 0.15)})) / vec3(${v(SEAT.print.wide)}, ${v(SEAT.print.half)}, 0.75)) - 1.0) * 0.75;
  return max(stone, -print_);
}
`;
/** From the ring, before the room itself is drawn: a look in by the door at the stone, the light on the floor and the far walls. */
const DOORWAY = /* glsl */ `
${ROOM}
${STONE_FAR}
void main() {
  vec3 o = vRoom, d = normalize(vRoom - vEye);
  if (d.x < 0.02) d = normalize(vec3(0.02, d.yz));
  // Through the thickness of the wall first: what misses the way in lands on its cheeks.
  vec3 q = o + d * ((WEST - o.x) / d.x);
  float in_ = inDoor(q.yz, 1.0), soft = max(fwidth(in_), 1e-3);
  float t = (${v(HOUSE.x)} - o.x) / d.x;
  vec3 n = vec3(-1.0, 0.0, 0.0);
  float down = d.y < -1e-4 ? -o.y / d.y : 1e4;
  if (down < t) { t = down; n = vec3(0.0, 1.0, 0.0); }
  // The arched sides: the ray in the round's own plane.
  float s = d.z < 0.0 ? -1.0 : 1.0;
  vec2 c = vec2(o.z + s * ${v(ARC.past)}, o.y), g = d.zy;
  float a = max(dot(g, g), 1e-5), b = dot(c, g);
  float round_ = (-b + sqrt(max(b * b - a * (dot(c, c) - ${v(ARC.r ** 2)}), 0.0))) / a;
  if (round_ < t) { t = round_; vec2 r = -(c + g * t) / ${v(ARC.r)}; n = vec3(0.0, r.y, r.x); }
  vec3 albedo = n.y > 0.9 ? vec3(0.27, 0.262, 0.238) : vec3(0.345, 0.335, 0.30);
  // The standing stone.
  vec3 m = inSeat(o), w = vec3(d.x, dot(d, UP), dot(d, OUT));
  vec3 lo = (vec3(-2.05, 0.0, -0.9) - m) / w, hi = (vec3(2.05, 7.7, 0.9) - m) / w;
  vec3 near = min(lo, hi), far = max(lo, hi);
  float t0 = max(near.x, max(near.y, near.z)), t1 = min(far.x, min(far.y, far.z));
  if (t0 < t1 && t0 > 0.0 && t0 < t) {
    float gap = 1.0;
    for (int i = 0; i < 28 && gap > 0.02 && t0 < t1; i++) { gap = stoneFar(m + w * t0); t0 += gap * 0.85; }
    if (gap <= 0.02) {
      t = t0;
      albedo = vec3(0.40, 0.378, 0.33);
      vec3 q0 = m + w * t0;
      vec2 e = vec2(0.03, 0.0);
      vec3 g3 = normalize(vec3(stoneFar(q0 + e.xyy), stoneFar(q0 + e.yxy), stoneFar(q0 + e.yyx)) - stoneFar(q0) + 1e-5);
      n = g3.x * vec3(1.0, 0.0, 0.0) + g3.y * UP + g3.z * OUT;
    }
  }
  vec3 p = o + d * t;
  albedo *= 0.8 + 0.4 * noise2(n.y > 0.9 ? p.xz * 0.4 : vec2(p.x + p.z, p.y) * 0.4);
  vec3 cold = vec3(0.045, 0.085, 0.135) * (0.8 + 0.4 * n.y) + lamp(p, n, vec3(${v(SLIT.x)}, 14.0, 25.0), vec3(0.38, 0.66, 1.15) * 85.0, 12.0) + lamp(p, n, vec3(12.0, 24.0, 2.0), vec3(0.42, 0.74, 1.0) * 60.0, 12.0);
  vec3 col = albedo * (cold + comes(p + n * 0.1, n));
  if (n.y > 0.9 && length(p.xz - GLASS.xz) < ${v(GLASS.r)}) col = vec3(0.006, 0.060, 0.052);
  if (dot(p, vec3(0.0, ${v(Math.cos(TILT_NOW))}, ${v(-Math.sin(TILT_NOW))})) < ${v(poolAt(TILT_NOW).high - HOUSE.z * Math.sin(-TILT_NOW))}) col = col * 0.12 + vec3(0.006, 0.012, 0.014);
  col = col * exp(-0.0058 * t) + uSunHere * vec3(1.0, 0.80, 0.62) * 0.0044 * shaft(o, d, t);
  vec3 cheek = vec3(0.33, 0.31, 0.27) * (vec3(0.10, 0.12, 0.14) + uSunHere * 0.35 * step(DOOR.y, q.z));
  gl_FragColor = vec4(mix(cheek, col, smoothstep(-soft, soft, in_)) * 1.3, 1.0);
}
`;

export interface HouseState {
  time: number;
  /** The ring's tilt, radians: -50 degrees as it was found. */
  tilt: number;
  /** How lit the glass in the floor is, 0 to 1. */
  ear: number;
}

export class House {
  readonly place: Place;
  /** Its way in, to hang on the ring's outside. */
  readonly doorway: Object3D;
  private readonly u;
  private readonly room = new Group();
  private readonly toRoom = new Matrix4();
  private readonly bob: Object3D;
  private readonly line: Mesh;
  private readonly pool: Mesh;
  private readonly far = { camera: new PerspectiveCamera(LOOKS.fov, LOOKS.size[0] / LOOKS.size[1], 1, 120000), to: new WebGLRenderTarget(LOOKS.size[0], LOOKS.size[1], { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false }), stale: true };
  /** The tilt the glass in the floor was last drawn at. */
  private seenAt = NaN;
  /** The plumb line's own swing off the upright, radians: how far, how fast, and what its hook last did. */
  private swing = { off: 0, rate: 0, z: NaN, going: 0, time: NaN };

  private constructor(private readonly shared: Shared, scene: Object3D, map: { texture: import('three').Texture; range: number }) {
    this.u = { ...shared, uToRoom: { value: this.toRoom }, uSunRoom: { value: new Vector3(0, 1, 0) }, uSunHere: { value: new Color() }, uEarLit: { value: 0 } };
    const surface = (fragmentShader: string, more: Record<string, { value: unknown }> = {}, o: Partial<ShaderMaterial> = {}) => new ShaderMaterial({ uniforms: { ...this.u, ...more }, vertexShader: VERT, fragmentShader, ...o } as ConstructorParameters<typeof ShaderMaterial>[0]);
    const hanging = (albedo: RGB, gloss: number) => surface(HANGING, { uAlbedo: { value: new Color(...albedo) }, uGloss: { value: gloss } });
    const root = new Group().add(this.room);
    const inside = new Group();
    inside.position.set(HOUSE.mid, HOUSE.base, 0);
    this.room.add(inside);
    const stone = surface(STONE, { uMap: { value: map.texture }, uRange: { value: map.range } });
    scene.traverse((c) => c instanceof Mesh && (c.material = stone));
    // The bob: a long drop, full above and drawn out to a point.
    const drop = Array.from({ length: 25 }, (_, i) => new Vector2(0.02 + 0.62 * Math.sin(Math.PI * (i / 24) ** 1.6) ** 0.85, -2.2 + (i / 24) * 2.9));
    this.bob = new Mesh(new LatheGeometry(drop, 32), hanging([0.20, 0.135, 0.07], 0.35));
    this.line = new Mesh(new CylinderGeometry(0.05, 0.05, 1, 8).translate(0, -0.5, 0), hanging([0.1, 0.095, 0.085], 0.05));
    this.line.position.set(PLUMB.top.x, PLUMB.top.y, PLUMB.top.z);
    const out = new Mesh(new PlaneGeometry(14, 36).rotateY(Math.PI / 2), surface(OPEN, {}, { side: DoubleSide }));
    out.position.set(-HOUSE.x - HOUSE.wall - 0.02, DOOR.y, DOOR.z);
    const glass = new Mesh(new CircleGeometry(GLASS.r + 0.02, 96).rotateX(-Math.PI / 2), surface(WINDOW, { uFar: { value: this.far.to.texture } }));
    glass.position.set(GLASS.x, -GLASS.deep, GLASS.z);
    inside.add(scene, this.bob, this.line, out, glass, slit(surface(STARS, {}, { side: DoubleSide })));
    const water = new BufferGeometry();
    water.setAttribute('position', new BufferAttribute(new Float32Array(12), 3));
    water.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    water.setAttribute('uv', new BufferAttribute(new Float32Array(8), 2));
    water.setIndex([0, 1, 2, 0, 2, 3]);
    this.pool = new Mesh(water, surface(POOL, {}, { vertexShader: POOL_VERT, transparent: true, premultipliedAlpha: true, side: DoubleSide }));
    this.pool.renderOrder = 5;
    root.add(this.pool);
    for (const o of [...inside.children, this.pool]) o.traverse((c) => (c.frustumCulled = false));
    this.place = { root, window: this.far, grade: { exposure: 1.25, contrast: 0.45, saturation: 1.0, shadows: [0.97, 1.0, 1.03], highlights: [1.03, 1.0, 0.97], bloom: 0.09, vignette: 0.3, bright: 0.6 } };

    const edge = Array.from({ length: 65 }, (_, i) => -1 + (2 * i) / 64).map((u) => new Vector2(DOOR.wide * full(u), Math.max(DOOR.y + u * DOOR.half, 0)));
    const outline = new Shape([...edge, ...edge.slice(1, -1).reverse().map((e) => new Vector2(-e.x, e.y))]);
    const face = new Mesh(new ShapeGeometry(outline).rotateY(-Math.PI / 2), surface(DOORWAY));
    face.position.set(HOUSE.mid - HOUSE.x - HOUSE.wall - 0.12, HOUSE.base, DOOR.z);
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

  /** Whether an eye there, in the world, is inside the room at that tilt, or in the thickness of its way in. */
  static holds(eye: { x: number; y: number; z: number }, tilt: number): boolean {
    const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
    const x = eye.x - HOUSE.mid;
    const y = eye.y * c + eye.z * s - HOUSE.base;
    const z = -eye.y * s + eye.z * c;
    if (y <= 0 || y >= HOUSE.y || x >= HOUSE.x) return false;
    if (x > -HOUSE.x) return Math.abs(z) < sideAt(y);
    return x > -HOUSE.x - HOUSE.wall && Math.abs(z - DOOR.z) < 1.45 * DOOR.wide * full((y - DOOR.y) / (DOOR.half * 1.135));
  }

  /** Puts the room at the ring's tilt, and the low sun with it: for the look in by the door as well as for the room. */
  turn(tilt: number): void {
    this.room.rotation.x = tilt;
    this.toRoom.makeRotationX(-tilt).premultiply(new Matrix4().makeTranslation(-HOUSE.mid, -HOUSE.base, 0));
    // The low sun stands still in the world, so in here it moves.
    (this.u.uSunRoom!.value as Vector3).copy(this.shared.uSunDir!.value as Vector3).transformDirection(this.toRoom);
    (this.u.uSunHere!.value as Color).copy(SUN).multiplyScalar(this.shared.uSunDraw!.value ? 1 : 0);
  }

  update(state: HouseState): void {
    const { tilt } = state;
    this.turn(tilt);
    this.u.uEarLit!.value = state.ear;

    if (!(Math.abs(tilt - this.seenAt) < REDRAW)) {
      this.seenAt = tilt;
      this.far.stale = true;
      const eye = onRing(LOOKS.from.x, LOOKS.from.y, LOOKS.from.z, tilt);
      this.far.camera.position.set(eye.x, eye.y, eye.z);
      this.far.camera.lookAt(LOOKS.to);
    }

    this.hang(state.time, tilt);

    const { floor, wall, high } = poolAt(tilt);
    const fold = onRing(FOLD.x, FOLD.y, FOLD.z, tilt);
    const y = fold.y + high;
    const [back, front] = [fold.z - wall * Math.sin(-tilt), fold.z + floor * Math.cos(tilt)];
    const level = this.pool.geometry.getAttribute('position') as BufferAttribute;
    [[-HOUSE.x, back], [-HOUSE.x, front], [HOUSE.x, front], [HOUSE.x, back]].forEach(([x, z], i) => level.setXYZ(i, HOUSE.mid + x!, y, z!));
    level.needsUpdate = true;
    this.place.mirror = y;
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
}

/** The slit's pane, bent as the south side is, three metres out through it. */
function slit(material: ShaderMaterial): Mesh {
  const rows = 24;
  const pane = new PlaneGeometry(1, 1, 1, rows);
  const at = pane.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const h = SLIT.from + (HOUSE.y - SLIT.from) * (at.getY(i) + 0.5);
    const out = 1 + HOUSE.wall / ARC.r;
    at.setXYZ(i, SLIT.x + 2 * SLIT.half * at.getX(i), h * out, (sideAt(h) + ARC.past) * out - ARC.past);
  }
  return new Mesh(pane, material);
}
