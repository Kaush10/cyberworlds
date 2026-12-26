import { CustomBlending, DoubleSide, DstColorFactor, FrontSide, type IUniform, LessDepth, ShaderMaterial, type Side, ZeroFactor } from 'three';
import { type Shared, WET_FLOOR } from '../../render/matter';
import { AIR } from '../../render/optics';
import { BEAT } from './beat';

/** The uniforms only this world has, shared by every shader in it. */
export type Forge = Shared;

/** Every matter there is, in the order export.py lists it. The kit's files name theirs from here. The first twelve are plated iron and stone. */
const MATTER = ['iron', 'wall', 'tread', 'plate', 'rib', 'under', 'steel', 'chestwall', 'slab', 'block', 'city', 'slot', 'tile', 'chest', 'split', 'lit', 'rod', 'grease', 'spill', 'body', 'lamp', 'bar', 'arc', 'hot', 'ember', 'pour', 'melt', 'water'] as const;
export type Matter = (typeof MATTER)[number];
export function matter(name: string): number {
  const i = (MATTER as readonly string[]).indexOf(name);
  if (i < 0) throw new Error(`World VI has no matter called "${name}". There are: ${MATTER.join(', ')}.`);
  return i;
}
const is = (name: Matter) => `vMat == ${matter(name)}`;

/** Lamps close enough to light what stands about them. */
export const NEAR_LAMPS = 8;

/**
 * The light and air of the forge. The sun is behind the ball: what reaches a place is the thin ring round it, the slab
 * that comes through the seam, and, outside the ball's own shadow, the glow the smoke throws back.
 */
