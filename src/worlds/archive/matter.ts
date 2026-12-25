import {
  Data3DTexture,
  DoubleSide,
  FrontSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGFormat,
  ShaderMaterial,
  type Texture,
  Vector4,
} from 'three';
import type { RGB } from '../../render/hours';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { DAWN } from './hours';
import { CLOUD, cloud } from './swell';

/** How a matter gives light, if it does. */
type Glow =
  | { kind: 'none' }
  /** Rooms: slots with round ends, in clusters, with gaps. `fill` is the share lit, `drowned` lets whole districts go dark. */
  | { kind: 'homes'; fill: number; k: number; cell: readonly [number, number]; seed: number; drowned?: boolean }
  /** The archive: racks of six by six even cells. */
  | { kind: 'archive'; k: number; empty?: boolean }
  | { kind: 'slot' }
  | { kind: 'cell' }
  /** Hide in folds, and the ridged inside of the ring that sees and speaks. */
  | { kind: 'skin' }
  | { kind: 'gill' }
  | { kind: 'flat'; color: RGB }
  | { kind: 'sign'; color: RGB; k: number };

/** Old wet iron in plates: its dark, its rust, how much of it, and the plates. The numbers are the design's own. */
interface Matter {
  dark: RGB;
  rust: RGB;
  amount: number;
  plate: readonly [number, number];
  size: number;
  metal: number;
  glow: Glow;
}

const none: Glow = { kind: 'none' };
const rust = (amount: number, plate: readonly [number, number], size: number, dark: RGB = [0.03, 0.027, 0.025], rustColor: RGB = [0.2, 0.07, 0.026], metal = 0.35): Matter => ({ amount, plate, size, dark, rust: rustColor, metal, glow: none });
const lit = (glow: Glow, amount: number, plate: readonly [number, number], size = 1): Matter => ({ ...rust(amount, plate, size, [0.026, 0.023, 0.021], [0.15, 0.062, 0.03], 0.3), glow });
const none_: Matter = rust(0, [90, 90], 1);
const CELL = [4.2, 8.4] as const;
const SMALL = [3.4, 7.6] as const;

const MATTER: Readonly<Record<string, Matter>> = {
  archive: { ...lit({ kind: 'archive', k: 1.35 }, 0.3, [60, 48]), dark: [0.03, 0.026, 0.023] },
  empty: { ...lit({ kind: 'archive', k: 0.6, empty: true }, 0.3, [60, 48]), dark: [0.03, 0.026, 0.023] },
  home: lit({ kind: 'homes', fill: 0.52, k: 5.6, cell: CELL, seed: 1 }, 0.5, [8.4, 42]),
  cliff: lit({ kind: 'homes', fill: 0.5, k: 4.6, cell: SMALL, seed: 21 }, 0.5, [5.1, 46]),
  low: lit({ kind: 'homes', fill: 0.46, k: 6, cell: CELL, seed: 5, drowned: true }, 0.25, [8.4, 34]),
  mega: lit({ kind: 'homes', fill: 0.26, k: 5, cell: CELL, seed: 9 }, 0.45, [8.4, 46], 2),
  block: lit({ kind: 'homes', fill: 0.16, k: 4, cell: SMALL, seed: 3 }, 0.25, [6.8, 38]),
  dead: lit({ kind: 'homes', fill: 0.035, k: 2.5, cell: [6, 4.6], seed: 12 }, 0.6, [6.8, 38]),
  wall: rust(0.22, [15, 75], 2.2, [0.034, 0.032, 0.031], [0.2, 0.07, 0.026], 0.15),
  wallb: rust(0.5, [17, 23], 1),
  butt: rust(0.3, [400, 6], 1.6, [0.036, 0.033, 0.031], [0.2, 0.07, 0.026], 0.15),
  armour: rust(0.74, [43, 30], 2.6, [0.035, 0.03, 0.027], [0.22, 0.085, 0.04]),
  rib: rust(0.5, [40, 18], 2, [0.03, 0.027, 0.025], [0.17, 0.07, 0.035]),
  rust: rust(0.5, [17, 62], 1.3, [0.022, 0.02, 0.019], [0.25, 0.082, 0.026]),
  dark: rust(0.3, [5, 30], 0.8, [0.02, 0.018, 0.017]),
  leaf: rust(0.4, [30, 30], 0.3, [0.05, 0.046, 0.042]),
  near: rust(0.55, [3.2, 2.2], 0.12, [0.028, 0.025, 0.023], [0.16, 0.055, 0.02], 0.5),
  blade: rust(0.55, [30, 30], 0.7, [0.09, 0.08, 0.072], [0.16, 0.06, 0.03], 0.5),
  wetdeck: rust(0.3, [4, 3], 0.25, [0.024, 0.022, 0.021]),
  deadcell: rust(0.1, [30, 30], 0.4, [0.022, 0.022, 0.022], [0.2, 0.07, 0.026], 0.5),
  saltstone: rust(0.12, [6, 27], 0.8, [0.2, 0.19, 0.175], [0.16, 0.09, 0.06], 0),
  chrome: rust(0, [400, 400], 3, [0.42, 0.4, 0.37], [0.42, 0.4, 0.37], 1),
  slot: { ...rust(0, [90, 90], 1), glow: { kind: 'slot' } },
  cell: { ...rust(0, [90, 90], 1), glow: { kind: 'cell' } },
  lamp: { ...rust(0, [90, 90], 1), glow: { kind: 'flat', color: [2.4, 1.6, 0.8] } },
  lamp3: { ...rust(0, [90, 90], 1), glow: { kind: 'flat', color: [2.6, 1.3, 0.36] } },
  foot: rust(0.5, [8.4, 16], 1, [0.026, 0.023, 0.021], [0.15, 0.062, 0.03], 0.3),
  saltiron: rust(0.16, [3.1, 9.3], 0.14, [0.07, 0.073, 0.074], [0.1, 0.055, 0.035], 0.1),
  skin2: rust(0.25, [9, 9], 0.22, [0.055, 0.046, 0.038], [0.12, 0.065, 0.03], 0),
  weed: rust(0.1, [30, 30], 0.2, [0.03, 0.04, 0.022], [0.06, 0.035, 0.02], 0),
  water: rust(0, [90, 90], 0.3, [0.008, 0.009, 0.011], [0.02, 0.012, 0.01], 0),
  skin: { ...none_, glow: { kind: 'skin' } },
  gill: { ...none_, glow: { kind: 'gill' } },
  lampw: { ...none_, glow: { kind: 'flat', color: [5, 2.1, 0.55] } },
  lamp2: { ...none_, glow: { kind: 'flat', color: [9, 5, 1.8] } },
  red: { ...none_, glow: { kind: 'flat', color: [18, 0.6, 0.5] } },
  tealc: { ...rust(0, [90, 90], 1), glow: { kind: 'flat', color: [0.21, 1.6, 1.43] } },
  magenta: { ...rust(0, [90, 90], 1), glow: { kind: 'sign', color: [0.9, 0.008, 0.11], k: 0.75 } },
  tealsign: { ...rust(0, [90, 90], 1), glow: { kind: 'sign', color: [0.012, 0.5, 0.38], k: 0.5 } },
  amber: { ...rust(0, [90, 90], 1), glow: { kind: 'sign', color: [1, 0.36, 0.05], k: 1.3 } },
};

