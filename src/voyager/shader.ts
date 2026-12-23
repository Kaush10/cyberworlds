/**
 * The Voyager's surface, spliced into three's physical material: pearl satin ceramic, the dark alloy of the replaced
 * keel, hairline cracks and one dent, scorch on the leading edges, the marks of each world, warm light through the
 * thinnest edges, and the slit: a recess behind dark glass with a filament of its own.
 *
 * Every mark is a function of the surface's own coordinates (uv, lip distance), never of world position, so marks stay
 * on the shell while the plates change shape. VOYAGER_FAR drops everything too small to see from far away.
 */

export const VERTEX_PARS = /* glsl */ `
attribute float aPart;
attribute vec2 aShell;
attribute vec2 aUv;
uniform mat4 uPart[5];
varying float vPart;
varying vec2 vShell;
varying vec3 vLocal;
varying vec2 vVoyUv;
`;

/** After morphnormal_vertex: the part's own displacement turns its normals too. */
export const VERTEX_NORMAL = /* glsl */ `
int voyPart = int(aPart + 0.5);
mat4 voyM = uPart[voyPart];
objectNormal = mat3(voyM) * objectNormal;
`;

/** After morphtarget_vertex. */
export const VERTEX_POSITION = /* glsl */ `
vLocal = transformed;
transformed = (voyM * vec4(transformed, 1.0)).xyz;
vPart = aPart;
vShell = aShell;
vVoyUv = vec2(aUv.x, 1.0 - aUv.y); // glTF stores v flipped from Blender
`;

export const FRAGMENT_PARS = /* glsl */ `
uniform sampler2D uMarks;
uniform float uHistory;
uniform vec3 uSlitDir;
uniform vec3 uSlitAxis;
uniform vec2 uSlitSize;
uniform float uSlitLight;
uniform vec3 uSlitColor;
uniform vec3 uCamCore;
varying float vPart;
varying vec2 vShell;
varying vec3 vLocal;
varying vec2 vVoyUv;

// each part's band of the uv atlas, and metres per unit of (u, band)
const vec2 VOY_BAND[5] = vec2[5](vec2(0.94, 1.0), vec2(0.0, 0.34), vec2(0.34, 0.64), vec2(0.64, 0.80), vec2(0.80, 0.94));
const vec2 VOY_SCALE[5] = vec2[5](vec2(3.77, 1.885), vec2(5.0, 7.5), vec2(4.76, 5.1), vec2(3.9, 4.0), vec2(3.55, 3.5));

float voyHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float voyNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(voyHash(i), voyHash(i + vec2(1, 0)), u.x), mix(voyHash(i + vec2(0, 1)), voyHash(i + vec2(1, 1)), u.x), u.y);
}
float voyFbm(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    s += a * voyNoise(p);
    p = p * 2.03 + 17.1;
    a *= 0.5;
  }
  return s;
}
// world i (1 to 6) arrives over its sixth of the journey
float voyWorld(float i) { return smoothstep((i - 1.0) / 6.0, i / 6.0, uHistory); }

float voyCapsule(vec2 q, float halfWidth, float halfLength) {
  return length(vec2(q.x, max(abs(q.y) - (halfLength - halfWidth), 0.0))) - halfWidth;
}

// A decal from the marks texture placed at (c) in metres, turned by ang, size metres across.
// channel 0: crack (hairline, fades out when a pixel grows past it); 1: painted glyph.
float voyDecal(vec2 metric, vec2 c, float ang, float size, int channel, float footprint) {
  vec2 d = (metric - c) / size;
  float cs = cos(ang);
  float sn = sin(ang);
  vec2 uv = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y) + 0.5;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
  vec4 m = textureGrad(uMarks, uv, vec2(0.0), vec2(0.0));
  float texel = size / 384.0;
  if (channel == 0) {
    float dist = (1.0 - m.r) * 10.0 * texel;
    float halfWidth = 0.0003;
    float cover = 1.0 - smoothstep(halfWidth, halfWidth + footprint, dist);
    return cover * clamp(0.0015 / max(footprint, 1e-5), 0.0, 1.0);
  }
  float dist = (1.0 - m.g) * 10.0 * texel;
  return 1.0 - smoothstep(0.5 * 10.0 * texel - footprint, 0.5 * 10.0 * texel + footprint, dist);
}
`;

