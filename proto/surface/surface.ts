// One material for every megastructure module: aged surfaces from a small library, at every distance.
//
// Textures: a world array (body, second, crust: grain at 1024), the shared history noise, and a trim array
// (relief and material mask). Everything else is rules: plates and seams at the size of the structure, wear,
// runs, salt, moss, scorch, repairs and bleaching placed by up, down, edges and water, never by hand.
//
// Geometry carries, per vertex: `aKind` 0 gridded body, 1 trim (uses `uv` into the trim sheet), 2 plain plate;
// per instance: `aSeed` (any float) and `aFeat` (x0, x1, bottom, strength) of one feature that weeps below it.
// Local coordinates are metres. One material serves all modules of a world, so there is no material switch.
import {
  Color,
  type CompressedArrayTexture,
  type CompressedTexture,
  MeshStandardMaterial,
  type Texture,
  Vector3,
  type WebGLProgramParametersWithUniforms,
} from 'three';

export interface Layer {
  /** Ramp from the darkest grain to the lightest, linear colours. */
  lo: string;
  hi: string;
  /** Roughness at the dark and light ends of the grain. */
  rough: [number, number];
  metal: number;
  /** Grain tile in metres and strength of its relief. */
  tile: number;
  relief: number;
}

export interface SurfacePreset {
  body: Layer;
  second: Layer;
  crust: Layer;
  fitting: { color: string; rough: number; metal: number };
  void: string;
  lamp: string;
  /** Fraction of lamps lit. */
  lampsLit: number;
  /** Plates: course heights to choose from (metres, each divides the module) and widths. */
  courses: number[];
  widths: number[];
  /** Plate-to-plate tint and roughness spread. */
  plateTint: number;
  plateRough: number;
  repairs: number;
  /** History weights, 0 to 1. */
  runs: { color: string; amount: number; length: number };
  salt: { height: number; amount: number };
  tide: { color: string; height: number; amount: number };
  moss: number;
  scorch: { amount: number; height: number; heat: string };
  bleach: number;
  /** Grey tide: dirt gathered in joints and cavities. */
  grime: { color: string; amount: number };
  wear: number;
  wetness: number;
  waterY: number;
}

export interface SurfaceTextures {
  world: CompressedArrayTexture;
  trim: CompressedArrayTexture;
  history: CompressedTexture | Texture;
}

const col = (s: string) => new Color(s);

/** `low` is the integrated-graphics version: one grain sample, no trim mask read, no feature runs. */
export function createSurfaceMaterial(tex: SurfaceTextures, p: SurfacePreset, low = false) {
  const m = new MeshStandardMaterial({ roughness: 1, metalness: 0 });
  const L = (l: Layer) => ({
    lo: col(l.lo),
    hi: col(l.hi),
    rough: new Vector3(l.rough[0], l.rough[1], l.metal),
    tile: new Vector3(l.tile, l.relief, 0),
  });
  const uniforms = {
    sWorld: { value: tex.world },
    sTrim: { value: tex.trim },
    sHistory: { value: tex.history },
    uBody: { value: L(p.body) },
    uSecond: { value: L(p.second) },
    uCrust: { value: L(p.crust) },
    uFitting: { value: col(p.fitting.color) },
    uFittingRM: { value: new Vector3(p.fitting.rough, p.fitting.metal, 0) },
    uVoid: { value: col(p.void) },
    uLamp: { value: col(p.lamp) },
    uCourses: { value: new Vector3(...([...p.courses, p.courses[0], p.courses[0]].slice(0, 3) as [number, number, number])) },
    uWidths: { value: new Vector3(...([...p.widths, p.widths[0], p.widths[0]].slice(0, 3) as [number, number, number])) },
    uPlate: { value: new Vector3(p.plateTint, p.plateRough, p.repairs) },
    uRuns: { value: col(p.runs.color) },
    uRunsP: { value: new Vector3(p.runs.amount, p.runs.length, p.lampsLit) },
    uSalt: { value: new Vector3(p.salt.height, p.salt.amount, p.waterY) },
    uTide: { value: col(p.tide.color) },
    uTideP: { value: new Vector3(p.tide.height, p.tide.amount, p.moss) },
    uScorch: { value: new Vector3(p.scorch.amount, p.scorch.height, p.bleach) },
    uHeat: { value: col(p.scorch.heat) },
    uGrime: { value: col(p.grime.color) },
    uMisc: { value: new Vector3(p.grime.amount, p.wear, p.wetness) },
  };
  m.userData.uniforms = uniforms;
  m.customProgramCacheKey = () => (low ? 'surface-low' : 'surface');
  m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    if (low) shader.defines = { ...shader.defines, SURFACE_LOW: '' };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', FRAG_SURFACE)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sMetal;')
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += sEmit;')
      .replace('#include <aomap_fragment>', FRAG_AO);
  };
  return m;
}

