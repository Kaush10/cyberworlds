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
/**
 * Stars, one to a cell: points of light, a pixel and a half across from any distance. mean: the light the whole layer
 * gives a square metre, which is all that is left of it once its cells are finer than a pixel; most: what an ordinary
 * one may shine from close by. For every bright one there are thirty faint, and the bright ones have a colour.
 */
vec3 starsOf(vec2 uv, mat2 toPx, float area, float foot, float cell, float mean, float most, float seed) {
  float merged = smoothstep(0.35, 0.9, foot / cell);
  if (merged >= 1.0) return vec3(mean);
  vec2 g = uv / cell + seed * vec2(7.3, 3.1);
  vec2 c = floor(g);
  vec2 own = hash22(c + seed * 17.0);
  float rank = hash12(c + seed * 31.0);
  vec2 d = toPx * ((fract(g) - 0.5 - (own - 0.5) * 0.9) * cell);
  // A pane on edge puts its stars a universe of pixels away, and exp() of that is not nought on every card: a hundred is far enough.
  float r2 = min(dot(d, d), 1e4);
  float size = cell * cell / area;  // of the cell, in pixels
  float b = min(pow(rank, -0.67) * min(most, mean * size / 7.3), 3.0);
  float st = b * exp(-r2 * 1.3);
  // The ten or so brightest in sight have a glow about them, however near the pane is.
  float few = min(2.5e-6 * size, 0.4);
  if (rank < few) st += b * (1.0 - rank / few) * 0.09 * exp(-sqrt(r2) * 0.42) * smoothstep(25.0, 60.0, sqrt(size));
  float warm = fract(own.x * 31.7 + own.y * 17.3);
  vec3 hue = warm < 0.55 ? mix(vec3(1.35, 0.72, 0.34), vec3(1.15, 0.98, 0.74), warm / 0.55) : mix(vec3(0.95, 1.0, 1.02), vec3(0.6, 0.86, 1.6), (warm - 0.55) / 0.45);
  return mix(mix(vec3(1.0), hue, smoothstep(0.35, 0.02, rank)) * st, vec3(mean), merged);
}
/**
 * k: how bright, its stars and its dust. river: where it runs across the pane, its half width, its turn. cell: the size
 * of everything. dx, dy: how far uv goes in a pixel, given from outside, since a slope taken within a loop may come out nought.
 */
vec3 starfield(vec2 uv, vec2 par, vec2 k, vec3 river, float cell, vec2 dx, vec2 dy) {
  // A pane seen on edge has no width: never divide by it.
  float turn = dx.x * dy.y - dx.y * dy.x, area = max(abs(turn), 1e-9);
  mat2 toPx = mat2(dy.y, -dx.y, -dy.x, dx.x) * (turn < 0.0 ? -1.0 : 1.0) / area;
  float foot = max(max(length(dx), length(dy)), 1e-5);
  par *= min(1.0, 2.2 / max(length(par), 1e-3)) * cell;
  vec2 deep = uv + par * 3.0;
  float across = dot(deep, vec2(sin(river.z), -cos(river.z))) + (cloudy(deep * 0.06 / cell, foot * 0.06 / cell) - 0.5) * 3.2 * river.y;
  float run = pow(max(1.0 - abs(across - river.x) / river.y, 0.0), 1.6);
  float dust = run <= 0.0 ? 0.0 : smoothstep(0.4, 0.74, cloudy(deep * 0.16 / cell + 21.0, foot * 0.16 / cell));
  vec3 st = starsOf(uv + par * 1.0, toPx, area, foot, 3.0 * cell, 0.009, 0.5, 3.0)
    + starsOf(uv + par * 2.2, toPx, area, foot, 1.1 * cell, 0.0031, 0.15, 9.0)
    + (run <= 0.0 ? vec3(0.0) : run * starsOf(uv + par * 4.0, toPx, area, foot, 0.42 * cell, 0.0172, 0.1, 5.0));
  // The faintest are without number: from nearer by there are always finer ones between.
  float fine = log2(foot * 22.0), at = floor(fine), in_ = fine - at;
  st += (0.4 + run) * ((1.0 - in_) * starsOf(uv + par * 2.8, toPx, area, foot, exp2(at), 1.0, 0.08, mod(at, 7.0) + 11.0)
    + in_ * starsOf(uv + par * 2.8, toPx, area, foot, exp2(at + 1.0), 1.0, 0.08, mod(at + 1.0, 7.0) + 11.0));
  float close = 1.0 - smoothstep(0.004, 0.03, foot);
  st *= 1.0 + 0.6 * close;
  float body = mix(0.006, 0.022, smoothstep(0.3, 0.7, cloudy(uv * 0.06 / cell + 40.0, foot * 0.06 / cell))) * (1.0 + 0.7 * close);
  return mix(vec3(0.85, 1.0, 0.94), vec3(1.0, 0.8, 0.56), run) * st * k.x + vec3(1.0, 0.72, 0.42) * run * dust * k.y + vec3(0.45, 1.0, 0.92) * body;
}
/** The lens's own sky, laid over the slope: it runs on from pane to pane and breaks at every step. In ring space. */
vec3 lensSky(vec3 pr, vec2 par) {
  vec2 q = vec2(pr.x, (pr.y * 0.766 - pr.z * 0.643) * 1.25);
  // One great river crosses the stair of lakes; fainter arms of it cross the landing and the panes up the tear.
  float across = dot(q, vec2(0.408, -0.913));
  float arm = across > -170.0 ? 20.0 : across > -490.0 ? -366.0 : across > -810.0 ? -620.0 : -1010.0;
  return starfield(q, par, vec2(0.85, 0.15), vec3(arm, 58.0, 0.42), 0.8, dFdx(q), dFdy(q));
}
/**
 * The cut edge of thick glass, which is all depth: one looks along the inside of the pane. at: metres along the edge,
 * and 0 to 1 across it; over: the way across, in the world; light: what falls on it. Bright where light comes in on the
 * far side, dark in the bands where the faces throw it back and forth, chipped along both arrises, and each arris a line.
 */
