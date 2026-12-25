import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, type IUniform, type Matrix3, Points, ShaderMaterial, type Texture, Vector2, Vector3 } from 'three';
import type { RGB } from './hours';
import { AIR } from './optics';

export type Shared = Record<string, IUniform>;

/**
 * Every surface of a world: drawn once into the frame, and once more upside down into the mirror. Lighting and haze
 * always use the true position; in the mirror the haze runs from the surface to the water that shows it, and whatever
 * lies under the water is cut away. The mirror's plane stands at uPlane: the sea's at 0, a wet floor's at its own height.
 */
export const SURFACE_VERT = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
uniform float uGrid;
uniform float uInset;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec3 vOwn;
varying vec2 vUv;
#ifdef TILED
attribute vec2 aTile;
#endif
#ifdef SLAT
attribute vec3 aSlat;
varying vec3 vSlat;
varying vec3 vFace;
#endif
#ifdef WORN
attribute vec2 uv1;
varying vec2 vWear;
#endif
void main() {
  mat4 m = modelMatrix;
  vOwn = position;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
  vOwn = (instanceMatrix * vec4(position, 1.0)).xyz;
#endif
  vec4 w = m * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = normalize(mat3(m) * normal);
  if (uReflect > 0.5) { vP.y = 2.0 * uPlane - vP.y; vN.y = -vN.y; }
  vUv = uv;
#ifdef TILED
  vec2 b = vec2(uv.x, 1.0 - uv.y) * (1.0 - 2.0 * uInset) + uInset + aTile;
  vUv = vec2(b.x, uGrid - b.y) / uGrid;
#endif
#ifdef SLAT
  vSlat = aSlat;
  vFace = normal;
#endif
#ifdef WORN
  vWear = vec2(uv1.x, 1.0 - uv1.y);  // glTF counts v from the top
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** Haze between the eye and a surface; in the mirror, only from the surface to the water, which adds the rest. */
export const PATH = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
vec3 airPath(vec3 col, vec3 p) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, p);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  vec3 w = cameraPosition + (vMirror - cameraPosition) * s;
  return hazeTo(col, w, p);
}
vec3 eyeTo() { return normalize((uReflect > 0.5 ? vMirror : vP) - cameraPosition); }
`;

/** Rain standing on the floor that has a mirror of its own (Scenery.floor), laid over its dry colour. Needs AIR and PATH. */
export const WET_FLOOR = /* glsl */ `
uniform sampler2D uFloor;
uniform sampler2D uFloorTall;
uniform mat4 uFloorVP;
uniform float uFloorOn;
/** What a wet floor gives back along r: its own mirror, read for things far off, sharp in standing water (soft 0) and
 * smeared up and down in a thin film (soft 1). */