const VERT_PARS = /* glsl */ `
attribute float aKind;
attribute float aSeed;
attribute vec4 aFeat;
varying vec3 vLocal;
varying vec3 vLocalN;
varying vec3 vWorldP;
varying vec3 vWorldN;
varying vec4 vFeat;
varying float vSeed;
varying float vKind;
varying vec2 vTrimUv;
`;

const VERT_MAIN = /* glsl */ `
vLocal = position;
vLocalN = normal;
vKind = aKind;
vSeed = aSeed;
vFeat = aFeat;
vTrimUv = uv;
{
  mat4 sModel = modelMatrix;
  #ifdef USE_INSTANCING
    sModel = modelMatrix * instanceMatrix;
  #endif
  vWorldP = (sModel * vec4(position, 1.0)).xyz;
  vWorldN = normalize(mat3(sModel) * normal);
}
`;

const FRAG_PARS = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray sWorld;
uniform sampler2DArray sTrim;
uniform sampler2D sHistory;
struct SLayer { vec3 lo; vec3 hi; vec3 rough; vec3 tile; };
uniform SLayer uBody;
uniform SLayer uSecond;
uniform SLayer uCrust;
uniform vec3 uFitting, uFittingRM, uVoid, uLamp, uCourses, uWidths, uPlate;
uniform vec3 uRuns, uRunsP, uSalt, uTide, uTideP, uScorch, uHeat, uGrime, uMisc;
varying vec3 vLocal;
varying vec3 vLocalN;
varying vec3 vWorldP;
varying vec3 vWorldN;
varying vec4 vFeat;
varying float vSeed;
varying float vKind;
varying vec2 vTrimUv;

float sHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
vec4 sHash4(vec3 p) {
  return vec4(sHash(p), sHash(p + 17.31), sHash(p + 41.07), sHash(p + 73.9));
}
vec3 sRamp(SLayer l, float d) { return mix(l.lo, l.hi, clamp(0.5 + d, 0.0, 1.0)); }
float sRoughOf(SLayer l, float d) { return mix(l.rough.x, l.rough.y, clamp(0.5 + d, 0.0, 1.0)); }

// Distance to the nearest seam line in a lattice of period p, offset o, and that line's index.
vec2 sLattice(float x, float p, float o) {
  float t = (x - o) / p;
  float i = floor(t + 0.5);
  return vec2(abs(t - i) * p, i);
}

mat3 sFrame(vec3 eye, vec3 n, vec2 uv) {
  vec3 q0 = dFdx(eye), q1 = dFdy(eye);
  vec2 st0 = dFdx(uv), st1 = dFdy(uv);
  vec3 q1p = cross(q1, n), q0p = cross(n, q0);
  vec3 T = q1p * st0.x + q0p * st1.x;
  vec3 B = q1p * st0.y + q0p * st1.y;
  float det = max(dot(T, T), dot(B, B));
  float s = det == 0.0 ? 0.0 : inversesqrt(det);
  return mat3(T * s, B * s, n);
}