vec3 cutEdge(vec2 at, float thick, vec3 v, vec3 n, vec3 over, vec3 light, float seed) {
  float s = at.x + seed * 37.0, h = clamp(at.y, 0.0, 1.0);
  float px = max(length(vec2(dFdx(at.y), dFdy(at.y))) * thick, 1e-5);
  float near = 1.0 - smoothstep(0.03, 0.13, px / thick);
  float slant = dot(v, over) / max(abs(dot(v, n)), 0.2);
  float far = mix(1.0 - h, h, smoothstep(-0.5, 0.5, slant));
  float deep = h + clamp(slant, -3.0, 3.0) * 0.3;
  float band = noise2(vec2(s * 0.05, deep * 2.7)) * 0.6 + noise2(vec2(s * 0.23 + 9.0, deep * 6.3)) * 0.4;
  float body = mix(1.0, (0.3 + 1.9 * far * far) * (0.12 + 1.5 * smoothstep(0.36, 0.62, band)) * (0.6 + 0.8 * noise2(vec2(s * 0.031, 3.0 + seed))), near);
  vec3 col = (vec3(0.1, 0.33, 0.25) * body + near * vec3(0.12, 0.2, 0.17) * pow(far, 5.0) * smoothstep(0.4, 0.7, band)) * light;
  if (near > 0.0) {
    float d = min(h, 1.0 - h) * thick, side = step(0.5, h);
    // Chips: shells broken out of the arris, each with the ripples of its blow.
    float cell = floor(s / 0.45), k = cell * 2.0 + side + seed * 91.0;
    float r = pow(hash12(vec2(k, 3.7)), 5.0) * min(0.2, thick * 0.32), lop = hash12(vec2(k, 1.0)) - 0.5;
    vec2 e = vec2(s - (cell + 0.5 + 0.3 * lop) * 0.45, d * (1.2 + lop));
    float rag = noise2(vec2(e.x * 9.0 + k, e.y * 9.0)) - 0.5;
    float l = length(e + vec2(lop * 0.8, 0.5) * d) + rag * 0.55 * r;
    float chip = step(0.012, r) * (1.0 - smoothstep(r - px, r + px, l));
    // Two or three steps, each fading out from where it was struck, and one bright wall.
    float in_ = l / max(r, 1e-3), wave = fract(in_ * 1.5 + rag * 1.6 + lop);
    col = mix(col, light * mix(vec3(0.05, 0.15, 0.12), vec3(0.42, 0.68, 0.6), in_ * in_ * (0.45 + 0.55 * wave * wave)), chip * near * 0.7);
    float w = 0.007;
    float arris = min(1.0, w * 2.0 / px) * (1.0 - smoothstep(w, w + px, d)) * (1.0 - chip) * smoothstep(0.25, 0.6, noise2(vec2(s * 1.9, side * 5.0 + seed)));
    col += light * vec3(0.55, 0.8, 0.72) * arris * near;
  }
  return col;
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
  return r.y > 0.0 ? s : s * (0.05 + 0.95 * pow(max(1.0 + r.y, 0.0), 3.0)) + vec3(0.004, 0.008, 0.008);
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
  // From above the lens its far stars are points too; from the harbour they stay as they were. What is cut away is cut
  // in main: a shader that cuts in a helper cannot lay its depth down first.
  const far = m.fragmentShader.replace('float own = i == 0 ? 0.24 : 0.18;', 'float own = i == 0 ? mix(0.24, 0.085, smoothstep(0.0, 8.0, (uRingInv * cameraPosition).z)) : 0.18;');
  if (far === m.fragmentShader) throw new Error('the far glass has changed: its stars');
  m.fragmentShader = far.replace(/\n *if \(uReflect[^\n]*discard;/, '').replace('void main() {', 'void farGlass() {') + /* glsl */ `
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
  vec3 col = abs(vFace.z) > 0.5 ? lensSky(uRingInv * vP, vr.xy / max(-vr.z, 0.12)) : vec3(0.0);
  vec3 n = normalize(vN);
  if (abs(vFace.z) < 0.5) {
    bool long_ = abs(vFace.y) > 0.5;
    vec3 out_ = transpose(uRingInv) * vec3(0.0, 0.0, 1.0);
    col = cutEdge(long_ ? vec2((uRingInv * vP).x, vUv.y) : vec2(vUv.y * 32.0, vUv.x), 0.4, v, n, out_, skyAt(vP, vec3(0.0, 1.0, 0.0)), vSlat.y);
  }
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
