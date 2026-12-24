import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, InstancedMesh, LinearMipmapLinearFilter, Matrix4, Mesh, type Object3D, PlaneGeometry, Points, ShaderMaterial, SphereGeometry, type Texture, TextureLoader, TorusGeometry, Vector3, Vector4,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Shared } from '../../render/matter';
import type { Place } from '../../render/pipeline';
import { BOTTOM, HALLS, hungLines, ROOTS } from './dive';
import { MULLIONS, RING } from './ring';
import { CAST } from './stone';

/**
 * The deep, as it is drawn: the wall of the pit under the harbour, and the people's dead hanging before it. Dark, blue
 * and green, and never black: the water itself holds light, less of it further down. The wall is one hollow repeated along
 * the harbour, its light traced (assets/blender/places/deep.py) and its stone one casting from end to end (stone.ts). Every line moves with the water on its own, slowly, and
 * gives way to the Voyager.
 */

const BASE = `${import.meta.env.BASE_URL}places/`;
/** The wall runs on to where the ring's own rim comes down through the water. */
const COPIES = 19;
const BEFORE = 6;

/** The water: what of a thing's light comes through it, and the light it holds itself, by where one looks and how deep. */
const WATER = /* glsl */ `
uniform float uTime;
uniform sampler2D uNoise2;
uniform float uPxPerRad;
uniform vec4 uVoy;        // where the Voyager is; how much of its light there is
uniform vec4 uCall;       // where a signal began, and how far it has gone
float noise2(vec2 p) { return texture(uNoise2, p * 0.125).r; }
float to4(float x) { x = clamp(x, 0.0, 1.0); x *= x; return x * x; }
float deepens(float y) { return 0.42 + 0.58 * exp(min(y, 0.0) / 240.0); }
vec3 waterLight(vec3 d, float y) {
  float t = d.y * 0.5 + 0.5;
  vec3 c = mix(vec3(0.0042, 0.024, 0.026), vec3(0.0050, 0.033, 0.036), smoothstep(0.0, 0.45, t));
  c = mix(c, vec3(0.009, 0.060, 0.062), smoothstep(0.45, 0.64, t));
  c = mix(c, vec3(0.055, 0.270, 0.250), smoothstep(0.62, 1.05, t));
  // The pit lies open to the south, and the light with it.
  return c * (1.0 + 0.35 * smoothstep(-0.4, 0.9, d.z)) * deepens(y);
}
vec3 through(vec3 col, vec3 p, float clear) {
  vec3 d = p - cameraPosition;
  float t = length(d);
  float T = exp(-t / (520.0 * clear));
  return mix(waterLight(d / max(t, 1e-3), mix(cameraPosition.y, p.y, 0.5)), col, T);
}
/** Light that has come down to p on a face turned to n, over pi. */
vec3 daylight(vec3 p, vec3 n) {
  float k = exp(min(p.y, 0.0) / 300.0);
  vec3 e = vec3(0.10, 0.46, 0.39) * (0.35 + 0.65 * max(n.y, 0.0)) * (0.2 + 0.8 * k);
  e += vec3(0.20, 0.80, 0.68) * max(dot(n, normalize(vec3(0.1, 0.62, 0.72))), 0.0) * k;
  vec3 v = uVoy.xyz - p;
  float r2 = dot(v, v);
  return e + vec3(1.0, 0.62, 0.34) * uVoy.w * max(dot(n, v) / sqrt(r2 + 0.01) * 0.8 + 0.2, 0.0) / (r2 + 3.0);
}
`;

/** Where a point of a hung line is now: the water moves each line its own way, more the further down, and the Voyager parts them. */
const HANGS = /* glsl */ `
vec3 hangs(vec2 line, float depth, float seed) {
  float a = 0.35 + 0.0085 * depth;
  float s = seed * 61.7;
  vec3 p = vec3(line.x, -depth, line.y);
  p.x += a * (0.7 * sin(uTime * 0.13 + s + depth * 0.011) + 0.3 * sin(uTime * 0.29 + s * 1.7 - depth * 0.023));
  p.z += a * (0.6 * sin(uTime * 0.11 + s * 2.3 + depth * 0.009) + 0.25 * sin(uTime * 0.23 + s * 0.7 + depth * 0.019));
  vec3 off = p - uVoy.xyz;
  float near = exp(-dot(off, off) * 0.035);
  vec2 way = off.xz / max(length(off.xz), 0.3);
  p.xz += way * near * 1.9;
  return p;
}
`;

