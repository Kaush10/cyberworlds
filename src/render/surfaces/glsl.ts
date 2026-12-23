/**
 * Shader code shared by every surface. Each slot compiles it with one CW_<KIND> define, so a slot is one program.
 * Patterns live in object-stable space (vObj, metres) so they ride with turning rings and the skiff.
 * Weather lives in world space (vWorld): the tide line, bleached tops, rain, the water's bounce light.
 */

export const VERTEX_PARS = /* glsl */ `
varying vec3 vWorld;
varying vec3 vObj;
varying vec3 vObjN;
#ifdef CW_CRYSTAL
varying mat3 vCwFrame;
#endif
`;

export const VERTEX_MAIN = /* glsl */ `
vec4 cwP = vec4(transformed, 1.0);
vec3 cwN = objectNormal;
#ifdef USE_INSTANCING
  cwP = instanceMatrix * cwP;
  cwN = mat3(instanceMatrix) * cwN;
#endif
// A batched part keeps its own frame: object space is its geometry's, scaled as the part is placed.
#ifdef USE_BATCHING
  mat4 cwModel = modelMatrix * batchingMatrix;
#else
  mat4 cwModel = modelMatrix;
#endif
vWorld = (cwModel * cwP).xyz;
vObj = cwP.xyz * vec3(length(cwModel[0].xyz), length(cwModel[1].xyz), length(cwModel[2].xyz));
vObjN = cwN;
#ifdef CW_CRYSTAL
// Object to world rotation, so a stone's inner cut turns with it.
vCwFrame = mat3(normalize(cwModel[0].xyz), normalize(cwModel[1].xyz), normalize(cwModel[2].xyz));
#endif
`;

