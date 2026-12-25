import {
  Box3,
  BufferAttribute,
  DataTexture,
  DoubleSide,
  FloatType,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  RedFormat,
  RGBAFormat,
  ShaderMaterial,
  type Texture,
  UnsignedByteType,
  Vector3,
  Vector4,
} from 'three';
import type { Shared } from '../../render/matter';
import { LANE } from './plan';
import { AIR } from '../../render/optics';
import { FLOOR, lipOf, type Rock, SLOPE, TOUCH } from './rock';
import { GRAIN } from './grain';
import { LAMPLIGHT } from './lamps';

/**
 * The rock of World V as three skins laid over one grid of heights: the mountain's (its top, and its torn face down to its
 * sole), the stump's (the slit's floor, and its torn face down past the lake), and the roof (the sole, seen from under it).
 * The grid is drawn in squares of 32 cells that halve as the eye comes near, from 32 m a cell to the grid's own 4 m, each
 * keeping to its coarser neighbour's lines along the edge they share, so no crack shows where sizes meet. Heights are fetched on the card, so the mountain moves for nothing.
 * All three meet along the lip: whatever point of the grid is near it, in squares of the size drawn there, stands on it.
 */

const CELLS = 32;
/** Cells a side of the largest square, at its stride, and how many halvings down to the grid itself. */
const LEVELS = 4;
/** A square splits while the eye is nearer than this many of its own widths. */
const SPLIT = 1.1;
/** Where nothing is, in the textures of heights. */
const NONE = -9999;

type Which = 'top' | 'stump' | 'roof';

/** The light under the roof, worked out for ten heights of the gap. */
export interface SlitLight {
  texture: Texture;
  /** West, south, width, height, metres; and how many heights. */
  at: [number, number, number, number, number];
}

/** Lean and sky of every point of a skin, from its heights: east and south slopes as angles, and how deep it lies among its neighbours. */
function lay(h: Float32Array, nx: number, ny: number, dx: number): DataTexture {
  const data = new Uint8Array(nx * ny * 4);
  const at = (i: number, j: number) => h[Math.min(ny - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))]!;
  // How far each point stands under the mean of a ring of neighbours 12 m out: hollows hold less sky.
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const c = h[k]!;
      const o = (k << 2) >>> 0;
      if (Number.isNaN(c)) {
        data[o] = data[o + 1] = data[o + 2] = 128;
        continue;
      }
      const v = (a: number) => (Number.isNaN(a) ? c : a);
      const sx = (v(at(i + 1, j)) - v(at(i - 1, j))) / (2 * dx);
      const sy = (v(at(i, j + 1)) - v(at(i, j - 1))) / (2 * dx);
      let ring = 0;
      for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, 2], [2, -2], [-2, -2]] as const) ring += v(at(i + a, j + b));
      const deep = ring / 8 - c;
      data[o] = Math.round((Math.atan(sx) / Math.PI + 0.5) * 255);
      // The engine's z is south: a slope north is one south, turned.
      data[o + 1] = Math.round((Math.atan(-sy) / Math.PI + 0.5) * 255);
      data[o + 2] = Math.round(Math.min(1, Math.max(0, 0.5 + deep / 24)) * 255);
    }
  const t = new DataTexture(data, nx, ny, RGBAFormat, UnsignedByteType);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