// Whiteout blend of two tangent normals given as xy.
vec2 sBlendN(vec2 a, vec2 b) { return a + b; }
`;

// Everything is decided here, once: albedo, roughness, metalness, tangent normal, occlusion, emission.
const FRAG_SURFACE = /* glsl */ `
vec3 sAlbedo;
float sRough, sMetal, sAO = 1.0;
vec2 sN = vec2(0.0);
vec3 sEmit = vec3(0.0);
vec2 sUv;
{
  vec3 ln = normalize(vLocalN);
  vec3 an = abs(ln);
  // Box projection in the module's own metres: walls by x and y, tops and soffits by x and z.
  vec2 uvm = an.y > max(an.x, an.z) ? vLocal.xz : (an.x > an.z ? vec2(-vLocal.z * sign(ln.x), vLocal.y) : vec2(vLocal.x * sign(ln.z), vLocal.y));
  sUv = uvm;
  vec2 fw = fwidth(uvm);
  float foot = max(max(fw.x, fw.y), 1e-5); // metres a pixel covers
  float seed = vSeed;

  // STRUCTURE: courses and plates sized to the module, a running bond, seams that fade below a pixel.
  float kind = vKind;
  vec4 mh = sHash4(vec3(seed, 3.1, 0.0));
  float courseH = mh.x < 0.4 ? uCourses.x : (mh.x < 0.75 ? uCourses.y : uCourses.z);
  vec2 cy = sLattice(uvm.y, courseH, 0.0);
  float course = floor(uvm.y / courseH);
  vec4 ch = sHash4(vec3(seed, course, 7.7));
  float plateW = ch.x < 0.4 ? uWidths.x : (ch.x < 0.75 ? uWidths.y : uWidths.z);
  float bond = mod(course, 2.0) * 0.5 * plateW;
  vec2 cx = sLattice(uvm.x, plateW, bond);
  float col = floor((uvm.x - bond) / plateW + 0.0);
  vec4 ph = sHash4(vec3(seed * 1.7 + col, course, 1.3));
  float gridded = kind < 0.5 ? 1.0 : 0.0;
  vec2 inPlate = vec2(fract((uvm.x - bond) / plateW), fract(uvm.y / courseH));

  // GRAIN: body layer, offset and turned per plate so no two neighbours share a tile, plus a broad sample.
  vec2 off = ph.xy * 37.0 * gridded + vec2(seed * 13.0, seed * 7.0);
  vec2 g1uv = (ph.z > 0.5 && gridded > 0.5 ? uvm.yx : uvm) / uBody.tile.x + off;
  vec4 g1 = texture(sWorld, vec3(g1uv, 0.0));
  float d = (g1.r - 0.5);
  vec2 n = (g1.ba - 0.5) * uBody.tile.y;
  float h = g1.g;
  #ifndef SURFACE_LOW
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    vec4 g2 = texture(sWorld, vec3(rot * uvm / (uBody.tile.x * 6.1) + 0.37, 0.0));
    d = d * 0.75 + (g2.r - 0.5) * 0.6;
    n = sBlendN(n, (g2.ba - 0.5) * uBody.tile.y * 0.5);
    h = mix(h, g2.g, 0.35);
  #endif

  // HISTORY noise, world-anchored so it runs across module joints.
  vec3 wp = vWorldP;
  vec2 wuv = vec2(wp.x + wp.z, wp.y);
  vec4 hBroad = texture(sHistory, wuv / 173.0);
  vec4 hMid = texture(sHistory, wuv / 31.0 + 0.5);
  // Two incommensurate scales multiplied, so the runs never line up into a visible period.
  float runsTex = texture(sHistory, vec2(wuv.x / 23.0, wuv.y / 260.0)).g * texture(sHistory, vec2(wuv.x / 61.7, wuv.y / 410.0) + 0.21).g * 2.0;
  float runsFine = texture(sHistory, vec2(wuv.x / 3.7, wuv.y / 60.0) + 0.3).g;

  // Plate identity: tint, roughness, and the occasional repair in poorer stuff.
  float plateTint = (ph.w - 0.5) * uPlate.x * gridded;
  float repair = gridded * step(1.0 - uPlate.z, sHash(vec3(seed * 3.3 + col, course, 9.9)));
  vec3 albedo = sRamp(uBody, d * 0.8) * (1.0 + plateTint);
  float rough = sRoughOf(uBody, d) + (ph.y - 0.5) * uPlate.y * gridded;
  float metal = uBody.rough.z;
  if (repair > 0.5) {
    vec4 gr = texture(sWorld, vec3(uvm / uSecond.tile.x + off, 1.0));
    float dr = gr.r - 0.5;
    // Same family of stuff, poorer: the body's colour nudged toward the second's, its grain and finish.
    albedo = sRamp(uBody, dr * 0.9) * mix(vec3(1.0), (uSecond.lo + uSecond.hi) / max(uBody.lo + uBody.hi, vec3(1e-3)), 0.18) * (0.95 + 0.1 * ph.x);
    rough = mix(rough, sRoughOf(uSecond, dr), 0.6);
    n = (gr.ba - 0.5) * uSecond.tile.y;
    h = gr.g;
  }

  // Panel scale: each plate dishes a little between its seams, which only raking light shows.
  vec2 dish = (inPlate - 0.5) * 2.0;
  n += gridded * dish * vec2(1.0, 1.0) * 0.035 * (0.5 + ph.z);

  // Seams: a groove with eased lips, worn bright at the lip, dark in the gap, dirt weeping below it.
  float seamW = 0.02;
  float lip = 0.03;
  float dSeam = min(cx.x, cy.x);
  float fade = clamp(seamW * 2.0 / foot, 0.0, 1.0); // below a pixel the line keeps its average, not its edge
  float gap = 1.0 - smoothstep(seamW - foot * 0.5, seamW + foot * 0.5, dSeam);
  float lipBand = (1.0 - smoothstep(seamW, seamW + lip + foot, dSeam)) - gap;
  vec2 seamDir = cx.x < cy.x ? vec2(sign(fract((uvm.x - bond) / plateW) - 0.5), 0.0) : vec2(0.0, sign(fract(uvm.y / courseH) - 0.5));
  float seamCover = gridded * mix(seamW * 2.5 / max(foot, seamW * 2.5), gap, fade);
  n += gridded * fade * lipBand * seamDir * -0.45;
  sAO *= 1.0 - seamCover * 0.75;
  albedo *= 1.0 - seamCover * 0.55;

  // Distance below the seam or ledge above: course tops, the module top, and the feature box.
  float belowCourse = (1.0 - fract(uvm.y / courseH)) * courseH;
  float belowFeat = 1e3;
  #ifndef SURFACE_LOW
    if (vFeat.w > 0.0 && vLocal.x > vFeat.x - 0.4 && vLocal.x < vFeat.y + 0.4 && vLocal.y < vFeat.z) belowFeat = vFeat.z - vLocal.y;
  #endif

  // TRIM: modelled relief from the sheet; its own material ids, wear on edges, dirt in hollows.
  float wear = 0.0, cavity = 0.0;
  if (kind > 0.5 && kind < 1.5) {
    vec4 ta = texture(sTrim, vec3(vTrimUv, 0.0));
    n = (ta.rg - 0.5) * 2.0 + n * 0.35;
    sAO *= mix(1.0, ta.a, 0.9);
    sUv = vTrimUv * 2.0;
    #ifndef SURFACE_LOW
      vec4 tb = texture(sTrim, vec3(vTrimUv, 1.0));
      float id = tb.r * 3.0;
      wear = tb.g;
      cavity = tb.b;
    #else
      float id = 0.0;
      cavity = 1.0 - ta.a;
    #endif
    if (id > 0.5 && id < 1.5) {
      albedo = uFitting * (0.85 + d * 0.5);
      rough = uFittingRM.x + d * 0.2;
      metal = uFittingRM.y;
    } else if (id > 1.5 && id < 2.5) {
      albedo = uVoid * (0.8 + d * 0.4);
      rough = 0.75;
      metal = 0.0;
    } else if (id > 2.5) {
      float lit = step(1.0 - uRunsP.z, sHash(vec3(seed, floor(vTrimUv.x * 4.0), 5.5)));
      albedo = vec3(0.04);
      rough = 0.12;
      metal = 0.0;
      sEmit = uLamp * lit * (0.75 + 0.25 * smoothstep(0.0, 0.3, ta.b - 0.3));
      belowFeat = 0.0;
    }
  }
  if (kind > 1.5) {
    // Plain plates: doors and soffits keep a worn border instead of seams.
    vec2 e = min(fract(vTrimUv), 1.0 - fract(vTrimUv));
    wear = (1.0 - smoothstep(0.0, 0.04, min(e.x, e.y))) * 0.6;
  }
  albedo = mix(albedo, albedo * 1.35 + 0.03, wear * uMisc.y);
  rough = mix(rough, rough * 0.7, wear * uMisc.y);
  albedo = mix(albedo, uGrime, cavity * uMisc.x);
  sAO *= 1.0 - cavity * 0.35;

  // HISTORY, by rule. Up is up in the world: water runs down, salt sits on the waterline, moss on ledges.
  float up = vWorldN.y;
  float above = wp.y - uSalt.z;

  // Runs: from every course top, the module top and the feature, longer where the wall is plain.
  // Every horizontal joint holds a little water and dirt: a soft dark band under it that survives any distance.
  albedo *= 1.0 - gridded * 0.22 * exp(-belowCourse / 0.45);
  float runLen = uRunsP.y;
  float featRun = exp(-belowFeat / (runLen * 0.8));
  float runA = exp(-belowCourse / runLen) * 0.6 + featRun * 1.2;
  float streaks = smoothstep(0.45, 0.85, runsTex * 0.7 + runsFine * 0.5 + hMid.r * 0.2 - 0.05);
  float runs = clamp(runA * streaks * uRunsP.x * (0.3 + 0.7 * step(up, 0.5)), 0.0, 1.0);
  runs += streaks * uRunsP.x * 0.12 * smoothstep(0.45, 0.8, hBroad.r); // old runs, faint, in broad patches
  albedo = mix(albedo, uRuns * (0.8 + 0.4 * runsFine), clamp(runs, 0.0, 1.0) * 0.75);
  // Below fittings the runs carry their metal: rust from iron, verdigris or lime from others (the heat colour slot).
  albedo = mix(albedo, uHeat * (0.7 + 0.6 * runsFine), clamp(featRun * streaks * uRunsP.x * 1.4, 0.0, 0.85) * step(uScorch.x, 0.01));
  rough = mix(rough, rough * 0.85, runs);

  // Broad staining and sun bleaching, the scale that reads at a kilometre.
  albedo *= 0.8 + 0.4 * hBroad.r;
  float bleach = uScorch.z * clamp(smoothstep(0.0, 1.0, above / 200.0) * 0.7 + max(up, 0.0) * 0.5, 0.0, 1.0) * (0.5 + hBroad.a);
  albedo = mix(albedo, vec3(dot(albedo, vec3(0.3, 0.55, 0.15))) * 1.2, clamp(bleach, 0.0, 1.0) * 0.6);

  // Tide: a dark band of old high water with a ragged top.
  float tideTop = uTideP.x * (0.8 + 0.4 * hBroad.a) - streaks * 1.5;
  float tide = (1.0 - smoothstep(tideTop - 2.0, tideTop, above)) * step(-2.0, above) * uTideP.y;
  albedo = mix(albedo, uTide * (0.8 + 0.4 * d + 0.3 * hMid.r), tide);

  // Crust: salt along the waterline and on ledges near it, or moss in damp and up-facing places,
  // or soot and heat. Laid by height so it fills hollows first.
  vec4 gc = texture(sWorld, vec3(uvm / uCrust.tile.x + off * 0.3, 2.0));
  float saltTop = uSalt.x * (0.6 + 0.8 * hBroad.a) * (0.8 + 0.4 * hMid.a);
  float crust = uSalt.y * (1.0 - smoothstep(saltTop * 0.3, saltTop, above)) * step(-0.6, above) * 1.3;
  crust += uSalt.y * 0.8 * max(up, 0.0) * (1.0 - smoothstep(0.0, saltTop * 2.0, above));
  float damp = max(up, 0.0) * 0.9 + (1.0 - smoothstep(0.0, 12.0, above)) * 0.6 + cavity * 0.6 + seamCover * 0.8;
  crust += uTideP.z * damp * smoothstep(0.35, 0.65, hMid.a + hBroad.a * 0.4 - 0.2);
  crust += uTideP.z * runs * 0.6;
  float cover = smoothstep(0.0, 0.25, crust + (gc.g - 0.5) * 0.7 - 0.35 + (0.5 - h) * 0.3);
  cover *= step(kind, 2.5) * (1.0 - step(0.5, length(sEmit)));
  albedo = mix(albedo, sRamp(uCrust, (gc.r - 0.5) * 1.4), cover);
  rough = mix(rough, sRoughOf(uCrust, gc.r - 0.5), cover);
  metal = mix(metal, uCrust.rough.z, cover);
  n = mix(n, (gc.ba - 0.5) * uCrust.tile.y, cover);

  // Scorch: soot climbs from the heat line in patches; tempering colours just above the hottest edge.
  float heatUp = wp.y - uScorch.y;
  float soot = uScorch.x * (1.0 - smoothstep(0.0, 60.0, heatUp)) * smoothstep(0.3, 0.7, hMid.a + 0.2) + uScorch.x * 0.4 * runs;
  albedo = mix(albedo, vec3(0.012, 0.011, 0.010), clamp(soot, 0.0, 1.0));
  rough = mix(rough, 0.9, clamp(soot, 0.0, 1.0));
  float temper = uScorch.x * exp(-max(heatUp, 0.0) / 6.0) * step(-1.0, heatUp);
  albedo = mix(albedo, uHeat, clamp(temper, 0.0, 1.0) * 0.7);

  // Wetness: darker, smoother, flatter. Near water always; everywhere when it rains.
  float wet = clamp(uMisc.z + (1.0 - smoothstep(0.0, 3.0 + 2.0 * hMid.g, above)) + runs * 0.4, 0.0, 1.0);
  float porous = 1.0 - metal;
  albedo *= mix(1.0, 0.55, wet * porous);
  rough = mix(rough, 0.08, wet * 0.8);
  n *= mix(1.0, 0.5, wet);

  // Far away, relief turns into roughness instead of into sparkle.
  float far = smoothstep(0.004, 0.06, foot);
  rough = mix(rough, min(1.0, rough + 0.12), far);
  n *= 1.0 - far * 0.6;

  sAlbedo = albedo * mix(1.0, sAO, 0.5);
  sRough = clamp(rough, 0.04, 1.0);
  sMetal = clamp(metal, 0.0, 1.0);
  sN = n;
}
diffuseColor.rgb = sAlbedo;
`;

// Specular anti-aliasing: where the normal changes faster than a pixel, roughness takes the variance,
// so fine relief never sparkles and smooth stuff never shows a plastic glint it could not hold.
const FRAG_NORMAL = /* glsl */ `
{
  mat3 sTbn = sFrame(-vViewPosition, normal, sUv);
  normal = normalize(sTbn * normalize(vec3(sN, 1.0)));
  vec3 dnx = dFdx(normal), dny = dFdy(normal);
  float kernel = min(0.5 * (dot(dnx, dnx) + dot(dny, dny)), 0.2);
  roughnessFactor = sqrt(clamp(roughnessFactor * roughnessFactor + kernel, 0.0, 1.0));
}
`;

const FRAG_AO = /* glsl */ `
{
  reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion(sAO, material.diffuseContribution);
  float dotNV = saturate(dot(geometryNormal, geometryViewDir));
  float specOcc = computeSpecularOcclusion(dotNV, sAO, material.roughness);
  reflectedLight.indirectSpecular *= computeMultiBounceOcclusion(specOcc, material.specularColorBlended);
  reflectedLight.directDiffuse *= mix(1.0, sAO, 0.35);
}
`;