const VERT = /* glsl */ `
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
varying float vWhich;
void main() {
  mat4 m = modelMatrix;
  vWhich = 0.0;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
  vWhich = float(gl_InstanceID);
#endif
  vec4 w = m * vec4(position, 1.0);
  vP = w.xyz;
  vN = normalize(mat3(m) * normal);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const WALL_VERT = VERT.replace('varying vec3 vP;', 'attribute vec4 aKind;\nvarying float vKind;\nvarying vec3 vP;').replace('vWhich = 0.0;', 'vWhich = 0.0;\n  vKind = aKind.r;');
const WALL = /* glsl */ `
${WATER}
${CAST}
uniform sampler2D uMap;
uniform float uRange;
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
varying float vWhich;
varying float vKind;
/** Crusts that live on the stone where light still comes: they spread as they find room, no two alike, line by line outward. x how much there is, y how high it stands. */
vec2 crust(vec2 q, float f, float much, float px) {
  vec2 w = q * f + (vec2(noise2(q * f * 0.8 + 2.0), noise2(q.yx * f * 0.8 + 7.0)) - 0.5) * 1.9;
  float over = noise2(w) * 0.66 + noise2(w * 2.7 + 3.0) * 0.24 + noise2(q * f * 9.0) * 0.10 * sees(9.0 * f, px) - (0.80 - 0.26 * much);
  float on = smoothstep(0.0, 0.085 + 0.6 * px * f, over + 0.05 * (noise2(q * f * 23.0) - 0.5));
  float lines = cos(over * 190.0) * sees(14.0 * f, px);
  return vec2(on, on * (0.42 + 0.3 * smoothstep(0.12, 0.0, over) + 0.16 * lines));
}
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 a = abs(n);
  bool level = a.y > a.x && a.y > a.z;
  // Metres along the harbour's own wall, so that the casting runs on from hollow to hollow and no two are alike.
  vec2 q = level ? vP.xz + (n.y > 0.0 ? 0.0 : 53.0) : a.x > a.z ? vec2(vP.z + sign(n.x) * 71.0 + floor((vP.x - 439.0) / 62.0) * 17.3, vP.y) : vP.xy;
  float d = distance(vP, cameraPosition);
  vec3 v = (cameraPosition - vP) / d;
  float px = d / uPxPerRad / clamp(dot(n, v), 0.25, 1.0);
  bool iron = vKind < 0.2;
  float k = floor(vKind * 3.0 + 0.5);
  Cast s = castOf(q, px, level || iron ? 0.0 : k > 2.5 ? 4.6 : 3.1, k * 1.7 + (level ? 9.0 : a.x > a.z ? 5.0 : 0.0));
  vec3 albedo = iron ? vec3(0.070, 0.062, 0.050) : k > 2.5 ? vec3(0.235, 0.228, 0.200) : k > 1.5 ? vec3(0.200, 0.198, 0.176) : vec3(0.150, 0.150, 0.132);
  albedo *= s.tone;
  // What has run down it, and the brown film that lies on all of it, thicker toward the light.
  float film = noise2(q * vec2(0.031, 0.012) + 5.0) * 0.6 + noise2(q * vec2(0.11, 0.05) + 1.0) * 0.4;
  albedo *= mix(vec3(1.0), vec3(0.50, 0.56, 0.44), smoothstep(0.35, 0.75, film) * 0.55 + s.stain * 0.5);
  float lives = exp(vP.y / 95.0) * smoothstep(0.34, 0.62, noise2(q * 0.09 + 11.0)) * (iron ? 0.4 : 1.0);
  float high = s.high;
  if (lives > 0.02 && px < 0.25) {
    vec2 big = crust(q, 0.37, lives, px), small = crust(q + 31.0, 1.55, lives * 0.9, px);
    float on = max(big.x, small.x);
    vec3 of = mix(vec3(0.33, 0.265, 0.19), vec3(0.24, 0.27, 0.245), smoothstep(0.35, 0.65, noise2(q * 0.4 + 3.0)));
    albedo = mix(albedo, of * (0.72 + 0.45 * max(big.y, small.y)), on * 0.7);
    high = mix(high, 0.4 + 0.9 * max(big.y, small.y), on);
  }
  vec3 b = roughened(n, vP, high, 0.045);
  vec3 sky = vec3(0.10, 0.62, 0.72);
  vec3 t = texture(uMap, vUv).rgb;
  // What the trace found in the shade stays there: the eye is let see further into the dark than the light would carry.
  vec3 e = t * t * uRange * 0.18 * (0.72 + 0.28 * exp(vP.y / 170.0));
  float shade = dot(e, vec3(0.2, 0.7, 0.1));
  e = mix(vec3(shade) * vec3(0.72, 1.06, 0.95), e, 0.55) * (mix(0.75, 0.34, exp(vP.y / 260.0)) + 0.80 * smoothstep(0.0, 0.10, shade));
  vec3 col = albedo / 0.18 * e * max(1.0 + 1.3 * dot(b - n, sky), 0.0);
  col += albedo * vec3(0.050, 0.105, 0.095) * deepens(vP.y) * (0.6 + 0.4 * b.y);
  // The sea's own ripples, thrown on whatever is near under it.
  vec2 c = q * 0.24;
  float web = 1.0 - abs(noise2(c + uTime * 0.12) + noise2(c * 1.37 - uTime * 0.10 + 3.3) - 1.0) * 2.2;
  col += albedo * vec3(0.5, 1.5, 1.25) * pow(max(web, 0.0), 5.0) * exp(vP.y / 13.0) * (0.35 + 0.65 * max(b.y, 0.0)) * (vP.z < 12.0 && vP.y < -9.5 ? 0.45 : 0.9);
  // A hall is lit from its two mouths, the one over the pit the brighter, and close about it by whoever goes through it.
  float hall = smoothstep(14.0, 8.0, vP.z) * smoothstep(-9.0, -10.0, vP.y) * smoothstep(-200.0, -160.0, vP.z);
  float mouths = 0.62 + 1.1 * exp((vP.z - 12.0) / 34.0) + 1.5 * exp(-max(vP.z + 170.0, 0.0) / 30.0);
  col += albedo * vec3(0.10, 0.27, 0.235) * hall * mouths * (0.75 + 0.35 * b.y);
  vec3 to = uVoy.xyz - vP;
  float r2 = dot(to, to);
  float faces = max(dot(b, normalize(to)), 0.0);
  col += albedo * vec3(1.0, 0.62, 0.34) * uVoy.w * (faces / (r2 + 6.0) + hall * 1.6 * faces / (r2 + 90.0));
  gl_FragColor = vec4(through(col, vP, 1.0), 1.0);
}
`;

/** Light out of the pit comes through every hall and spills from its mouth into the bay: what one goes to. */
const SPILL = /* glsl */ `
float spill(vec3 p) {
  float x = mod(p.x - ${(ROOTS[0]! + 31).toFixed(1)} + 31.0, 62.0) - 31.0;
  float out_ = max(-175.0 - p.z, 0.0);
  float wide = 19.0 + 0.32 * out_;
  return smoothstep(wide, wide * 0.55, abs(x)) * exp(-out_ / 34.0) * step(${ROOTS[0]!.toFixed(1)}, p.x) * step(p.x, ${ROOTS[HALLS]!.toFixed(1)});
}
`;

/** The bay's own bed, north of the quay: silt over stone, the sea's ripples on it, and paved ways to the halls. */
const BED = /* glsl */ `
${WATER}
${CAST}
${SPILL}
varying vec3 vP;
varying vec3 vN;
void main() {
  float d = distance(vP, cameraPosition);
  vec3 v = (cameraPosition - vP) / d;
  float px = d / uPxPerRad / clamp(v.y, 0.12, 1.0);
  vec2 q = vP.xz;
  // Silt lies in long low waves across the way the current goes.
  float bend = noise2(q * 0.05) * 3.0;
  float wave = sin(q.y * 1.9 + bend * 2.0 + noise2(q * 0.4) * 2.4) * sees(1.2, px);
  float grain = grainOf(q, px);
  float high = 0.5 * wave + grain;
  vec3 b = roughened(vec3(0.0, 1.0, 0.0), vP, high, 0.10);
  vec3 albedo = vec3(0.125, 0.122, 0.100) * (1.0 + 0.7 * (noise2(q * 0.03) - 0.5) + 0.9 * grain + 0.10 * wave);
  vec3 col = albedo * vec3(0.23, 0.66, 0.62) * 0.40 * max(1.0 + 1.6 * dot(b - vec3(0.0, 1.0, 0.0), vec3(0.4, 0.5, 0.76)), 0.0);
  vec2 c = q * 0.24;
  float web = 1.0 - abs(noise2(c + uTime * 0.12) + noise2(c * 1.37 - uTime * 0.10 + 3.3) - 1.0) * 2.2;
  col += albedo * vec3(0.5, 1.5, 1.25) * pow(max(web, 0.0), 3.0) * 0.055 * sees(0.5, px);
  col += albedo * vec3(0.55, 1.7, 1.5) * spill(vP);
  vec3 to = uVoy.xyz - vP;
  col += albedo * vec3(1.0, 0.62, 0.34) * uVoy.w * max(dot(b, normalize(to)), 0.0) * 1.6 / (dot(to, to) + 8.0);
  gl_FragColor = vec4(through(col, vP, 1.0), 1.0);
}
`;

/** The same light in the water before each mouth. */
const MOUTH = /* glsl */ `
${WATER}
varying vec3 vP;
varying vec2 vUv;
void main() {
  vec2 a = abs(vUv - 0.5) * vec2(110.0, 60.0);
  vec2 off = max(a - vec2(19.0, 7.0), 0.0);
  float soft = exp(-dot(off, off) / 90.0) * smoothstep(55.0, 40.0, a.x) * smoothstep(30.0, 20.0, a.y);
  float d = distance(vP, cameraPosition);
  float inside = mix(0.35, 1.0, smoothstep(0.0, 5.0, off.x + off.y));
  soft *= inside * smoothstep(8.0, 60.0, d) * exp(-d / 420.0);
  gl_FragColor = vec4(vec3(0.034, 0.155, 0.145) * soft, 1.0);
}
`;

/** What is far off in the pit, or stands in it alone: the other wall, the floor, the ring's lower half. */
const FAR = /* glsl */ `
${WATER}
uniform vec3 uAlbedo;
uniform float uClear;
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
varying float vWhich;
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 a = abs(n);
  vec2 q = a.x > a.y && a.x > a.z ? vP.zy : a.y > a.z ? vP.xz : vP.xy;
  float d = distance(vP, cameraPosition);
  float near = 1.0 - smoothstep(60.0, 260.0, d);
  float grain = 0.5 + (noise2(q * vec2(0.05, 0.018)) * 0.6 + noise2(q * 0.23) * 0.4);
  grain *= 1.0 + near * ((noise2(q * vec2(0.9, 0.17)) - 0.5) * 0.7 + (noise2(q.yx * 1.7) - 0.5) * 0.3 + (noise2(q * 7.0) - 0.5) * 0.35 * (1.0 - smoothstep(20.0, 60.0, d)));
  // Its joints, where one casting met the next.
  vec2 pour = vec2(q.x, q.y + 1.5 * (noise2(vec2(q.x * 0.02, 1.0)) - 0.5)) / vec2(47.0, 11.0);
  vec2 f = (0.5 - abs(fract(pour) - 0.5)) * vec2(47.0, 11.0);
  float w = 0.09 + 1.2 * d / uPxPerRad;
  grain *= 1.0 - 0.5 * (1.0 - smoothstep(w * 0.5, w, min(f.x, f.y))) * min(1.0, 0.25 / w);
  vec3 e = daylight(vP, n);
  // A face that looks down has only what the water gives it back.
  vec3 col = uAlbedo * grain * (e * (0.35 + 0.65 * smoothstep(-0.5, 0.75, n.y)) * 1.15 + vec3(0.018, 0.080, 0.070) * (abs(n.x) * 0.9 + 0.2));
  col = mix(vec3(dot(col, vec3(0.2, 0.7, 0.1))) * vec3(0.72, 1.04, 0.96), col, 0.5) * 0.85;
  vec3 v = uVoy.xyz - vP;
  col += uAlbedo * vec3(1.0, 0.62, 0.34) * uVoy.w * max(dot(n, normalize(v)), 0.0) / (dot(v, v) + 6.0);
  gl_FragColor = vec4(through(col, vP, uClear), 1.0);
}
`;

/** The sea from under it: a bright window overhead, and past that a dark mirror that ripples cross. */
const SEA = /* glsl */ `
${WATER}
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
varying float vWhich;
void main() {
  vec3 d = vP - cameraPosition;
  float t = length(d);
  d /= t;
  float px = t / uPxPerRad / max(abs(d.y), 0.05);
  vec2 g = vec2(0.0);
  float a = 0.0;
  for (int i = 0; i < 4; i++) {
    float k = 0.05 * pow(2.6, float(i));
    float keep = 1.0 - smoothstep(0.15, 0.7, px * k);
    vec2 q = vP.xz * k + vec2(uTime * 0.05, uTime * 0.034) * (1.0 + float(i)) + float(i) * 5.1;
    float h = noise2(q);
    g += vec2(noise2(q + vec2(0.35, 0.0)) - h, noise2(q + vec2(0.0, 0.35)) - h) * keep * (1.25 - 0.18 * float(i));
    a += (1.0 - keep) * 0.05;
  }
  vec3 n = normalize(vec3(g.x * 0.85, -1.0, g.y * 0.85));
  float c = abs(dot(n, d));
  float win = smoothstep(0.36 - a, 0.95 + a, c);
  vec3 col = mix(vec3(0.010, 0.080, 0.084), vec3(0.27, 0.66, 0.60), win * win) * 0.7;
  // Less comes in over the shallows and under the quay than over the open pit.
  col *= 0.4 + 0.6 * smoothstep(-20.0, 80.0, vP.z);
  gl_FragColor = vec4(mix(waterLight(d, cameraPosition.y * 0.5), col, exp(-t / 560.0)), 1.0);
}
`;

const BACKDROP = /* glsl */ `
${WATER}
varying vec3 vP;
void main() { gl_FragColor = vec4(waterLight(normalize(vP - cameraPosition), cameraPosition.y), 1.0); }
`;

/** Light that comes down in blades between the ring's bare mullions, the way the ring leans. */
const BLADE = /* glsl */ `
${WATER}
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
varying float vWhich;
void main() {
  float u = vUv.x;
  float soft = pow(max(4.0 * u * (1.0 - u), 0.0), 1.7) * pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.8) * smoothstep(0.0, 0.03, vUv.y);
  float grain = 0.25 + 1.1 * noise2(vec2(u * 7.0 + uTime * 0.05, vWhich * 7.3 + uTime * 0.02)) * noise2(vec2(u * 19.0 - uTime * 0.03, vWhich * 3.1));
  float d = distance(vP, cameraPosition);
  float open = smoothstep(6.0, 70.0, d) * exp(-d / 420.0);
  // Seen edge on, a blade is nothing.
  float facing = abs(dot(normalize(vN), normalize(vP - cameraPosition)));
  gl_FragColor = vec4(vec3(0.16, 0.62, 0.52) * 0.19 * soft * grain * open * smoothstep(0.02, 0.35, facing), 1.0);
}
`;

const SHELL_VERT = /* glsl */ `
${WATER}
${HANGS}
attribute vec4 aHung;    // the line, east and south; how deep; the line's seed
attribute vec4 aLook;    // turn, size, how lit, seed
attribute float aPart;   // 0 shell, 1 stilt, 2 the lamp's glass, 3 its ring
varying vec3 vP;
varying vec3 vN;
varying vec3 vObj;
varying vec4 vLook;
varying float vPart;
varying float vCall;
void main() {
  vec3 at = hangs(aHung.xy, aHung.z, aHung.w);
  vec3 over = hangs(aHung.xy, max(aHung.z - 8.0, 0.0), aHung.w);
  // It hangs as its line does, and turns a little on it.
  float turn = aLook.x + 0.22 * sin(uTime * 0.17 + aLook.w * 40.0);
  vec3 up = normalize(over - at);
  vec3 side = normalize(vec3(cos(turn), 0.0, sin(turn)));
  vec3 front = normalize(cross(side, up));
  side = cross(up, front);
  mat3 m = mat3(side, up, front);
  vec3 p = position * aLook.y;
  vP = at + m * p;
  vN = m * normal;
  vObj = position;
  vLook = aLook;
  vPart = aPart;
  float call = distance(at, uCall.xyz) - uCall.w;
  vCall = uCall.w > 0.0 ? exp(-call * call / 220.0) * exp(-uCall.w / 260.0) : 0.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}
