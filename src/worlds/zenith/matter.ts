import { DoubleSide, FrontSide, ShaderMaterial, type Texture } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { HAZE } from './air';
import { DUSK_GAIN, STRENGTH } from './hours';
import type { Box } from './world';

/** Noise in metres and small tools. uBillow is the cloud's own cube: heaps in r, soft noise in g. */
export const TOOLS = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uBillow;
float soft(vec3 p) { return textureLod(uBillow, p * 0.25, 0.0).g; }
float softAt(vec3 p, float lod) { return textureLod(uBillow, p * 0.25, lod).g; }
float ramp(float v, float a, float b) { return clamp((v - a) / (b - a), 0.0, 1.0); }
vec3 hash33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
`;

/** Traced light as it is stored, for whichever hour it is. */
export const STORED = /* glsl */ `
uniform float uDusk;
vec3 stored(vec3 day, vec3 dusk) { return mix(day * day * day * ${(4 * STRENGTH).toFixed(4)}, dusk * dusk * dusk * ${(0.8 * STRENGTH * DUSK_GAIN).toFixed(4)}, uDusk); }
`;

/** Every surface: its place in the world, also when it is drawn upside down into the marsh's mirror. */
export const PLACE = /* glsl */ `
uniform float uReflect;
uniform vec3 uLo;
uniform vec3 uSize;
varying vec3 vP;
varying vec3 vMirror;
void place(vec4 w) { vMirror = w.xyz; vP = w.xyz; if (uReflect > 0.5) vP.y = -vP.y; gl_Position = projectionMatrix * viewMatrix * w; }
vec3 turned(mat3 m, vec3 n) { vec3 v = normalize(m * n); if (uReflect > 0.5) v.y = -v.y; return v; }
`;
export const SEEN = /* glsl */ `
uniform float uReflect;
varying vec3 vP;
varying vec3 vMirror;
vec3 eyeWay() { return normalize((uReflect > 0.5 ? vMirror : vP) - cameraPosition); }
vec3 throughAir(vec3 c) { vec3 d = (uReflect > 0.5 ? vMirror : vP) - cameraPosition; float t = length(d); return hazeOver(c, d / t, t); }
`;

const BONE_VERT = /* glsl */ `
${PLACE}
${STORED}
attribute vec3 aDay;
attribute vec3 aDusk;
varying vec3 vOwn;
varying vec3 vN;
varying vec3 vLight;
void main() {
  vOwn = uLo + position.xyz * uSize;
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  vN = turned(mat3(m), normal.xyz);
  vLight = stored(aDay, aDusk);
  place(m * vec4(vOwn, 1.0));
}
`;

/** Bone: grown, a little uneven, stained in runs, and thin enough at its edges to let some light through. */
const BONE_FRAG = /* glsl */ `
${AIR}
${HAZE}
${TOOLS}
${SEEN}
uniform sampler2D uGrain;   // the kit's bone, four metres wide: its tilt in red and green, how light it is in blue
uniform float uPxPerRad;
varying vec3 vOwn;
varying vec3 vN;
varying vec3 vLight;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  vec3 n = normalize(vN), v = -eyeWay();
  if (dot(n, v) < 0.0) n = -n;
  float px = distance(vP, cameraPosition) / uPxPerRad;
  float a = softAt(vOwn * vec3(0.055, 0.055, 0.0121), max(log2(px * 0.055 * 16.0), 0.0));
  float near = 1.0 - smoothstep(0.25, 1.4, px);
  float b = near > 0.0 ? softAt(vOwn * 0.9, max(log2(px * 0.9 * 16.0), 0.0)) : 0.5;
  vec3 c = mix(vec3(0.96, 0.90, 0.80), vec3(0.72, 0.62, 0.50), ramp(a, 0.38, 0.62));
  c = mix(c, vec3(0.42, 0.385, 0.33), 0.18 * ramp(b, 0.54, 0.72));
  // Honey runs through the stone in long thin veins.
  float run = softAt(vOwn * vec3(0.021, 0.021, 0.0072) + 3.1 + 0.22 * a, max(log2(px * 0.021 * 16.0), 0.0));
  c = mix(c, vec3(0.68, 0.42, 0.19), 0.6 * (1.0 - smoothstep(0.0, 0.018 + px * 0.012, abs(run - 0.5))) * (1.0 - smoothstep(2.0, 9.0, px)));
  // Swellings ten metres across and pits under one: they tilt the surface a little toward and away from the light.
  float lod = max(log2(px * 0.16 * 16.0), 0.0);
  vec3 q = vOwn * 0.16;
  float h = softAt(q, lod);
  vec3 g = vec3(softAt(q + vec3(0.12, 0.0, 0.0), lod), softAt(q + vec3(0.0, 0.12, 0.0), lod), softAt(q + vec3(0.0, 0.0, 0.12), lod)) - h;
  if (near > 0.0) { vec3 r = vOwn * 1.7; float l2 = max(log2(px * 1.7 * 16.0), 0.0), k = softAt(r, l2); g += near * 0.16 * (vec3(softAt(r + vec3(0.12, 0.0, 0.0), l2), softAt(r + vec3(0.0, 0.12, 0.0), l2), softAt(r + vec3(0.0, 0.0, 0.12), l2)) - k); }
  vec3 world = vec3(g.x, g.z, -g.y);
  world -= n * dot(world, n);
  vec3 way = normalize(vec3(uSunDir.x, 0.75, uSunDir.z));
  float tilt = clamp(1.0 - dot(world, way) * 2.6, 0.5, 1.6);
  // Up close it is laid down in fibres, with pits and healed cracks.
  float close = 1.0 - smoothstep(0.02, 0.16, px);
  if (close > 0.0) {
    vec3 w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z;
    vec3 q = vP * 0.25 + (a - 0.5) * 0.35;
    vec3 t0 = texture(uGrain, q.zy).rgb, t1 = texture(uGrain, q.zx * 1.07).rgb, t2 = texture(uGrain, q.xy * 0.93).rgb;
    float l = t0.b * w.x + t1.b * w.y + t2.b * w.z;
    c *= mix(1.0, pow(l / 0.793, 1.3), close);
    vec3 g3 = vec3(0.0, t0.g - 0.5, t0.r - 0.5) * w.x + vec3(t1.g - 0.5, 0.0, t1.r - 0.5) * w.y + vec3(t2.r - 0.5, t2.g - 0.5, 0.0) * w.z;
    g3 -= n * dot(g3, n);
    tilt = clamp(tilt * (1.0 + dot(g3, way) * 1.9 * close), 0.35, 1.9);
    // Skin has a dull sheen where the low sun grazes it.
    tilt += close * 0.25 * pow(max(dot(reflect(-v, normalize(n + g3 * 0.8)), uSunDir), 0.0), 14.0);
  }
  vec3 col = c * vLight * tilt * 0.7;
  // Light that has come through: alabaster glows at its edges, warmest with the sun behind it.
  float thin = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.0);
  col += vec3(0.95, 0.8, 0.62) * vLight * 0.2 * thin + uSunCol * vec3(0.30, 0.17, 0.10) * thin * pow(max(dot(-v, uSunDir) * 0.5 + 0.5, 0.0), 3.0);
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`;

/** The light on a town's walls, from an atlas: at is the turn about its axis, 0 to 1, and storeys down. Needs STORED. */
export const WALL_LIGHT = /* glsl */ `
uniform vec4 uTile;         // where its light lies in the atlas, in texels, and how many texels go round it
uniform sampler2D uWallDay;
uniform sampler2D uWallDusk;
vec3 wallLight(vec2 at) {
  vec2 uv = (uTile.xy + vec2(at.x * uTile.z, clamp(at.y / 6.0, 0.0, uTile.w)) + 0.5) / vec2(textureSize(uWallDay, 0));
  return stored(textureLod(uWallDay, uv, 0.0).rgb, textureLod(uWallDusk, uv, 0.0).rgb);
}
`;

const ROOMS_VERT = /* glsl */ `
${PLACE}
${STORED}
attribute vec4 aRoom;       // share of the way round, storeys down, share of garden, and the turn about its axis, 0 to 1
attribute float aRound;     // metres round the town here
${WALL_LIGHT}
uniform vec2 uTown;          // its own dice, and how many of its windows it still has: 1 all, 0 none
#ifdef MERGED
attribute vec3 aDay;
attribute vec3 aDusk;
attribute vec2 aTown;
#endif
varying vec3 vOwn;
varying vec3 vN;
varying vec3 vLight;
varying vec3 vRoom;
varying float vRound;
flat varying vec2 vTown;
varying vec3 vWay;          // from the eye, in the town's own frame
void main() {
  vOwn = uLo + position.xyz * uSize;
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  vN = turned(mat3(m), normal.xyz);
#ifdef MERGED
  vLight = stored(aDay, aDusk);
  vTown = aTown;
#else
  vLight = wallLight(vec2(aRoom.w, aRoom.y));
  vTown = uTown;
#ifdef USE_INSTANCING
  vTown.x = fract(vTown.x + float(gl_InstanceID) * 0.618);
#endif
#endif
  vWay = transpose(mat3(m)) * ((m * vec4(vOwn, 1.0)).xyz - cameraPosition);
  vRoom = aRoom.xyz;
  vRound = aRound;
  place(m * vec4(vOwn, 1.0));
}
`;

/**
 * Lit windows, one to a cell of 3.6 by 6 metres. Once a cell is under two pixels it joins its neighbours, twice as wide
 * each time, along and up by turns; the joined cell shows one spark, never under a pixel, that carries what all of them
 * gave. Two sizes blend into each other, so nothing pops, and far off it all runs into a steady glow.
 */
const WINDOWS = /* glsl */ `
flat varying vec2 vTown;     // its own dice, and how many of its windows it still has
vec3 paneColor(float c) { return mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.70, 0.38), c); }
const vec2 CELL = vec2(3.6, 6.0);
// Some quarters are awake and some sleep: that is what still shows of a town from the next one.
float share(vec2 cell) { return (0.04 + 0.47 * ramp(soft(vec3(cell * 0.13, vTown.x * 7.3)), 0.40, 0.60)) * mix(0.25, 1.6, ramp(soft(vec3(cell * vec2(0.022, 0.03), vTown.x * 3.1 + 0.5)), 0.38, 0.62)); }
varying vec3 vRoom;
varying float vRound;
// u is metres along the wall, v metres up it from 0 down. The town narrows and curls, so what stands straight over a
// place on the wall is not the same metre along: lean says how much that shifts a metre up, and all of a storey is
// taken at its own middle, where windows stand upright.
vec3 sparks(vec2 at, float lean, vec2 px, vec2 lv) {
  vec2 n = exp2(lv), C = CELL * n;
  float row = floor(at.y / C.y);
  vec2 u = vec2(at.x + lean * ((row + 0.5) * C.y - at.y), at.y), i = vec2(floor(u.x / C.x), row), f = u - i * C;
  vec3 h = hash33(vec3(i, vTown.x * 91.0 + lv.x * 3.0 + lv.y * 17.0));
  vec2 leaf = i * n + floor(h.xy * n);
  float count = n.x * n.y;
  vec3 r = count > 1.5 ? hash33(vec3(leaf, vTown.x * 91.0)) : h;
  float p = share(leaf) * step(h.z * 0.999, vTown.y) , e = 0.15 + pow(r.y, 2.5);
  if (p <= 0.0) return vec3(0.0);
  if (count < 1.5) {
    if (r.x > p) return vec3(0.0);
    vec2 half_ = vec2(0.38, 0.34) * CELL, w = max(half_, 0.6 * px);
    vec2 d = abs(f - vec2(0.5, 0.46) * CELL);
    vec2 cover = clamp((w - d) / px + 0.5, 0.0, 1.0);
    float all = cover.x * cover.y, close = 1.0 - smoothstep(0.25, 0.6, max(px.x, px.y));
    if (close > 0.0) {
      // An opening is as its people are: an upright eye, bowed out at the middle and pointed at both ends. The lamp hangs high in it.
      float y = min(d.y / 2.45, 1.0), bow = 1.32 * (1.0 - pow(y, 1.8));
      float eye = clamp((bow - d.x) / (px.x * (1.0 + y)) + 0.5, 0.0, 1.0) * step(d.y, 2.45);
      float lit = 0.75 + 0.85 * exp(-dot(vec2(f.x - 1.8, f.y - 4.0), vec2(f.x - 1.8, f.y - 4.0)) * 0.9);
      all = mix(all, eye * lit * 1.2, close);
    }
    return paneColor(r.z) * e * all * (half_.x * half_.y) / (w.x * w.y);
  }
  float on = 1.0 - pow(1.0 - p, count);
  if (r.x > on) return vec3(0.0);
  vec2 rad = max(px * 0.85, vec2(0.38, 0.34) * CELL);
  vec2 spot = clamp((leaf - i * n + 0.5) * CELL, min(rad, C * 0.5), max(C - rad, C * 0.5));
  vec2 d = (f - spot) / rad;
  float spark = max(1.0 - dot(d, d) * 0.55, 0.0);
  float give = count * p / on * (4.0 * 0.38 * 0.34 * CELL.x * CELL.y) / (rad.x * rad.y * 2.85);
  return paneColor(r.z) * spark * give * mix(e, 0.436, 0.5);
}
vec3 windows(vec2 at, float lean, vec2 px) {
  vec2 l = clamp(log2(px * 2.2 / CELL), 0.0, 7.0), a = floor(l), w = smoothstep(0.5, 0.95, l - a);
  vec3 c = vec3(0.0);
  if (w.x < 1.0 && w.y < 1.0) c += (1.0 - w.x) * (1.0 - w.y) * sparks(at, lean, px, a);
  if (w.x > 0.0 && w.y < 1.0) c += w.x * (1.0 - w.y) * sparks(at, lean, px, a + vec2(1.0, 0.0));
  if (w.x < 1.0 && w.y > 0.0) c += (1.0 - w.x) * w.y * sparks(at, lean, px, a + vec2(0.0, 1.0));
  if (w.x > 0.0 && w.y > 0.0) c += w.x * w.y * sparks(at, lean, px, a + 1.0);
  return c;
}
`;

/** Storeys as they are: a pale lip every six metres, and behind it a gallery seven metres deep with the rooms at its back. */
const ROOMS_FRAG = /* glsl */ `
${AIR}
${HAZE}
${TOOLS}
${SEEN}
${WINDOWS}
uniform float uGlow;
uniform vec4 uShape;         // half widths of the town, how far it curls, how long it is
varying vec3 vWay;
varying vec3 vOwn;
varying vec3 vN;
varying vec3 vLight;
float curl(float t) { return t * (1.55 - 1.75 * t); }
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  vec3 n = normalize(vN);
  vec2 u = vec2(vRoom.x * vRound, -vRoom.y * 6.0);
  vec3 flat_ = normalize(vec3(n.x, 0.0, n.z) + vec3(1e-5, 0.0, 0.0)), along = vec3(-flat_.z, 0.0, flat_.x);
  // Of the two ways the surface runs across the screen, the mix that goes one metre up and not aside.
  vec2 ux = dFdx(u), uy = dFdy(u); float hx = dot(dFdx(vP), along), hy = dot(dFdy(vP), along);
  float D = ux.y * hy - uy.y * hx, lean = abs(D) > 1e-9 ? clamp((ux.x * hy - uy.x * hx) / D, -2.0, 2.0) : 0.0;
  vec2 px = max(vec2(length(vec2(dFdx(u.x), dFdy(u.x))), length(vec2(dFdx(u.y), dFdy(u.y)))), 1e-3);
  vec3 lip = vec3(0.72, 0.68, 0.61), back = vec3(0.16, 0.13, 0.10), leaf = vec3(0.016, 0.021, 0.009);
  float green = vRoom.z;
  lip = mix(lip, leaf * 1.6, green);
  // From far off the rooms burn brighter than the air between would leave them, as lit rooms do to an eye at dusk.
  // Where a garden hangs before them fewer lights get through.
  float glow = uGlow * mix(1.0, 0.3, smoothstep(0.1, 0.7, green)) * mix(1.0, 4.0, smoothstep(3000.0, 13000.0, distance(vP, cameraPosition)));
  vec3 near = vec3(0.0), far = vec3(0.0);
  float away = smoothstep(1.2, 2.6, px.y);
  if (away < 1.0) {
    float y = mod(u.y, 6.0);
    float edge = clamp((y - 4.9) / px.y + 0.5, 0.0, 1.0) * clamp((6.0 - y) / px.y + 0.5, 0.0, 1.0);
    // The way in: to the back wall, the floor or the ceiling, whichever the eye meets first. However the town slopes and
    // curls, each storey's back wall is one upright ring seven metres in from where the lip lies at its middle height.
    vec3 w = normalize(vWay);
    float mid = (floor(u.y / 6.0) + 0.5) * 6.0;
    vec2 c = vOwn.xy - vec2(uShape.z * curl(-mid / uShape.w), 0.0), o = c / uShape.xy, out_ = normalize(o / uShape.xy), v = w.xy / uShape.xy;
    float hx = dot(dFdx(vOwn.xy), vec2(-out_.y, out_.x)), hy = dot(dFdy(vOwn.xy), vec2(-out_.y, out_.x)), D = dFdx(vOwn.z) * hy - dFdy(vOwn.z) * hx;
    float ring = length(o), per = abs(D) > 1e-9 ? (mid - u.y) / D : 0.0, lipAt = ring + clamp((dFdx(ring) * hy - dFdy(ring) * hx) * per, -0.1, 0.1);
    float into = max(-dot(w.xy, out_), 0.04), rise = w.z;
    float aa = dot(v, v), bb = dot(o, v), back_ = max(lipAt - 7.0 * length(out_ / uShape.xy), 0.0), root = bb * bb - aa * (ring * ring - back_ * back_);
    float tw = root > 0.0 ? max((-bb - sqrt(root)) / aa, 0.0) : 1e4, tv = rise > 0.0 ? (4.9 - min(y, 4.9)) / max(rise, 1e-3) : y / max(-rise, 1e-3);
    float t = min(tw, tv);
    float deep = min(t * into / 7.0, 1.0);
    vec3 dim = vLight * mix(1.0, 0.22, sqrt(deep));
    if (tw <= tv) {
      vec3 q = vOwn + w * tw;
      float cells = max(floor((vRound + clamp((dFdx(vRound) * hy - dFdy(vRound) * hx) * per, -24.0, 24.0)) / CELL.x), 8.0);
      near = back * dim + windows(vec2(atan(q.y / uShape.y, (q.x - uShape.z * curl(-mid / uShape.w)) / uShape.x) / 6.2831853 * cells * CELL.x, q.z), 0.0, px) * glow;
    } else {
      vec3 warm = vec3(1.0, 0.55, 0.22) * uGlow * 0.045 * deep * vTown.y;
      near = mix(lip * 0.8, leaf, green * step(rise, 0.0)) * (dim + warm);
    }
    near = mix(near, lip * vLight, edge);
  }
  if (away > 0.0) far = mix(back * vLight * 0.35, lip * vLight, 0.27) + windows(u, lean, px) * glow * 0.78;
  gl_FragColor = vec4(throughAir(mix(near, far, away)), 1.0);
}
`;

const PLAIN_VERT = /* glsl */ `
${PLACE}
varying vec3 vN;
varying vec3 vOwn;
varying vec3 vLight;
#ifdef USE_INSTANCING
attribute vec3 iLight;     // the light on it, as a share of what falls from an open sky
#endif
uniform vec3 uFlat;
void main() {
  vOwn = uLo + position.xyz * uSize;
  mat4 m = modelMatrix;
  vLight = uFlat;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
  vLight = iLight;
#endif
  vN = turned(mat3(m), normal.xyz);
  place(m * vec4(vOwn, 1.0));
}
`;

/** What stands without traced light: iron, and stand-ins near an eye. Lit by the sky above, the floor of cloud below and the low sun. */
const PLAIN_FRAG = /* glsl */ `
${AIR}
${HAZE}
${TOOLS}
${SEEN}
uniform vec3 uAlbedo;
uniform float uShine;
uniform float uRings;
uniform sampler2D uGrain;
varying vec3 vN;
varying vec3 vOwn;
varying vec3 vLight;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  vec3 n = normalize(vN), v = -eyeWay();
  if (dot(n, v) < 0.0) n = -n;
  vec3 e = mix(uGround, uAmb, n.y * 0.5 + 0.5) * vLight * 0.6 + uSunCol * 0.2 * max(dot(n, uSunDir), 0.0);
  float px = length(fwidth(vP));
  vec3 c = uAlbedo * mix(0.72, 1.22, softAt(vP * 0.9, max(log2(px * 14.0), 0.0)));
  vec3 w = n;
  float rough = 0.0;
  if (uRings > 0.0) {
    // Laid down in growth rings, and wet in places.
    float r = soft(vec3(vP.xz * 0.10, 0.5)) * 90.0 + soft(vec3(vP.xz * 0.8, 1.5)) * 1.1;
    float f = abs(fract(r) - 0.5), lw = fwidth(r);
    float line = smoothstep(0.33, 0.5, f) * (1.0 - smoothstep(0.15, 0.5, lw));
    c *= 1.0 - 0.09 * line;
    // The same pits and cracks as in all the bone here, trodden smooth.
    float close = 1.0 - smoothstep(0.03, 0.25, px);
    if (close > 0.0) c *= mix(1.0, pow(texture(uGrain, vP.xz * 0.21).b / 0.793, 2.0), close);
    float wet = smoothstep(0.42, 0.58, soft(vec3(vP.xz * 0.22, 2.5)));
    rough = 1.0 - wet;
    vec2 g = vec2(soft(vec3(vP.xz * 0.9, 3.5)), soft(vec3(vP.zx * 0.9, 4.5))) - 0.5;
    w = normalize(n + vec3(g.x, 0.0, g.y) * 0.05);
  }
  vec3 r = reflect(-v, w);
  float fres = 0.04 + 0.96 * pow(1.0 - clamp(dot(w, v), 0.0, 1.0), 5.0);
  vec3 env = panoAt(vec3(r.x, abs(r.y), r.z), 3.0 + rough * 2.0);
  gl_FragColor = vec4(throughAir(c * e + env * uShine * fres * mix(0.5, 0.33, rough) + uSunCol * uShine * uRings * 0.5 * mix(0.6, 0.12, rough) * pow(max(dot(r, uSunDir), 0.0), mix(420.0, 60.0, rough))), 1.0);
}
`;

export const sizeOf = (box: Box) => ({ uLo: { value: box.lo }, uSize: { value: box.size } });

export const boneMaterial = (shared: Shared, box: Box, grain: Texture) => new ShaderMaterial({ uniforms: { ...shared, ...sizeOf(box), uGrain: { value: grain } }, vertexShader: BONE_VERT, fragmentShader: BONE_FRAG, side: FrontSide });

export const roomsMaterial = (shared: Shared, box: Box, own: Shared, merged = false) => new ShaderMaterial({ defines: merged ? { MERGED: 1 } : {}, uniforms: { ...shared, ...sizeOf(box), ...own }, vertexShader: ROOMS_VERT, fragmentShader: ROOMS_FRAG, side: DoubleSide });

export const plainMaterial = (shared: Shared, box: Box, look: { albedo: readonly [number, number, number]; shine: number; floor?: Texture; light?: number }) =>
  new ShaderMaterial({ uniforms: { ...shared, ...sizeOf(box), uAlbedo: { value: look.albedo }, uShine: { value: look.shine }, uRings: { value: look.floor ? 1 : 0 }, uGrain: { value: look.floor ?? null }, uFlat: { value: [look.light ?? 0.8, look.light ?? 0.8, look.light ?? 0.8] } }, vertexShader: PLAIN_VERT, fragmentShader: PLAIN_FRAG, side: DoubleSide });