vec3 floorMirror(vec3 p, vec3 r, float soft) {
  vec3 x = r * 120.0;
  vec4 c = uFloorVP * vec4(p.x + x.x, p.y - x.y, p.z + x.z, 1.0);
  vec2 uv = clamp(c.xy / max(c.w, 1e-3) * 0.5 + 0.5, 0.002, 0.998);
  return mix(textureLod(uFloor, uv, 0.0).rgb, textureLod(uFloorTall, uv, 0.0).rgb, soft);
}
/** held: 1 where the stone is worn hollow and always holds water. */
vec3 wetFloor(vec3 col, vec3 p, vec3 v, float held) {
  // Each slab has settled its own way, and the film on it lies in slow swells; the low places hold clear water.
  float own = fract(sin(floor(p.y * 64.0) * 12.9898) * 43758.5453);
  float px = length(fwidth(p.xz));
  float pool = noise2(p.xz * 0.11 + own * 0.6) * 0.7 + noise2(p.zx * 0.43) * 0.3;
  float edge = 0.012 + fwidth(pool);
  pool = max(smoothstep(0.55 - edge, 0.55 + edge, pool), held);
  vec2 lap = (vec2(noise2(p.xz * 0.9), noise2(p.zx * 0.9 + 5.3)) - 0.5) * 0.032 + (vec2(noise2(p.xz * 3.7), noise2(p.zx * 3.7 + 2.7)) - 0.5) * 0.017 * (1.0 - smoothstep(0.1, 0.4, px));
  vec2 tilt = (vec2(own, fract(own * 7.3)) - 0.5) * 0.022;
  vec3 away = normalize(vec3(v.x, 0.0, v.z));
  // Seen this low, a slope bends what it mirrors up and down far more than sideways.
  lap = mix(away.xz * dot(away.xz, lap), lap, 0.35);
  vec3 w = normalize(vec3(0.0, 1.0, 0.0) + vec3(tilt.x, 0.0, tilt.y) + vec3(lap.x, 0.0, lap.y) * (1.0 - 0.9 * pool));
  vec3 seen = vec3(0.0);
  float wsum = 0.0;
  for (int i = 0; i < 5; i++) {
    float t = (float(i) - 2.0) * 0.8;
    float g = exp(-0.35 * t * t);
    vec3 r = reflect(-v, normalize(w + away * t * 0.028 * (1.0 - pool)));
    seen += floorMirror(p, vec3(r.x, abs(r.y), r.z), 1.0 - pool) * g;
    wsum += g;
  }
  float wF = mix(0.2, 0.06, pool) + mix(0.6, 0.94, pool) * pow(1.0 - clamp(dot(w, v), 0.0, 1.0), mix(3.0, 4.0, pool));
  vec3 open = mix(skyAt(p, vec3(0.0, 1.0, 0.0)), seen / wsum, uFloorOn);
  return mix(col * mix(0.75, 0.45, pool), open, wF);
}
`;

/**
 * Stone, ceramic and metal. Lit live: the sun with the structure's shadow, sky from above, the dark sea from below.
 * Where a surface has lightmaps, the traced light they store as sqrt(E / 3) takes over by uBaked, scaled from the
 * bake's sun to this hour's: one traced with the ring as it lies now, one with it risen, blended by uRise. A tiled mesh
 * is the rim's module drawn many times, each copy reading its own tile.
 */
const STONE_FRAG = /* glsl */ `
${AIR}
${PATH}
#ifdef BAKED
uniform sampler2D uLight;
uniform sampler2D uRisen;
uniform float uRise;
uniform float uBake;
uniform float uBaked;
#endif
#ifdef TILED
uniform vec3 uRim;    // height of the rim's centre in its own frame, its middle radius, metres from joint to joint
uniform vec2 uFall;   // which way rain runs in the ring's own frame, as it has lain all these years: down it, to its north face
#endif
uniform vec3 uAlbedo;
uniform float uSheen;
uniform vec3 uEmit;
uniform float uGrain;
uniform vec3 uAbsorb;
#ifdef HILLS
uniform vec2 uHills;    // metres over which their rock is folded, and the height that snow lies from
float fold(vec2 q) { return fbm2(q) + 0.55 * abs(2.0 * noise2(q * 2.7 + 0.31) - 1.0) + 0.22 * abs(2.0 * noise2(q * 7.1 + 0.62) - 1.0); }
#endif
varying vec3 vOwn;
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = -eyeTo();
  float vis = 1.0;
#ifdef HILLS
  // Gullies and ledges finer than the hills themselves are cut.
  vec2 hq = vOwn.xz / uHills.x + vOwn.y / uHills.x * 0.35;
  float cut = fold(hq);
  n = normalize(n - vec3(fold(hq + vec2(0.06, 0.0)) - cut, 0.0, fold(hq + vec2(0.0, 0.06)) - cut) * 5.0);
#endif
#ifdef BAKED
  if (uBaked < 1.0 || uSheen > 0.0)
#endif
  {
    vec3 s1 = cross(uSunDir, vec3(0.0, 1.0, 0.0)) * 0.8;
    vec3 s2 = cross(uSunDir, s1);
    vec3 ps = p + n * 2.0;
    vis = 0.25 * (shadowVis(ps + s1 + s2) + shadowVis(ps + s1 - s2) + shadowVis(ps - s1 + s2) + shadowVis(ps - s1 - s2));
  }
  vec3 sky = mix(uGround, skyAt(p, normalize(vec3(n.x, max(n.y, 0.0) + 0.5, n.z))), n.y * 0.5 + 0.5) * (0.55 + 0.45 * smoothstep(-2.0, 40.0, p.y));
  // Weathered stone: blotches, and stains run down by the rain.
  vec3 an = abs(cross(dFdx(vOwn), dFdy(vOwn)));