`;

const SHELL_FRAG = /* glsl */ `
${WATER}
varying vec3 vP;
varying vec3 vN;
varying vec3 vObj;
varying vec4 vLook;
varying float vPart;
varying float vCall;
float hash(float n) { return fract(sin(n * 78.233) * 43758.5453); }
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vP);
  float seed = vLook.w, lit = vLook.z * (1.0 + 1.6 * vCall);
  vec3 col;
  float gloss = 0.35;
  if (vPart > 1.5 && vPart < 2.5) {
    // A lamp still burning, or a dark glass.
    col = vLook.z > 0.0 ? vec3(1.0, 0.50, 0.17) * (2.5 + 9.0 * pow(max(dot(n, v), 0.0), 1.5)) * lit : vec3(0.03, 0.05, 0.045) * daylight(vP, n) + to4(1.0 - dot(n, v)) * vec3(0.04, 0.17, 0.14);
    gl_FragColor = vec4(through(col, vP, 1.6), 1.0);
    return;
  }
  vec3 albedo = vec3(0.10, 0.085, 0.065);
  if (vPart < 0.5) {
    // Banded across like agate or wet driftwood, each one its own, and furred over with what settles, the deeper the more.
    float th = atan(vObj.z, vObj.x);
    float warp = noise2(vec2(vObj.y * 0.55, abs(th) * 0.8) + seed * 13.0);
    float g = vObj.y * 2.4 + sin(th + seed * 6.0) * 0.5 + warp * 2.6;
    float px = fwidth(g);
    float band = fract(g);
    float line = mix(1.0, smoothstep(0.0, 0.08, band) * smoothstep(1.0, 0.9, band), 1.0 - smoothstep(0.2, 0.7, px));
    float layer = mix(0.5, hash(floor(g) + seed * 91.0), 1.0 - smoothstep(0.3, 1.2, px));
    vec3 base = mix(vec3(0.15, 0.10, 0.065), vec3(0.17, 0.168, 0.16), hash(seed * 7.0));
    albedo = mix(base * 0.5, mix(base, vec3(0.50, 0.42, 0.32), 0.7), layer) * (0.6 + 0.4 * line);
    float hair = noise2(vec2(g * 11.0, th * 0.7 + seed * 9.0));
    albedo *= mix(1.0, 0.6 + 0.8 * hair, 1.0 - smoothstep(0.03, 0.12, px));
    float silt = smoothstep(0.1, 0.8, n.y + (noise2(vec2(th * 2.0, vObj.y * 1.7) + seed * 5.0) - 0.5) * 0.9) * smoothstep(40.0, 330.0, -vP.y);
    albedo = mix(albedo, vec3(0.20, 0.23, 0.19), 0.75 * silt);
    gloss *= 1.0 - silt;
  }
  col = albedo * daylight(vP, n) * 1.25;
  // Its own lamp lights its lower end, from under it.
  vec3 to = vec3(0.0, -2.42, 0.0) - vObj;
  float r2 = dot(to, to);
  float up = clamp(0.25 - 0.9 * n.y, 0.0, 1.0);
  col += albedo * vec3(1.0, 0.50, 0.18) * lit * 2.2 * up / (r2 + 0.06);
  vec3 h = normalize(v + normalize(vec3(0.1, 0.62, 0.72)));
  col += vec3(0.12, 0.55, 0.46) * gloss * (0.55 * pow(max(dot(n, h), 0.0), 26.0) + 0.5 * to4(1.0 - dot(n, v))) * deepens(vP.y);
  gl_FragColor = vec4(through(col, vP, 1.0), 1.0);
}
`;

/** The lines: never thinner than a pixel, but then as faint as they are thin. */
const ROPE_VERT = /* glsl */ `
${WATER}
${HANGS}
attribute vec4 aLine;    // east, south, how deep it ends, seed
varying vec3 vP;
varying float vThin;
varying float vAcross;
void main() {
  float depth = mix(8.0, aLine.z, position.y);
  vec3 p = hangs(aLine.xy, depth, aLine.w);
  vec3 to = cameraPosition - p;
  float d = length(to);
  float w = max(0.05, 0.62 * d / uPxPerRad);
  vThin = 0.05 / w;
  vAcross = position.x;
  p += normalize(cross(to, vec3(0.0, 1.0, 0.0))) * position.x * w;
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const ROPE_FRAG = /* glsl */ `
${WATER}
varying vec3 vP;
varying float vThin;
varying float vAcross;
void main() {
  vec3 side = normalize(cross(cameraPosition - vP, vec3(0.0, 1.0, 0.0)));
  vec3 n = normalize(side * vAcross + normalize(cameraPosition - vP) * sqrt(max(1.0 - vAcross * vAcross, 0.0)));
  vec3 col = vec3(0.09, 0.085, 0.07) * daylight(vP, n);
  gl_FragColor = vec4(through(col, vP, 1.0), min(vThin, 1.0));
}
`;

/** A lamp from any distance: a spark, and the little water round it that it lights. */
const GLOW_VERT = /* glsl */ `
${WATER}
${HANGS}
attribute vec4 aHung;
attribute vec4 aLook;
varying float vLit;
varying float vCore;
varying float vSoft;
void main() {
  vec3 at = hangs(aHung.xy, aHung.z, aHung.w);
  vec3 p = at + normalize(hangs(aHung.xy, max(aHung.z - 8.0, 0.0), aHung.w) - at) * (-2.42 * aLook.y);
  vec4 v = viewMatrix * vec4(p, 1.0);
  float d = max(-v.z, 0.1);
  float call = distance(at, uCall.xyz) - uCall.w;
  float heard = uCall.w > 0.0 ? exp(-call * call / 220.0) * exp(-uCall.w / 260.0) : 0.0;
  // No flame burns quite evenly.
  float burns = 0.86 + 0.14 * sin(uTime * (0.7 + aLook.w) + aLook.w * 90.0);
  float r = 1.45 + 0.5 * aLook.w;
  float px = max(uPxPerRad * r / d, 1.5);
  vCore = 0.13 / r;
  vSoft = 1.0 / px;
  float small = pow(min(uPxPerRad * 0.17 / d, 1.0), 1.15);
  vLit = aLook.z * burns * (1.0 + 1.6 * heard) * exp(-d / 330.0) * mix(small, 1.0, 0.09);
  gl_PointSize = 2.0 * px;
  gl_Position = projectionMatrix * v;
}
`;
const GLOW_FRAG = /* glsl */ `
varying float vLit;
varying float vCore;
varying float vSoft;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  float edge = max(1.0 - r, 0.0);
  float core = 1.0 - smoothstep(vCore * 0.5, max(vCore, vSoft) + vSoft * 1.2, r);
  gl_FragColor = vec4(vec3(1.0, 0.49, 0.18) * vLit * (core * 9.0 + edge * edge * edge * 0.5 + 0.07 * edge), 1.0);
}
`;

/** What drifts in all water, close to the eye; and the air the Voyager takes down with it. */
const MOTE_VERT = /* glsl */ `
${WATER}
varying float vA;
void main() {
  vec3 box = vec3(70.0, 50.0, 70.0);
  vec3 p = position * box + vec3(uTime * 0.25, -uTime * 0.35, uTime * 0.12);
  p = mod(p - cameraPosition + box * 0.5, box) - box * 0.5 + cameraPosition;
  vec4 v = viewMatrix * vec4(p, 1.0);
  float d = max(-v.z, 0.1);
  float px = uPxPerRad * (0.018 + 0.02 * fract(position.x * 91.0)) / d;
  vA = min(px * px, 1.0) * smoothstep(1.0, 4.0, d) * (1.0 - smoothstep(18.0, 33.0, d)) * step(p.y, -0.3) * deepens(p.y);
  gl_PointSize = 2.0 * max(px, 0.9);
  gl_Position = projectionMatrix * v;
}
`;
const BUBBLE_VERT = /* glsl */ `
${WATER}
attribute vec2 aAge;   // seconds since it was let go, size
varying float vA;
void main() {
  vec4 v = viewMatrix * vec4(position, 1.0);
  float d = max(-v.z, 0.1);
  float px = uPxPerRad * aAge.y / d;
  vA = aAge.x < 0.0 || position.y > -0.05 ? 0.0 : min(px, 1.0) * (1.0 - smoothstep(1.0, 3.2, aAge.x)) * smoothstep(0.4, 2.0, d) * 2.4;
  gl_PointSize = vA > 0.0 ? clamp(2.0 * px, 1.8, 26.0) : 0.0;
  gl_Position = projectionMatrix * v;
}
`;
const SPECK_FRAG = /* glsl */ `
uniform float uRim;
varying float vA;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  float a = mix(max(1.0 - r, 0.0), 0.6 * smoothstep(0.62, 0.9, r) * (1.0 - smoothstep(0.88, 1.0, r)) + 0.10 * step(r, 0.9), uRim);
  gl_FragColor = vec4(vec3(0.22, 0.62, 0.53) * vA * a, 1.0);
}
`;

// ---------- shapes ----------

/** The people's own shell (their model's numbers): how full it is at u, -1 to 1 along it, half as long as `half`. */
const BODY = { half: 2.1, wide: 0.62, deep: 0.36 } as const;
const full = (u: number) => Math.max(1 - Math.abs(u) ** 2.3, 0) ** 0.62 * (1 - 0.12 * u);

function part(geo: BufferGeometry, which: number): BufferGeometry {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  flat.deleteAttribute('uv');
  flat.setAttribute('aPart', new BufferAttribute(new Float32Array(flat.getAttribute('position').count).fill(which), 1));
  return flat;
}

/** A shell hung by its three stilts, drawn up and tied to the line, with its lamp under its lower end. */
function hungShell(n: number, k: number, whole: boolean): BufferGeometry {
  const body = new BufferGeometry();
  const at: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = -Math.cos((Math.PI * i) / n);
    const f = Math.max(full(u), 0.012);
    for (let j = 0; j <= k; j++) {
      const q = (2 * Math.PI * j) / k;
      const y = Math.sin(q);
      at.push(BODY.wide * f * Math.cos(q), -u * BODY.half, BODY.deep * f * y * (y > 0 ? 1 : 0.8));
      if (i < n && j < k) index.push(i * (k + 1) + j, (i + 1) * (k + 1) + j, i * (k + 1) + j + 1, i * (k + 1) + j + 1, (i + 1) * (k + 1) + j, (i + 1) * (k + 1) + j + 1);
    }
  }
  body.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  body.setIndex(index);
  body.computeVertexNormals();
  const pos = body.getAttribute('position');
  const nrm = body.getAttribute('normal');
  // Every normal out, and one seam.
  for (let i = 0; i <= n; i++) {
    const [a, b] = [i * (k + 1), i * (k + 1) + k];
    const m = new Vector3(nrm.getX(a) + nrm.getX(b), nrm.getY(a) + nrm.getY(b), nrm.getZ(a) + nrm.getZ(b)).normalize();
    for (const j of [a, b]) nrm.setXYZ(j, m.x, m.y, m.z);
  }
  let out = 0;
  for (let i = 0; i < pos.count; i++) out += nrm.getX(i) * pos.getX(i) + nrm.getZ(i) * pos.getZ(i);
  if (out < 0) {
    for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, -nrm.getX(i), -nrm.getY(i), -nrm.getZ(i));
    body.setIndex(index.map((_, i) => index[i - (i % 3) + (2 - (i % 3))]!));
  }
  const parts = [part(body, 0)];
  if (whole) {
    for (const q of [0.5, 2.6, 4.7]) {
      const pts = [[0.4, 0.4], [0.55, 1.5], [0.08, 4.3]].map(([r, y]) => new Vector3(r! * Math.cos(q), y, r! * 0.66 * Math.sin(q)));
      for (let i = 0; i < 2; i++) {
        const [a, b] = [pts[i]!, pts[i + 1]!];
        const d = new Vector3().subVectors(b, a);
        const leg = new CylinderGeometry(i ? 0.022 : 0.05, 0.05, d.length(), n > 20 ? 8 : 4, 1, true);
        leg.applyMatrix4(new Matrix4().makeRotationFromQuaternion(new Mesh().quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize())).setPosition(a.clone().add(b).multiplyScalar(0.5)));
        parts.push(part(leg, 1));
      }
    }
    parts.push(part(new SphereGeometry(0.125, n > 20 ? 16 : 8, n > 20 ? 12 : 6).translate(0, -2.42, 0), 2));
    parts.push(part(new TorusGeometry(0.125, 0.03, 8, n > 20 ? 20 : 8).rotateX(Math.PI / 2).translate(0, -2.36, 0), 3));
    parts.push(part(new CylinderGeometry(0.02, 0.05, 0.3, 6, 1, true).translate(0, -2.2, 0), 3));
  }
  return mergeGeometries(parts);
}