function heights(h: Float32Array, nx: number, ny: number): DataTexture {
  const t = new DataTexture(h.map((v) => (Number.isNaN(v) ? NONE : v)), nx, ny, RedFormat, FloatType);
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

/** One square of cells: x and y count them. */
function square(): InstancedBufferGeometry {
  const n = CELLS + 1;
  const at: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) at.push(i, j, 0);
  const index: number[] = [];
  for (let j = 0; j < CELLS; j++)
    for (let i = 0; i < CELLS; i++) {
      const a = j * n + i;
      index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setIndex(index);
  return g;
}

const VERT = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
uniform sampler2D uH;
uniform sampler2D uLip;     // metres inside the lip
uniform vec4 uGrid;         // west, south, metres a cell, the most the mountain has come down from today
uniform vec2 uCells;
uniform float uDrop;
uniform sampler2D uNoise2;
attribute vec3 aTile;       // first cell across and up, and cells a step
attribute vec4 aEdge;       // how many of its steps the neighbour on the west, south, east and north takes at once
varying vec3 vP;
varying vec3 vMirror;
varying vec2 vXY;
varying float vIn;
float gap(float x) { return max(0.0, (${TOUCH.toFixed(1)} - x) * ${SLOPE} - uDrop); }
float slow(vec2 p) { return textureLod(uNoise2, p * 0.125, 0.0).r - 0.5; }
float lipAt(ivec2 g) { return texelFetch(uLip, clamp(g, ivec2(0), ivec2(uCells) - 1), 0).r; }
/** Where the skin has a point of the grid, east, up and north; and whether that is inside the lip or on it. */
vec3 place(ivec2 g, out float inside) {
  vec2 xy = uGrid.xy + vec2(g) * uGrid.z;
  float lip = lipAt(g);
  // Half the longest side of any square drawn this far off: nearer the lip than that, a point stands on it.
  float cells = distance(cameraPosition, vec3(xy.x, ${FLOOR.toFixed(1)}, -xy.y)) / (${(SPLIT * CELLS).toFixed(1)} * uGrid.z);
  if (abs(lip) < 0.71 * uGrid.z * clamp(cells, 1.0, ${(2 ** (LEVELS - 1)).toFixed(1)})) {
    vec2 in_ = vec2(lipAt(g + ivec2(1, 0)) - lipAt(g - ivec2(1, 0)), lipAt(g + ivec2(0, 1)) - lipAt(g - ivec2(0, 1)));
    xy -= lip * in_ / max(length(in_), 1e-3);
    lip = 0.0;
  }
  inside = step(0.0, lip);
  float h = lip == 0.0 ? ${NONE.toFixed(1)} : texelFetch(uH, clamp(g, ivec2(0), ivec2(uCells) - 1), 0).r;
#if WHICH == 1
  if (lip > 0.0 || h < -9000.0) h = 0.55 * slow(xy / 130.0) - 0.1;
  // On down under the lake, for the shore to be where it goes in; but no deeper than anyone sees.
  return vec3(xy.x, max(${FLOOR.toFixed(1)} + h, -14.0), xy.y);
#else
  float sole = 2.6 * slow(xy / 90.0 + 17.0);
#if WHICH == 0
  sole = max(sole, h);
#endif
  return vec3(xy.x, ${FLOOR.toFixed(1)} + gap(xy.x) + sole, xy.y);
#endif
}
void main() {
  ivec2 a = ivec2(position.xy);
  int step = int(aTile.z);
  ivec2 at = ivec2(aTile.xy);
  vec3 q = place(at + a * step, vIn);
  // Where the neighbour is coarser, the edge keeps to its straight lines, so the two meet with no crack.
  int m = a.x == 0 ? int(aEdge.x) : a.x == ${CELLS} ? int(aEdge.z) : a.y == 0 ? int(aEdge.y) : a.y == ${CELLS} ? int(aEdge.w) : 1;
  bool upright = a.x == 0 || a.x == ${CELLS};
  int k = upright ? a.y : a.x;
  if (m > 1 && k % m != 0) {
    int k0 = k - k % m;
    ivec2 b0 = upright ? ivec2(a.x, k0) : ivec2(k0, a.y), b1 = upright ? ivec2(a.x, k0 + m) : ivec2(k0 + m, a.y);
    float i0, i1;
    q = mix(place(at + b0 * step, i0), place(at + b1 * step, i1), float(k % m) / float(m));
    vIn = min(i0, i1);
  }
  vXY = q.xz;
  vec4 w = modelMatrix * vec4(q.x, q.y, -q.z, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** The light that comes in under the roof through the slit, at a place, onto a surface facing n. */
export const SLIT = /* glsl */ `
uniform sampler2D uSlit;
uniform vec4 uSlitAt;       // west, south, width, height
uniform vec2 uSlitLevel;    // which of the ten heights the gap is at now, and how many there are
uniform float uDawn;
uniform vec3 uWindow;       // what the sky through the slit gives, low on the side where the sun went down
vec4 slitTab(vec2 xy, float k) {
  vec2 uv = clamp((xy - uSlitAt.xy) / uSlitAt.zw, vec2(0.004), vec2(0.996));
  return texture(uSlit, vec2((k + uv.x) / uSlitLevel.y, 1.0 - uv.y));
}
vec3 slitLight(vec3 p, vec3 n) {
  vec2 xy = vec2(p.x, -p.z);
  float k = clamp(uSlitLevel.x, 0.0, uSlitLevel.y - 1.0), k0 = floor(k);
  vec4 t = mix(slitTab(xy, k0), slitTab(xy, min(k0 + 1.0, uSlitLevel.y - 1.0)), k - k0);
  vec3 way = normalize(vec3(t.r * 2.0 - 1.0, 0.0, t.g * 2.0 - 1.0) + 1e-4);
  float side = 3.0 * t.b * t.b, flat_ = 2.0 * t.a * t.a;
  float more = max(uSlitLevel.x - (uSlitLevel.y - 1.0), 0.0);
  float e = side * (0.25 + 0.75 * max(dot(n, way), 0.0)) * max(1.0 - n.y * 0.6, 0.0) + flat_ * max(n.y, 0.0) * 3.0 + flat_ * 0.5 * max(-n.y, 0.0);
  float lane = exp(-pow(abs(p.z - ${LANE.z.toFixed(1)}) / 36.0, 2.0));
  // First the cut fills with amber light, then the narrow lane to the crown shines through it.
  float day = smoothstep(0.35, 1.0, uDawn);
  vec3 beam = vec3(2.7, 1.8, 1.25) * lane * day;
  beam += vec3(1.5, 0.72, 0.32) * day * (0.35 + side) * (1.0 - 0.5 * abs(n.y));
  return mix(uWindow, vec3(0.52, 0.34, 0.27), uDawn) * (e * (1.0 + more * 0.25) + 0.5) + beam;
}
`;

/** The light of the open sky: most from low where the sun went down, blue from overhead, and the still lake under, which is the sky again. Needs AIR. */
export const SKY = /* glsl */ `
vec3 skyLight(vec3 n) {
  vec3 glowWay = normalize(vec3(uSunDir.x, 0.0, uSunDir.z));
  vec3 high = panoAt(vec3(0.0, 1.0, 0.0), 6.0), low = panoAt(normalize(glowWay + vec3(0.0, 0.12, 0.0)), 5.0), away = panoAt(normalize(-glowWay + vec3(0.0, 0.15, 0.0)), 5.0);
  float toward = dot(n, glowWay);
  // The side toward the afterglow stands in rose light, the other in the blue of its own shadow: that gives a face its bulk.
  vec3 e = high * (0.42 + 0.40 * n.y) + low * vec3(1.32, 1.0, 0.88) * pow(max(toward * 0.8 + 0.2, 0.0), 1.7) * 1.75 + away * max(-toward, 0.0) * 0.26;
  e += mix(away, low, 0.5) * max(-n.y, 0.0) * 0.6;
  return e * PI * 0.5;
}
`;

/** Stone worked by hand: the slabs of the floor and the columns of the sole. x: metres to the nearest joint, zw: which slab or column. */
const HEWN = /* glsl */ `
vec4 slabsAt(vec2 xy) {
  float j = floor(xy.y / 9.0), sh = mod(j, 2.0) * 0.5;
  float i = floor(xy.x / 14.0 + sh);
  float u = abs(fract(xy.x / 14.0 + sh) - 0.5) * 14.0, v = abs(fract(xy.y / 9.0) - 0.5) * 9.0;
  return vec4(min(7.0 - u, 4.5 - v), 0.0, i, j);
}
vec4 columnsAt(vec2 xy) {
  vec2 g = xy / 2.3, i = floor(g);
  float d1 = 9.0, d2 = 9.0;
  vec2 best = vec2(0.0);
  for (int oy = -1; oy <= 1; oy++) for (int ox = -1; ox <= 1; ox++) {
    vec2 j = i + vec2(float(ox), float(oy));
    vec2 c = vec2(j.x + 0.5 + mod(j.y, 2.0) * 0.5 - 0.25 + (hash12(j) - 0.5) * 0.42, j.y + 0.5 + (hash12(j + 17.0) - 0.5) * 0.42);
    float d = length(g - c);
    if (d < d1) { d2 = d1; d1 = d; best = c; } else d2 = min(d2, d);
  }
  return vec4((d2 - d1) * 2.3 * 0.5, d1 * 2.3, best * 2.3);
}
`;

const FRAG = /* glsl */ `
${AIR}
${GRAIN}
${SLIT}
${SKY}
${HEWN}
${LAMPLIGHT}
uniform float uReflect;
uniform float uPlane;
uniform sampler2D uLay;
uniform sampler2D uBands;
uniform vec4 uGrid;
uniform vec2 uCells;
uniform float uDrop;
uniform float uPxPerRad;
varying vec3 vP;
varying vec3 vMirror;
varying vec2 vXY;
varying float vIn;

vec3 airPath(vec3 col, vec3 p) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, p);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  return hazeTo(col, cameraPosition + (vMirror - cameraPosition) * s, p);
}
vec2 cellUv(vec2 xy) { return ((xy - uGrid.xy) / uGrid.z + 0.5) / uCells; }

void main() {
  // The floor is what lies inside the lip, right to its line; out from it is the torn edge.
  bool in_ = vIn > 0.999;
#if WHICH != 1
  if (!in_) discard;
#endif
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane) discard;
  vec2 uv = cellUv(vXY);
  vec4 l = texture(uLay, uv);
  float far = distance(p, cameraPosition);
  float px = far / uPxPerRad;   // metres a pixel covers
  vec3 v = normalize(cameraPosition - p);
#if WHICH == 2
  bool slab = true;
  vec3 n0 = vec3(0.0, -1.0, 0.0);
#elif WHICH == 1
  bool slab = in_;
  vec2 s = tan((l.rg - 0.50196) * PI);
  vec3 n0 = slab ? vec3(0.0, 1.0, 0.0) : normalize(vec3(-s.x, 1.0, -s.y));
#else
  bool slab = false;
  vec2 s = tan((l.rg - 0.50196) * PI);
  vec3 n0 = normalize(vec3(-s.x, 1.0, -s.y));
#endif
  vec3 w = sides(n0);
  float steep = 1.0 - part(n0.y, 0.45, 0.8);
  // The grain at four sizes, the finer fading before a pixel holds a whole one.
  float f2 = 1.0 - part(px, 0.6, 4.0), f3 = 1.0 - part(px, 0.15, 0.9), f4 = 1.0 - part(px, 0.03, 0.16);
  vec4 g1 = grainAt(p, w, 1.0 / 260.0, 0.3), g2 = grainAt(p, w, 1.0 / 37.0, 1.7), g3 = grainAt(p, w, 1.0 / 5.3, 2.9), g4 = grainAt(p, w, 1.0 / 0.9, 4.1);
  vec3 lean = leanAt(p, w, 1.0 / 260.0, 0.3) * 13.0 + leanAt(p, w, 1.0 / 37.0, 1.7) * 2.1 * f2 + leanAt(p, w, 1.0 / 5.3, 2.9) * 0.5 * f3 + leanAt(p, w, 1.0 / 0.9, 4.1) * 0.07 * f4;
  float tone = g1.r * 0.55 + g2.r * 0.3 + (g3.r - 0.5) * 0.16 * f3 + (g4.r - 0.5) * 0.08 * f4;
  float crack = part(g3.a, 0.6, 0.92) * f3;
  vec3 c;
  vec3 n;
  if (slab) {
#if WHICH == 2
    // The sole: basalt columns seen on end, each sawn flat and left as it fell.
    vec4 k = columnsAt(vXY);
    float groove = 1.0 - smoothstep(0.03, 0.09 + px, k.x);
    vec2 t = (hash22(k.zw * 3.1) - 0.5) * 0.14 * (1.0 - part(px, 0.1, 0.6));
    n = normalize(vec3(t.x, -1.0, -t.y) + (leanAt(p, w, 1.0 / 5.3, 2.9) * 0.25 * f3 + leanAt(p, w, 1.0 / 0.9, 4.1) * 0.05 * f4));
    float each = mix(hash12(k.zw), 0.5, part(px, 0.1, 0.6));
    c = mix(vec3(0.034, 0.034, 0.04), vec3(0.075, 0.073, 0.082), part(each * 0.7 + tone * 0.6, 0.2, 1.1));
    c *= 1.0 - 0.75 * groove * (1.0 - part(px, 0.05, 0.3));
    // Seeps where water has found a way through, and smoke over every quarter.
    c *= 0.7 + 0.6 * g1.b;
    c *= 1.0 - 0.6 * smoothstep(0.0, 0.03, lampsAt(p, 40.0).r / uLampPower);
#else
    // The floor: the same columns, the other half of each, worn smooth and pale by feet, the joints full of salt.
    vec4 k = columnsAt(vXY);
    float groove = 1.0 - smoothstep(0.02, 0.07 + px, k.x);
    vec2 t = (hash22(k.zw * 3.1) - 0.5) * 0.05 * (1.0 - part(px, 0.1, 0.6));
    n = normalize(vec3(t.x, 1.0, -t.y) + (leanAt(p, w, 1.0 / 5.3, 2.9) * 0.15 * f3 + leanAt(p, w, 1.0 / 0.9, 4.1) * 0.04 * f4));
    float worn = part(g1.g * 0.7 + g2.g * 0.5, 0.45, 0.9);
    float each = mix(hash12(k.zw), 0.5, part(px, 0.1, 0.6));
    c = mix(vec3(0.045, 0.044, 0.05), vec3(0.085, 0.082, 0.09), part(each * 0.6 + tone * 0.6, 0.2, 1.1));
    c = mix(c, c * 1.6, worn);
    c = mix(c, vec3(0.16, 0.155, 0.17), groove * 0.5 * (1.0 - part(px, 0.05, 0.3)));
#endif
    c *= 1.0 - 0.35 * crack;
  } else {
    // The torn faces split into upright columns, as basalt does, two or three metres to a column, and wander.
    vec2 round_ = normalize(vec2(n0.x, n0.z) + 1e-5);
    float along = dot(p.xz, vec2(-round_.y, round_.x)) + (g2.r - 0.5) * 6.0 + g1.r * 8.0;
    float f = fract(along / 2.7);
    float joint = abs(f - 0.5);
    float col_ = steep * (1.0 - smoothstep(0.03, 0.09 + px * 0.25, joint)) * (1.0 - part(px, 0.4, 1.6));
    lean += vec3(-round_.y, 0.0, round_.x) * (f - 0.5) * 0.5 * steep * (1.0 - part(px, 0.3, 1.2));
    n = tilted(n0, lean);
    // Dark basalt, and the dykes that run through all of it, pale and rust.
    vec2 dyke = texture(uBands, uv).rg;
    vec3 basalt = mix(vec3(0.030, 0.028, 0.034), vec3(0.078, 0.071, 0.077), part(tone, 0.3, 0.85));
    basalt = mix(basalt, basalt * 1.25, steep);
    c = mix(basalt, vec3(0.21, 0.20, 0.215) * (0.85 + 0.3 * g2.r), dyke.r * 0.55);
    c = mix(c, vec3(0.12, 0.058, 0.04) * (0.8 + 0.4 * g2.g), dyke.g * 0.5);
    c *= (1.0 - 0.6 * col_) * (1.0 - 0.45 * crack);
    // Salt dries white wherever water has stood on a ledge.
    float salt = part(n.y, 0.82, 0.97) * part(g2.r * 0.6 + g1.g * 0.6, 0.64, 0.82);
    c = mix(c, vec3(0.5, 0.49, 0.54), salt * 0.6);
#if WHICH == 1
    float course = p.y + g1.g * 11.0 + g2.r * 2.0;
    float strata = smoothstep(0.12, 0.8, sin(course * 0.217)) * (0.32 + 0.42 * g1.b);
    float facet = pow(max(0.0, dot(n, normalize(vec3(-0.55, 0.42, 0.71)))), 8.0);
    c = mix(c, vec3(0.25, 0.205, 0.27), strata * 0.5);
    c += vec3(0.30, 0.34, 0.42) * facet * smoothstep(0.42, 0.7, g1.r) * 0.45;
    c = mix(vec3(0.026, 0.023, 0.058), c, smoothstep(1.0, 16.0, p.y));
    c += vec3(0.54, 0.48, 0.59) * (1.0 - smoothstep(0.2, 2.4, abs(p.y - 3.0 - g2.b * 2.4)));
#endif
  }
  if (dot(n, v) < 0.0 && uReflect < 0.5) n = normalize(n - v * dot(n, v) * 1.05);

  float deep = (l.b - 0.5) * 24.0;
  float sky = clamp(1.0 - deep / 25.0, 0.3, 1.1);
  vec3 light = slab ? slitLight(p, n) : skyLight(n) * sky;
#if WHICH == 2
  light += lampsAt(p, p.y - ${FLOOR.toFixed(1)}) + lampsAt(p, 8.0) * 0.06;
#elif WHICH == 1
  // And what the roof gives back of them, over the whole floor.
  if (slab) light += lampsAt(p, 8.0) + lampsAt(p, 90.0);
#endif
  light += lampOn(p, n);
  gl_FragColor = vec4(airPath(c * light, p), 1.0);
}
`;

interface Node {
  i: number;
  j: number;
  step: number;
  box: Box3;
  /** The same, turned over in the lake, as the mirror's eye sees it. */
  under: Box3;
  kids?: Node[];
  /** There is something of this skin in it. */
  some: boolean;
}

/** Heights each skin may stand at in the world, whatever the mountain does, for leaving out what the eye cannot see. */
const SPAN: Record<Which, [number, number]> = { top: [FLOOR - 10, FLOOR + 2600], stump: [-20, FLOOR + 5], roof: [FLOOR - 10, FLOOR + 260] };

class Skin {
  readonly mesh: Mesh;
  private readonly tiles: InstancedBufferAttribute;
  private readonly edges: InstancedBufferAttribute;
  private readonly roots: Node[] = [];

  constructor(
    which: Which,
    present: (k: number) => boolean,
    readonly material: ShaderMaterial,
    base: InstancedBufferGeometry,
    rock: Rock,
  ) {
    const [x0, y0, dx, nx, ny] = rock.info.grid;
    const geometry = new InstancedBufferGeometry();
    geometry.index = base.index;
    geometry.setAttribute('position', base.getAttribute('position'));
    this.tiles = new InstancedBufferAttribute(new Float32Array(3 * 1500), 3);
    this.edges = new InstancedBufferAttribute(new Float32Array(4 * 1500), 4);
    geometry.setAttribute('aTile', this.tiles);
    geometry.setAttribute('aEdge', this.edges);
    geometry.instanceCount = 0;
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    // Which cells hold something, summed, so any square can ask at once.
    const sum = new Uint32Array((nx + 1) * (ny + 1));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) sum[(j + 1) * (nx + 1) + i + 1] = (present(j * nx + i) ? 1 : 0) + sum[j * (nx + 1) + i + 1]! + sum[(j + 1) * (nx + 1) + i]! - sum[j * (nx + 1) + i]!;
    const count = (i0: number, j0: number, i1: number, j1: number) => {
      [i0, i1] = [Math.max(0, i0), Math.min(nx, i1)];
      [j0, j1] = [Math.max(0, j0), Math.min(ny, j1)];
      if (i1 <= i0 || j1 <= j0) return 0;
      return sum[j1 * (nx + 1) + i1]! - sum[j0 * (nx + 1) + i1]! - sum[j1 * (nx + 1) + i0]! + sum[j0 * (nx + 1) + i0]!;
    };
    const node = (i: number, j: number, step: number): Node => {
      const span = CELLS * step;
      const box = new Box3(new Vector3(x0 + i * dx, SPAN[which][0], -(y0 + (j + span) * dx)), new Vector3(x0 + (i + span) * dx, SPAN[which][1], -(y0 + j * dx)));
      const under = new Box3(new Vector3(box.min.x, -box.max.y, box.min.z), new Vector3(box.max.x, -box.min.y, box.max.z));
      const n: Node = { i, j, step, box, under, some: count(i - 1, j - 1, i + span + 2, j + span + 2) > 0 };
      if (n.some && step > 1) n.kids = [0, 1].flatMap((b) => [0, 1].map((a) => node(i + (a * span) / 2, j + (b * span) / 2, step / 2)));
      return n;
    };
    const top = 2 ** (LEVELS - 1);
    for (let j = 0; j < ny; j += CELLS * top) for (let i = 0; i < nx; i += CELLS * top) this.roots.push(node(i, j, top));
  }

  /** Chooses the squares the eye needs now, and tells each how coarse its neighbours are. */
  choose(eye: Vector3, frustum: Frustum, dx: number): void {
    const chosen: Node[] = [];
    const visit = (node: Node) => {
      if (!node.some || !(frustum.intersectsBox(node.box) || frustum.intersectsBox(node.under))) return;
      const near = Math.min(node.box.distanceToPoint(eye), node.under.distanceToPoint(eye));
      if (node.kids && near < SPLIT * CELLS * node.step * dx) for (const k of node.kids) visit(k);
      else chosen.push(node);
    };
    for (const r of this.roots) visit(r);
    // Each square of the finest size knows the step of the chosen square it lies in.
    const steps = new Map<number, number>();
    const key = (u: number, v: number) => u * 4096 + v;
    for (const c of chosen) for (let v = 0; v < c.step; v++) for (let u = 0; u < c.step; u++) steps.set(key(c.i / CELLS + u, c.j / CELLS + v), c.step);
    const tiles = this.tiles.array as Float32Array;
    const edges = this.edges.array as Float32Array;
    const n = Math.min(chosen.length, tiles.length / 3);
    for (let k = 0; k < n; k++) {
      const c = chosen[k]!;
      const [u, v] = [c.i / CELLS, c.j / CELLS];
      const by = (uu: number, vv: number) => Math.max(1, (steps.get(key(uu, vv)) ?? c.step) / c.step);
      tiles.set([c.i, c.j, c.step], k * 3);
      edges.set([by(u - 1, v), by(u, v - 1), by(u + c.step, v), by(u, v + c.step)], k * 4);
    }
    (this.mesh.geometry as InstancedBufferGeometry).instanceCount = n;
    for (const a of [this.tiles, this.edges]) {
      a.needsUpdate = true;
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
    }
  }
}

export class Skins {
  readonly group = new Group();
  private readonly skins: Skin[];
  private readonly frustum = new Frustum();
  private readonly vp = new Matrix4();
  readonly uniforms: Shared;

  constructor(shared: Shared, rock: Rock, grain: Texture, bands: Texture, slit: SlitLight, more: Shared) {
    const [x0, y0, dx, nx, ny] = rock.info.grid;
    const top = heights(rock.top, nx, ny);
    const stump = heights(rock.stump, nx, ny);
    const lip = heights(lipOf(rock), nx, ny);
    this.uniforms = {
      uGrid: { value: new Vector4(x0, y0, dx, 0) },
      uShore: { value: stump },
      uCells: { value: { x: nx, y: ny } },
      uDrop: { value: 0 },
      uGrain: { value: grain },
      uBands: { value: bands },
      uSlit: { value: slit.texture },
      uSlitAt: { value: new Vector4(...slit.at.slice(0, 4)) },
      uSlitLevel: { value: { x: slit.at[4] - 1, y: slit.at[4] } },
      uWindow: { value: new Vector3(0.16, 0.15, 0.24) },
      ...more,
    };
    const base = square();
    const make = (which: Which, h: DataTexture, layT: DataTexture) =>
      new ShaderMaterial({
        defines: { WHICH: which === 'top' ? 0 : which === 'stump' ? 1 : 2 },
        uniforms: { ...shared, ...this.uniforms, uH: { value: h }, uLip: { value: lip }, uLay: { value: layT } },
        vertexShader: VERT,
        fragmentShader: FRAG,
        side: DoubleSide,
      });
    const layTop = lay(rock.top, nx, ny, dx);
    const layStump = lay(rock.stump, nx, ny, dx);
    this.skins = [
      new Skin('top', (k) => !Number.isNaN(rock.top[k]!), make('top', top, layTop), base, rock),
      new Skin('stump', () => true, make('stump', stump, layStump), base, rock),
      new Skin('roof', (k) => Number.isNaN(rock.stump[k]!), make('roof', top, layStump), base, rock),
    ];
    for (const s of this.skins) this.group.add(s.mesh);
  }

  /** Before each frame: the mountain's place, and the squares the eye needs. */
  update(camera: { position: Vector3; projectionMatrix: Matrix4; matrixWorldInverse: Matrix4 }, drop: number, level: number): void {
    this.uniforms.uDrop!.value = drop;
    (this.uniforms.uSlitLevel!.value as { x: number }).x = level;
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.vp);
    const eye = camera.position;
    for (const s of this.skins) s.choose(eye, this.frustum, (this.uniforms.uGrid!.value as Vector4).z);
  }
}