#ifdef TILED
  // Round the rim the marks follow its curve. Rain runs out of every joint and down the face below it, the way the
  // ring lies: along the rim on its flanks, aslant toward the north edge near the crown.
  vec2 rc = vec2(vOwn.x, vOwn.y - uRim.x);
  float th = atan(rc.x, rc.y);
  bool side = an.z > 0.6 * length(an);
  vec2 q = vec2(th * uRim.y, side ? length(rc) : vOwn.z);
  float along = uFall.x * sin(th);
  float run = along > 0.0 ? mod(q.x, uRim.z) : uRim.z - mod(q.x, uRim.z);
  float from = q.y - run * (side ? -uFall.x * cos(th) : -uFall.y) / max(abs(along), 0.22);
  float joint = floor(q.x / uRim.z) + (along > 0.0 ? 0.0 : 1.0);
  float reach = 12.0 + 90.0 * pow(noise2(vec2(from * 0.09, joint * 7.3)), 2.0);
  float thread = 0.45 + 0.55 * smoothstep(0.3, 0.75, noise2(vec2(from * 0.38, joint * 3.1)));
  float rain = exp(-run / reach) * thread * (side ? 0.7 : smoothstep(uRim.y + 15.0, uRim.y + 35.0, length(rc))) * (0.35 + 0.65 * hash12(vec2(joint, 4.7)));
  float streak = 0.5;
#else
  vec2 q = an.x > an.y && an.x > an.z ? vOwn.zy : an.z > an.y ? vOwn.xy : vOwn.xz;
  float rain = 0.0;
  float streak = fbm2(vec2(q.x * 0.6, q.y * 0.05));
#endif
  float st = fbm2(q * 0.11) * 0.3 + smoothstep(0.36, 0.64, fbm2(q * 0.017)) * 0.3 + streak * 0.4;
  vec3 albedo = uAlbedo * mix(vec3(1.0), mix(0.38, 1.35, st) * mix(vec3(1.0), vec3(0.36, 0.33, 0.28), rain), uGrain);
#ifdef HILLS
  // Beds of paler stone, and snow above, wherever it is not too steep to hold.
  float bed = vOwn.y / uHills.x * 9.0 + cut * 2.6;
  albedo *= mix(0.62, 1.5, smoothstep(0.3, 0.7, noise2(vec2(bed, 0.4)))) * mix(0.7, 1.25, cut * 0.6);
  albedo = mix(albedo, vec3(0.62, 0.64, 0.7), smoothstep(0.0, 0.22, vOwn.y / uHills.y - 1.0 + (0.8 - cut) * 0.5) * smoothstep(0.35, 0.62, n.y));
#endif
  vec3 e = uSunCol * max(dot(n, uSunDir), 0.0) * vis + sky;
#ifdef BAKED
  vec3 t = texture(uLight, vUv).rgb;
  vec3 up = texture(uRisen, vUv).rgb;
  e = mix(e, mix(t * t, up * up, uRise) * 3.0 * uBake, uBaked);