const box = (sx: number, sy: number, sz: number, x: number, y: number, z: number, m?: Matrix4) => {
  const g = new BoxGeometry(sx, sy, sz).translate(x, y, z);
  return m ? g.applyMatrix4(m) : g;
};

/** The other wall of the pit, 870 m off, with great ribs of its own, and the floor with the makers' grid. */
function otherSide(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  parts.push(box(6400, 1100, 20, 1200, -550, 905));
  for (let i = 0; i < 26; i++) {
    const x = -1300 + i * 190;
    const levels: [number, number][] = [[0, 1], [-250, 0.72], [-560, 0.6], [-900, 0.9], [-1100, 1.5]];
    for (let k = 0; k < 4; k++) {
      const [[y0, f0], [y1, f1]] = [levels[k]!, levels[k + 1]!];
      const g = new BoxGeometry(1, y0 - y1, 1).translate(x, (y0 + y1) / 2, 0);
      const p = g.getAttribute('position');
      for (let v = 0; v < p.count; v++) {
        const f = p.getY(v) > (y0 + y1) / 2 ? f0 : f1;
        p.setX(v, x + Math.sign(p.getX(v) - x) * 34 * f);
        p.setZ(v, p.getZ(v) > 0 ? 905 : 868 - 70 * f);
      }
      g.computeVertexNormals();
      parts.push(g);
    }
  }
  parts.push(box(6400, 4, 1000, 1200, BOTTOM - 2, 440));
  for (let x = -1300; x < 3700; x += 140) parts.push(box(9, 7, 900, x, BOTTOM + 3, 450));
  for (let z = 140; z < 900; z += 140) parts.push(box(6400, 7, 9, 1200, BOTTOM + 3, z));
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

/** The ring's lower rim, its joints and its mullions, in its own frame: what of it hangs in the pit. */
function lowerRing(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const [r0, r1, half] = [RING.inner, RING.outer, RING.width / 2];
  const n = 56;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (Math.PI * (i + 0.5)) / n;
    const m = new Matrix4().makeTranslation(0, RING.centreY, 0).multiply(new Matrix4().makeRotationZ(a));
    const long = (Math.PI / n) * r1 + 0.5;
    parts.push(box(r1 - r0, long, 2 * half, (r0 + r1) / 2, 0, 0, m), box(r1 - r0 + 5, 3, 2 * half + 5, (r0 + r1) / 2, 0, 0, m), box(5, long, 14, r0 - 2, 0, 0, m));
  }
  for (const x of MULLIONS) {
    const h = Math.sqrt(r0 * r0 - x * x);
    const y0 = RING.centreY - h;
    if (y0 < 60) parts.push(box(x === 0 ? 14 : 6, 60 - y0, 8, x, (60 + y0) / 2, 0));
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

const LODS = [{ to: 26, n: 40, k: 26 }, { to: 105, n: 14, k: 10 }, { to: Infinity, n: 6, k: 6 }] as const;
const BUBBLES = 220;

export interface DeepState {
  time: number;
  /** Degrees: 50 as the ring was found. */
  lean: number;
  eye: { x: number; y: number; z: number };
  voyager: { x: number; y: number; z: number; speed: number };
  /** Seconds since it went under. */
  since: number;
  /** The last signal sent into the water: where, and how far it has gone. */
  call?: { x: number; y: number; z: number; radius: number } | undefined;
}

export class Deep {
  readonly place: Place;
  private readonly u;
  private readonly ring: Mesh;
  private readonly back: Mesh;
  private readonly shells: { mesh: Mesh; hung: InstancedBufferAttribute; look: InstancedBufferAttribute }[] = [];
  private readonly hung: Float32Array;
  private readonly look: Float32Array;
  private readonly sorted = new Vector3(1e9, 0, 0);
  private readonly bubbles: { at: BufferAttribute; age: BufferAttribute; next: number; owed: number };
  private time = NaN;

  private constructor(shared: Shared, scene: Object3D, map: Texture, range: number) {
    this.u = { uTime: shared.uTime!, uNoise2: shared.uNoise2!, uPxPerRad: shared.uPxPerRad!, uVoy: { value: new Vector4(0, 0, 0, 0) }, uCall: { value: new Vector4(0, 0, 0, 0) } };
    const matter = (vertexShader: string, fragmentShader: string, more: Record<string, { value: unknown }> = {}, o: object = {}) => new ShaderMaterial({ uniforms: { ...this.u, ...more }, vertexShader, fragmentShader, ...o });
    const root = new Group();
    const add = <T extends Object3D>(o: T, order = 0): T => {
      o.frustumCulled = false;
      o.renderOrder = order;
      root.add(o);
      return o;
    };

    this.back = add(new Mesh(new SphereGeometry(4000, 24, 16), matter(VERT, BACKDROP, {}, { side: BackSide, depthWrite: false })), -10);
    // The wall, hollow after hollow. The last ones either way have no lines before them.
    const wall = scene.getObjectByName('wall')!;
    const mesh = wall instanceof Mesh ? wall : (wall.children.find((c) => c instanceof Mesh) as Mesh);
    mesh.updateWorldMatrix(true, false);
    mesh.geometry.setAttribute('aKind', mesh.geometry.getAttribute('color'));
    const walls = add(new InstancedMesh(mesh.geometry as BufferGeometry, matter(WALL_VERT, WALL, { uMap: { value: map }, uRange: { value: range } }, { side: DoubleSide }), COPIES));
    for (let i = 0; i < COPIES; i++) walls.setMatrixAt(i, new Matrix4().makeTranslation(ROOTS[0]! + (i - BEFORE) * 62, 0, 0).multiply(mesh.matrixWorld));
    add(new Mesh(otherSide(), matter(VERT, FAR, { uAlbedo: { value: new Color(0.42, 0.42, 0.37) }, uClear: { value: 1.9 } })));
    this.ring = add(new Mesh(lowerRing(), matter(VERT, FAR, { uAlbedo: { value: new Color(0.30, 0.29, 0.26) }, uClear: { value: 1.9 } })));
    const bed = add(new Mesh(new PlaneGeometry(2600, 900).rotateX(-Math.PI / 2), matter(VERT, BED)));
    bed.position.set(900, -25.7, -174 - 450);
    // One card of light before each mouth, for whoever comes from the bay.
    const mouths = add(new InstancedMesh(new PlaneGeometry(110, 60), matter(VERT, MOUTH, {}, { transparent: true, depthWrite: false, blending: AdditiveBlending, side: BackSide }), HALLS), 5);
    for (let i = 0; i < HALLS; i++) mouths.setMatrixAt(i, new Matrix4().makeTranslation(ROOTS[i]! + 31, -18, -178));
    const sea = add(new Mesh(new PlaneGeometry(9000, 9000).rotateX(Math.PI / 2), matter(VERT, SEA)));
    sea.position.set(900, 0, 0);

    // The lines and everyone on them.
    const lines = hungLines();
    const all = lines.flatMap((l, i) => l.shells.map((s, j) => ({ l, s, seed: ((i * 0.61803) % 1), own: (Math.sin(i * 127.1 + j * 311.7) * 43758.5453) % 1 })));
    this.hung = new Float32Array(all.flatMap(({ l, s, seed }) => [l.x, l.z, s.depth, seed]));
    this.look = new Float32Array(all.flatMap(({ s, own }) => [s.turn, s.size, s.lit, Math.abs(own)]));
    const stuff = matter(SHELL_VERT, SHELL_FRAG);
    for (const { n, k } of LODS) {
      const base = hungShell(n, k, n > 6);
      const geo = new InstancedBufferGeometry();
      for (const [name, a] of Object.entries(base.attributes)) geo.setAttribute(name, a);
      const hung = new InstancedBufferAttribute(new Float32Array(this.hung.length), 4).setUsage(DynamicDrawUsage);
      const look = new InstancedBufferAttribute(new Float32Array(this.look.length), 4).setUsage(DynamicDrawUsage);
      geo.setAttribute('aHung', hung);
      geo.setAttribute('aLook', look);
      geo.instanceCount = 0;
      this.shells.push({ mesh: add(new Mesh(geo, stuff)), hung, look });
    }
    const rope = new InstancedBufferGeometry();
    const strip = new PlaneGeometry(2, 1, 1, 24).translate(0, 0.5, 0);
    rope.setIndex(strip.index);
    rope.setAttribute('position', strip.getAttribute('position'));
    rope.setAttribute('aLine', new InstancedBufferAttribute(new Float32Array(lines.flatMap((l, i) => [l.x, l.z, l.shells[l.shells.length - 1]!.depth - 4.2, (i * 0.61803) % 1])), 4));
    rope.instanceCount = lines.length;
    add(new Mesh(rope, matter(ROPE_VERT, ROPE_FRAG, {}, { transparent: true, depthWrite: false, side: DoubleSide })), 2);
    const burning = all.filter(({ s }) => s.lit > 0);
    const glow = new BufferGeometry();
    glow.setAttribute('position', new BufferAttribute(new Float32Array(burning.length * 3), 3));
    glow.setAttribute('aHung', new BufferAttribute(new Float32Array(burning.flatMap(({ l, s, seed }) => [l.x, l.z, s.depth, seed])), 4));
    glow.setAttribute('aLook', new BufferAttribute(new Float32Array(burning.flatMap(({ s, own }) => [s.turn, s.size, s.lit, Math.abs(own)])), 4));
    const light = { transparent: true, depthWrite: false, blending: AdditiveBlending };
    add(new Points(glow, matter(GLOW_VERT, GLOW_FRAG, {}, light)), 4);

    // Light in blades, down the slope the ring lies at.
    const r = (i: number, k: number) => Math.abs((Math.sin(i * 91.7 + k * 47.3) * 43758.5453) % 1);
    const blades = new BufferGeometry();
    const at: number[] = [];
    const uv: number[] = [];
    const nrm: number[] = [];
    const down = new Vector3(0.51, -0.67, 0.53);
    for (let i = 0; i < 26; i++) {
      const p = new Vector3(-300 + 1800 * r(i, 1), -0.5, 40 + 520 * r(i, 2));
      const q = p.clone().addScaledVector(down, 260 + 360 * r(i, 3));
      const s = new Vector3(1, 0, -0.2).normalize().multiplyScalar(14 + 46 * r(i, 4));
      const nn = new Vector3().crossVectors(s, down).normalize();
      const v = [[p.clone().sub(s), 0, 0], [p.clone().add(s), 1, 0], [q.clone().addScaledVector(s, 1.5), 1, 1], [q.clone().addScaledVector(s, -1.5), 0, 1]] as const;
      for (const j of [0, 1, 2, 0, 2, 3]) {
        at.push(...v[j]![0].toArray());
        uv.push(v[j]![1] + 0, v[j]![2]);
        nrm.push(...nn.toArray());
      }
    }
    blades.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    blades.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    blades.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3));
    add(new Mesh(blades, matter(VERT, BLADE, {}, { ...light, side: DoubleSide })), 6);

    const motes = new BufferGeometry();
    motes.setAttribute('position', new BufferAttribute(new Float32Array(Array.from({ length: 700 * 3 }, (_, i) => r(i, 5))), 3));
    add(new Points(motes, matter(MOTE_VERT, SPECK_FRAG, { uRim: { value: 0 } }, light)), 7);
    const air = new BufferGeometry();
    const where = new BufferAttribute(new Float32Array(BUBBLES * 3), 3).setUsage(DynamicDrawUsage);
    const age = new BufferAttribute(new Float32Array(BUBBLES * 2).fill(-1), 2).setUsage(DynamicDrawUsage);
    air.setAttribute('position', where);
    air.setAttribute('aAge', age);
    add(new Points(air, matter(BUBBLE_VERT, SPECK_FRAG, { uRim: { value: 1 } }, light)), 8);
    this.bubbles = { at: where, age, next: 0, owed: 0 };
    this.place = { root, grade: { exposure: 1.12, contrast: 0.46, saturation: 0.9, shadows: [0.92, 1.03, 1.02], highlights: [1.04, 1.0, 0.95], bloom: 0.07, vignette: 0.28 } };
  }

  static async load(shared: Shared): Promise<Deep> {
    const [gltf, map, info] = await Promise.all([
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(BASE + 'deep.glb'),
      new TextureLoader().loadAsync(BASE + 'deep.webp'),
      fetch(BASE + 'places.json').then((r) => r.json() as Promise<{ deep: { range: number } }>),
    ]);
    map.flipY = false;
    map.minFilter = LinearMipmapLinearFilter;
    map.anisotropy = 8;
    return new Deep(shared, gltf.scene, map, info.deep.range);
  }

  update(state: DeepState): void {
    const { eye, voyager: v } = state;
    const dt = Math.min(Math.max(state.time - this.time, 0), 0.1) || 0;
    this.time = state.time;
    this.back.position.set(eye.x, eye.y, eye.z);
    this.ring.rotation.x = (-state.lean * Math.PI) / 180;
    (this.u.uVoy!.value as Vector4).set(v.x, v.y, v.z, 2.6);
    const c = state.call;
    (this.u.uCall!.value as Vector4).set(c?.x ?? 0, c?.y ?? 0, c?.z ?? 0, c?.radius ?? 0);
    if (this.sorted.distanceTo(eye as Vector3) > 3) this.sort(this.sorted.set(eye.x, eye.y, eye.z));
    this.breathe(state, dt);
  }

  /** Shells near the eye are drawn whole, far ones with a handful of faces. */
  private sort(eye: Vector3): void {
    const counts = LODS.map(() => 0);
    for (let i = 0; i < this.hung.length; i += 4) {
      const d = Math.hypot(this.hung[i]! - eye.x, -this.hung[i + 2]! - eye.y, this.hung[i + 1]! - eye.z);
      const lod = d < LODS[0].to ? 0 : d < LODS[1].to ? 1 : 2;
      const { hung, look } = this.shells[lod]!;
      const at = counts[lod]! * 4;
      for (let k = 0; k < 4; k++) {
        hung.array[at + k] = this.hung[i + k]!;
        look.array[at + k] = this.look[i + k]!;
      }
      counts[lod]!++;
    }
    this.shells.forEach(({ mesh, hung, look }, lod) => {
      (mesh.geometry as InstancedBufferGeometry).instanceCount = counts[lod]!;
      hung.needsUpdate = look.needsUpdate = true;
    });
  }

  /** The air it took down with it comes off it in the first seconds, and again as it breaks out. */
  private breathe(state: DeepState, dt: number): void {
    const { at, age } = this.bubbles;
    const b = this.bubbles;
    const v = state.voyager;
    b.owed += dt * (state.since < 0.35 ? 260 : 46 * Math.exp(-state.since / 2.2) + (v.y > -14 ? 20 : 0) * Number(v.speed > 15));
    for (let i = 0; i < BUBBLES; i++) {
      const old = age.getX(i);
      if (old < 0) continue;
      age.setX(i, old + dt > 3.2 ? -1 : old + dt);
      at.setY(i, at.getY(i) + dt * (1.6 + 9 * age.getY(i)));
      at.setX(i, at.getX(i) + dt * 0.7 * Math.sin(old * 5 + i));
    }
    for (; b.owed >= 1; b.owed--) {
      const i = b.next++ % BUBBLES;
      const r = (k: number) => Math.random() * 2 * k - k;
      const wide = state.since < 0.35 ? 3.2 : 1.3;
      at.setXYZ(i, v.x + r(wide), v.y + r(wide), v.z + r(wide));
      age.setXY(i, 0, 0.02 + 0.11 * Math.random() ** 3);
    }
    at.needsUpdate = age.needsUpdate = true;
  }
}

/** Metres under the sea at which the picture changes over. */
export const UNDER = -0.15;
