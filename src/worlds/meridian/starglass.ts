import { DataTexture, FloatType, type IUniform, type Matrix3, NearestFilter, RGBAFormat, type ShaderMaterial, type Side, ShaderMaterial as Shader, FrontSide, type Vector3 } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { BAYS, LAKES } from './panes';
import { ROW0, ROW_PITCH } from './ring';

/**
 * The lens's glass seen from arm's length: a sky of stars held in a pane, what the pane gives back of the evening, and
 * the rule for when the places on the lens are shown.
 *
 * From the harbour and the sea the lens is one leaning sheet and stays so. The panes that hang level or stand on edge
 * are drawn only to an eye that has come up through the tear, or stands in the street of glass, and within 800 m.
 */

/** What every material here needs to know of the ring: the turn into its own frame, and 1 while it lies as it has lain. */
export interface Places {
  uRingInv: IUniform<Matrix3>;
  uStill: IUniform<number>;
}

/** How far off a place on the lens is still shown, metres. */
const REACH = 790;
/** The part of the lens that holds them all, across and up, with room for the rain that hangs below. */
const SPAN = { x: [Math.min(...LAKES.map((l) => l.x0)), Math.max(...LAKES.map((l) => l.x1))], s: [LAKES[0]!.s - 60, Math.max(...LAKES.map((l) => l.s)) + 20] } as const;
/** How near the eye is, 0 to 1, to a place on the lens whose middle is `c` in the world. */
export const NEARBY = /* glsl */ `
uniform mat3 uRingInv;
uniform float uStill;
float nearby(vec3 c) {
  vec3 e = uRingInv * cameraPosition;
  float over = smoothstep(-3.0, 5.0, e.z);
  vec3 q = max(abs(e - vec3(1050.0, 546.0, 0.0)) - vec3(150.0, 64.0, 15.0), 0.0);
  float street = 1.0 - smoothstep(14.0, 30.0, length(q));
  return max(over, street) * (1.0 - smoothstep(775.0, ${REACH.toFixed(1)}, distance(cameraPosition, c))) * uStill;
}
`;
/** Whether `nearby` is more than nothing for any place on the lens, or may be: what is only drawn near can be left out when not. */
export function anyNear(eye: Vector3, places: Places): boolean {
  const e = eye.clone().applyMatrix3(places.uRingInv.value);
  const street = Math.hypot(Math.max(Math.abs(e.x - 1050) - 150, 0), Math.max(Math.abs(e.y - 546) - 64, 0), Math.max(Math.abs(e.z) - 15, 0));
  const off = Math.hypot(Math.max(SPAN.x[0] - e.x, e.x - SPAN.x[1], 0), Math.max(SPAN.s[0] - e.y, e.y - SPAN.s[1], 0), e.z);
  return places.uStill.value > 0 && ((e.z > -3 && off < REACH) || street < 30);
}
const DITHER = /* glsl */ `
float dither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
`;

/**
 * A sky in a pane. `uv` is metres on its face, `par` how far the eye's ray runs sideways for each metre it goes in, so
 * what is deeper drifts slower. Stars at three sizes, and one river of dust and gold across the pane.
 */