#endif
  e = e * underBody(p, n) + lampOn(p, n);
  // Under the sea the light has come down through the water.
  e *= exp(-(uAbsorb * 4.0 + 0.8) * max(-p.y, 0.0));
  vec3 col = albedo * e;
  if (uSheen > 0.0) {
    col += uSunCol * pow(max(dot(n, normalize(v + uSunDir)), 0.0), 60.0) * uSheen * vis;
    vec3 r = reflect(-v, n);
    float F = (0.03 + 0.97 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0)) * uSheen;
    col += F * panoAt(vec3(r.x, abs(r.y), r.z), 3.0) * (1.0 - 0.92 * roofCover(p, r));
  }
  float edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0);
  col += edge * (0.09 * uAmb + uSunCol * vis * 0.24 * max(dot(n, uSunDir), 0.0)) + uEmit;
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`;

export interface Stone {
  albedo: RGB;
  sheen?: number | undefined;
  emit?: RGB | undefined;
  /** How weathered, 0 to 1. */
  grain?: number;
  /** Hills a long way off: metres over which their rock is folded, and the height snow lies from. */
  hills?: { folds: number; snow: number };
  /** Light traced with the ring as it lies, and risen; `tiled` for the rim's module, which also says how it lies. */
  bake?: { map: Texture; risen: Texture; tiled?: { grid: number; inset: number; centre: number; radius: number; joint: number; lean: number } | undefined };
}

export function stoneMaterial(shared: Shared, o: Stone): ShaderMaterial {
  const tiled = o.bake?.tiled;
  return new ShaderMaterial({
    defines: { ...(o.bake ? { BAKED: 1 } : {}), ...(tiled ? { TILED: 1 } : {}), ...(o.hills ? { HILLS: 1 } : {}) },
    uniforms: {
      ...shared,
      uLight: { value: o.bake?.map ?? null },
      uRisen: { value: o.bake?.risen ?? null },
      uRim: { value: new Vector3(tiled?.centre, tiled?.radius, tiled?.joint) },
      uFall: { value: new Vector2(Math.cos(tiled?.lean ?? 0), Math.sin(tiled?.lean ?? 0)) },
      uAlbedo: { value: new Color(...o.albedo) },
      uSheen: { value: o.sheen ?? 0 },
      uEmit: { value: new Color(...(o.emit ?? [0, 0, 0])) },
      uGrain: { value: o.grain ?? 0 },
      uHills: { value: new Vector2(o.hills?.folds, o.hills?.snow) },
      uGrid: { value: tiled?.grid ?? 1 },
      uInset: { value: tiled?.inset ?? 0 },
    },
    vertexShader: SURFACE_VERT,
    fragmentShader: STONE_FRAG,
  });
}

/** How far the stored dust reaches across the lens, in the units the glass lays it out in. */
const DUST_SPAN = 5;
/**
 * The river of dust across the lens, worked out once and kept as square roots: its pale light, its golden light, how
 * many more stars stand in it, and the river itself.
 */
export const DUST = /* glsl */ `
varying vec2 vUv;
float hashS(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noiseS(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hashS(i), hashS(i + vec2(1, 0)), f.x), mix(hashS(i + vec2(0, 1)), hashS(i + vec2(1, 1)), f.x), f.y); }
float fbmS(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noiseS(p); p *= 2.03; a *= 0.5; } return s; }
void main() {
  vec2 sq = (vUv - 0.5) * float(${DUST_SPAN});
  // The river runs over the quay, with a fainter arm across the middle of the lens.
  float bend = dot(sq, vec2(0.62, 0.78));
  float across = bend < 0.17 ? bend + 0.03 : bend - 0.35;
  float alongR = dot(sq, vec2(0.78, -0.62));
  float river = exp(-across * across / 0.008) * (bend < 0.17 ? 0.75 : 1.0);
  float dust = fbmS(sq * 5.0 + 11.0);
  float lanes = smoothstep(0.48, 0.72, fbmS(vec2(alongR * 5.0, across * 26.0) + 4.0));
  // Its golden heart stands over the harbour, aslant to the river: stars packed too close to tell apart.
  float aslant = across + 0.3 * (alongR - 0.06);
  float core = bend < 0.17 ? exp(-aslant * aslant / 0.0011 - (alongR - 0.06) * (alongR - 0.06) / 0.045) : 0.35 * pow(river, 5.0);
  float heart = core * smoothstep(0.2, 0.75, dust) * (0.25 + smoothstep(0.35, 0.7, fbmS(sq * 26.0 + 3.0)));
  float open = 1.0 - 0.8 * lanes;
  gl_FragColor = sqrt(vec4(river * (0.06 + smoothstep(0.36, 0.72, dust)) * open, heart * open, 0.2 * river + 0.9 * heart + 0.35 * river * river * dust * (1.0 - 0.7 * lanes), river));
}
`;

/**
 * Glass of the lens: a blade 28.8 m deep in a 1.6 m black frame, 32 m in all. Through it the far sky stands enlarged:
 * a dying field of stars and one warm river of dust across the whole lens. Each blade sits at its own wrong angle,
 * so its strip of the field is shifted and the strips do not join, and each throws the low sun its own way.
 * Per instance: (angle, seed, length). The field is laid out in the ring's own plane, so it rides the tilt.
 */
const GLASS_FRAG = /* glsl */ `
${AIR}
${PATH}
uniform float uCy;
uniform float uRin;
uniform float uGlow;
uniform float uRise;
uniform mat3 uRingInv;
uniform sampler2D uDust;
varying vec3 vSlat;
varying vec3 vFace;
float hashS(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/** Share of a pixel, weighed as a tent and w wide, that a line from a to b fills when the pixel stands at d. */
float under(float x) { x = clamp(x, -1.0, 1.0); return x < 0.0 ? 0.5 * (1.0 + x) * (1.0 + x) : 1.0 - 0.5 * (1.0 - x) * (1.0 - x); }
float covered(float a, float b, float d, float w) { return under((b - d) / w) - under((a - d) / w); }
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 v = eyeTo();
  vec3 n = normalize(vN);
  // Into the ring's own frame, where the lens is the plane z = 0.
  vec3 vr = uRingInv * v;
  vec3 pr = uRingInv * (uReflect > 0.5 ? vMirror : vP);
  vec3 sr = uRingInv * uSunDir;
  float ang = vSlat.x, seed = vSlat.y, len = vSlat.z;
  float ey = min(vUv.y, 1.0 - vUv.y) * 32.0;
  float frame = 1.0 - smoothstep(1.5, 1.6 + fwidth(ey), ey);
  vec2 sd0 = vr.xy / max(abs(vr.z), 0.08);
  vec2 jog = vec2((seed - 0.5) * 0.03, ang * 2.6);
  vec2 lp = vec2(pr.x, pr.y - uCy) / uRin;
  vec2 sq = lp * 0.55 + sd0 * 0.2 + jog * 0.25;
  vec3 field = vec3(0.004, 0.009, 0.0075);
  vec4 dust = texture(uDust, sq / float(${DUST_SPAN}) + 0.5);
  dust *= dust;
  field += vec3(0.02, 0.02, 0.015) * dust.x + vec3(0.13, 0.076, 0.03) * dust.y;
  float through = smoothstep(0.04, 0.3, abs(vr.z));  // at a slant the glass shows more of the sky than of the stars
  for (int i = 0; i < (uReflect > 0.5 ? 1 : 4); i++) {  // the sea gives back only the brightest
    float fi = float(i);
    float sc = 80.0 * pow(2.15, fi);
    vec2 g = (sd0 + jog * (1.0 + 0.35 * (3.0 - fi))) * sc;
    float px = max(length(fwidth(g)), 1e-4);
    float own = i == 0 ? 0.24 : 0.18;
    float rad = max(own, px * 1.15);
    float dens = (0.024 + dust.z) * (i == 0 ? 0.25 : 0.8);
    float bright = i == 0 ? 14.0 : i == 1 ? 3.6 : i == 2 ? 2.0 : 1.2;
    // A star is never finer than a pixel, and where that is as wide as their spacing they are one even light.
    float apart = 1.0 - smoothstep(0.6, 0.85, rad);
    field += vec3(0.9, 0.86, 0.78) * dens * bright * own * own * (i == 0 ? 0.5 : 0.25) * (1.0 - apart);
    if (apart <= 0.0) continue;
    for (int k = 0; k < 4; k++) {
      vec2 c = floor(g - 0.5) + vec2(k & 1, k >> 1);
      float there = hashS(c + fi * 17.0);
      if (there < 1.0 - dens) continue;
      vec2 o = vec2(hashS(c + 3.1), hashS(c + 5.7)) - 0.5;
      float star = pow(hashS(c + 7.0 + fi), i == 0 ? 2.0 : 5.0) * (1.0 - smoothstep(0.0, rad, length(g - c - 0.5 - o * 0.5))) * pow(own / rad, 1.4);
      field += mix(vec3(1.0, 0.80, 0.55), vec3(0.8, 0.92, 1.0), hashS(c + 9.3) * (1.0 - 0.7 * dust.w)) * star * bright * apart * through;
    }
  }
  vec3 sunC = uSunCol * 0.18;
  // The sun behind the glass: a deep green, brightest toward the sun, a little more or less per blade.
  float c = max(dot(v, uSunDir), 0.0);
  float broad = pow(c, 8.0), tight = pow(c, 24.0);
  float pass = (0.7 + 0.6 * seed) * (1.0 - 4.0 * abs(ang));
  vec3 glow = (vec3(0.004, 0.014, 0.009) * (0.1 + 1.3 * broad) + vec3(0.016, 0.097, 0.107) * tight) * pass;
  // The sun on the near side of the glass lights its underside: a green sheen from the blade's body.
  float under = max(dot(n * sign(dot(n, -v)), uSunDir), 0.0);
  glow += vec3(0.003, 0.008, 0.006) * under * (0.6 + 0.4 * seed);
  // The lit lip of the frame along each blade's lower edge: a thin green line on its face, and the whole of the edge
  // itself, 0.4 m deep, which at a slant is what draws the plane. Where the edge is finer than a pixel the card would
  // catch it here and there, a row of dashes: there the face draws it, as wide as it looks, and its neighbour above
  // the half of it that falls on that side.
  float d0 = vUv.y * 32.0;
  float pw = max(fwidth(d0), 1e-3) * 0.8;
  // Face or edge is the blade's own, however far it is turned.
  float side = step(abs(vFace.z), 0.5);
  float deep = 0.4 * max(dot(vr, vec3(0.0, cos(ang), sin(ang))), 0.0) / max(abs(dot(vr, vec3(0.0, -sin(ang), cos(ang)))), 0.04);
  float edgeW = max(fwidth(vUv.y), 1e-4);
  float drawn = smoothstep(0.8, 1.6, side > 0.5 ? 1.0 / edgeW : deep / pw);
  float wide = deep * (1.0 - drawn);
  float lip = side > 0.5
    ? mix(covered(-1.0, 1.0, 0.0, max(1.0 / 0.6, edgeW)), 1.0, drawn) * step(vFace.y, -0.5)
    : covered(-wide, 0.5, d0, pw) + covered(32.0 - wide, 32.5, d0, pw);
  // A blade at a wrong angle throws the sun back as one glint: a spot as tall as the blade, dying away along it.
  float ca = cos(ang * 9.0), sa = sin(ang * 9.0);
  vec3 s1 = vec3(sr.x, sr.y * ca - sr.z * sa, sr.y * sa + sr.z * ca);
  float cb = cos((seed - 0.5) * 2.2), sb = sin((seed - 0.5) * 2.2);
  vec3 s2 = vec3(s1.x * cb + s1.z * sb, s1.y, -s1.x * sb + s1.z * cb);
  float spec = pow(max(dot(vr, s2), 0.0), 220.0);
  float along = abs(vUv.x - (0.12 + 0.76 * fract(seed * 7.13))) * len;
  float across2 = (vUv.y - 0.5) * 32.0;
  float spot = exp(-(along * along) / (700.0 + 900.0 * seed) - across2 * across2 / 9.0);
  float flash = spec * (1.6 * spot + 0.12 * exp(-along / 45.0));
  vec3 col = (field + glow) * uGlow + mix(sunC, vec3(dot(sunC, vec3(0.33))), 0.45) * flash * 2.8;
  // Amber transmitted along a fractured edge when the sun shines into the tear.
  col += uSunCol * pow(c, 150.0) * (0.18 + 0.52 * seed) * (0.2 + 0.8 * pass);
  // The faces give back a little of the sky: the lens stays the darkest thing against it.
  vec3 rr = reflect(v, n);
  float F = pow(max(1.0 - abs(dot(n, v)), 0.0), 5.0) * 0.75 * (0.3 + seed) + 0.023 + 0.039 * smoothstep(0.02, 0.075, abs(ang));
  // From below they face the sea, which gives the sky back only at a slant. Seen face on, the
  // clouds by the sun are held down, or their blur would lie on the stars as fog.
  vec3 back = min(panoAt(vec3(rr.x, abs(rr.y), rr.z), 4.0), vec3(mix(1.4, 12.0, smoothstep(0.03, 0.1, F)))) * (rr.y < 0.0 ? 0.05 + 0.95 * pow(max(1.0 + rr.y, 0.0), 2.5) : 1.0);
  col = mix(col, mix(back, vec3(dot(back, vec3(0.2126, 0.7152, 0.0722))), 0.65) * vec3(0.78, 0.89, 1.0), min(F, 1.0));
  col = mix(col, vec3(0.004) * uAmb, side > 0.5 ? 1.0 : frame);
  // As the lens rights itself its separated markings register as a single
  // astronomical dial. The moving band follows the actual turn of the glass.
  if (uRise > 0.0) {
    float radius = length(lp);
    float radial = abs(fract(radius * 6.0 + 0.5) - 0.5);
    float arc = 1.0 - smoothstep(0.003, 0.009 + 5.0 * fwidth(radius), radial);
    float meridian = atan(lp.y, lp.x);
    float bearing = abs(fract(meridian * 5.729578 + 0.5) - 0.5) * radius;
    float hair = 1.0 - smoothstep(0.002, 0.006 + 2.0 * fwidth(radius), bearing);
    float passed = smoothstep(radius, radius + 0.11, uRise * 1.12);
    float front = exp(-48.0 * abs(radius - uRise * 1.12));
    col += vec3(0.21, 1.25, 1.02) * (passed * (arc * 0.7 + hair * 0.18) + front) * uRise;
  }
  // In the sea the chop scatters lines this thin.
  lip *= mix(1.0, 0.15, uReflect);
  col += vec3(0.083, 0.27, 0.245) * uGlow * lip * (1.0 + pow(c, 8.0));
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`;

/** `ringInv` turns world directions into the ring's own frame; `glow` scales the light the glass gives of itself. */
export function glassMaterial(shared: Shared, cy: number, rIn: number, ringInv: Matrix3, glow: IUniform<number>): ShaderMaterial {
  return new ShaderMaterial({
    defines: { SLAT: 1 },
    uniforms: { ...shared, uCy: { value: cy }, uRin: { value: rIn }, uRingInv: { value: ringInv }, uGlow: glow, uGrid: { value: 1 }, uInset: { value: 0 } },
    vertexShader: SURFACE_VERT,
    fragmentShader: GLASS_FRAG,
  });
}

/** The round lamp glasses on the rim: dark, or amber for the years still left. Per instance: lit. */
const DISC_FRAG = /* glsl */ `
${AIR}
${PATH}
uniform vec3 uLamp;
varying vec3 vSlat;
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  float r = length(vUv - 0.5) * 2.0;
  vec3 dark = vec3(0.02, 0.022, 0.02) * uAmb + uAmb * 0.05 * pow(r, 3.0);
  vec3 col = mix(dark, uLamp * (1.0 - 0.5 * r * r), vSlat.x);
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`;

export function discMaterial(shared: Shared, lamp: Color): ShaderMaterial {
  return new ShaderMaterial({
    defines: { SLAT: 1 },
    uniforms: { ...shared, uLamp: { value: lamp }, uGrid: { value: 1 }, uInset: { value: 0 } },
    vertexShader: SURFACE_VERT,
    fragmentShader: DISC_FRAG,
  });
}

/**
 * Lamps as points that never shrink below a pixel and a half: past that size they keep their energy by dimming
 * instead of vanishing, so a lit arc 3 km off stays a row of sparks and never flickers. `size` is in metres.
 */
const LAMP_VERT = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
uniform float uSize;
uniform float uGrow;
attribute float lit;
varying vec3 vP;
varying vec3 vMirror;
varying float vPower;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vec4 v = viewMatrix * w;
  float dist = max(-v.z, 1.0);
  float px = uSize * (1.0 + uGrow * smoothstep(60.0, 300.0, dist)) / dist * uPxPerRad;
  float shown = max(px, 2.5);
  vPower = lit * (px * px) / (shown * shown);
  gl_PointSize = shown;
  gl_Position = projectionMatrix * v;
  if (uReflect > 0.5 && vP.y < uPlane) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const LAMP_FRAG = /* glsl */ `
${AIR}
uniform float uReflect;
uniform float uPlane;
uniform vec3 uLamp;
varying vec3 vP;
varying vec3 vMirror;
varying float vPower;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  vec3 col = uLamp * vPower * (exp(-r2 * 3.0) - 0.05) * 2.0;  // nothing left at the rim, or it shows as a disc
  vec3 T, I;
  vec3 from = cameraPosition;
  if (uReflect > 0.5) {
    float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
    from = cameraPosition + (vMirror - cameraPosition) * s;
  }
  vec3 d = vP - from;
  float t = length(d);
  hazeSeg(from, d / max(t, 1e-3), t, T, I);
  gl_FragColor = vec4(col * T, 1.0);
}
`;

/** Points of lamp light at `at`, each `size` metres across, each as lit as `lit` says (1 when it is left out). From 60 m
 * off to 300 they grow by the uniform uGrow, for those that must carry far. */
export function lampPoints(shared: Shared, at: readonly number[], size: number, lamp: Color, lit?: readonly number[]): Points {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('lit', new Float32BufferAttribute(lit ?? new Array<number>(at.length / 3).fill(1), 1));
  const points = new Points(
    g,
    new ShaderMaterial({
      uniforms: { ...shared, uSize: { value: size }, uGrow: { value: 0 }, uLamp: { value: lamp } },
      vertexShader: LAMP_VERT,
      fragmentShader: LAMP_FRAG,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 30;
  return points;
}