const MODE = { none: 0, homes: 1, archive: 2, slot: 3, cell: 4, flat: 5, sign: 6, skin: 7, gill: 8 } as const satisfies Record<Glow['kind'], number>;

/** Five vectors a matter, in the order the shapes file names them. */
/** Every matter there is, for the near kit's shapes, which name their own. */
export const MATTERS: readonly string[] = Object.keys(MATTER);

function table(names: readonly string[]): Vector4[] {
  return names.flatMap((name) => {
    const m = MATTER[name];
    if (!m) throw new Error(`World IV's shapes name a matter the engine does not have: ${name}`);
    const g = m.glow;
    const [d, e] =
      g.kind === 'homes'
        ? [new Vector4(g.fill, g.k, g.seed, g.drowned ? 1 : 0), new Vector4(...g.cell, 0, 1)]
        : g.kind === 'archive'
          ? [new Vector4(0.9, g.k, 2, g.empty ? 1 : 0), new Vector4(10, 8, 0, 0)]
          : g.kind === 'flat'
            ? [new Vector4(...g.color, 0), new Vector4()]
            : g.kind === 'sign'
              ? [new Vector4(...g.color, g.k), new Vector4()]
              : [new Vector4(), new Vector4(0, 0, 0, name === 'foot' ? 1 : 0)];
    return [new Vector4(...m.dark, m.amount), new Vector4(...m.rust, m.size), new Vector4(...m.plate, m.metal, MODE[g.kind]), d, e];
  });
}