export const FRAGMENT_PARS = /* glsl */ `
uniform sampler2D uNoise;
uniform float uWake;
uniform float uTime;
uniform vec4 uPulse;
uniform vec3 uWaterShallow;
uniform vec3 uWaterDeep;
uniform vec3 uTint;
varying vec3 vWorld;
varying vec3 vObj;
varying vec3 vObjN;
#ifdef CW_CRYSTAL
varying mat3 vCwFrame;
#endif

// The sun as the lighting loop saw it: shadowed radiance and view-space direction.
vec3 cwSunLight = vec3(0.0);
vec3 cwSunDir = vec3(0.0, 1.0, 0.0);

const vec3 CW_PULSE = vec3(1.0, 0.8, 0.5) * 5.0;
const vec3 CW_ENGRAVE = vec3(1.0, 0.56, 0.2);

struct CwIn {
  vec3 p;     // object-stable position in metres
  vec3 on;    // object-space normal
  vec3 wp;    // world position
  vec3 nW;    // world normal
  float ao;   // baked occlusion, vertex R
  float edge;   // 0..1 on convex edges, from vertex G above 0.5
  float hollow; // 0..1 in crevices, from vertex G below 0.5
  float tone; // random per part, vertex B
  float fp;   // metres covered by one pixel
  vec4 n1;    // broad noise
  vec4 n2;    // detail noise
};

struct CwSurface {
  vec3 albedo;
  float rough;
  float metal;
  float height;   // metres along the normal, for bump
  vec3 emissive;
  float sss;      // light through thin edges
  float glint;    // sparkle
  float sheet;    // light through a thin sheet from behind
};

float cwHash(vec3 p) {
  p = fract(p * 0.1031 + 0.37);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

vec4 cwTri(vec3 p, vec3 w) {
  return texture(uNoise, p.yz) * w.x + texture(uNoise, p.zx) * w.y + texture(uNoise, p.xy) * w.z;
}

/** cwTri with gradients taken outside, so it may sit in a branch. */
vec4 cwTriGrad(vec3 p, vec3 w, vec3 dx, vec3 dy) {
  return textureGrad(uNoise, p.yz, dx.yz, dy.yz) * w.x + textureGrad(uNoise, p.zx, dx.zx, dy.zx) * w.y + textureGrad(uNoise, p.xy, dx.xy, dy.xy) * w.z;
}

/** 1 when a feature of this size spans several pixels, 0 once it would alias. */
float cwShow(float fp, float size) {
  return 1.0 - smoothstep(0.08, 0.4, fp / size);
}

/** A line of half-width w at distance d. Fades to its average cover before the lines crowd into moire. */
float cwLine(float d, float w, float fp, float spacing) {
  float line = 1.0 - smoothstep(w - fp, w + fp, d);
  return mix(line, 2.0 * w / spacing, smoothstep(0.02, 0.12, fp / spacing));
}

float cwPulse(vec3 wp) {
  if (uPulse.w < 0.0) return 0.0;
  float d = distance(wp, uPulse.xyz) - uPulse.w;
  return exp(-d * d * 1.2) * (1.0 - smoothstep(55.0, 105.0, uPulse.w));
}

#if defined(CW_STONE) || defined(CW_BASALT) || defined(CW_METAL) || defined(CW_VERDIGRIS)
/** Wet band, weed, barnacles and a salt line around the sea's reach, silt below it. Returns how wet. */
float cwTide(inout CwSurface s, CwIn i) {
  float y = i.wp.y + (i.n1.r - 0.5) * 0.5 + (i.n2.r - 0.5) * 0.12;
  float wet = 1.0 - smoothstep(0.75, 1.35, y);
  float growth = (1.0 - smoothstep(-0.3, 0.85, y)) * smoothstep(0.42, 0.58, i.n1.r + (i.n2.g - 0.5) * 0.5);
  float salt = smoothstep(1.28, 1.34, y) * (1.0 - smoothstep(1.38, 1.62, y)) * smoothstep(0.4, 0.6, i.n1.b * 0.6 + i.n2.b * 0.4);
  float stain = (1.0 - smoothstep(1.4, 4.5, y)) * (1.0 - wet);
  vec3 weed = mix(vec3(0.016, 0.045, 0.03), vec3(0.07, 0.1, 0.03), i.n2.r);
  s.albedo *= mix(1.0, 0.55, wet) * (1.0 - 0.18 * stain);
  s.albedo = mix(s.albedo, weed, growth * 0.9);
  // Centuries of silt and weed below the tide: what goes down into the deep melts away instead of ending in a pale edge.
  s.albedo = mix(s.albedo, vec3(0.03, 0.05, 0.042) * (0.7 + 0.6 * i.n1.g), (1.0 - smoothstep(-4.2, -0.7, y)) * 0.92);
  #ifndef CW_LOW
  float barnacle = smoothstep(0.74, 0.8, i.n2.a + (i.n1.g - 0.5) * 0.5) * (1.0 - smoothstep(0.0, 0.35, abs(y - 0.45))) * cwShow(i.fp, 0.04);
  s.albedo = mix(s.albedo, vec3(0.2, 0.19, 0.17), barnacle * 0.7);
  s.height += barnacle * 0.004;
  #endif
  s.albedo = mix(s.albedo, vec3(0.62, 0.61, 0.57), salt * 0.6);
  s.rough = mix(s.rough, 0.12, wet * (1.0 - growth * 0.6));
  s.metal *= 1.0 - max(growth, salt);
  return wet;
}
#endif

#if defined(CW_STONE) || defined(CW_BASALT)
/** Where a point lies in fitted ashlar, laid on whichever object plane the face is closest to. */
struct CwCourse {
  vec2 f;      // face coordinates in metres
  float d;     // metres to the nearest joint
  float fy;    // 0 at the block's bed, 1 at its head
  float block; // random per block, 0..1
};

/** Pseudo-isodomic courses: rows come in pairs, one tall and one short, split differently in every pair. */
CwCourse cwCourse(CwIn i, float course) {
  vec3 an = abs(i.on);
  bool top = an.y > max(an.x, an.z);
  vec2 f = top ? i.p.xz : vec2(an.x > an.z ? i.p.z : i.p.x, i.p.y);
  float plane = top ? 7.0 : 3.0;
  float pairF = f.y / (2.0 * course);
  float pair = floor(pairF);
  float split = 2.0 * course * (0.36 + 0.28 * cwHash(vec3(pair, plane, 1.0)));
  float local = (pairF - pair) * 2.0 * course;
  bool upper = local > split;
  float height = upper ? 2.0 * course - split : split;
  float fy = (upper ? local - split : local) / height;
  float row = pair * 2.0 + (upper ? 1.0 : 0.0);
  float seed = cwHash(vec3(row, plane, 2.0));
  float len = course * (1.6 + 1.8 * seed);
  float colF = f.x / len + seed * 5.0;
  float fx = fract(colF);
  return CwCourse(f, min(min(fx, 1.0 - fx) * len, min(fy, 1.0 - fy) * height), fy, cwHash(vec3(row, floor(colF), top ? 5.0 : 9.0)));
}
#endif

#ifdef CW_STONE
/** Fitted ashlar: long courses of blocks, each a little different, under veins, sun and rain. */
void cwStone(inout CwSurface s, CwIn i) {
  CwCourse k = cwCourse(i, CW_COURSE);
  float d = k.d;
  float block = (k.block - 0.5) * cwShow(i.fp, CW_COURSE * 0.35);
  float joint = cwLine(d, 0.008, i.fp, CW_COURSE);

  vec3 c = diffuse * (1.0 + (i.tone - 0.5) * 0.1) * (0.9 + 0.2 * i.n1.r);
  c *= 1.0 + block * vec3(0.2, 0.17, 0.12);
  // Iso-lines of the noise draw the veins. Mipmaps flatten the noise far away, so the veins must leave first.
  // Veins gather in a few drifts rather than covering the stone like contour lines.
  float drift = smoothstep(0.58, 0.72, i.n1.g);
  float vein = (1.0 - smoothstep(0.0, 0.05 + fwidth(i.n1.b), abs(i.n1.b - 0.5))) * cwShow(i.fp, 0.5);
  float fine = (1.0 - smoothstep(0.0, 0.03 + fwidth(i.n2.b), abs(i.n2.b - 0.5))) * cwShow(i.fp, 0.08);
  c = mix(c, c * uTint, (vein * 0.3 + fine * 0.12) * drift);
  // and a milky, slightly cooler cloud through the body
  c = mix(c, c * vec3(0.97, 0.99, 1.02) * 1.04, smoothstep(0.45, 0.7, i.n1.b) * 0.6);

  float edge = i.edge;
  float crevice = i.hollow;
  c *= (1.0 + 0.12 * edge) * mix(0.8, 1.0, i.ao);
  c *= mix(vec3(1.0), vec3(0.7, 0.64, 0.56), crevice * 0.8);
  float up = saturate(i.nW.y);
  c = mix(c, vec3(dot(c, vec3(0.333))) * 1.15, smoothstep(0.5, 0.95, up) * CW_BLEACH);
  #ifndef CW_LOW
  float drip = texture(uNoise, vec2(k.f.x * 0.13, i.p.y * 0.006)).g;
  c *= 1.0 - CW_STREAK * smoothstep(0.52, 0.8, drip) * (1.0 - abs(i.nW.y)) * (0.55 + 0.45 * k.fy);
  #endif
  c *= 1.0 - 0.3 * joint;
  float lichen = smoothstep(0.6, 0.68, i.n1.g + up * 0.25 + (i.n2.a - 0.5) * 0.2) * smoothstep(0.2, 0.6, up + 0.25);
  c = mix(c, mix(vec3(0.4, 0.42, 0.3), vec3(0.52, 0.4, 0.2), i.n2.r), lichen * 0.6 * CW_WEATHERED);

  s.albedo = c;
  s.rough = 0.62 - 0.12 * edge + (i.n2.r - 0.5) * 0.16;
  s.metal = 0.0;
  s.height = -0.014 * (1.0 - smoothstep(0.0, 0.05, d)) * cwShow(i.fp, 0.05) + (i.n2.a - 0.5) * 0.002 * cwShow(i.fp, 0.008);
  s.sss = CW_SSS * (0.25 + edge);
  s.sss *= 1.0 - cwTide(s, i);
  s.emissive = CW_PULSE * cwPulse(i.wp) * (joint * 2.0 + 0.12) * diffuse;
}
#endif

#ifdef CW_BASALT
/**
 * Dressed basalt laid in courses and worn by the sea: every block its own cool grey, its arrises rubbed pale and
 * chipped, its joints dark, its face pitted. The blocks carry from far off; arris and joint join them up close.
 */
void cwBasalt(inout CwSurface s, CwIn i) {
  CwCourse k = cwCourse(i, CW_COURSE);
  // Each block was cut from its own column: lighter or darker, a little bluer or a little browner.
  float block = (k.block - 0.5) * cwShow(i.fp, CW_COURSE * 2.0);
  float hue = (fract(k.block * 7.31) - 0.5) * cwShow(i.fp, CW_COURSE * 2.0);
  vec3 c = diffuse * (1.0 + block * 0.5 + (i.tone - 0.5) * 0.12) * (1.0 + hue * vec3(0.1, 0.0, -0.12));
  c *= (0.86 + 0.28 * i.n1.r) * (0.9 + 0.2 * i.n2.g);
  // Fine vesicles: a scatter of pits that hold shadow and water.
  float pit = smoothstep(0.72, 0.8, i.n2.a) * cwShow(i.fp, 0.02);
  c *= 1.0 - 0.35 * pit;

  // The sea has rounded each block's arrises and rubbed them pale; here and there a chip has broken off.
  float arris = cwLine(k.d, 0.055, i.fp, CW_COURSE) * mix(0.15, 1.0, smoothstep(0.35, 0.75, i.n2.r * 0.6 + i.n1.g * 0.4));
  float chip = smoothstep(0.62, 0.7, i.n2.b + (i.n1.g - 0.5) * 0.4) * (1.0 - smoothstep(0.04, 0.16, k.d)) * cwShow(i.fp, 0.03);
  float joint = cwLine(k.d, 0.016, i.fp, CW_COURSE);
  float worn = max(max(arris * 0.6, chip), smoothstep(0.35, 0.9, i.edge) * (0.6 + 0.4 * i.n1.g));
  c = mix(c, uTint * (0.85 + 0.3 * i.n2.r), worn * 0.55);
  c *= mix(0.72, 1.0, i.ao) * mix(1.0, 0.6, i.hollow);
  c *= 1.0 - 0.8 * joint;

  s.albedo = c;
  s.rough = mix(0.6, 0.38, worn) + (i.n2.r - 0.5) * 0.1 + pit * 0.2;
  s.metal = 0.0;
  // Pillowed faces: each block falls away toward its joints, so a raking light finds the courses.
  s.height = -0.03 * pow(1.0 - smoothstep(0.0, 0.12, k.d), 2.0) * cwShow(i.fp, 0.06) - 0.004 * pit + (i.n2.a - 0.5) * 0.0015 * cwShow(i.fp, 0.008);
  float wet = cwTide(s, i);
  #ifndef CW_LOW
  s.glint = smoothstep(0.8, 0.9, i.n2.a) * cwShow(i.fp, 0.012) * (1.0 - wet) * 5.0;
  #endif
  s.emissive = CW_PULSE * cwPulse(i.wp) * (joint * 2.0 + 0.12) * 0.6;
}
#endif

#ifdef CW_METAL
/** Astrolabe graduations on flat faces: concentric bands, each hung with ticks, every fifth one long. */
float cwEngrave(CwIn i, float r) {
  const float band = 0.42;
  float fb = r / band;
  float f = fract(fb);
  float radius = (floor(fb) + 0.5) * band;
  float n = max(floor(radius * 6.2831853 / 0.07 + 0.5), 12.0);
  float spacing = radius * 6.2831853 / n;
  float a = atan(i.p.z, i.p.x) * (n / 6.2831853);
  float k = floor(a + 0.5);
  float reach = fract(k / 5.0) < 0.1 ? 0.55 : 0.3;
  float inTick = smoothstep(1.0 - reach - 0.03, 1.0 - reach + 0.03, f);
  float ring = min(f, 1.0 - f) * band;
  return max(cwLine(ring, 0.0035, i.fp, band), cwLine(abs(a - k) * spacing, 0.0025, i.fp, spacing) * inTick);
}

/** Cast metal: a dark oxide skin, polished bright on the edges, verdigris in hollows and down the rain lines. */
void cwMetal(inout CwSurface s, CwIn i) {
  bool flat_ = abs(i.on.y) > 0.6;
  float lathe = flat_ ? length(i.p.xz) : i.p.y;
  float edge = i.edge;
  float crevice = i.hollow + (1.0 - i.ao);
  float up = saturate(i.nW.y);
  float polish = saturate(edge * 1.3 + (i.n1.g - 0.5) * 0.5 + uWake * 0.2);
  float bare = mix(polish, 1.0, 1.0 - CW_OXIDE);
  vec3 bright = diffuse * mix(vec3(1.0), vec3(1.1, 1.0, 0.86), uWake * 0.6);
  vec3 oxide = diffuse * vec3(0.4, 0.34, 0.3) * (0.7 + 0.6 * i.n1.r);
  float rough = mix(CW_ROUGH, 0.14, bare) + (i.n2.r - 0.5) * 0.12;
  float run = 0.0;
  float engrave = 0.0;
  #ifndef CW_LOW
  rough += (texture(uNoise, vec2(lathe * 9.0, 0.31)).a - 0.5) * 0.22 * cwShow(i.fp, 0.03);
  float across = abs(i.on.x) > abs(i.on.z) ? i.p.z : i.p.x;
  run = smoothstep(0.5, 0.8, texture(uNoise, vec2(across * 0.35, i.p.y * 0.015)).g) * (flat_ ? 0.0 : 1.0);
  if (flat_) engrave = cwEngrave(i, lathe) * (1.0 - max(i.edge, i.hollow));
  #endif
  float patina = smoothstep(0.38, 0.72, crevice * 0.7 + i.n1.r * 0.45 + i.n2.g * 0.3 + up * 0.35 + run * 0.4 - polish * 1.2);
  patina = max(patina, engrave * 0.8) * CW_PATINA;
  s.albedo = mix(mix(oxide, bright, bare), uTint * (0.7 + 0.6 * i.n2.r), patina);
  s.metal = mix(mix(0.55, 1.0, bare), 0.0, patina);
  s.rough = mix(rough, 0.8, patina);
  s.height = -0.002 * engrave;
  cwTide(s, i);
  float wake = smoothstep(0.1, 1.0, uWake);
  s.emissive = CW_ENGRAVE * engrave * wake * wake * 0.7 + CW_PULSE * cwPulse(i.wp) * (engrave * 2.0 + 0.2);
}
#endif

#ifdef CW_VERDIGRIS
/** Copper gone green: crusted, chalky on top, glowing through when the sun is behind it. */
void cwVerdigris(inout CwSurface s, CwIn i) {
  float crust = smoothstep(0.45, 0.72, i.n1.g * 0.6 + i.n2.r * 0.5 + saturate(i.nW.y) * 0.2);
  vec3 c = diffuse * (0.75 + 0.5 * i.n1.r) * (1.0 + (i.tone - 0.5) * 0.3);
  s.albedo = mix(c, uTint, crust * 0.5) * mix(0.65, 1.0, i.ao);
  s.rough = 0.72;
  s.metal = 0.0;
  s.sheet = 0.45;
  s.height = (i.n2.a - 0.5) * 0.003 * cwShow(i.fp, 0.01);
  s.sheet *= 1.0 - cwTide(s, i);
}
#endif

#ifdef CW_CERAMIC
/** Glazed ceramic with a hairline crackle under the glaze. */
void cwCeramic(inout CwSurface s, CwIn i) {
  vec3 c = diffuse * (0.95 + 0.1 * i.n1.r) * (1.0 + (i.tone - 0.5) * 0.06);
  #ifndef CW_LOW
  float ga = 1.0 - smoothstep(0.0, 0.012 + fwidth(i.n2.g), abs(i.n2.g - 0.5));
  float gb = 1.0 - smoothstep(0.0, 0.012 + fwidth(i.n2.b), abs(i.n2.b - 0.5));
  c = mix(c, uTint, max(ga, gb * 0.6) * cwShow(i.fp, 0.006) * 0.5);
  #endif
  s.albedo = c * mix(0.8, 1.0, i.ao);
  s.sss = 0.4;
  s.rough = 0.32 + 0.1 * i.edge;
  s.metal = 0.0;
}
#endif

#ifdef CW_LACQUER
/** Deep lacquer, chipped to the brass beneath on the sharpest edges. */
void cwLacquer(inout CwSurface s, CwIn i) {
  float chip = smoothstep(0.75, 0.9, i.edge + (i.n2.a - 0.5) * 0.5) * cwShow(i.fp, 0.02);
  s.albedo = mix(diffuse * (0.85 + 0.3 * i.n1.r) * mix(0.7, 1.0, i.ao), uTint, chip);
  s.metal = chip;
  s.rough = 0.34;
}
#endif

#ifdef CW_CLOTH
void cwCloth(inout CwSurface s, CwIn i) {
  s.albedo = diffuse * (0.85 + 0.3 * i.n1.r) * (1.0 + (i.tone - 0.5) * 0.15) * mix(0.6, 1.0, i.ao);
  s.rough = 0.9;
  s.metal = 0.0;
  s.sheet = 0.55;
  s.height = (i.n2.a - 0.5) * 0.002 * cwShow(i.fp, 0.006);
}
#endif

#ifdef CW_FOIL
/** A thin solar membrane: a fine grid of cells that shows as shadow lines when the sun shines through. */
void cwFoil(inout CwSurface s, CwIn i) {
  vec3 an = abs(i.on);
  vec2 f = an.y > max(an.x, an.z) ? i.p.xz : (an.x > an.z ? i.p.zy : i.p.xy);
  const float cell = 0.2;
  vec2 g = abs(fract(f / cell + 0.5) - 0.5) * cell;
  float line = cwLine(min(g.x, g.y), 0.0025, i.fp, cell);
  s.albedo = diffuse * (0.85 + 0.3 * i.n1.r) * (1.0 - 0.3 * line);
  s.rough = 0.3;
  s.metal = 0.15;
  s.sheet = 1.6 * (1.0 - 0.8 * line);
}
#endif

#ifdef CW_CRYSTAL
// The cut inside a stone: the 6 vertex axes of an icosahedron and the 10 of a dodecahedron, both ends of each.
const vec3 CW_CUT[16] = vec3[16](
  vec3(0.0, 0.5257311, 0.8506508), vec3(0.0, -0.5257311, 0.8506508), vec3(0.5257311, 0.8506508, 0.0),
  vec3(-0.5257311, 0.8506508, 0.0), vec3(0.8506508, 0.0, 0.5257311), vec3(0.8506508, 0.0, -0.5257311),
  vec3(0.5773503), vec3(-0.5773503, 0.5773503, 0.5773503), vec3(0.5773503, -0.5773503, 0.5773503),
  vec3(0.5773503, 0.5773503, -0.5773503), vec3(0.0, 0.3568221, 0.9341724), vec3(0.0, -0.3568221, 0.9341724),
  vec3(0.3568221, 0.9341724, 0.0), vec3(-0.3568221, 0.9341724, 0.0), vec3(0.9341724, 0.0, 0.3568221),
  vec3(0.9341724, 0.0, -0.3568221));
// The warm white light living at the centre; the look's emissive is the body it fills and its tint the cool rim.
const vec3 CW_HEARTLIGHT = vec3(1.0, 0.84, 0.6);

/** The inner facet a ray inside the stone meets: its normal, and a level that tells it from its neighbours. */
vec4 cwFacet(vec3 d, float seed) {
  float best = -1.0;
  float id = 0.0;
  vec3 n = CW_CUT[0];
  for (int k = 0; k < 16; k++) {
    float c = dot(d, CW_CUT[k]);
    if (abs(c) > best) {
      best = abs(c);
      n = CW_CUT[k] * sign(c);
      id = float(k) * 2.0 + step(c, 0.0);
    }
  }
  return vec4(n, fract(id * 0.618034 + seed));
}

/**
 * Rock crystal with light living in it. The view bends through the facet it meets, crosses the stone and strikes the
 * cut on the far side, then once more: each outer facet shows its own shard of a mosaic that slides as the eye moves.
 * Asleep the stone is clouded and dark, holding only the sky. Waking, light arrives at its heart and fills it outward:
 * a warm core, a sea-glass body that deepens where the stone is thick, cool rims, sparks of sun broken into colour.
 * With CW_HEART the light gathers at the node's origin, as seen through the bent view, and fades along rays reaching
 * past CW_HEART metres from it.
 */
void cwCrystal(inout CwSurface s, CwIn i, vec3 V, vec3 N) {
  float ndv = saturate(dot(N, V));
  mat3 toObj = transpose(vCwFrame);
  vec3 vo = toObj * normalize(cameraPosition - i.wp);
  vec3 no = toObj * i.nW;
  // Each stone turns its cut its own way, so neighbours never sparkle in step.
  float turn = i.tone * 6.2831853;
  mat3 cut = mat3(cos(turn), 0.0, sin(turn), 0.0, 1.0, 0.0, -sin(turn), 0.0, cos(turn));
  vec3 rt = refract(-vo, no, 0.645);
  // Shallow facets bend the view too little to reach a new part of the cut, so each outer facet also has its own level.
  float own = cwHash(floor(no * 5.0 + 0.5) + i.tone * 17.0);
  vec4 f1 = cwFacet(cut * rt, i.tone + own * 0.5);
  vec3 r1 = reflect(rt, transpose(cut) * f1.xyz);
  float mosaic = mix(0.12, 1.0, smoothstep(0.15, 1.0, f1.w));
  #ifndef CW_LOW
  vec4 f2 = cwFacet(cut * r1, i.tone + 0.41);
  mosaic *= mix(0.35, 1.25, f2.w);
  #endif

  float veil = smoothstep(0.25, 0.75, texture(uNoise, vec2(dot(i.p.xz, vec2(0.21, 0.17)), i.p.y * 0.12 - uTime * 0.012)).r);
  // The look's emissive is what one unit of stone lets through, so thick stone is deeper in colour.
  vec3 body = pow(emissive, vec3(1.0 + 1.6 * mix(0.35, 1.0, ndv)));
  float rim = pow(1.0 - ndv, 3.0);

  #ifdef CW_HEART
  // Lit as its sculpture opens, not before: it rides up through the water or out of the bud first.
  float wake = smoothstep(0.25, 0.6, uWake);
  float r = length(i.p);
  // How close the bent view passes to the centre, against the stone's own size, so any heart of any scale glows.
  float pass = dot(rt, i.p) < 0.0 ? length(cross(i.p, rt)) / max(r, 1e-3) : 1.0;
  float fall = exp(-max(r - CW_HEART, 0.0) / (CW_HEART * 1.4));
  // From afar the facets merge, so the light inside spreads and strengthens to keep reading as a light.
  float far = smoothstep(80.0, 380.0, distance(cameraPosition, i.wp));
  float core = exp(-pass * pass * mix(12.0, 2.5, far)) * fall * (1.0 + 4.0 * far);
  float front = mix(CW_HEART * 0.8, CW_HEART * 3.2, smoothstep(0.35, 0.9, wake));
  float lit = 1.0 - smoothstep(front - 3.0, front + 1.0, r);
  float crest = exp(-pow((r - front) / 2.5, 2.0)) * step(CW_HEART, r) * (1.0 - smoothstep(0.85, 1.0, wake));
  float ray = smoothstep(CW_HEART, CW_HEART * 1.3, r) * (1.0 + 4.0 * far);
  float travel = pow(0.5 + 0.5 * sin(r * 0.32 - uTime * 0.8), 8.0) * ray;
  #else
  float wake = smoothstep(0.0, 1.0, uWake);
  float core = pow(ndv, 5.0);
  float fall = 1.0;
  float lit = 1.0;
  float crest = 0.0;
  float ray = 0.0;
  float travel = 0.0;
  #endif
  // The core kindles first and flares as it catches; the body fills from it; the rims come last.
  float kindle = smoothstep(0.0, 0.35, wake);
  float flare = 1.0 + 1.5 * kindle * (1.0 - smoothstep(0.35, 0.7, wake));
  float filled = smoothstep(0.2, 0.65, wake);
  float rims = smoothstep(0.5, 0.9, wake);

  float breathe = 1.0 + 0.12 * sin(uTime * 1.1 + i.tone * 6.2831853);
  // The cut breaks the core into facets too, so it reads as light inside a stone rather than a lamp.
  vec3 light = CW_HEARTLIGHT * core * mix(0.5, 1.6, mosaic) * kindle * flare
    + body * mosaic * (0.45 + 0.8 * veil) * fall * filled * (1.0 - 0.5 * core)
    + uTint * rim * 0.4 * rims
    + CW_HEARTLIGHT * (ray * (0.3 + 0.3 * mosaic) * filled + travel * 0.4 + crest * 1.6) * fall;
  // Asleep, one ember still turns over at the very centre.
  float ember = 0.05 * (1.0 - wake) * (0.5 + 0.5 * sin(uTime * 0.7 + i.tone * 6.2831853));

  // Clouded and smoky asleep, clear and dark-bodied awake: what colour it has then is light, not paint.
  // Its clouds hang inside, a little way along the bent view, so they slide behind the facets as the eye moves.
  vec3 deep = i.p + rt * 0.25;
  float cloud = smoothstep(0.3, 0.75, textureLod(uNoise, deep.xy * 0.28 + deep.z * 0.2, 2.0).g * 0.7 + veil * 0.3);
  vec3 sleeping = body * 0.1 + diffuse * 0.35 * cloud * (0.4 + 0.6 * mosaic);
  s.albedo = mix(sleeping, diffuse * 0.015, wake);
  s.rough = mix(0.08, 0.035, wake);
  s.metal = 0.0;
  s.emissive = light * CW_GLOW * lit * breathe + CW_HEARTLIGHT * core * ember + CW_PULSE * cwPulse(i.wp) * 0.5;
  #ifndef CW_LOW
  vec3 sun = toObj * uSunDir;
  // Clear stone held up against the sun fills with it.
  s.emissive += body * uSunColor * pow(saturate(dot(-vo, sun)), 6.0) * mosaic * 0.25;
  // Each inner facet breaks the sun into its own colour.
  vec3 hue = 0.6 + 0.4 * cos(6.2831853 * (f1.w + vec3(0.0, 0.33, 0.67)));
  s.emissive += uSunColor * hue * pow(saturate(dot(r1, sun)), 400.0) * (0.3 + 0.5 * f1.w) * mix(0.3, 1.0, wake);
  // Light inside a stone has mostly come down from the sky, whichever way the last facet sends it.
  vec3 sky = mix(uHorizon, uMid, 1.0 - exp(-abs((vCwFrame * r1).y) * 5.5));
  s.emissive += sky * pow(emissive, vec3(2.0)) * (0.1 + 0.18 * mosaic) * mix(3.0, 1.0, wake);
  #endif
}
#endif

#ifdef CW_GLOW
/** Inlaid light that climbs from the sea as its piece wakes, and barely smoulders while it sleeps. */
void cwGlow(inout CwSurface s, CwIn i) {
  float wake = smoothstep(0.0, 1.0, uWake);
  float front = mix(-6.0, 150.0, wake);
  float lit = 1.0 - smoothstep(front - 4.0, front + 4.0, i.wp.y);
  float crest = exp(-pow((i.wp.y - front) / 3.0, 2.0)) * (1.0 - wake) * 3.0;
  float flow = 0.82 + 0.18 * sin(i.wp.y * 0.45 - uTime * 1.7);
  s.albedo = diffuse * 0.15;
  s.rough = 0.3;
  s.metal = 0.0;
  s.emissive = emissive * (mix(0.025, CW_GLOW * flow, lit) + crest) + CW_PULSE * cwPulse(i.wp);
}
#endif

CwSurface cwSurface(CwIn i, vec3 V, vec3 N) {
  CwSurface s = CwSurface(diffuse, 0.5, 0.0, 0.0, vec3(0.0), 0.0, 0.0, 0.0);
  #if defined(CW_STONE)
  cwStone(s, i);
  #elif defined(CW_BASALT)
  cwBasalt(s, i);
  #elif defined(CW_METAL)
  cwMetal(s, i);
  #elif defined(CW_VERDIGRIS)
  cwVerdigris(s, i);
  #elif defined(CW_CERAMIC)
  cwCeramic(s, i);
  #elif defined(CW_LACQUER)
  cwLacquer(s, i);
  #elif defined(CW_CLOTH)
  cwCloth(s, i);
  #elif defined(CW_FOIL)
  cwFoil(s, i);
  #elif defined(CW_CRYSTAL)
  cwCrystal(s, i, V, N);
  #elif defined(CW_GLOW)
  cwGlow(s, i);
  #endif
  return s;
}

/** Bump from a procedural height through screen derivatives (Mikkelsen 2010). */
vec3 cwBump(vec3 pos, vec3 n, float h, float face) {
  vec3 dpx = dFdx(pos);
  vec3 dpy = dFdy(pos);
  vec3 r1 = cross(dpy, n);
  vec3 r2 = cross(n, dpx);
  float det = dot(dpx, r1) * face;
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * n - grad);
}

/**
 * The sky probe repeats the horizon below the horizon. Swap that lower half for the sea: darker and cooler,
 * so undersides and backlit faces stay coloured rather than glowing peach. Near the water, add its sunlit bounce.
 */
vec3 cwIrradiance(vec3 irradiance, vec3 nW, vec3 wp) {
  vec3 sea = uMid * 0.28 + uWaterShallow * 0.18;
  irradiance = max(irradiance + PI * (sea - uHorizon) * (0.5 - 0.5 * nW.y), vec3(0.0));
  vec3 bounce = uSunColor * max(uSunDir.y, 0.0) * (uWaterShallow * 0.4 + vec3(0.03, 0.025, 0.012));
  float near = exp(-max(wp.y, 0.0) * 0.14) * smoothstep(-2.5, -0.5, wp.y);
  float face = saturate(0.1 - nW.y * 0.9);
  float caustic = 1.0;
  #ifndef CW_LOW
  if (near * face > 0.01) {
    vec2 c = wp.xz * 0.21 + wp.y * 0.13;
    float a = textureLod(uNoise, c + uTime * vec2(0.031, 0.02), 1.0).g;
    float b = textureLod(uNoise, c * 1.13 - uTime * vec2(0.022, 0.034), 1.0).g;
    caustic = 0.4 + 2.2 * pow(1.0 - min(abs(a - b) * 3.0, 1.0), 5.0);
  }
  #endif
  irradiance += bounce * face * (0.25 + near * caustic);
  // Pale stone in open shade takes the full blue of the sky and turns mint. The eye adapts to that, so half of it goes.
  return mix(irradiance, vec3(dot(irradiance, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.05, 1.0, 0.93), 0.5);
}

/** The same swap for reflections that point below the horizon: they should find the sea, shaded as the water shades it. */
vec3 cwRadiance(vec3 radiance, vec3 r) {
  float below = 1.0 - smoothstep(-0.2, 0.02, r.y);
  if (below <= 0.0) return radiance;
  float f = 0.02 + 0.98 * pow(1.0 - abs(r.y), 5.0);
  vec3 sky = mix(uHorizon, uMid, 1.0 - exp(r.y * 5.5));
  return mix(radiance, mix(uWaterDeep, sky, f), below);
}
`;