export const STARS = /* glsl */ `
float cloudy(vec2 p, float px) {
  float s = 0.0, a = 0.5, sum = 0.0;
  for (int i = 0; i < 6; i++) {
    s += a * (px < 0.9 ? mix(noiseAt(p, px), 0.5, smoothstep(0.35, 0.9, px)) : 0.5);
    sum += a;
    p = mat2(1.62, 1.2, -1.2, 1.62) * p + 3.7;
    px *= 2.02;
    a *= 0.62;
  }
  return s / sum;
}
/** One star to a cell, scale cells a metre, radius r of a cell: a disc on the glass, never finer than a pixel. */
float starsOf(vec2 uv, mat2 toPx, float area, float foot, float scale, float r, float seed) {
  vec2 g = uv * scale + seed * vec2(7.3, 3.1);
  vec2 c = floor(g);
  float b = pow(hash12(c + seed * 31.0), 16.0);
  vec2 d = (fract(g) - 0.5 - (hash22(c + seed * 17.0) - 0.5) * (1.0 - 2.2 * r)) / scale;
  float rad = r / scale;
  float q = min(length(d) / rad, length(toPx * d) / 0.9);
  float disc = 3.1416 * rad * rad;
  float one = max(1.0 - q, 0.0) * disc / max(disc, 2.5 * area);
  return mix(b * one, 0.0616 * r * r, smoothstep(0.35, 0.9, foot * scale));
}
/** k: how bright, its stars and its dust. river: where it runs across the pane, its half width, its turn. cell: the size of everything. */
vec3 starfield(vec2 uv, vec2 par, vec2 k, vec3 river, float cell) {
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  float area = max(abs(dx.x * dy.y - dx.y * dy.x), 1e-9);
  mat2 toPx = inverse(mat2(dx, dy));
  float foot = max(length(dx), length(dy));
  par *= min(1.0, 2.2 / max(length(par), 1e-3)) * cell;
  vec2 deep = uv + par * 3.0;
  float across = dot(deep, vec2(sin(river.z), -cos(river.z))) + (cloudy(deep * 0.06 / cell, foot * 0.06 / cell) - 0.5) * 3.2 * river.y;
  float run = pow(max(1.0 - abs(across - river.x) / river.y, 0.0), 1.6);
  float dust = run <= 0.0 ? 0.0 : smoothstep(0.4, 0.74, cloudy(deep * 0.16 / cell + 21.0, foot * 0.16 / cell));
  float st = 48.0 * starsOf(uv + par * 1.0, toPx, area, foot, 0.33 / cell, 0.055, 3.0)
    + 5.0 * starsOf(uv + par * 2.2, toPx, area, foot, 0.9 / cell, 0.1, 9.0)
    + (run <= 0.0 ? 0.0 : run * 7.0 * starsOf(uv + par * 4.0, toPx, area, foot, 2.4 / cell, 0.2, 5.0));
  float body = mix(0.006, 0.022, smoothstep(0.3, 0.7, cloudy(uv * 0.06 / cell + 40.0, foot * 0.06 / cell)));
  return mix(vec3(0.75, 0.95, 0.85), vec3(1.0, 0.72, 0.42), run) * (st * k.x + run * dust * k.y) + vec3(0.45, 1.0, 0.92) * body;
}
/** The lens's own sky, laid over the slope: it runs on from pane to pane and breaks at every step. In ring space. */
vec3 lensSky(vec3 pr, vec2 par) {
  vec2 q = vec2(pr.x, (pr.y * 0.766 - pr.z * 0.643) * 1.25);
  // One great river crosses the stair of lakes; fainter arms of it cross the landing and the panes up the tear.
  float across = dot(q, vec2(0.408, -0.913));
  float arm = across > -170.0 ? 20.0 : across > -490.0 ? -366.0 : across > -810.0 ? -620.0 : -1010.0;
  return starfield(q, par, vec2(0.85, 0.15), vec3(arm, 58.0, 0.42), 0.8);
}
float schlick(float c, float f0) { return f0 + (1.0 - f0) * pow(1.0 - clamp(c, 0.0, 1.0), 5.0); }
/** 1 where the glass of the lens is gone over p along d, ring space: the tear, with its soft ragged edge. */
float torn(vec3 p, vec3 d) {
  float t = -p.z / (abs(d.z) < 1e-4 ? 1e-4 : d.z);
  vec3 h = p + d * t;
  float q = (h.y - 600.0) / 820.0;
  if (t < 0.0 || q <= 0.0 || q >= 1.0) return 0.0;
  return smoothstep(-60.0, 60.0, h.x - (1330.0 - 1900.0 * pow(min(q / 0.28, (1.0 - q) / 0.72), 0.55)));
}
/** The evening along r: the sky, or the sea under it, which is dark but for what it gives back at a slant. */
vec3 evening(vec3 r, float lod) {
  vec3 s = panoAt(vec3(r.x, abs(r.y), r.z), lod);
  return r.y > 0.0 ? s : s * (0.05 + 0.95 * pow(1.0 + r.y, 3.0)) + vec3(0.004, 0.008, 0.008);
}
`;