/** The noise of this world's clouds, rust and swell as a texture. */
export function cloud3D(): Data3DTexture {
  const t = new Data3DTexture(cloud(), CLOUD, CLOUD, CLOUD);
  t.format = RGFormat;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Noise and small tools in the design's own axes (z up), so its numbers can be used as they stand. */
/** How far the lamp's arm bows out as it swings, for each metre it travels: past the wall's torn end and a little up. */
export const ROUND: RGB = [-0.34, 0.1, -0.02];

export const TOOLS = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uCloud;
float n3(vec3 p) { return texture(uCloud, p * 0.125).r; }
float m3(vec3 p) { return texture(uCloud, p * 0.125 + 0.37).g; }
float rng(float v, float a, float b) { return clamp((v - a) / (b - a), 0.0, 1.0); }
float rng(float v, float a, float b, float c, float d) { return mix(c, d, rng(v, a, b)); }
vec3 hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
`;

/** What things that move and have no baked light stand in: the cold sky from above, the lit city from below, and out at sea the grey of the water. */
export const DYNAMIC = /* glsl */ `
uniform vec3 uCity;
vec3 lightOn(vec3 p, vec3 n) { return mix(mix(uCity, vec3(0.24, 0.26, 0.31), 1.0 - smoothstep(-900.0, -300.0, p.z)) * exp(-max(p.y, 0.0) / 500.0), uAmb, n.y * 0.5 + 0.5); }
`;

/** The light the bake left, in the atlas: before the wave and after. */
const BAKED = /* glsl */ `
uniform sampler2D uLightA;
uniform sampler2D uLightB;
uniform float uAfter;
uniform float uBake;
vec3 baked(vec2 at) {
  vec3 a = texture(uLightA, at).rgb;
  vec3 e = a * a * a;
  if (uAfter > 0.0) { vec3 b = texture(uLightB, at).rgb; e = mix(e, b * b * b, uAfter); }
  // No wall falls to black: what the clouds send down gets into every corner a little.
  return e * 16.0 * uBake + mix(vec3(0.21, 0.175, 0.17), vec3(0.17, 0.14, 0.14), uAfter);
}
`;

/**
 * The light on a part, worked out at its corners: its triangles are small and many, and every number handed on to the
 * pixels costs a weak card more than all the pixels' own work. What stands has a box in the bake, and each of its faces
 * says what falls on that side; what moves has the sky, the city and the lamps near it.
 */
const KIT_LIGHT = /* glsl */ `
uniform vec3 uAmb;
uniform float uLift;
uniform vec4 uNearAt[LAMPS];
uniform vec3 uNearHue[LAMPS];
${BAKED}
${DYNAMIC}
vec3 face(float k, vec2 u) { return baked((iT.xy + vec2(k * iT.z, 0.0) + 0.5 + clamp(u, 0.0, 1.0) * (iT.z - 1.0)) / uAtlas); }
vec3 lightHere(vec3 p, vec3 n, vec3 b) {
  if (iT.z > 0.5) {
    vec3 s = normalize(aNormal.xyz), w = s * s;
    return w.x * face(s.x > 0.0 ? 0.0 : 1.0, b.zy) + w.y * face(s.y > 0.0 ? 2.0 : 3.0, b.xz) + w.z * face(s.z > 0.0 ? 4.0 : 5.0, b.xy);
  }
  vec3 e = lightOn(p, n) * 0.9;
  for (int i = 0; i < LAMPS; i++) {
    vec3 d = uNearAt[i].xyz - vec3(p.x, p.y - uLift, p.z);
    float r2 = dot(d, d);
    if (r2 < 2500.0) e += uNearHue[i] * uNearAt[i].w / (r2 + 1.2) * clamp(dot(n, d) / sqrt(r2 + 1e-4) * 0.8 + 0.2, 0.0, 1.0);
  }
  return e;
}
`;

/** The mirrored place follows from the real one, and need not be handed on beside it. */
const SLIM = PATH.replace('varying vec3 vMirror;', '#define vMirror vec3(vP.x, -vP.y, vP.z)');

const SURFACE_VERT = /* glsl */ `
uniform float uReflect;
uniform vec2 uAtlas;
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
flat varying int vMat;
#ifdef BOXES
varying vec2 vLight;
flat varying vec4 vSpan;    // the wall's own edges in vUv
attribute vec3 aCorner;     // the face, and where on it
attribute vec3 iAt;         // middle of the base
attribute vec4 iSize;       // across, along, up, and the turn
attribute vec2 iTile;
attribute vec4 iKind;       // pattern offsets, matter, texels a face
#ifdef LIFT
uniform float uTime;
#endif
#else
attribute vec4 aPos;        // three of place, then the matter
attribute vec4 aNormal;
attribute vec2 aUv;
#ifdef KIT
attribute vec4 aSkin;       // a body's own colour
attribute vec4 iP;          // where the part stands, and a number of its own
attribute vec4 iQ;          // how it is turned
attribute vec4 iS;          // its size, and how it moves: 0 not, 1 it hangs, 2 it goes along a bar, 3 it flies, 4 it floats
attribute vec4 iT;          // its place in the light, texels a face; or its bar's length, and where on it
uniform float uTime;
uniform vec3 uBoxAt;
uniform vec3 uBoxSize;
varying vec3 vLit;
#ifdef LIVES
varying vec3 vSkin;
varying vec3 vOwn;
#endif
vec3 spin(vec4 q, vec3 v) { vec3 t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
${KIT_LIGHT}
#else
attribute vec2 aLight;
varying vec2 vLight;
#endif
uniform vec3 uMin; uniform vec3 uStep; uniform vec2 uUvMin; uniform vec2 uUvStep;
#ifdef SWINGS
attribute vec3 aThen;       // where the ending leaves it
attribute vec4 aThenNormal;
uniform float uSwing;
#endif
#ifdef WHEELS
uniform vec4 uWheels;       // how far round each of the pumps' wheels has turned
const vec3 AXLE = vec3(-0.5524, 0.0, -0.8336);
#endif
#endif
void main() {
#ifdef BOXES
  vec3 s = iSize.xyz * 0.02;
  float yaw = iSize.w * (3.14159265 / 32767.0);
  vec3 at = iAt;
#ifdef LIFT
  // The cages of one tower ride together, up one tower and down the next, and go round out of sight.
  float way = fract(sin(dot(floor(iAt.xz), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  at.y = mod(iAt.y + sign(way) * (3.0 + 4.0 * abs(way)) * uTime + 24.0, 556.0) - 24.0;
#endif
  float co = cos(yaw), si = sin(yaw);
  // Of its six faces the three that can be turned to the eye: along, across, and top or bottom.
  vec3 e = cameraPosition - modelMatrix[3].xyz;
  e.y /= modelMatrix[1].y;
  e -= at;
  vec2 to = vec2(e.x * co - e.z * si, -e.x * si - e.z * co);
  int face = aCorner.x < 0.5 ? (to.y < 0.0 ? 0 : 2) : aCorner.x < 1.5 ? (to.x > 0.0 ? 1 : 3) : e.y > s.z ? 4 : 5;
  vec2 q = aCorner.yz;
  vec2 cs[4] = vec2[4](vec2(-0.5, -0.5), vec2(0.5, -0.5), vec2(0.5, 0.5), vec2(-0.5, 0.5));
  vec2 ou = iKind.xy * vec2(35.0, 9.2);
  vec3 l; vec3 n;
  if (face < 4) {
    vec2 a = cs[face], b = cs[(face + 1) % 4];
    l = vec3(mix(a, b, q.x) * s.xy, q.y * s.z);
    vec2 t = b - a; n = vec3(t.y, -t.x, 0.0);
    vec2 w = ceil(s.xy / 35.0) * 35.0;
    float acc = ou.x + (face > 0 ? w.x : 0.0) + (face > 1 ? w.y : 0.0) + (face > 2 ? w.x : 0.0);
    float wide = face % 2 == 0 ? s.x : s.y;
    vUv = vec2(acc + q.x * wide, ou.y + q.y * s.z);
    vSpan = vec4(acc, ou.y, acc + wide, ou.y + s.z);
  } else {
    float up = face == 4 ? 1.0 : 0.0;
    l = vec3((q.x - 0.5) * s.x, (q.y - 0.5) * s.y, up * s.z);
    if (face == 5) l.x = -l.x;
    n = vec3(0.0, 0.0, up * 2.0 - 1.0);
    vUv = l.xy + ou;
    vSpan = vec4(-1e6, -1e6, 1e6, 1e6);
  }
  l.xy = vec2(l.x * co - l.y * si, l.x * si + l.y * co);
  n.xy = vec2(n.x * co - n.y * si, n.x * si + n.y * co);
  vec4 w = modelMatrix * vec4(at + vec3(l.x, l.z, -l.y), 1.0);
  vN = vec3(n.x, n.z, -n.y);
  vMat = int(iKind.z);
  vLight = (iTile + vec2(float(face) * iKind.w, 0.0) + 0.5 + q * (iKind.w - 1.0)) / uAtlas;
#elif defined(KIT)
  vec3 l = uMin + aPos.xyz * uStep;
  int own = int(aPos.w);
  vMat = own & 255;
  vec3 box = (l - uBoxAt) / uBoxSize;
#ifdef LIVES
  vSkin = aSkin.rgb * aSkin.rgb * aSkin.rgb;
  vOwn = l + float(own >> 8) * 0.37 + iP.w * 40.0;
#endif
  vUv = uUvMin + aUv * uUvStep;
  // Each copy has its own rooms lit: the pattern goes over by whole cells.
  if (iS.w < 0.5) vUv += floor(vec2(fract(iP.w * 7.13), fract(iP.w * 3.71)) * 60.0) * vec2(4.2, 8.4);
  float size = 1.0;
  if (iS.w > 0.5 && iS.w < 2.5) {
    // What hangs swings about its bar; what holds the bar stays there.
    float holds = smoothstep(-1.3, -0.15, l.y);
    float along = 0.0;
    float beat = uTime * (0.75 + 0.3 * iP.w) + iP.w * 40.0;
    float ang = sin(beat) * 0.035, lean = sin(beat * 0.61 + 1.0) * 0.03;
    if (iS.w > 1.5) {
      // Hand over hand: the hand in front goes on, the body swings after it, the other follows.
      float t = uTime / 1.35 + iP.w * 9.0, n = floor(t), f = t - n;
      float hand = l.z < 0.0 ? smoothstep(0.0, 0.42, f) : smoothstep(0.5, 0.94, f);
      float up = l.z < 0.0 ? sin(3.14159 * smoothstep(0.0, 0.42, f)) : sin(3.14159 * smoothstep(0.5, 0.94, f));
      float body = smoothstep(0.1, 1.0, f);
      along = mix(body, hand, holds) * 0.8;
      l.y += holds * up * 0.17;
      lean += sin(6.2832 * (f - 0.2)) * 0.09;
      float gone = mod(iT.y + n * 0.8, iT.x);
      size = smoothstep(0.0, 1.5, gone) * (1.0 - smoothstep(iT.x - 2.5, iT.x - 1.0, gone));
      along += gone / iS.z;
    }
    l.x -= l.y * ang * (1.0 - holds * 0.5);
    l.z -= l.y * lean * (1.0 - holds * 0.5);
    l = mix(vec3(0.0, 0.0, l.z), l, size) * vec3(1.0, 1.0, size);
    l.z -= along;
  }
  vec3 at = iP.xyz + spin(iQ, l * iS.xyz);
  vN = normalize(spin(iQ, aNormal.xyz / iS.xyz));
  vec4 w = modelMatrix * vec4(at, 1.0);
  // The city goes up with the picture, but what floats stays on the water.
  if (iS.w > 3.5) w.xyz = at;
#else
  vec3 at = uMin + aPos.xyz * uStep;
  vN = aNormal.xyz;
#ifdef SWINGS
  // The arm goes round the torn end of the wall, not through it.
  float far = distance(at, aThen);
  at = mix(at, aThen, uSwing) + vec3(${ROUND.join(', ')}) * far * sin(3.14159265 * uSwing);
  vN = mix(vN, aThenNormal.xyz, uSwing);
#endif
#ifdef WHEELS
  // What lies within a wheel's own hoop turns with it.
  for (int k = 0; k < 4; k++) {
    vec3 d = at - vec3(1104.0 + 114.0 * float(k), 15.0, 445.0);
    float off = dot(d, AXLE);
    if (abs(off) > 2.6 || length(d) > 22.6) continue;
    float c = cos(uWheels[k]), s = sin(uWheels[k]);
    at += d * (c - 1.0) + cross(AXLE, d) * s + AXLE * off * (1.0 - c);
    vN = vN * c + cross(AXLE, vN) * s + AXLE * dot(AXLE, vN) * (1.0 - c);
  }
#endif
  vec4 w = modelMatrix * vec4(at, 1.0);
  vMat = int(aPos.w);
  vUv = uUvMin + aUv * uUvStep;
  vLight = aLight * 0.125 / uAtlas;
#endif
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
#if defined(BOXES) || defined(KIT)
  // A wall ends just under the water. Whatever lay behind spray and drowned with it would punch a hole in the spray.
  float drowned = -0.3 - vP.y;
#ifdef KIT
  float rise = iS.w > 0.5 ? 0.0 : 1.0 / iS.y;
#else
  float rise = 1.0;
#endif
  if (drowned > 0.0 && rise > 0.0) {
    vP.y = -0.3;
    w.y = uReflect > 0.5 ? 0.3 : -0.3;
    if (abs(vN.y) < 0.3) vUv.y += drowned * rise;
  }
#endif
#ifdef KIT
  vLit = lightHere(vP, dot(vN, cameraPosition - w.xyz) < 0.0 ? -vN : vN, box);
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
#ifdef BOXES
  // Nor is there any use in one that is drowned to its roof.
  if (s.z - l.z < drowned) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif
}
`;

/**
 * The lights. Each is a cell of a grid laid on the wall in metres, so it is nailed to the wall and holds still. Once a
 * cell is under two and a half pixels it joins its neighbours, twice as wide each time and across and along by turns; the
 * joined cell shows one spark, never under a pixel, that carries what all of them gave. Two sizes blend into each other,
 * so nothing pops as the eye comes near.
 */
const LIGHTS = /* glsl */ `
#ifdef BOXES
flat varying vec4 vSpan;
#else
const vec4 vSpan = vec4(-1e6, -1e6, 1e6, 1e6);
#endif
uniform float uLive;       // how much of the city has its power: 1 now, 2.3 when the wall has given its own
uniform float uFront;      // metres from the breach that the wall has gone dark
uniform vec4 uDraw;        // where a pump drinks the living's share: x, z, metres about it, how much
uniform vec4 uRing[2];     // a signal running out through the wall: from where, and how far it has come
uniform vec2 uRung;        // how loud each still is
/** What the living have left where a pump draws. */
float share(vec3 q) { return 1.0 - uDraw.w * (1.0 - smoothstep(uDraw.z * 0.55, uDraw.z, distance(vec2(q.x, -q.y), uDraw.xy) + (n3(q * 0.02) - 0.5) * 300.0)); }
vec3 lampColor(float c) {
  vec3 a = mix(vec3(1.0, 0.20, 0.02), vec3(1.0, 0.32, 0.05), clamp(c * 2.0, 0.0, 1.0));
  a = mix(a, vec3(1.0, 0.46, 0.12), rng(c, 0.5, 0.85));
  a = mix(a, vec3(1.0, 0.66, 0.32), rng(c, 0.85, 0.955));
  return mix(a, vec3(0.25, 0.95, 0.75), rng(c, 0.96, 1.0));
}
/** One size of the grid: cells 2^lv joined, seen by a pixel px metres wide and high. */
vec3 rooms(vec2 u, vec2 px, vec2 lv, vec4 g, vec2 cell, vec3 where) {
  vec2 n = exp2(lv);
  vec2 C = cell * n;
  vec2 i = floor(u / C);
  vec2 f = (u / C - i) * C;
  vec3 h = hash3(vec3(i, g.z + lv.x * 3.0 + lv.y * 17.0));
  // The room that speaks for the joined cell.
  vec2 leaf = i * n + floor(h.xy * n);
  // No wall cuts through a room.
  if (any(lessThan((leaf + vec2(0.15, 0.02)) * cell, vSpan.xy)) || any(greaterThan((leaf + vec2(0.85, 0.88)) * cell, vSpan.zw))) return vec3(0.0);
  vec3 r = lv.x + lv.y > 0.5 ? hash3(vec3(leaf, g.z)) : h;
  vec3 big = hash3(vec3(floor(leaf.x / 7.0), leaf.y, g.z + 7.0));
  float dist = n3(vec3(leaf * cell * vec2(0.012, 0.02), g.z));
  float p = rng(dist, 0.35, 0.65, g.w > 0.5 ? 0.1 : 0.55, g.w > 0.5 ? 1.9 : 1.6) * rng(big.x, 0.25, 0.9, 0.15, 2.1) * g.x * 1.15 * mix(1.0, uLive, 0.75);
  p = min(p, 0.93);
  float count = n.x * n.y;
  float half_w = mix(0.13, 0.30, r.z) * cell.x;
  float half_h = mix(0.22, 0.40, r.y) * cell.y;
  if (count < 1.5) {
    if (r.x > p) return vec3(0.0);
    // A slot with round ends. Thinner than a pixel, it stays a pixel wide and dims.
    float w = max(half_w, 0.62 * px.x), t = max(half_h, 0.62 * px.y + w * 0.5);
    vec2 d = abs(f - vec2(0.5, 0.44) * cell);
    d.y = max(d.y - max(t - w, 0.0), 0.0);
    float soft = max(px.x, px.y);
    float cover = clamp((w - length(d)) / soft + 0.5, 0.0, 1.0) * (half_w * half_h) / (w * t);
    float near = 1.0 - smoothstep(0.15, 0.5, soft / cell.x);
    float in_ = rng(n3(vec3(u.x * 0.9, u.y * 0.35, g.z)), 0.34, 0.64, 0.35, 1.25);
    float bar = 1.0 - clamp((0.1 - abs(f.y - 0.64 * cell.y)) / soft + 0.5, 0.0, 1.0);
    float body = in_ * bar * rng(f.y / cell.y, 0.12, 0.74, 0.30, 1.7) * rng(length(d) / w, 0.98, 0.55, 0.35, 1.0);
    return lampColor(r.z) * cover * mix(0.78, body, near) * (0.45 + 1.3 * r.y + step(0.93, big.y)) * g.y;
  }
  float on = 1.0 - pow(1.0 - p, count);
  if (h.z > on) return vec3(0.0);
  vec2 rad = max(px * 0.75, vec2(half_w, half_h));
  vec2 at = clamp((leaf - i * n + 0.5) * cell, min(rad, C * 0.5), max(C - rad, C * 0.5));
  vec2 d = (f - at) / rad;
  float spark = max(1.0 - dot(d, d) * 0.55, 0.0);
  // What the joined rooms give, spread over the spark.
  float give = count * p / on * (3.1 * 0.21 * 0.31 * cell.x * cell.y) / (rad.x * rad.y * 2.85);
  return lampColor(r.z) * spark * give * (0.55 + 1.1 * r.y) * 1.2 * g.y;
}
vec3 homes(vec2 u, vec2 px, vec4 g, vec2 cell, vec3 where) {
  if (g.w > 0.5) g.x *= mix(rng(n3(where * 0.0032 * 1.0), 0.42, 0.52, 0.06, 1.0), 1.0, clamp(uLive - 1.0, 0.0, 1.0));
  // In the great blocks whole districts have lost their power, and each house has as much as it can pay for.
  if (g.z > 8.0) g.x *= rng(n3(where * 0.0028 + 3.0), 0.40, 0.53, 0.08, 1.35) * mix(0.45, 1.6, hash3(vec3(floor(vSpan.xw * 0.37), g.z)).y);
  vec2 l = max(log2(px * 2.5 / cell), 0.0);
#ifdef PLAIN
  return rooms(u, px, min(floor(l + 0.25), 8.0), g, cell, where);
#else
  vec2 a = min(floor(l), 8.0);
  vec2 w = smoothstep(0.55, 0.95, l - a);
  vec3 c = vec3(0.0);
  if (w.x < 1.0 && w.y < 1.0) c += (1.0 - w.x) * (1.0 - w.y) * rooms(u, px, a, g, cell, where);
  if (w.x > 0.0 && w.y < 1.0) c += w.x * (1.0 - w.y) * rooms(u, px, a + vec2(1.0, 0.0), g, cell, where);
  if (w.x < 1.0 && w.y > 0.0) c += (1.0 - w.x) * w.y * rooms(u, px, a + vec2(0.0, 1.0), g, cell, where);
  if (w.x > 0.0 && w.y > 0.0) c += w.x * w.y * rooms(u, px, a + 1.0, g, cell, where);
  return c;
#endif
}
/** Racks of six by six even cells, ringed. Seen from afar each cell, then each rack, gives way to its own mean. */
vec3 archive(vec2 u, vec2 px, vec4 g, vec3 where) {
  vec2 c = u / vec2(10.0, 8.0);
  vec2 i = floor(c), f = c - i;
  vec2 r = c / 6.0;
  vec2 ri = floor(r), rf = abs(r - ri - 0.5);
  vec2 pr = px / vec2(60.0, 48.0);
  vec2 rk = clamp((vec2(0.46, 0.45) - rf) / pr + 0.5, 0.0, 1.0);
  float rack = mix(rk.x * rk.y, 0.83, smoothstep(0.25, 0.6, max(pr.x, pr.y)));
  vec3 h = hash3(vec3(i, 2.0));
  vec3 rh = hash3(vec3(ri, 5.0));
  float soft = max(px.x / 10.0, px.y / 8.0);
  vec2 q = abs(f - 0.5);
  float d = pow(pow(q.x, 2.8) + pow(q.y, 2.8), 1.0 / 2.8);
  float cover = clamp((0.41 - d) / max(soft, 1e-3) + 0.5, 0.0, 1.0);
  float rings = mix(0.8, rng(fract(d * 13.0), 0.0, 0.45, 0.28, 1.0), 1.0 - smoothstep(0.015, 0.05, soft));
  float body = rng(d, 0.02, 0.40, 2.3, 0.42) * rings;
  float mean = smoothstep(0.3, 0.75, soft);
  float on = mix(step(h.x, 0.93), 0.93, mean) * mix(step(rh.x, g.x), g.x, smoothstep(0.35, 0.8, max(pr.x, pr.y)));
  float lum = on * rack * mix(cover * body * (0.45 + 0.35 * h.y + 0.5 * rh.y), 0.5 * (0.62 + 0.5 * rh.y), mean);
  float m = mix(h.y, 0.5, mean) * 0.5 + rh.y * 0.5;
  vec3 col = m < 0.6 ? mix(vec3(1.0, 0.31, 0.035), vec3(1.0, 0.40, 0.07), m / 0.6) : mix(vec3(1.0, 0.40, 0.07), vec3(1.0, 0.54, 0.16), (m - 0.6) / 0.4);
  // Rooms gone for good round the wound; the steps above that were built for the next; and the dark that runs out from the breach.
  if (g.w > 0.5) lum *= smoothstep(0.61, 0.63, n3(where * 0.004));
  else lum *= mix(rng(n3(where * 0.0021), 0.3, 0.42, 0.35, 1.0), 1.0, 0.0);
  float edge = abs(where.x) - 800.0 + (rh.z - 0.5) * 260.0 + (h.z - 0.5) * 60.0 * (1.0 - mean);
  lum *= mix(1.0, smoothstep(-6.0, 30.0, edge - uFront), step(1.0, uFront));
  for (int k = 0; k < 2; k++) {
    float past = distance(vec3(where.x, where.z, -where.y), uRing[k].xyz) - uRing[k].w;
    lum *= 1.0 + uRung[k] * exp(-past * past / 9000.0);
  }
  return col * lum * g.y;
}
vec3 writing(vec2 u, vec2 px, vec3 col, float k) {
  vec2 c = u / vec2(7.5, 5.0);
  vec2 i = floor(c), f = abs(c - i - 0.5);
  vec2 s = max(px / vec2(7.5, 5.0), 1e-3);
  vec3 h = hash3(vec3(i, 4.0));
  float run = hash3(vec3(i.x, floor(c.y / 5.0), 8.0)).x;
  vec2 e = clamp((vec2(0.13, mix(0.15, 0.55, h.x)) - f) / s + 0.5, 0.0, 1.0);
  float slot = e.x * e.y * step(h.y, 0.62) * step(0.35, run);
  return mix(col, col.r > col.g ? vec3(1.0, 0.82, 0.86) : vec3(0.75, 1.0, 0.95), slot) * (k + slot * k * 5.0);
}
`;

/** The way through the air, with the haze over what stands at the far end made thicker or thinner. */
const BANKS = /* glsl */ `
vec3 airBanks(vec3 col, vec3 p, float bank) {
  // One way out: two of them, after a shader that may end early, bring the browser's compiler down.
  vec3 d = p - cameraPosition;
  float t = length(d);
  vec3 low = uB0 * odLayer(cameraPosition.y, d.y / t, t, uH0);
  vec3 veil = uB1 * t;
  vec3 T = exp(-low * bank - veil);
  vec3 here = col * T + (low * uGlow0 + veil * uGlow1) / max(low + veil, vec3(1e-9)) * (1.0 - T) * castOn(d / t);
  if (uReflect > 0.5) here = airPath(col, p);
  return here;
}
`;

const SURFACE_FRAG = /* glsl */ `
${AIR}
${SLIM}
${BANKS}
${TOOLS}
${LIGHTS}
uniform vec4 uMatter[MATTERS * 5];
uniform vec4 uShelter;
uniform float uLift;       // metres the picture stands above its own zero, because the flood under it has sunk
flat varying int vMat;
#ifdef KIT
varying vec3 vLit;
#ifdef LIVES
varying vec3 vSkin;
varying vec3 vOwn;
uniform vec3 uGuest;
#endif
#else
varying vec2 vLight;
${BAKED}
#endif

void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < -0.05) discard;
  vec3 n = normalize(vN);
  vec3 v = -eyeTo();
#ifdef TWO_SIDED
  if (dot(n, v) < 0.0) n = -n;
#endif
  vec4 A = uMatter[vMat * 5], B = uMatter[vMat * 5 + 1], C = uMatter[vMat * 5 + 2], D = uMatter[vMat * 5 + 3], E = uMatter[vMat * 5 + 4];
  int mode = int(C.w);
  vec2 px = max(vec2(length(vec2(dFdx(vUv.x), dFdy(vUv.x))), length(vec2(dFdx(vUv.y), dFdy(vUv.y)))), 1e-4);
  vec3 q = vec3(p.x, -p.z, p.y - uLift);
#ifdef LIVES
  // What moves takes its rust along.
  q = vOwn;
#endif
  bool side = abs(n.y) < 0.5;
  vec3 glow = vec3(0.0);
  if (mode == 1 && side) glow = homes(vUv, px, D, E.xy, q) * share(q);
  else if (mode == 2 && side) glow = archive(vUv, px, D, q);
  else if (mode == 3) {
    float m = rng(n3(vec3((q.x + q.y) * 1.6, 0.0, q.z * 0.5)), 0.32, 0.68, 0.35, 1.35);
    glow = mix(vec3(1.0, 0.20, 0.025), vec3(1.0, 0.44, 0.11), rng(vUv.y, 0.0, 0.8)) * m * rng(vUv.y, 0.0, 0.7, 0.45, 2.0) * share(q);
  } else if (mode == 4 && side) {
    vec2 c = abs(vec2(mod(vUv.x, 35.0) / 8.9, vUv.y / 7.0) - 0.5);
    float d = pow(pow(c.x, 4.0) + pow(c.y, 4.0), 0.25);
    float ring = rng(fract(d * 22.0), 0.0, 0.35, 0.35, 1.0);
    ring = mix(ring, 0.88, smoothstep(0.02, 0.06, max(px.x / 8.9, px.y / 7.0)));
    glow = mix(vec3(1.0, 0.62, 0.24), vec3(1.0, 0.33, 0.05), rng(d, 0.0, 0.5)) * rng(d, 0.05, 0.5, 1.5, 0.28) * ring * rng(n3(vec3(vUv.x * 0.4, vUv.y * 5.0, 0.0)), 0.3, 0.7, 0.6, 1.2) * 0.62;
  } else if (mode == 5) glow = D.rgb;
  else if (mode == 6) glow = writing(vUv, px, D.rgb, D.w) * share(q);

  // Old wet iron: plates with dark seams, rust in patches, runs down from the seams, a wet shine.
  float size = B.w, amount = A.w;
  vec3 st = vec3(q.xy * 0.09, q.z * 0.008) / size;
  float big = n3(q * 0.011 / size), run = m3(st);
#ifdef PLAIN
  float fine = 0.5, grit = 0.5;
#else
  float fine = n3(q * 0.35 / size + 3.1), grit = m3(q * 1.9 / size);
#endif
  float col0 = floor(vUv.x / C.x);
  float hang = hash3(vec3(col0, 5.0, 3.0)).x;
  vec2 cu = vec2(vUv.x / C.x, vUv.y / C.y + hang);
  vec2 plate = fract(cu);
  vec3 h = hash3(vec3(col0, floor(cu.y), 3.0));
#ifdef KIT
  // Small parts are worn all over; tinted plate by plate they would look built of bricks.
  h = mix(vec3(0.5, 0.2, 0.5), h, 0.25);
  big = (big - 0.5) * 1.5 + 0.5; run = (run - 0.5) * 1.5 + 0.5; fine = clamp((fine - 0.5) * 1.8 + 0.5, 0.0, 1.0);
#endif
  vec2 pc = px / C.xy;
  vec2 gap = vec2(0.22 * size) / C.xy + vec2(0.006, 0.003);
  vec2 e2 = min(plate, 1.0 - plate);
  vec2 line = (1.0 - smoothstep(vec2(0.0), gap + pc, e2)) * min(gap / (pc + 1e-5), 1.0);
  float seam = max(line.x, line.y);
  float rf = rng(big * 0.55 + run * 0.45 + (h.x - 0.5) * 0.16 + (fine - 0.5) * 0.24 + (grit - 0.5) * 0.2, 0.62 - 0.3 * amount, 0.8 - 0.3 * amount);
  vec3 alb = mix(A.rgb, mix(B.rgb, B.rgb * vec3(0.45, 0.4, 0.4), fine), rf);
#ifndef PLAIN
  if (size < 2.9) alb = mix(alb, vec3(0.05, 0.085, 0.075), rng(n3(st * 0.5 + 1.7), 0.6, 0.75) * 0.5);
#endif
  alb = mix(alb, A.rgb, h.y * 0.35);
  float top = rng(n.y, 0.55, 0.85);
#ifdef PLAIN
  float rough = 0.36 + rf * 0.22, pool = 0.26;
#else
  float rough = rng(n3(q * 0.05 / size), 0.35, 0.65, 0.22, 0.5) + rf * 0.22;
  float pool = rng(m3(q * 0.03 / size), 0.42, 0.6, 0.12, 0.4);
#endif
  alb = mix(alb, mode == 1 ? vec3(0.03, 0.026, 0.025) : vec3(0.046, 0.048, 0.050), top * 0.6);
  rough = mix(rough, pool, top) + seam * 0.4;
#ifndef PLAIN
  // Rain stands in the hollows of every flat, dark and as smooth as glass; round it the iron is only damp.
  float stands = top * smoothstep(0.485, 0.525, n3(vec3(q.xy * 0.07, 7.0)) * 0.72 + n3(vec3(q.xy * 0.31, 3.0)) * 0.28) * (1.0 - smoothstep(0.8, 4.0, max(px.x, px.y)));
  alb *= 1.0 - 0.8 * stands;
  rough = mix(rough, 0.05, stands);
#endif
  alb = mix(alb, vec3(0.006, 0.005, 0.005), seam * (1.0 - 0.45 * top));
#if !defined(PLAIN) && !defined(KIT)
  // New fishplates spanning old seams, still in red primer. Bolt rows follow the straps.
  if (mode == 0 && C.x > 11.0 && h.z > 0.64) {
    vec2 patchUV = abs(plate - vec2(0.29 + 0.43 * h.x, 0.5));
    float strap = 1.0 - smoothstep(0.063, 0.074 + pc.x, patchUV.x);
    float bolts = length(vec2(patchUV.x - 0.042, fract(cu.y * 8.0) * 0.21 - 0.105));
    vec3 primer = mix(vec3(0.065, 0.052, 0.035), vec3(0.26, 0.081, 0.021), big);
    alb = mix(alb, primer * (1.0 - 0.81 * smoothstep(0.054, 0.063, patchUV.x)), strap);
    rough = mix(rough, 0.67, strap);
    alb += vec3(0.24) * (1.0 - smoothstep(0.006, 0.016 + pc.x, bolts)) * strap;
  }
  // Close by, a plate has been mended and mended again: patches welded over patches, a lip on each seam, rust run down from it.
  float close = mode == 0 && size < 2.9 ? 1.0 - smoothstep(0.012, 0.045, max(px.x, px.y)) : 0.0;
  if (close > 0.0) {
    float lip = 0.0;
    for (int k = 0; k < 2; k++) {
      vec2 grid = k == 0 ? vec2(3.7, 2.9) : vec2(1.6, 1.3);
      vec2 g = vUv / grid + vec2(0.0, float(k) * 0.37);
      g.x += hash3(vec3(floor(g.y), float(k), 6.0)).x;
      vec3 r = hash3(vec3(floor(g), 9.0 + float(k)));
      // Underfoot the wet evens them out.
      if (r.x > 0.13 || top > 0.5) continue;
      vec2 in_ = (0.5 - abs(fract(g) - 0.5) - 0.04 - 0.22 * r.yz) * grid + (n3(vec3(vUv * 1.7, float(k))) - 0.5) * 0.12;
      float e = min(in_.x, in_.y);
      float on = smoothstep(-0.01, 0.01 + px.y, e);
      alb = mix(alb, mix(A.rgb * 1.5, B.rgb * 0.7, r.y) * (0.7 + 0.6 * fine), on * 0.6 * close);
      lip = max(lip, 1.0 - smoothstep(0.01, 0.05 + px.y, abs(e - 0.02)));
    }
    vec2 off = e2 * C.xy;
    lip = max(lip, (1.0 - smoothstep(0.03, 0.12 + px.y, abs(min(off.x, off.y) - 0.3 * size - 0.05))) * 0.8);
    float below = (1.0 - plate.y) * C.y;
    float drip = rng(n3(vec3(vUv.x * 4.3, vUv.y * 0.12, h.x * 9.0)), 0.52, 0.7) * exp(-below / (0.6 + 2.6 * h.z));
    alb = mix(alb, B.rgb * 0.55, drip * 0.8 * close * float(side));
    alb += (alb + 0.01) * lip * 0.35 * close;
    rough = mix(rough, 0.3, lip * 0.5 * close);
  }
#endif
  float metal = C.z * (1.0 - rf);
#ifdef KIT
  // Rain lies on every roof of a house, and the sky lies in the rain.
  alb = mix(alb, vec3(0.15, 0.16, 0.17), rng(n.y, 0.22, 0.75) * 0.8 * E.w);
#ifndef LIVES
  // Handled and rained on for longer than the wall behind it: browner, and less red.
  alb = mix(alb, dot(alb, vec3(0.3, 0.55, 0.15)) * vec3(1.15, 0.98, 0.7), 0.5);
#endif
#endif
#ifdef KIT
  vec3 light = vLit;
#else
  vec3 light = baked(vLight);
#endif
#ifndef KIT
  // The dawn comes in low over the sea, and finds whatever is open to the sky and turned that way.
  light += uAfter * clamp(dot(light, vec3(0.1, 0.3, 0.9)) * 3.2 - 0.3, 0.0, 1.0) * vec3(2.3, 1.12, 0.55) * max(dot(n, vec3(${[Math.cos(DAWN * Math.PI / 180) * 0.97, 0.24, Math.sin(DAWN * Math.PI / 180) * 0.97].map((x) => x.toFixed(4)).join(', ')})), 0.0);
#endif
#ifdef LIVES
  if (mode == 7) {
    // Wet hide: ridges that run round each limb, deep where the file says so.
    float line = clamp(abs(fract(vUv.x * 11.0 + (n3(vOwn * 4.0) - 0.5) * 1.3) * 2.0 - 1.0), 0.0, 1.0);
    line = mix(0.6, line, 1.0 - smoothstep(0.02, 0.06, fwidth(vUv.x)));
    alb = max(dot(vSkin, vSkin) < 1e-6 ? vec3(0.06, 0.068, 0.07) : vSkin, vec3(0.016, 0.02, 0.02)) * mix(0.8, 1.2, n3(vOwn * 9.0));
    alb = mix(alb, vec3(0.005, 0.006, 0.007), (1.0 - line) * vUv.y * 0.55);
    rough = rng(n3(vOwn * 3.0), 0.35, 0.65, 0.2, 0.46);
    metal = 0.0; top = 0.0;
    light = max(light * 1.7, vec3(0.62, 0.58, 0.5));
  } else if (mode == 8) {
    float f = pow(abs(fract(vUv.y * 5.0 + (n3(vOwn * 7.0) - 0.5) * 0.7) * 2.0 - 1.0), 1.5);
    f = mix(f, 0.4, smoothstep(0.03, 0.12, fwidth(vUv.y)));
    alb = vec3(0.26, 0.10, 0.025); rough = 0.38; metal = 0.0; top = 0.0;
    // They see with it, and it is brighter toward whatever they look at.
    glow = vec3(1.0, 0.34, 0.05) * (0.16 + 1.7 * f * rng(n3(vOwn * 2.2), 0.3, 0.7, 0.55, 1.3)) * (1.25 + 1.3 * (1.0 - smoothstep(12.0, 34.0, distance(p, uGuest))));
  }
#endif
  // Standing water on the flats gives back more than wet iron does.
  vec3 F0 = mix(vec3(0.04 + 0.11 * top * rng(rough, 0.45, 0.15)), alb, metal);
  vec3 col = alb * light * (1.0 - metal);
#ifdef PLAIN
  vec3 w = n;
#else
  // Wrinkles and lapped plates tilt the shine, not the light.
  float tilt = 1.0 - smoothstep(0.2, 1.5, max(px.x, px.y) / size);
  vec3 w = normalize(n + (vec3(m3(q * 0.7 / size), n3(q * 0.7 / size + 0.5), n3(q * 0.7 / size)) - 0.5) * (0.5 - 0.42 * top) * tilt);
#endif
  vec3 r = reflect(-v, w);
  float nv = clamp(dot(w, v), 0.0, 1.0);
  // An underside looks down into the dark, and has no glancing shine.
  vec3 F = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0) * (1.0 - 0.9 * rng(-n.y, 0.4, 0.8));
  // What the shine shows: the sky where the bake says the place is open to it, else the lit city.
  float open = clamp(dot(light, vec3(0.1, 0.3, 0.9)) * 3.2, 0.0, 1.0) * mix(0.6, 1.0, top);
  // What lies flat lies under the sky here, however dark the place.
  open = mix(open * 0.6, max(open, 0.85), top) * (1.0 - 0.75 * uShelter.a);
  vec3 above = skyThrough(panoAt(vec3(r.x, abs(r.y), r.z), 3.0 + rough * 4.0), p, vec3(r.x, abs(r.y), r.z));
  vec3 env = mix(uGlow0 * 0.7 + light * 0.08, above, rng(r.y, -0.15, 0.25) * open);
  col += F * env;
  bool polished = size > 2.9 && metal > 0.9;
  col += light * F0 * (polished ? 0.05 : 0.3);
  // Resolve the room behind a window as it fills the view.
  if (mode == 1) glow *= mix(0.12, 1.0, smoothstep(8.0, 32.0, distance(cameraPosition, p)));
  // Lamps, signs and the insides of doors are light and nothing else.
  col = mode == 3 || (mode > 4 && mode < 7) ? glow : col + glow;
  // Slow banks in the low air, so the fog has shape.
#ifdef PLAIN
  float bank = 1.0;
#else
  float bank = rng(n3(q * 0.0016 * vec3(1.0, 1.0, 1.6) + vec3(uTime * 0.0012, 0.0, 0.0)), 0.36, 0.64, 0.5, 1.55);
#endif
  gl_FragColor = vec4(airBanks(col, p, bank), 1.0);
}
`;

/** How many small lamps light what has no baked light. */
export const LAMPS = 10;

export interface Surfaces {
  boxes: ShaderMaterial;
  /** Boxes that ride in the lift towers. */
  lifts: ShaderMaterial;
  /** A part of the near kit: its shape's own scale, and the box whose faces hold its light. */
  kit(place: { min: RGB; step: RGB; uvMin: readonly [number, number]; uvStep: readonly [number, number] }, box: { min: readonly number[]; size: readonly number[] }, lamps: Shared, how: { double: boolean; lives: boolean }): ShaderMaterial;
  mesh(place: { min: RGB; step: RGB; uvMin: readonly [number, number]; uvStep: readonly [number, number] }, moves?: 'SWINGS' | 'WHEELS'): ShaderMaterial;
}

/** One material for every still thing, told apart by the matter each vertex or box names. A plain one leaves out the finest grain, for a weak card. */
export function surfaces(shared: Shared, own: Shared, names: readonly string[], atlas: readonly [number, number], light: { before: Texture; after: Texture }, plain: boolean): Surfaces {
  const uniforms = { ...shared, ...own, uMatter: { value: table(names) }, uAtlas: { value: atlas }, uLightA: { value: light.before }, uLightB: { value: light.after } };
  const make = (defines: Record<string, number>, extra: Shared, side: typeof FrontSide | typeof DoubleSide) => {
    const drawn = { defines: { MATTERS: names.length, ...(plain ? { PLAIN: 1 } : {}), ...defines }, uniforms: { ...uniforms, ...extra }, vertexShader: SURFACE_VERT, side };
    return new ShaderMaterial({ ...drawn, fragmentShader: SURFACE_FRAG });
  };
  return {
    boxes: make({ BOXES: 1 }, {}, FrontSide),
    lifts: make({ BOXES: 1, LIFT: 1 }, {}, FrontSide),
    kit: (m, box, lamps, { double, lives }) =>
      make({ KIT: 1, LAMPS, ...(double ? { TWO_SIDED: 1 } : {}), ...(lives ? { LIVES: 1 } : {}) }, { ...lamps, uBoxAt: { value: box.min }, uBoxSize: { value: box.size }, uMin: { value: m.min }, uStep: { value: m.step }, uUvMin: { value: m.uvMin }, uUvStep: { value: m.uvStep } }, double ? DoubleSide : FrontSide),
    mesh: (m, moves) => make({ TWO_SIDED: 1, ...(moves ? { [moves]: 1 } : {}) }, { uMin: { value: m.min }, uStep: { value: m.step }, uUvMin: { value: m.uvMin }, uUvStep: { value: m.uvStep } }, DoubleSide),
  };
}