/** Runs where three reads normal maps: the normal is known, the lighting has not started. */
export const SURFACE_MAIN = /* glsl */ `
vec3 cwW = pow(abs(normalize(vObjN)), vec3(4.0));
cwW /= cwW.x + cwW.y + cwW.z;
CwIn cwI;
cwI.p = vObj;
cwI.on = normalize(vObjN);
cwI.wp = vWorld;
#ifdef CW_CRYSTAL
// Cut stone is flat between its edges, however the mesh was smoothed: each facet flashes whole.
vec3 cwFacetN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
normal = dot(cwFacetN, normal) < 0.0 ? -cwFacetN : cwFacetN;
#endif
cwI.nW = inverseTransformDirection(normal, viewMatrix);
// At a silhouette the pixel centre can lie outside the triangle, where the bake extrapolates below zero and the light turns negative.
vec3 cwBake = clamp(vColor.rgb, 0.0, 1.0);
// Paper-thin parts bake to zero occlusion; nothing open to the sky is ever that dark.
cwI.ao = 0.2 + 0.8 * cwBake.r;
// Low-poly faces interpolate their corners' wear, so only the strongest values mark a real edge or crevice.
cwI.edge = smoothstep(0.62, 0.95, cwBake.g);
cwI.hollow = 1.0 - smoothstep(0.1, 0.4, cwBake.g);
cwI.tone = cwBake.b;
cwI.fp = max(length(fwidth(vObj)) * 0.5, 1e-4);
cwI.n1 = cwTri(vObj * CW_SCALE, cwW);
#ifdef CW_LOW
cwI.n2 = cwI.n1;
#else
// Detail noise fades to its mean before it would alias, and past that point costs nothing.
vec3 cwP2 = vObj * CW_DETAIL;
vec3 cwDx = dFdx(cwP2);
vec3 cwDy = dFdy(cwP2);
float cwNear = 1.0 - smoothstep(0.05, 0.1, cwI.fp);
cwI.n2 = vec4(0.5);
if (cwNear > 0.0) cwI.n2 = mix(cwI.n2, cwTriGrad(cwP2, cwW, cwDx, cwDy), cwNear);
#endif
CwSurface cwS = cwSurface(cwI, normalize(vViewPosition), normal);
diffuseColor.rgb = cwS.albedo;
roughnessFactor = cwS.rough;
metalnessFactor = cwS.metal;
#ifndef CW_LOW
normal = cwBump(-vViewPosition, normal, cwS.height, faceDirection);
#endif
`;