/** Varyings of a pane: its true place, its place in the mirror, its normal, its own metres, and how near the eye is. */
const PANE_VARY = /* glsl */ `
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec3 vL;
varying float vNear;
`;
export const PANE_VERT = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
${PANE_VARY}
/** Sends a pane's point on its way. m: its own frame to the world. */
void pane(mat4 m, vec3 local, vec3 normal, float near) {
  vec4 w = m * vec4(local, 1.0);
  vL = local;
  vMirror = vP = w.xyz;
  vN = normalize(mat3(m) * normal);
  if (uReflect > 0.5) { vP.y = 2.0 * uPlane - vP.y; vN.y = -vN.y; }
  vNear = near;
  gl_Position = near > 0.0 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);
}
`;
/** Starts a fragment: cut at the mirror's plane, faded where the eye is far. */
export const PANE_FRAG = /* glsl */ `
${AIR}
uniform float uReflect;
uniform float uPlane;
${PANE_VARY}
${DITHER}
vec3 airPath(vec3 col, vec3 p) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, p);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  return hazeTo(col, cameraPosition + (vMirror - cameraPosition) * s, p);
}
vec3 eyeTo() { return normalize(vP - vec3(cameraPosition.x, uReflect > 0.5 ? 2.0 * uPlane - cameraPosition.y : cameraPosition.y, cameraPosition.z)); }
bool cutAway() { return (uReflect > 0.5 && vP.y < uPlane + 0.05) || dither() >= vNear; }
${STARS}
`;

export function paneMaterial(shared: Shared, own: Record<string, IUniform>, vertexShader: string, fragmentShader: string, side: Side = FrontSide): ShaderMaterial {
  return new Shader({ uniforms: { ...shared, ...own }, vertexShader, fragmentShader, side });
}

/** Lets a surface material of the renderer's own show only to an eye that is near the place it belongs to. */
export function onlyNear<M extends ShaderMaterial>(m: M, places: Places): M {
  Object.assign(m.uniforms, places);
  m.vertexShader = m.vertexShader
    .replace('void main() {', `${NEARBY}\nvarying float vNear;\nvoid main() {`)
    .replace(/gl_Position = projectionMatrix \* viewMatrix \* w;/, 'vNear = nearby((m * vec4(0.0, 0.0, 0.0, 1.0)).xyz);\n  gl_Position = vNear > 0.0 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);');
  m.fragmentShader = m.fragmentShader.replace('void main() {', `varying float vNear;\n${DITHER}\nvoid main() {\n  if (dither() >= vNear) discard;`);
  return m;
}

/** Per row of the lens, the stretch whose blades have swung level or stand on edge: x from, x to, and its middle. */
function goneRows(): DataTexture {
  const data = new Float32Array(64 * 4);
  const add = (row: number, x0: number, x1: number) => {
    const at = Math.round((row - ROW0) / ROW_PITCH) * 4;
    const known = data[at + 2]!;
    data[at] = known ? Math.min(data[at]!, x0) : x0;
    data[at + 1] = known ? Math.max(data[at + 1]!, x1) : x1;
    data[at + 2] = 1;
  };
  for (const l of LAKES) if (l.slat) add(l.s, l.x0 - 12, l.x1 + 90);
  for (const row of BAYS.rows) add(row, BAYS.x0, BAYS.x1);
  const t = new DataTexture(data, 64, 1, RGBAFormat, FloatType);
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * The lens's glass, taught two things for an eye that has come up onto it: the blades that hang level or stand on edge
 * give way to the places drawn for them, and the others hold their stars at a grain one can stand over.
 */
export function lensGlass(m: ShaderMaterial, places: Places): ShaderMaterial {
  Object.assign(m.uniforms, { uStill: places.uStill, uGone: { value: goneRows() } });
  m.vertexShader = m.vertexShader
    .replace('void main() {', `${NEARBY}\nuniform sampler2D uGone;\nvarying float vAway;\nvoid main() {`)
    .replace(
      /gl_Position = projectionMatrix \* viewMatrix \* w;/,
      `vec3 mid = (m * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 own = uRingInv * mid;
  vec4 gone = texelFetch(uGone, ivec2(clamp(int(floor((own.y - ${ROW0.toFixed(1)}) / ${ROW_PITCH.toFixed(1)} + 0.5)), 0, 63), 0), 0);
  vAway = gone.z > 0.5 && abs(own.z) < 9.0 && own.x > gone.x && own.x < gone.y ? 1.0 - nearby(mid) : 1.0;
  gl_Position = vAway > 0.0 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);`,
    );
  // What is cut away is cut in main: a shader that cuts in a helper cannot lay its depth down first.
  m.fragmentShader = m.fragmentShader.replace(/\n *if \(uReflect[^\n]*discard;/, '').replace('void main() {', 'void farGlass() {') + /* glsl */ `
varying float vAway;
${DITHER}
${STARS}
void main() {
  if (uReflect > 0.5 && vP.y < uPlane - 0.05) discard;
  if (vAway < 1.0 && 1.0 - dither() > vAway) discard;
  vec3 v = normalize(vP - vec3(cameraPosition.x, uReflect > 0.5 ? 2.0 * uPlane - cameraPosition.y : cameraPosition.y, cameraPosition.z));
  vec3 vr = uRingInv * v;
  float close = (1.0 - smoothstep(320.0, 640.0, distance(cameraPosition, vP))) * smoothstep(0.0, 8.0, (uRingInv * cameraPosition).z);
  if (vr.z >= 0.0 && abs(vFace.z) > 0.5) close = 0.0;
  if (close < 1.0) farGlass();
  if (close <= 0.0) return;
  float on = min(vUv.y, 1.0 - vUv.y) * 32.0;
  vec3 col = abs(vFace.z) > 0.5 ? lensSky(uRingInv * vP, vr.xy / max(-vr.z, 0.12)) : vec3(0.1, 0.3, 0.24) * skyAt(vP, vec3(0.0, 1.0, 0.0));
  vec3 n = normalize(vN);
  float c = abs(dot(n, v));
  vec3 r = reflect(v, n * sign(-dot(n, v)));
  col = mix(col, vec3(0.55, 0.8, 0.7) * evening(r, 4.0), 0.02 + 0.22 * schlick(c, 0.02));
  col = mix(vec3(0.02) * uAmb, col, abs(vFace.z) > 0.5 ? smoothstep(0.2, 0.2 + fwidth(on), on) : 1.0);
  vec4 near = vec4(airPath(col, vP), 1.0);
  gl_FragColor = close < 1.0 ? mix(gl_FragColor, near, close) : near;
}
`;
  return m;
}