export const FORGE = /* glsl */ `
#ifndef FORGE_GLSL
#define FORGE_GLSL
uniform float uWetY;       // the height of the wet deck that has a mirror of its own just now
uniform float uBeat;       // beats since the world began; its fraction is the beat itself
uniform float uWork;       // 1 while the hammers work, 0 when they have stopped
uniform vec3 uBall;        // the ball's middle
uniform vec2 uGapHalf;     // half the seam's width, and the ball's radius
uniform vec3 uRake;        // where the smoke's glow stands for this eye
uniform float uRakeK;
uniform vec4 uShore;       // the ring's light thrown back off the water, by the hammers: from where, how strong
uniform float uSeamK;
uniform float uRingK;
uniform vec3 uSkyLit;      // the sky about the hidden sun
uniform vec3 uSunWay;      // toward the sun, hidden or not
uniform float uWindows;
uniform int uFireCount;
uniform vec4 uFireAt[${NEAR_LAMPS}];
uniform vec3 uFireCol[${NEAR_LAMPS}];

/** 0 inside the shadow the ball throws down the bowl, 1 clear of it. */
float clearOfBall(vec3 p) {
  vec3 d = p - uBall;
  float along = dot(d, uSunWay);
  float off = length(d - uSunWay * along);
  return along > 0.0 ? 1.0 : smoothstep(560.0, 900.0, off);
}

/** The light of a blow as it comes to a place so many metres off: it runs out over the stone, slow enough to be seen going. */
float blow(float off) {
  float f = fract(uBeat - off / 330.0);
  float warn = smoothstep(0.49, 0.8, fract(uBeat)) * uWork;
  return 0.4 + 1.65 * warn + 7.0 * exp(-f * 7.0) * smoothstep(0.0, 0.05, f) * uWork * (1.0 + min(off, 100.0) / 40.0) * (1.0 - smoothstep(180.0, 330.0, off));
}

/** The lamps of the bowl hang on the hammers' line: each blow draws them down, and the dip runs out through the steel. */
float pulse(vec3 p) {
  float late = distance(p, vec3(-600.0, 14.0, 560.0)) / 5000.0 / ${BEAT.toFixed(1)};
  float f = fract(uBeat - late);
  return 1.0 - 0.32 * uWork * exp(-f * 7.0) * smoothstep(0.0, 0.03, f);
}

/** Irradiance over pi from the seam: a slab of light as wide as the gap, with the lips' own soft edges. */
float seamAt(vec3 p) {
  float a = abs(p.x - uBall.x);
  float D = abs(p.z - uBall.z);
  float k = D / max(D - uGapHalf.y, 1.0);
  float edge = D > uGapHalf.y ? a + (uGapHalf.x - a) * k : (a < uGapHalf.x ? 1e4 : -1e4);
  return clamp((min(uGapHalf.x, edge) + uGapHalf.x) / (2.0 * uGapHalf.x), 0.0, 1.0);
}

struct Lit { vec3 e; vec3 s; vec3 g; };

void addLight(inout Lit o, vec3 n, vec3 v, float a2, vec3 L, vec3 c) {
  float nl = dot(n, L);
  if (nl <= 0.0) return;
  o.e += c * nl;
  vec3 h = normalize(L + v);
  float ndh = max(dot(n, h), 0.0);
  float d = ndh * ndh * (a2 - 1.0) + 1.0;
  o.s += c * nl * a2 / (4.0 * d * d * max(max(dot(n, v), nl), 0.12));
}

/** How much of the bowl's sky a place under the tally's gallery sees. */
float sheltered(vec3 p) {
  float r = length(p.xz);
  float in_ = smoothstep(2131.0, 2140.0, r) * step(r, 2152.0) * step(371.0, p.y) * step(p.y, 400.0);
  if (in_ == 0.0) return 1.0;
  float a = atan(p.x, -p.z);
  return 1.0 - 0.7 * in_ * step(-2.60, a) * step(a, -2.04);
}

/** All the light at a place, in radiance a white face would give back, and its gleam for one roughness. */
Lit light(vec3 p, vec3 n, vec3 v, float rough, float open) {
  Lit o;
  open *= sheltered(p) * underBody(p, n);
  float up = dot(n, uSunWay) * 0.5 + 0.5;
  o.e = mix(uGround, mix(uAmb, uSkyLit, up * up * up), n.y * 0.5 + 0.5) * open;
  // Ten million lamps light the smoke, and the smoke what faces it: a little from everywhere, most from below.
  o.e += vec3(0.115, 0.081, 0.058) * (0.68 - 0.26 * n.y) * uWindows * open;
  // Close to the eye the lamps of the street itself, too many and too small to count.
  o.e += vec3(0.19, 0.12, 0.074) * (1.9 - 0.9 * abs(n.y)) * uWindows * (1.0 - smoothstep(30.0, 260.0, distance(p, cameraPosition)));
  o.s = o.g = vec3(0.0);
  float a2 = max(rough * rough, 0.02); a2 *= a2;
  vec3 b = uBall - p;
  float d2 = dot(b, b);
  vec3 L = b * inversesqrt(d2);
  if (uSeamK > 0.0 && d2 < 384400.0) {
    // Between the lips the white is all there is: a whole wall of it, on the sun's side.
    float in_ = 1.0 - smoothstep(20.0, 110.0, abs(p.x - uBall.x));
    float face = dot(n, uSunWay);
    // It comes back warm off every lit room, so that no face there is ever black.
    o.e += in_ * (vec3(1.0, 0.98, 0.95) * 1.6 * max(0.0, face * 0.75 + 0.25) + vec3(1.15, 0.93, 0.76));
    float graze = max(dot(reflect(-v, n), uSunWay), 0.0);
    o.s += vec3(1.0, 0.98, 0.95) * in_ * 2.6 * smoothstep(0.5, 1.0, graze);
  } else if (uSeamK > 0.0) {
    float face = abs(dot(L, vec3(0.0, 0.0, 1.0)));
    addLight(o, n, v, a2, L, vec3(1.0, 0.82, 0.63) * (uSeamK * seamAt(p) * face + uRingK) / max(d2, 9e4));
    vec3 r = uRake - p;
    float r2 = dot(r, r);
    // The glow is wide and soft, and the bowl is full of things to stand behind: what it only grazes it leaves dark.
    addLight(o, n, v, a2, r * inversesqrt(r2), smoothstep(0.12, 0.65, dot(n, r) * inversesqrt(r2)) * vec3(0.93, 0.96, 1.0) * uRakeK * clearOfBall(p) / max(r2, 4e5) * mix(0.35, 1.0, open));
    if (uShore.w > 0.0) {
      vec3 w = uShore.xyz - p;
      float w2 = dot(w, w);
      addLight(o, n, v, a2, w * inversesqrt(w2), vec3(0.95, 0.97, 1.0) * uShore.w * 4e5 / max(w2, 4e5) * open);
    }
  }
  for (int i = 0; i < uFireCount; i++) {
    vec3 l = uFireAt[i].xyz - p;
    float l2 = dot(l, l);
    if (dot(n, l) <= 0.0 || uFireCol[i].r * (uFireAt[i].w > 1.5 ? 4.0 : 1.0) < 0.0015 * l2) continue;
    addLight(o, n, v, a2, l * inversesqrt(l2), uFireCol[i] * (uFireAt[i].w > 1.5 ? blow(sqrt(l2)) : 1.0) / max(l2, 0.4));
  }
#if !defined(PART) && !defined(BODY)
  // The water throws the white back up: a net of light that crawls over whatever hangs low above it. The hammers and
  // their people stand on a deck, which keeps it from them.
  float low = (1.0 - smoothstep(25.0, 110.0, p.y)) * (0.5 - 0.6 * n.y);
  if (low > 0.0 && uSeamK > 0.0 && dot(p.xz, p.xz) < 1.7e6) {
    float reach = 1.0 - smoothstep(120.0, 420.0, distance(p, cameraPosition));
    float sheen = 1.0;
    if (reach > 0.0) {
      vec2 q = (p.xz + p.y * vec2(0.8, 0.6)) * 0.11;
      q += 0.9 * vec2(noise2(q * 0.7 + uTime * 0.21), noise2(q * 0.7 + 7.3 - uTime * 0.17));
      float a = 1.0 - abs(2.0 * noise2(q + uTime * 0.13) - 1.0), c = 1.0 - abs(2.0 * noise2(q * 1.31 - uTime * 0.16 + 3.1) - 1.0);
      float net = pow(a, 7.0) + pow(c, 7.0);
      sheen = mix(1.0, 0.45 + 2.6 * net, reach);
    }
    o.e += vec3(0.93, 0.97, 1.0) * low * uWork * sheen;
  }
#endif
  // What the melt throws up at the ball, the bridges and the jaws over it.
  vec3 m = vec3(0.0, 60.0, 0.0) - p;
  float m2 = dot(m, m);
  if (m2 < 1e6) addLight(o, n, v, max(a2, 0.05), m * inversesqrt(m2), vec3(1.0, 0.56, 0.32) * uWork * 14000.0 * (1.0 - smoothstep(2.5e5, 1e6, m2)) * smoothstep(0.0, 60.0, p.y - 40.0) / max(m2, 2.5e4));
  if (distance(p, uLampAt) < 40.0) { vec3 l; vec3 e = lampAt(p, l); addLight(o, n, v, a2, l, e); }
  if (uSunCol.g > 0.0 && dot(n, uSunDir) > 0.0) {
    // On the ball itself the shadow is the ball's own turning away, finer than any map of it.
    float ballward = smoothstep(604.0, 625.0, sqrt(d2));
    float own = smoothstep(-0.01, 0.02, dot(-L, uSunDir));
    vec3 sun = uSunCol * (ballward > 0.0 ? mix(own, shadowVis(p + n * 2.5), ballward) : own);
    addLight(o, n, v, a2, uSunDir, sun);
    vec3 h = normalize(uSunDir + v);
    float ndh = max(dot(n, h), 0.0);
    float den = ndh * ndh * (a2 - 1.0) + 1.0;
    // Low light skids: at a graze even rough iron is a mirror.
    o.g = 0.3 * sun * smoothstep(0.0, 0.14, dot(n, uSunDir)) * pow(1.0 - clamp(dot(v, h), 0.0, 1.0), 5.0) * a2 / (4.0 * den * den * max(dot(n, v), 0.12));
  }
  return o;
}

/** The bowl's air between two places: the shared haze, thicker and thinner in slow banks of smoke. */
vec3 smoke(vec3 col, vec3 from, vec3 to) {
  vec3 d = to - from;
  float t = length(d);
  if (t < 1.0) return col;
  float bank = noise2(to.xy * 0.0021 + vec2(uTime * 0.004, to.z * 0.0011)) * 0.62 + noise2(to.zy * 0.0047 + vec2(3.7 - uTime * 0.006, to.x * 0.0017)) * 0.38;
  vec3 T, I;
  // Where the shafts take shaded air away again, the banks lie still: the shafts do not know of them. From above,
  // one looks through them all.
  hazeSeg(from, d / t, t * mix(mix(uShafts < 0.0 ? 0.8 : 0.5, uShafts < 0.0 ? 1.3 : 1.75, smoothstep(0.3, 0.7, bank)), 1.0, max(clamp(uShafts, 0.0, 1.0), smoothstep(0.1, 0.55, abs(d.y) / t))), T, I);
  return col * T + I;
}
#endif
`;