/** Bumped normals would sparkle at a distance: widen the highlight by how fast the normal turns per pixel. */
export const ROUGHNESS_MAIN = /* glsl */ `
material.roughness = min(1.0, material.roughness + length(fwidth(normal)) * 0.6);
`;

export const IRRADIANCE_MAIN = /* glsl */ `
#if defined( RE_IndirectDiffuse )
irradiance = cwIrradiance(irradiance, cwI.nW, vWorld);
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
radiance = cwRadiance(radiance, inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix));
#endif
`;

/** Replaces three's AO map step: vertex AO fully on indirect light, a little on direct, plus light through thin parts. */
export const OCCLUSION_MAIN = /* glsl */ `
float cwNV = saturate(dot(geometryNormal, geometryViewDir));
reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion(cwI.ao, material.diffuseContribution);
reflectedLight.indirectSpecular *= computeMultiBounceOcclusion(computeSpecularOcclusion(cwNV, cwI.ao, material.roughness), material.specularColorBlended);
#ifdef USE_CLEARCOAT
clearcoatSpecularIndirect *= computeSpecularOcclusion(cwNV, cwI.ao, material.clearcoatRoughness);
#endif
#ifdef USE_SHEEN
sheenSpecularIndirect *= cwI.ao;
#endif
reflectedLight.directDiffuse *= mix(1.0, cwI.ao, 0.2);
reflectedLight.directSpecular *= mix(1.0, cwI.ao, 0.3);
{
  // Thin parts pass light even where the shadow map calls them shaded. Against the sun that light gathers
  // at the edges, where the stone is thin to the eye: broad faces stay a deep silhouette and the rims burn.
  vec3 sunIn = mix(uSunColor, cwSunLight, 0.5);
  float back = saturate(dot(geometryViewDir, -cwSunDir));
  float through = saturate(-dot(geometryNormal, cwSunDir));
  float rim = pow(1.0 - cwNV, 3.0);
  reflectedLight.directDiffuse += sunIn * diffuseColor.rgb * RECIPROCAL_PI
    * (cwS.sss * (pow(back, 3.0) * (0.15 + 2.2 * rim) + 0.35) + cwS.sheet * (1.1 * through + 2.8 * pow(back, 6.0)));
  reflectedLight.directSpecular += cwSunLight * cwS.glint * pow(saturate(dot(reflect(-geometryViewDir, geometryNormal), cwSunDir)), 64.0);
}
`;