/** After color_fragment: decide the surface. Declares voy* locals the later splices use. */
export const FRAGMENT_SURFACE = /* glsl */ `
int vp = int(vPart + 0.5);
vec2 voyBandRange = VOY_BAND[vp];
vec2 voyScale = VOY_SCALE[vp];
float vv = (vVoyUv.y - voyBandRange.x) / (voyBandRange.y - voyBandRange.x);
float uu = vVoyUv.x;
float outerFace = vp == 0 ? 1.0 : step(vv, 0.5);
float across = vp == 0 ? 0.5 : (vv < 0.5 ? vv * 2.0 : 2.0 - vv * 2.0);
vec2 metric = vec2(uu * voyScale.x, vv * voyScale.y);
float lip = vShell.x;
float isMetal = vp == 4 ? 1.0 : 0.0;
float isPlate = vp == 0 ? 0.0 : 1.0;
vec3 base = mix(vec3(0.80, 0.805, 0.80), vec3(0.030, 0.033, 0.040), isMetal);
float rough = mix(0.36, 0.24, isMetal);
float crack = 0.0;
float glyph = 0.0;
float footprint = length(fwidth(metric));

#ifndef VOYAGER_FAR
  float drift = voyFbm(metric * 1.3) - 0.5;
  base *= 1.0 + drift * 0.03;
  rough += drift * 0.05;
  float streak = voyFbm(vec2(metric.x * 36.0, metric.y * 1.4));
  base = mix(base, base * (0.7 + 0.6 * streak), isMetal);
  rough += isMetal * (streak - 0.5) * 0.14;
  if (vp == 1) {
    crack += voyDecal(metric, vec2(0.68, 0.30) * voyScale, 0.6, 0.55, 0, footprint);
    crack += voyDecal(metric, vec2(0.24, 0.14) * voyScale, 2.1, 0.38, 0, footprint);
    crack += voyDecal(metric, vec2(0.47, 0.47) * voyScale, 1.2, 0.30, 0, footprint);
  } else if (vp == 2) {
    crack += voyDecal(metric, vec2(0.38, 0.36) * voyScale, 2.6, 0.42, 0, footprint);
    glyph = voyDecal(metric, vec2(0.56, 0.20) * voyScale, 0.25, 0.30, 1, footprint);
  } else if (vp == 3) {
    crack += voyDecal(metric, vec2(0.80, 0.22) * voyScale, 0.3, 0.30, 0, footprint);
  } else if (vp == 0) {
    crack += voyDecal(metric, vec2(0.18, 0.66) * voyScale, 1.0, 0.24, 0, footprint);
  }
  crack = clamp(crack, 0.0, 1.0) * (1.0 - isMetal);
#endif

// scorch: the forward half of the far lip, where the air and the water meet it first
float lead = smoothstep(0.55, 0.97, uu) * smoothstep(0.55, 0.92, across) * (1.0 - isMetal) * isPlate;
float scorch = lead * pow(lip, 0.7);
#ifndef VOYAGER_FAR
  scorch *= 0.55 + 0.9 * voyFbm(metric * 9.0);
#endif
base = mix(base, vec3(0.12, 0.095, 0.07), clamp(scorch, 0.0, 1.0) * 0.5);
rough = mix(rough, 0.62, clamp(scorch, 0.0, 1.0) * 0.5);
base = mix(base, base * 0.3, crack * 0.85);
rough = mix(rough, 0.75, crack);

// the marks of each world
float h1 = voyWorld(1.0);
float h2 = voyWorld(2.0);
float h3 = voyWorld(3.0);
float h4 = voyWorld(4.0);
float h5 = voyWorld(5.0);
float h6 = voyWorld(6.0);
float glassDust = 0.0;
#ifndef VOYAGER_FAR
  float n1 = voyFbm(metric * 3.0);
  float n2 = voyFbm(metric * 11.0 + 7.0);
  float n3 = voyNoise(metric * 140.0);
  glassDust = h1 * clamp(smoothstep(0.5, 1.0, lip) + crack * 2.0, 0.0, 1.0) * step(0.83, n3) * isPlate;
  float stain = h2 * smoothstep(0.45, 0.05, across) * smoothstep(0.35, 0.75, voyFbm(vec2(metric.x * 4.0, metric.y * 0.7))) * isPlate;
  float dust = h3 * (1.0 - outerFace) * smoothstep(0.42, 0.78, n1) * (1.0 - isMetal);
  float rust = h4 * clamp(crack * 2.5 + isMetal * smoothstep(0.3, 1.0, lip) * n2 * 1.5 + smoothstep(0.66, 0.82, n2) * 0.3 * (1.0 - outerFace), 0.0, 1.0);
  float salt = h5 * smoothstep(0.32, 0.0, across - 0.06 * n1) * smoothstep(0.32, 0.6, n2) * isPlate;
  float soot = h6 * clamp(lead * 1.6 + lip * 0.25, 0.0, 1.0) * smoothstep(0.3, 0.7, n1);
  float blued = h6 * isMetal * smoothstep(0.15, 1.0, lip);
  glyph *= h4;
  base = mix(base, vec3(0.018, 0.036, 0.024), stain * 0.75);
  base = mix(base, vec3(0.86, 0.85, 0.82), dust * 0.6);
  rough = mix(rough, 0.88, dust);
  base = mix(base, vec3(0.28, 0.10, 0.035), rust * 0.7);
  rough = mix(rough, 0.82, rust);
  base = mix(base, vec3(0.40, 0.11, 0.06), glyph * 0.8);
  rough = mix(rough, 0.66, glyph);
  base = mix(base, vec3(0.93, 0.93, 0.90), salt * 0.8);
  rough = mix(rough, 0.95, salt);
  base = mix(base, vec3(0.014, 0.013, 0.012), soot * 0.7);
  rough = mix(rough, 0.78, soot);
  base = mix(base, base * vec3(0.45, 0.7, 1.7) + vec3(0.0, 0.012, 0.05), blued * 0.85);
  rough = mix(rough, 0.06, glassDust);
#else
  base = mix(base, vec3(0.42, 0.38, 0.33), uHistory * 0.25 * isPlate);
#endif

// the slit: dark glass flush with the sphere, a recess behind it, a filament at the back of the recess
vec3 slitGlow = vec3(0.0);
if (vp == 0) {
  vec3 P = vLocal;
  vec3 C = uSlitDir;
  vec3 E2 = uSlitAxis;
  vec3 E1 = cross(E2, C);
  float facing = step(0.0, dot(P, C));
  vec2 q = vec2(dot(P, E1), dot(P, E2));
  float hw = uSlitSize.x;
  float hl = uSlitSize.y;
  float sd = voyCapsule(q, hw, hl);
  float aa = max(fwidth(sd), 1e-5);
  float glassMask = (1.0 - smoothstep(-aa, aa, sd)) * facing;
  float cut = (1.0 - smoothstep(0.0, 0.0012 + aa, abs(sd - 0.0009))) * facing;
  base = mix(base, base * 0.2, cut * 0.7);
  #ifndef VOYAGER_FAR
    vec3 rd = normalize(P - uCamCore);
    float depth = 0.026;
    float t = (0.6 - depth - dot(P, C)) / min(dot(rd, C), -0.05);
    vec3 H = P + rd * t;
    vec2 fq = vec2(dot(H, E1), dot(H, E2));
    // walls of the recess hide the back where the ray would pass outside the opening
    float wall = smoothstep(-0.002, 0.004, voyCapsule(fq, hw, hl));
    float fsd = voyCapsule(fq, hw * 0.33, hl * 0.69);
    float filament = 1.0 - smoothstep(-0.0007, 0.0010, fsd);
    float halo = exp(-max(fsd, 0.0) / 0.007);
    slitGlow = uSlitColor * uSlitLight * (filament * 7.0 * (1.0 - wall) + halo * mix(1.1, 0.35, wall)) * glassMask;
  #else
    float fsd = voyCapsule(q, hw * 0.45, hl * 0.75);
    slitGlow = uSlitColor * uSlitLight * (3.0 * (1.0 - smoothstep(-aa, aa, fsd)) + 0.6) * glassMask;
  #endif
  base = mix(base, vec3(0.005, 0.006, 0.007), glassMask);
  rough = mix(rough, 0.04, glassMask);
}
diffuseColor.rgb = base;
`;