/** Toward the eye; in the mirror only as far as the water, which adds the rest. */
export const SIGHT = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vMirror;
vec3 sight(vec3 col, vec3 p) {
  if (uReflect < 0.5) return smoke(col, cameraPosition, p);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  vec3 w = cameraPosition + (vMirror - cameraPosition) * s;
  return smoke(col, w, p);
}
vec3 toEye() { return normalize(cameraPosition - (uReflect > 0.5 ? vMirror : vP)); }
`;

const VERT = /* glsl */ `
uniform vec3 uSunDir;
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
uniform float uBeat;
attribute vec2 aInfo;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying float vFoot;
varying float vThin;
flat varying int vMat;
flat varying float vRnd;
varying float vHeat;
#ifdef BOX
attribute vec3 iAt;
attribute vec3 iSize;
attribute vec4 iQuat;
vec3 turn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
#endif
#ifdef PART
attribute vec3 iAt;
attribute vec3 iSize;
attribute vec4 iQuat;
attribute float iOwn;
vec3 turn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
#endif
#ifdef BODY
attribute vec3 iAt;
attribute vec4 iQuat;
attribute vec4 iBody;      // size, how far it has rolled, 1 if it wears its tile, its own number
attribute float iFoot;     // the height of the floor under it
attribute vec4 iWarm;      // the hot load near it, and how much of one
attribute vec4 color;
attribute vec2 _limb;      // which limb a point belongs to (3 the core's socket, which hangs level), and how much it is its pad
varying vec3 vTint;
varying vec4 vWarm;
varying vec3 vOwnP;
vec3 turn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
#endif
#ifdef TRAIN
attribute vec3 iAt;        // the head's angle, the rail's radius, its height; or x, y, z of a straight one
attribute vec3 iCar;       // its place in the train, its way round, and 1 where the rail is a ring
/** Two wagon lengths on every beat, with a surge as the blow lands. */
float gone(float beat) { float f = fract(beat); return (floor(beat) + mix(f, 1.0 - pow(1.0 - f, 3.0), 0.55)) * 38.0; }
#endif
/** Metres along a face, and its own patch of the pattern. */
vec2 onFace(vec3 l, vec3 n, vec3 size) {
  vec3 c = l + size * 0.5;
  vec3 a = abs(n);
  return a.x > 0.5 ? vec2(c.z + 35.0 * (n.x > 0.0 ? 1.0 : 3.0), c.y) : a.y > 0.5 ? vec2(c.x + 35.0 * (n.y > 0.0 ? 4.0 : 5.0), c.z) : vec2(c.x + (n.z > 0.0 ? 0.0 : 70.0), c.y);
}
void main() {
  vMat = int(aInfo.x + 0.5);
  vRnd = vHeat = aInfo.y / 255.0;
  vThin = 1.0;
  vFoot = 1e3;
  vec3 n = normal;
  vec3 l = position;
#ifdef BOX
  vec3 size = iSize;
  // What is thinner than a pixel is drawn a pixel wide. Lights are drawn two, and dimmer, or they would jump from sample
  // to sample as the eye moves.
  vec3 mid = (modelMatrix * vec4(iAt, 1.0)).xyz;
  // Only one face of each opposing pair can show. A half turn preserves winding,
  // including in the reflected scene. For a shadow the rays are parallel.
  vec3 toward = isOrthographic ? uSunDir : cameraPosition - mid;
  if (dot(mat3(modelMatrix) * turn(iQuat, n), toward) < 0.0) {
    l *= 2.0 * n.zxy - 1.0;
    n = -n;
  }
  if (uReflect > 0.5) mid.y = 2.0 * uPlane - mid.y;
  float px = (vMat >= ${matter('lamp')} ? 2.2 : 0.9) * distance(mid, cameraPosition) / uPxPerRad;
  size = max(size, vec3(px));
  vThin = sqrt(min(1.0, (iSize.x * iSize.y * iSize.z) / (size.x * size.y * size.z)));
  // The box's own axes are along, across, up; the unit box here is x, y, z, turned as its maker turned it.
  l *= size;
  vec3 b = vec3(iSize.x, iSize.z, iSize.y);
  vUv = onFace(vec3(l.x, l.z, l.y), vec3(n.x, n.z, n.y), b) + floor(vRnd * 255.0) * 5.0;
  l = turn(iQuat, l) + iAt;
  // Nothing here was ever set quite true: low light finds which way each piece leans.
  n = normalize(turn(iQuat, n) + (fract(vRnd * vec3(17.3, 41.7, 93.1)) - 0.5) * 0.09);
#endif
#ifdef PART
  l = turn(iQuat, position * iSize) + iAt;
  n = turn(iQuat, normal / iSize);
  // vHeat stays: a rod's number is its heat, running smoothly along it, the same on every copy
  vRnd = fract(vRnd + iOwn);
  vUv = uv;
#endif
#ifdef BODY
  // A limb that comes under the core sets its pad flat on the ground and leaves it there until the body has gone over it.
  vOwnP = l;
  if (iBody.y != 0.0 && _limb.x < 2.5) {
    float a = 1.5707963 + _limb.x * 2.0943951;
    float d = mod(a + iBody.y - 4.7123890 + 3.1415927, 6.2831853) - 3.1415927;
    float flat_ = -clamp(d, -1.0471976, 1.0471976) * (1.0 - smoothstep(1.0471976, 1.6, abs(d))) * _limb.y;
    vec2 pad = 1.62 * vec2(cos(a), sin(a));
    l.xy = spin(spin(l.xy - pad, flat_) + pad, iBody.y);
    n.xy = spin(n.xy, flat_ + iBody.y);
  }
  if (iBody.z < 0.5 && vMat == ${matter('split')}) vMat = ${matter('under')};
  l = turn(iQuat, l * iBody.x) + iAt;
#ifdef THROWN
  // Laid along the sun's light on to the floor it stands on.
  l += uSunDir * (iFoot + 0.03 - l.y) / uSunDir.y;
#endif
  n = turn(iQuat, n);
  vRnd = iBody.w;
  vUv = uv + iBody.w * 60.0;
  vTint = color.rgb;
  vWarm = iWarm;
#endif
#ifdef TRAIN
  vUv = onFace(l, n, vec3(17.0, 0.0, 5.5)) + iCar.x * 70.0;
  vRnd = fract(iCar.x * 0.618 + iAt.x);
  float run = gone(uBeat) * iCar.y - iCar.x * 19.0 * iCar.y;
  vec2 t = vec2(1.0, 0.0);
  vec3 at = vec3(mod(iAt.x + run + 1500.0, 3000.0) - 1500.0, iAt.y, iAt.z);
  if (iCar.z > 0.5) {
    float a = iAt.x + run / iAt.y;
    t = vec2(cos(a), sin(a));
    at = vec3(iAt.y * t.y, iAt.z, -iAt.y * t.x);
  }
  l = at + vec3(l.x * t.x - l.z * t.y, l.y, l.x * t.y + l.z * t.x);
  n = vec3(n.x * t.x - n.z * t.y, n.y, n.x * t.y + n.z * t.x);
#endif
#ifdef MESHED
  vUv = uv;
#endif
  vec4 w = modelMatrix * vec4(l, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = normalize(mat3(modelMatrix) * n);
  if (uReflect > 0.5) { vP.y = 2.0 * uPlane - vP.y; vN.y = -vN.y; }
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** The first of MATTER, in its order. Colours are the design's: dark, light, plate size, seam, metal, streaks, roughness. */
const LOOKS = [
  ['iron', [0.014, 0.015, 0.017], [0.07, 0.073, 0.078], [12, 6, 0.12], [0.35, 1, 0]],
  ['wall', [0.012, 0.013, 0.015], [0.062, 0.066, 0.073], [24, 15, 0.3], [0.35, 1, 0]],
  ['tread', [0.012, 0.013, 0.014], [0.05, 0.052, 0.056], [9, 9, 0.15], [0.35, 1, 0]],
  ['plate', [0.026, 0.027, 0.029], [0.14, 0.144, 0.15], [14, 14, 0.25], [0.55, 0.6, 0]],
  ['rib', [0.03, 0.031, 0.033], [0.12, 0.12, 0.122], [18, 9, 0.2], [0.35, 1, 0]],
  ['under', [0.003, 0.003, 0.003], [0.01, 0.01, 0.011], [40, 40, 0.4], [0.35, 1, 0]],
  ['steel', [0.32, 0.33, 0.35], [0.6, 0.61, 0.63], [60, 60, 0.4], [0.9, 0.5, 0.3]],
  ['chestwall', [0.008, 0.008, 0.009], [0.03, 0.03, 0.032], [6, 4, 0.05], [0.35, 1, 0]],
  ['slab', [0.018, 0.019, 0.021], [0.085, 0.088, 0.094], [46, 31, 0.4], [0.3, 1.5, 0]],
  ['block', [0.016, 0.017, 0.019], [0.075, 0.076, 0.08], [17, 11, 0.14], [0.3, 1.2, 0]],
  ['city', [0.016, 0.017, 0.019], [0.075, 0.076, 0.08], [15, 12, 0.12], [0.3, 1, 0]],
  ['slot', [0.016, 0.017, 0.019], [0.075, 0.076, 0.08], [15, 12, 0.12], [0.3, 1, 0]],
] as const;

const v3 = (c: readonly number[]) => `vec3(${c.map((x) => x.toFixed(4)).join(', ')})`;

const FRAG = /* glsl */ `
${AIR}
${FORGE}
${SIGHT}
${WET_FLOOR}
varying vec3 vN;
varying vec2 vUv;
varying float vFoot;
varying float vThin;
#ifdef OUTSIDE
const int vMat = ${matter('tread')};   // known here, so nothing of the other surfaces is left in the shader
#else
flat varying int vMat;
#endif
flat varying float vRnd;
varying float vHeat;
#ifdef BODY
varying vec3 vTint;
varying vec4 vWarm;
varying vec3 vOwnP;
#endif
const vec3 LO[12] = vec3[12](${LOOKS.map((l) => v3(l[1])).join(', ')});
const vec3 HI[12] = vec3[12](${LOOKS.map((l) => v3(l[2])).join(', ')});
const vec3 PLATE[12] = vec3[12](${LOOKS.map((l) => v3(l[3])).join(', ')});
const vec3 SORT[12] = vec3[12](${LOOKS.map((l) => v3(l[4])).join(', ')});

/** Share of a pixel, w wide about x, that lies inside a..b. */
float cover(float x, float w, float a, float b) { return clamp(min(b, x + w * 0.5) - max(a, x - w * 0.5), 0.0, w) / w; }
/** How near a place in old clay is to a crack, 0 to 1: the web between scattered cells, w wide. */
float crackAt(vec3 q, float w) {
  vec3 id = floor(q);
  vec3 f = q - id;
  float a = 9.0;
  float b = 9.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(x, y, z);
    vec3 c = id + g;
    vec3 d = g + vec3(hash22(c.xy + c.z * 17.0), hash12(c.yz + c.x * 31.0)) - f;
    float e = dot(d, d);
    if (e < a) { b = a; a = e; } else b = min(b, e);
  }
  return 1.0 - smoothstep(w * 0.3, w, sqrt(b) - sqrt(a));
}

/** Where the city is up and where it sleeps: whole quarters, 0 to 1. */
float awake(vec3 p) {
  float a = noise2(vec2(p.x + p.z * 0.35, p.y * 1.4 - p.z * 0.6) * 0.0075) * 0.6 + noise2(vec2(p.z - p.x * 0.4, p.y * 1.4 + p.x * 0.5) * 0.016 + 4.0) * 0.4;
  return smoothstep(0.38, 0.66, a);
}
/** One size of window: x how much light, y how much of the pixel is glass, z how warm. */
vec3 pane(vec2 uv, vec2 fw, vec2 cell, vec2 id0, float lit) {
  vec2 g = uv / cell;
  vec2 id = floor(g);
  vec2 f = g - id;
  vec2 w = fw / cell * 1.3;
  float glass = cover(f.x, w.x, 0.16, 0.84) * cover(f.y, w.y, 0.38, 0.70);
  vec2 h = hash22(id + id0);
  float row = hash12(vec2(id.y * 1.7 + 3.0, id0.x + id0.y));
  float on = step(h.x, (0.15 + 1.5 * row) * lit);
  return vec3(glass * on * (0.3 + row * row), glass, h.y);
}

/**
 * The windows of a wall. Where a window would be finer than the picture can hold, several give way to one of the same
 * share of light, a level at a time, so the far wall stays a field of steady sparks at any distance.
 */
vec3 windows(vec2 uv, vec2 cell, float seed, float lit) {
  vec2 fw = max(vec2(length(vec2(dFdx(uv.x), dFdy(uv.x))), length(vec2(dFdx(uv.y), dFdy(uv.y)))), vec2(1e-3));
  vec2 level = max(log2(fw * vec2(2.6, 3.4) / cell), 0.0);
  vec2 k = floor(level);
  vec2 f = smoothstep(0.0, 1.0, level - k);
  vec2 c = cell * exp2(k);
  vec2 id = vec2(seed * 911.0, seed * 353.0) + k * 17.0;
  vec3 o = pane(uv, fw, c, id, lit) * (1.0 - f.x) * (1.0 - f.y);
  if (f.x > 0.0) o += pane(uv, fw, c * vec2(2.0, 1.0), id + vec2(17.0, 0.0), lit) * f.x * (1.0 - f.y);
  if (f.y > 0.0) o += pane(uv, fw, c * vec2(1.0, 2.0), id + vec2(0.0, 17.0), lit) * (1.0 - f.x) * f.y;
  if (f.x * f.y > 0.0) o += pane(uv, fw, c * 2.0, id + 17.0, lit) * f.x * f.y;
  return o;
}

#ifdef OUTSIDE
/**
 * The forge from outside. Its wall stands on buttresses, floodlit from their feet, with the galleries of the watch
 * between them; from under it the slag runs down the spoil, still glowing, past the lights of whoever lives on it.
 */
vec3 outside(vec3 p, vec3 n, float foot, inout vec3 albedo) {
  float r = length(p.xz), round_ = atan(p.z, p.x) * 3300.0;
  if (r < 3312.0) {
    float bay = abs(fract(round_ / 86.4) - 0.5) * 86.4, h = p.y - 690.0;
    float pier = 1.0 - smoothstep(6.0 - foot, 9.0 + foot, bay), edge = 1.0 - smoothstep(0.0, 4.0 + foot, abs(bay - 8.0));
    float string_ = 1.0 - smoothstep(0.6, 2.2 + foot, abs(fract(h / 52.0) - 0.5) * 52.0);
    albedo *= mix(0.62, 1.5, pier) * (1.0 - 0.6 * edge * (1.0 - pier)) * (1.0 - 0.45 * string_);
    vec3 win = windows(vec2(round_, h), vec2(9.6, 13.0), 0.37, 0.10 + 0.5 * awake(p)) * step(24.0, h) * (1.0 - pier);
    albedo = mix(albedo, vec3(0.005), win.y * 0.8);
    vec3 flood = vec3(1.0, 0.56, 0.24) * exp(-pow(abs(bay) / 17.0, 2.0)) * (exp(-h / 58.0) * 1.5 + 0.12);
    float cornice = 1.0 - smoothstep(0.0, 3.0 + foot, abs(h - 200.0));
    return (mix(vec3(1.0, 0.5, 0.18), vec3(1.0, 0.78, 0.54), win.z) * win.x * 4.2 + albedo * flood * 7.0 + vec3(1.0, 0.62, 0.3) * cornice * 0.5) * uWindows;
  }
  float a = atan(p.z, p.x), out_ = r - 3300.0;
  albedo *= 0.45 + 0.9 * noise2(vec2(a * 260.0, r * 0.004));
  // Each run wanders as it goes, and has crusted over in plates.
  float bed = abs(noise2(vec2(a * 21.0 + 0.6 * noise2(vec2(r * 0.0017, a * 9.0)), r * 0.00042)) - 0.5);
  float wide = 0.010 * smoothstep(-40.0, 900.0, out_) + 0.004, soft = foot * 0.0011 + 0.002;
  float run = 1.0 - smoothstep(wide - soft, wide + soft, bed), crust = noise2(p.xz * 0.031 - vec2(cos(a), sin(a)) * uTime * 0.02) * 0.6 + noise2(p.xz * 0.011) * 0.4;
  float heat = run * (1.0 - smoothstep(0.34, 0.62, crust)) * exp(-out_ / 2600.0) * smoothstep(0.0, 60.0, out_);
  float near = exp(-bed * 26.0) * exp(-out_ / 2200.0);
  vec3 glow = (mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.52, 0.16), heat) * heat * 5.5 + albedo * vec3(1.0, 0.27, 0.07) * near * 5.0) * (0.35 + 0.65 * uWork) * min(uWindows, 1.0);
  float hamlet = smoothstep(0.55, 0.72, noise2(p.xz * 0.0021 + 7.0)) * (1.0 - run) * smoothstep(150.0, 500.0, out_);
  // Lanes that bend with the ground, and small lamps along them.
  vec2 lane = vec2(0.82 * p.x - 0.57 * p.z, 0.57 * p.x + 0.82 * p.z) + 90.0 * vec2(noise2(p.xz * 0.004), noise2(p.zx * 0.004 + 5.0));
  vec3 fires = windows(lane, vec2(8.0, 19.0), 0.61, 0.42 * hamlet);
  return glow + mix(vec3(1.0, 0.46, 0.15), vec3(1.0, 0.76, 0.5), fires.z) * fires.x * 2.8 * uWindows;
}
#endif

void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane + (uPlane > 0.0 ? 0.06 : -0.05)) discard;   // a floor is not in its own mirror
  float beam = pulse(p) * uWindows;
#ifdef DISTRICT
  // Distant facades and their reflections keep their lit windows. No seams, wet metal or local lamps resolve here.
  vec3 n = normalize(vN);
  vec3 fill = mix(uGround, uAmb, n.y * 0.5 + 0.5) + vec3(0.078, 0.055, 0.039) * uWindows;
  fill += uSunCol * max(0.0, dot(n, uSunDir)) * 0.32;
  vec3 win = windows(vUv, vec2(5.0, 6.0), vRnd, 0.015 + 0.285 * awake(p));
  vec3 glow = mix(vec3(1.0, 0.52, 0.2), vec3(1.0, 0.8, 0.56), win.z) * win.x * 5.0 * beam;
  gl_FragColor = vec4(sight(fill * (0.054 + 0.025 * vRnd) + glow * step(abs(n.y), 0.4), p), 1.0);
#else
  // Lights first: they need no light of their own.
  if (vMat >= ${matter('lamp')}) {
    vec3 c = ${is('lamp')} ? vec3(1.0, 0.72, 0.42) * 14.0 * beam : ${is('bar')} ? vec3(1.0, 0.86, 0.66) * 11.0 * beam : ${is('arc')} ? vec3(0.8, 0.9, 1.0) * 60.0 : ${is('hot')} || ${is('ember')} ? vec3(1.0, 0.84, 0.62) * 16.0 : vec3(1.0, 0.84, 0.62) * 45.0;
    if (${is('melt')}) {
      float d = length(p.xz);
      float n = fbm2(p.xz * 0.045 + uTime * vec2(0.05, 0.03));
      float t = clamp(0.75 * (1.0 - d / 125.0) + (n - 0.5) * 1.8, 0.0, 1.0);
      c = mix(vec3(1.0, 0.22, 0.05), vec3(1.0, 0.74, 0.45), t) * pow(t, 1.8) * 26.0 * mix(0.03 * smoothstep(0.3, 1.0, uWindows), 1.0, uWork) + 0.01;
    }
    if (${is('hot')} || ${is('pour')}) c *= mix(0.02, 0.55 + 2.4 * smoothstep(0.51, 0.9, fract(uBeat)) + 3.0 * exp(-fract(uBeat) * 12.0), uWork);
    // A billet set up for a light goes out with the lamps.
    if (${is('ember')}) c *= uWindows;
    // Scale cools on a billet in flakes.
    if (${is('hot')} || ${is('ember')}) c *= mix(0.1, 1.0, smoothstep(0.33, 0.47, fbm2(vUv * 1.7 + vRnd * 9.0)));
    gl_FragColor = vec4(sight(c * vThin, p), 1.0);
    return;
  }
  if (${is('lit')}) {
    // A slit of light in a block: which of them burn changes from copy to copy and from quarter to quarter.
    vec2 h = hash22(vec2(vRnd * 91.0, vRnd * 57.0));
    float bright = hash12(vec2(vRnd * 37.0, 2.0));
    float on = step(h.x, (0.12 + 0.88 * awake(p)) * 0.8);
    vec3 c = mix(vec3(1.0, 0.52, 0.2), vec3(1.0, 0.8, 0.56), h.y) * on * (0.3 + bright * bright) * 7.0 * beam;
    gl_FragColor = vec4(sight(c + 0.004, p), 1.0);
    return;
  }
  vec3 n = normalize(vN);
  vec3 v = toEye();
#ifndef BODY
  if (dot(n, v) < 0.0) n = -n;
#endif
  vec2 uv = vUv;
  float far = max(length(dFdx(uv)), length(dFdy(uv)));
#ifdef BODY
  if (${is('body')}) far = max(length(dFdx(vOwnP)), length(dFdy(vOwnP)));
#endif
  float open = mix(0.4, 1.0, smoothstep(0.0, 26.0, vFoot));
  vec3 albedo;
  vec3 glow = vec3(0.0);
  float rough = 0.55;
  float metal = 0.0;
  float wet = 0.0;
  if (vMat < 12) {
    vec3 plate = PLATE[vMat];
    vec3 sort = SORT[vMat];
    float row = floor(uv.y / plate.y);
    float gx = uv.x / plate.x + mod(row, 2.0) * 0.5;
    vec2 f = vec2(fract(gx) * plate.x, fract(uv.y / plate.y) * plate.y);
    float w = max(far, 0.01);
    float seam = max(cover(f.x, w, 0.0, plate.z), cover(f.y, w, 0.0, plate.z));
    float own = mix(hash12(vec2(floor(gx), row) + 3.0), 0.5, smoothstep(0.2, 0.7, far / plate.y));
    float big = noiseAt(vec2(p.x + p.y * 0.7, p.z - p.y * 0.4) * 0.03, far * 0.03) * 0.6 + noiseAt(vec2(p.x - p.z * 0.3, p.y + p.z * 0.6) * 0.085 + 5.0, far * 0.085) * 0.4;
    float streak = noiseAt(uv * vec2(0.6, 0.045), far * 0.6) * 0.6 + noiseAt(uv * vec2(1.7, 0.09) + 3.0, far * 1.7) * 0.4;
    float fine = noiseAt(uv * 1.3, far * 1.3) * 0.6 + noiseAt(uv * 4.1, far * 4.1) * 0.4;
    float t = own * 0.28 + big * 0.5 + streak * 0.55 * sort.y + (vRnd - 0.5) * 0.3 + fine * 0.2;
    albedo = mix(LO[vMat], HI[vMat], clamp((t - 0.45) / 0.7, 0.0, 1.0));
    // Near by, the decks and kerbs are pale stone, worn by pads and wet with what the hammers throw off.
    if (${is('tread')}) {
      wet = (1.0 - 0.75 * smoothstep(90.0, 420.0, distance(p, cameraPosition))) * mix(0.3, 1.0, uWindows) * (1.15 * sheltered(p) - 0.15);   // under the tally it is dry, and dark
      albedo = mix(albedo, mix(vec3(0.13, 0.133, 0.138), vec3(0.36, 0.364, 0.37), clamp((t - 0.35) / 0.6, 0.0, 1.0)), wet);
    }
    albedo = mix(albedo, vec3(0.004), seam * 0.75);
    albedo = mix(albedo, vec3(0.06, 0.036, 0.025), 0.16 * smoothstep(0.56, 0.75, noiseAt(uv * 0.21 + 9.0, far * 0.21)) * (${is('steel')} ? 0.2 : 1.0));
    rough = sort.z > 0.0 ? sort.z : mix(0.38, 0.72, clamp((t - 0.4) / 0.7, 0.0, 1.0));
    metal = mix(sort.x, 0.0, wet);
    rough = mix(rough, 0.3, wet * 0.8);
    // Hammered faces, only near enough to be seen.
    float near = 1.0 - smoothstep(0.008, 0.09, far);
    if (near > 0.0 && uReflect < 0.5) {
      vec2 e = vec2(0.04, 0.0);
#define DENT(q) (0.6 * noise2((q).yx * 7.3 + 3.0) + 0.25 * noise2((q) * 19.0))
      float h0 = DENT(uv);
      vec2 slope = vec2(DENT(uv + e.xy), DENT(uv + e.yx)) - h0;
      if (!(${is('tread')})) {
        if (vMat >= ${matter('city')}) albedo *= 1.0 + 1.2 * near;
        // Big plates are made of castings, each cut its own way, beaten flat blow by blow and drawn together by a bead.
        vec2 id = vec2(floor(gx), row);
        vec2 cut = vec2(hash12(id + 7.0), hash12(id + 19.0));
        vec2 to = f - (0.25 + 0.5 * cut) * plate.xy;
        if (cut.x < 0.3) to.x = 9.0;
        if (cut.y < 0.25 || (cut.x >= 0.3 && to.x * (cut.y - 0.6) > 0.0)) to.y = 9.0;
        vec2 bead = (1.0 - smoothstep(0.05, 0.11 + far, abs(abs(to) - 0.09))) * sign(to);
        float joint = max(1.0 - smoothstep(0.02, 0.035 + far, abs(to.x)), 1.0 - smoothstep(0.02, 0.035 + far, abs(to.y)));
        vec2 q = uv * 0.95;
        vec2 face = vec2(0.0);
        float best = 9.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 c = floor(q) + vec2(x, y);
          vec2 o = q - c - vec2(hash12(c + 3.0), hash12(c + 41.0));
          float d = dot(o, o);
          if (d < best) { best = d; face = o + (hash12(c + 11.0) - 0.5) * 0.5; }
        }
        // Where they climb, rows of pads have rubbed it bright; under a joint it weeps.
        float way = hash12(vec2(floor(uv.x / 7.0), floor(uv.y / 41.0)) + 23.0);
        float rung = floor(uv.y / 1.7);
        float slip = hash12(vec2(rung, floor(uv.x / 7.0)) + 5.0);
        vec2 pad = vec2(fract(uv.x / 7.0) * 7.0 - 3.0 - 9.0 * way, fract(uv.y / 1.7) * 1.7 - 0.6 - 0.5 * slip);
        pad.x += (mod(rung, 2.0) - 0.5) * 1.1 + (slip - 0.5) * 0.7;
        float worn = step(way, 0.12) * step(0.15, slip) * (1.0 - smoothstep(0.12, 0.62, length(pad * vec2(1.0, 0.8)))) * near;
        float weep = to.y < 0.0 ? exp(to.y * 0.7) * smoothstep(0.45, 0.8, noise2(vec2(uv.x * 2.3, uv.y * 0.12))) * near : 0.0;
        albedo = mix(albedo * (0.86 + 0.3 * hash12(id + step(0.0, to) * 5.0) * near) * (1.0 - 0.8 * joint * near) * (1.0 - 0.5 * weep), vec3(0.3, 0.29, 0.275), worn * 0.4);
        rough = mix(rough, 0.34, max(worn, weep * 0.6));
        slope += face * 0.75 - bead * 1.6;
      }
      vec3 tx = normalize(cross(vec3(0.0, 1.0, 0.0) + n.yzx * 0.01, n));
      n = normalize(n - (tx * slope.x + cross(n, tx) * slope.y) * 0.16 * near);
    }
#ifdef OUTSIDE
    glow = outside(p, n, max(length(dFdx(p.xz)), length(dFdy(p.xz))), albedo);
#endif
    if (vMat >= ${matter('city')} && abs(vN.y) < 0.4) {
      float busy = 0.05 + 0.95 * awake(p);
      bool slot = ${is('slot')};
      vec3 win = slot ? windows(uv, vec2(4.0, 6.0), vRnd, busy * 0.55) : windows(uv, vec2(5.0, 6.0), vRnd, busy * 0.3);
      glow = mix(vec3(1.0, 0.52, 0.2), vec3(1.0, 0.8, 0.56), win.z) * win.x * (slot ? 7.0 : 5.0) * beam;
      albedo = mix(albedo, vec3(0.005), win.y);
    }
#ifdef TRAIN
    if (${is('city')}) {
      // A coach's light, down both its sides and along its roof: far off it is finer than a pixel, and here its share of one is known.
      vec2 at = mod(uv, 70.0), w = 1.3 * vec2(length(vec2(dFdx(uv.x), dFdy(uv.x))), length(vec2(dFdx(uv.y), dFdy(uv.y))));
      vec2 band = abs(vN.y) < 0.4 ? vec2(4.25, 4.95) : vec2(1.25, 4.25);
      glow += vec3(1.0, 0.72, 0.42) * 14.0 * beam * cover(at.x, w.x, 1.5, 15.5) * cover(at.y, w.y, band.x, band.y);
    }
#endif
  } else if (${is('tile')}) {
    // The tally: a pale fired tile for each person given to the work. Here and there one is missing.
    vec2 cell = vec2(2.2, 1.6);
    vec2 g = uv / cell;
    vec2 w = vec2(max(far, 0.01)) / cell;
    float h = hash12(floor(g) + 2.0);
    float face = cover(fract(g.x), w.x, 0.1, 1.0) * cover(fract(g.y), w.y, 0.12, 1.0) * step(0.08, h);
    float mean = smoothstep(0.35, 0.9, max(w.x, w.y));
    face = mix(face, 0.72, mean);
    float soot = 0.35 + 0.65 * smoothstep(0.3, 0.75, noiseAt(uv * vec2(0.5, 0.03), far * 0.5) * 0.6 + noiseAt(uv * vec2(1.3, 0.05), far * 1.3) * 0.4);
    albedo = mix(vec3(0.012), vec3(0.62, 0.6, 0.55) * soot * mix(0.65 + 0.35 * h, 0.82, mean), face);
    rough = 0.42;
  } else if (${is('rod')}) {
    // Bright steel, stained by heat along its length: clean, then straw, then blue, then burnt.
    float t = vHeat + (noiseAt(uv * vec2(0.6, 0.02), far * 0.6) - 0.5) * 0.3;
    albedo = mix(vec3(0.52, 0.53, 0.55), vec3(0.33, 0.28, 0.21), smoothstep(0.05, 0.3, t));
    albedo = mix(albedo, vec3(0.1, 0.108, 0.135), smoothstep(0.35, 0.6, t));
    albedo = mix(albedo, vec3(0.035, 0.033, 0.034), smoothstep(0.7, 0.95, t));
    rough = mix(0.24, 0.5, clamp(t, 0.0, 1.0));
    metal = 0.95;
  } else if (${is('grease')}) {
    if (noise2(uv * vec2(0.42, 0.035)) < 0.46) discard;
    albedo = vec3(0.006, 0.0055, 0.005);
    rough = 0.42;
  } else if (${is('spill')}) {
    float a = noise2(p.xz * 1.1 + 3.0) - 0.5;
    float b = noise2(p.xz * 2.3 + 8.0) - 0.5;
    float crack = (1.0 - smoothstep(0.0, 0.05, min(abs(a), abs(b) * 1.4))) * smoothstep(0.45, 0.65, noise2(p.xz * 0.45));
    albedo = mix(vec3(0.012, 0.011, 0.011), vec3(0.045, 0.042, 0.04), noise2(p.xz * 1.9));
    glow = vec3(1.0, 0.72, 0.46) * crack * 5.0 * uWork;
#ifdef BODY
  } else if (${is('body')}) {
    vec3 q = vOwnP * 1.7;
    float mottle = noise2(q.xy * 5.0 + q.z * 3.0 + vRnd * 9.0) * 0.55 + noise2(q.zy * 14.0 + q.x * 9.0 + vRnd * 5.0) * 0.45;
    albedo = vTint * (0.55 + 0.9 * mottle) * mix(0.7, 1.25, fract(vRnd * 7.0));
    rough = mix(0.78, 0.55, smoothstep(0.02, 0.09, vTint.g));
    // Pitted like old castings, near enough to see it.
    float near = 1.0 - smoothstep(0.004, 0.05, far);
    if (near > 0.0) {
      vec3 e = vec3(0.05, 0.0, 0.0);
      vec3 b = vOwnP * 1.0 + vRnd * 7.0;
#define PIT(o) (noise2((b + o).xy * 3.1 + (b + o).z * 2.3) + 0.6 * noise2((b + o).zy * 8.0 + (b + o).x * 5.0))
      float h0 = PIT(vec3(0.0));
      vec3 slope = vec3(PIT(e.xyy), PIT(e.yxy), PIT(e.yyx)) - h0;
      n = normalize(n - (slope - n * dot(slope, n)) * 1.1 * near);
      // Heat has cracked them, in patches.
      vec3 c = vOwnP + vRnd * 13.0;
      float patch_ = smoothstep(0.47, 0.6, noise2(c.xy * 0.9 + c.z * 0.7));
      if (patch_ > 0.0) {
        float crack = patch_ * crackAt(c * 1.7 + 0.45 * vec3(noise2(c.xy * 2.5), noise2(c.yz * 2.5), noise2(c.zx * 2.5)), 0.045 + 1.5 * far);
        albedo *= 1.0 - 0.8 * crack * near;
      }
    }
#endif
  } else {
    albedo = mix(vec3(0.6, 0.575, 0.52), vec3(0.26, 0.245, 0.22), smoothstep(0.35, 0.75, noise2(uv * 2.0 + vRnd * 50.0) * 0.6 + noise2(p.xy * 5.0) * 0.4));
    rough = 0.3;
#ifdef BODY
    // The tile, down in the split over the core, lit by the heat of whoever wears it.
    if (${is('split')}) glow = vec3(1.0, 0.9, 0.74) * mix(0.75, 0.12, smoothstep(0.36, 0.64, noise2(vOwnP.xy * 6.0 + vRnd * 40.0))) * uWindows;
#endif
  }
  Lit o = light(p, n, v, rough, open);
#ifdef BODY
  // What the pale wet stone throws back up at whoever stands on it.
  o.e += vec3(0.16, 0.155, 0.15) * (0.75 - 0.45 * n.y) * uWindows * open;
  // The billet in the fork lights the limbs that hold it.
  if (vWarm.w > 0.0) {
    vec3 w = vWarm.xyz - p;
    float w2 = dot(w, w);
    addLight(o, n, v, max(rough * rough * rough * rough, 0.02), w * inversesqrt(w2), vec3(1.0, 0.72, 0.42) * 5.0 * vWarm.w * uWork / (w2 + 0.35));
  }
#endif
  o.e /= 1.0 + 0.3 * wet * o.e.g;   // pale stone right under a lamp keeps its grain
  vec3 f0 = mix(vec3(0.04), albedo, metal);
  float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 r = reflect(-v, n);
  float ru = dot(r, uSunWay) * 0.5 + 0.5;
  vec3 back = mix(uGround, mix(uAmb, uSkyLit, ru * ru * ru), smoothstep(-0.2, 0.4, r.y)) * open;
  back += vec3(0.115, 0.081, 0.058) * (0.68 - 0.26 * r.y) * uWindows * open;
  vec3 col = albedo * (1.0 - metal) * o.e + f0 * o.s + o.g + (f0 + (max(vec3(1.0 - rough), f0) - f0) * fres) * back;
  if (wet > 0.0 && uReflect < 0.5 && uFloorOn > 0.0 && abs(p.y - uWetY) < 0.3 && vN.y > 0.9) col = mix(col, wetFloor(col, p, v, 0.0), wet * uFloorOn);
  gl_FragColor = vec4(sight(col + glow, p), 1.0);
#endif
}
`;

export type Kind = 'BOX' | 'PART' | 'BODY' | 'TRAIN' | 'MESHED';

/** How each kind throws its shadow: the same places, nothing but depth. */
export function forgeShadow(shared: Shared, forge: Forge, kind: Kind): ShaderMaterial {
  return new ShaderMaterial({ defines: { [kind]: 1 }, uniforms: { ...shared, ...forge } as Record<string, IUniform>, vertexShader: VERT, fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', side: DoubleSide });
}

/** The one material of the forge's iron, stone, windows and lamps; matter and random number ride on the geometry. */
export function forgeMaterial(shared: Shared, forge: Forge, kind: Kind | 'DISTRICT' | 'OUTSIDE', side: Side = FrontSide): ShaderMaterial {
  return new ShaderMaterial({ defines: kind === 'DISTRICT' ? { PART: 1, DISTRICT: 1 } : kind === 'OUTSIDE' ? { MESHED: 1, OUTSIDE: 1 } : { [kind]: 1 }, uniforms: { ...shared, ...forge } as Record<string, IUniform>, vertexShader: VERT, fragmentShader: FRAG, side });
}

/**
 * The shadow a body throws on its floor under an open sun: the body itself, laid flat. Every point of the floor has one
 * depth, worked out from the pixel, so where limbs cross their shadows do not darken twice.
 */
export function thrownShadow(shared: Shared, forge: Forge): ShaderMaterial {
  return new ShaderMaterial({
    defines: { BODY: 1, THROWN: 1 },
    uniforms: { ...shared, ...forge } as Record<string, IUniform>,
    vertexShader: VERT.replace('void main() {', 'flat varying float vFloor;\nvoid main() {\n  vFloor = iFoot + 0.03;'),
    fragmentShader: `${AIR}
uniform mat4 projectionMatrix;
flat varying float vFloor;
varying vec3 vP;
void main() {
  vec3 d = vP - cameraPosition;
  vec3 at = cameraPosition + d * (vFloor - cameraPosition.y) / d.y;
  vec4 c = projectionMatrix * viewMatrix * vec4(at, 1.0);
  gl_FragDepth = uReversed > 0.5 ? c.z / c.w : c.z / c.w * 0.5 + 0.5;
  gl_FragColor = vec4(mix(vec3(1.0), vec3(0.2, 0.23, 0.28), shadowVis(at)), 1.0);
}`,
    side: DoubleSide,
    transparent: true,
    blending: CustomBlending,
    blendSrc: DstColorFactor,
    blendDst: ZeroFactor,
    depthFunc: LessDepth,
  });
}