export const FRAGMENT_ROUGHNESS = /* glsl */ `roughnessFactor = clamp(rough, 0.04, 1.0);`;
export const FRAGMENT_METALNESS = /* glsl */ `metalnessFactor = isMetal;`;

/** After normal_fragment_maps: the dent, a shallow push in the port petal's outer face. */
export const FRAGMENT_NORMAL = /* glsl */ `
#ifndef VOYAGER_FAR
if (vp == 1) {
  vec2 dd = metric - vec2(0.58, 0.20) * voyScale;
  float r = 0.075;
  float g = exp(-dot(dd, dd) / (r * r));
  vec2 grad = 0.007 * g * 2.0 * dd / (r * r);
  vec3 dpx = dFdx(-vViewPosition);
  vec3 dpy = dFdy(-vViewPosition);
  vec2 dmx = dFdx(metric);
  vec2 dmy = dFdy(metric);
  float det = dmx.x * dmy.y - dmx.y * dmy.x;
  if (abs(det) > 1e-12 && g > 0.002) {
    vec3 T = (dpx * dmy.y - dpy * dmx.y) / det;
    vec3 Bt = (dpy * dmx.x - dpx * dmy.x) / det;
    T = normalize(T - normal * dot(normal, T));
    Bt = normalize(Bt - normal * dot(normal, Bt));
    normal = normalize(normal - (T * grad.x + Bt * grad.y) * outerFace);
  }
}
#endif
`;

export const FRAGMENT_CLEARCOAT_NORMAL = /* glsl */ `clearcoatNormal = normal;`;
export const FRAGMENT_EMISSIVE = /* glsl */ `totalEmissiveRadiance += slitGlow;`;

/** Before opaque_fragment: the sun through the thinnest edges, warm, only when it is behind them. */
export const FRAGMENT_TRANSLUCENCY = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
{
  vec3 voyL = directionalLights[0].direction;
  float behind = pow(saturate(dot(normalize(vViewPosition), -voyL)), 3.0);
  float thin = clamp(lip + 0.1, 0.0, 1.0) * (1.0 - isMetal) * isPlate;
  outgoingLight += directionalLights[0].color * vec3(1.0, 0.68, 0.40) * behind * thin * 0.45;
}
#endif
outgoingLight += vec3(0.9, 0.95, 1.0) * glassDust * 0.15;
`;
