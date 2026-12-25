import { DoubleSide, type IUniform, ShaderMaterial } from 'three';
import { PATH, type Shared, SURFACE_VERT } from '../../render/matter';
import { AIR } from '../../render/optics';
import { WAY } from './coast';

/** How much brighter a light burns in the moment it catches. */
export const FLARE = 2.4;

/**
 * How the coast is lit. The sun stands low behind most of what the Voyager flies toward, so what matters is the shade:
 * pale glaze that takes the colour of the sky, light thrown back up off the sea, and an edge of gold where the sun
 * just clears a corner.
 */
const DAYLIGHT = /* glsl */ `
uniform vec3 uAbsorb;
/** Sun let through or kept off, a little soft. */
float sunOn(vec3 p, vec3 n) {
  if (dot(n, uSunDir) < -0.25) return 0.0;
  vec3 s1 = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0))) * 1.1;
  vec3 s2 = cross(uSunDir, s1);
  vec3 q = p + n * 2.4 + uSunDir * 1.5;
  return 0.25 * (shadowVis(q + s1 + s2) + shadowVis(q + s1 - s2) + shadowVis(q - s1 + s2) + shadowVis(q - s1 - s2));
}
/** A net of light, as water throws it: thin bright seams that run and part. */
float net(vec2 q) {
  float a = noise2(q + vec2(0.21, 0.13) * uTime), b = noise2(q.yx * 1.27 + 4.1 - vec2(0.17, 0.19) * uTime);
  return exp(-pow(abs(a - b), 2.0) * 110.0);
}
vec3 daylight(vec3 p, vec3 n, float open, float vis) {
  float lam = max(dot(n, uSunDir), 0.0);
  vec3 up = skyAt(p, normalize(vec3(n.x, max(n.y, 0.0) + 0.5, n.z)));
  // The sky by the sun is the brighter side of it.
  float toward = 0.5 + 0.5 * dot(n, normalize(vec3(uSunDir.x, 0.35, uSunDir.z)));
  vec3 sky = up * mix(vec3(0.8, 0.86, 0.96), vec3(1.34, 1.12, 0.98), toward);
  // Off the water: the sky again, and the sun's own glitter on what faces down and out.
  vec3 low = uGround + uAmb * 0.32 + uSunCol * 0.085;
  vec3 e = mix(low, sky, n.y * 0.5 + 0.5) * open;
  e += uSunCol * lam * vis * mix(0.75, 1.0, open);
  float near = exp(-max(p.y, 0.0) / 11.0);
  if (near > 0.03 && p.y > -0.2) {
    float along = abs(n.x) > abs(n.z) ? p.z : p.x;
    vec2 q = mix(vec2(along, p.y * 0.55), p.xz, step(0.7, abs(n.y))) * 0.17;
    float a = noise2(q + 0.2 * uTime), b = noise2(q.yx * 1.27 + 4.1 - 0.17 * uTime);
    e += uSunCol * vec3(0.85, 1.0, 0.92) * exp(-pow(abs(a - b), 2.0) * 60.0) * near * near * open * (0.09 + 0.09 * (1.0 - n.y)) * step(n.y, 0.6);
  }
  // Under the sea the light has come down through it, and the waves gather it.
  if (p.y < 0.0) {
    float d = -p.y;
    e *= exp(-uAbsorb * d * 1.5);
    e += uSunCol * vec3(0.55, 0.95, 0.85) * (net(p.xz * 0.31) * 0.6 + net(p.zx * 0.19 + 3.0) * 0.5) * exp(-uAbsorb * d * 2.0) * smoothstep(0.0, 1.2, d) * 0.3 * max(n.y, 0.0);
  }
  return e * underBody(p, n) + lampOn(p, n);
}
/** The last of a low sun along an edge. */
vec3 rim(vec3 n, vec3 v, float vis) {
  float edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
  float back = pow(max(dot(-v, uSunDir), 0.0), 3.0);
  return edge * (0.05 * uAmb + uSunCol * vis * (0.05 + 0.34 * back) * smoothstep(-0.35, 0.25, dot(n, uSunDir)));
}
/** Where the sea has wetted a wall: dark, and green where it is seldom dry. */
vec3 tideline(vec3 albedo, float y, float rough_) {
  float wet = 1.0 - smoothstep(0.7, 2.6, y - rough_ * 1.4);
  float weed = 1.0 - smoothstep(0.0, 1.3, y - rough_ * 1.2);
  return mix(albedo * mix(1.0, 0.52, wet), vec3(0.055, 0.075, 0.03), weed * 0.72);
}
`;

const KIT_VERT = 'uniform float uTime;\nattribute vec4 aLook;\nvarying vec4 vLook;\nflat varying float vOwnTone;\n' + SURFACE_VERT
  .replace('vec4 w = m * vec4(position, 1.0);', /* glsl */ `
    vLook = aLook;
    vec4 w = m * vec4(position, 1.0);
    vOwnTone = fract(sin(dot(m[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
    // Leaves and reeds lean with the wind, the more the higher they stand.
    if (aLook.g > 0.64 && aLook.g < 0.72) {
      float lift = max(position.y, 0.0);
      float gust = sin(uTime * 1.1 + w.x * 0.021 + w.z * 0.016) * 0.6 + 0.4 * sin(uTime * 2.3 + w.x * 0.11 + vOwnTone * 6.0);
      float give = lift < 9.0 && aLook.b > 0.7 ? 0.018 * lift * lift : 0.0014 * lift * lift;
      if (w.y < -0.5) give = 1.1 * lift;   // in the swell, not the wind
      w.xz += vec2(0.82, 0.57) * gust * give + vec2(0.3, -0.2) * sin(uTime * 3.7 + position.x * 2.0 + position.y) * give * 0.35;
    }`);

const KIT_FRAG = /* glsl */ `
${AIR}
${PATH}
${DAYLIGHT}
uniform float uRise;
uniform float uKindled;   // metres down the fairway to which the lights burn
varying vec3 vOwn;
varying vec4 vLook;   // open sky, finish, tone
flat varying float vOwnTone;
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN), v = -eyeTo();
  float open = 0.24 + 0.76 * vLook.r;
  int is = int(vLook.g * 8.0);
  float tone = vLook.b;
  vec3 col;
  float vis = sunOn(p, n);
  if (is == 4) {
    // A flame behind old glass; brighter once the ring has risen.
    float beat = 0.88 + 0.12 * sin(uTime * (1.3 + vOwnTone) + vOwnTone * 40.0);
    col = mix(vec3(2.1, 0.86, 0.26), vec3(5.2, 2.5, 0.86), tone) * beat * mix(vec3(1.0), vec3(0.9, 1.15, 1.2), uRise);
    float lit = uKindled - dot(p.xz - vec2(${WAY.from.x.toFixed(1)}, ${WAY.from.z.toFixed(1)}), vec2(${WAY.along.x}, ${WAY.along.z}));
    col *= 0.22 + 0.78 * smoothstep(0.0, 90.0, lit) + ${FLARE.toFixed(1)} * exp(-pow(abs((lit - 170.0) / 130.0), 2.0));
  } else if (is == 5) {
    // Needles let a low sun through.
    vec3 leaf = mix(vec3(0.055, 0.092, 0.044), vec3(0.23, 0.225, 0.08), tone * 0.7 + 0.3 * vOwnTone);
    float through = pow(max(dot(-v, uSunDir), 0.0), 4.0) * 0.8 + 0.18;
    float dapple = 0.68 + 0.64 * noise2(p.xz * 0.9 + p.y * 0.7);
    col = leaf * dapple * (daylight(p, normalize(n + vec3(0.0, 0.5, 0.0)), 0.35 + 0.65 * open, vis) + uSunCol * through * vis * vec3(1.0, 0.92, 0.45));
    col += rim(n, v, vis) * 0.5;
  } else {
    float grain = fbm2((abs(n.y) > 0.7 ? p.xz : vec2(dot(p.xz, vec2(-n.z, n.x)), p.y * 0.4)) * 0.13);
    float fine = noise2((abs(n.y) > 0.7 ? p.xz : vec2(dot(p.xz, vec2(-n.z, n.x)), p.y)) * 1.1);
    float streak = noise2(vec2(dot(p.xz, vec2(-n.z, n.x)) * 0.5, p.y * 0.035)) * (1.0 - abs(n.y));
    vec3 albedo;
    float gloss = 0.0;
    vec3 metal = vec3(0.0);
    if (is == 0) {
      // Glaze over fired clay, laid in courses of no quite equal colour, worn through to the clay here and there.
      float course = hash12(vec2(floor(p.y / 2.3), 3.1)), px = fwidth(p.y / 2.3);
      albedo = mix(vec3(0.80, 0.70, 0.585), vec3(0.86, 0.80, 0.74), tone);
      albedo = mix(albedo, mix(vec3(0.86, 0.66, 0.50), vec3(0.70, 0.76, 0.78), step(0.5, fract(vOwnTone * 7.0))), 0.30 * step(0.62, vOwnTone));
      albedo *= 1.0 + (course - 0.5) * 0.11 * (1.0 - smoothstep(0.2, 0.9, px));
      albedo *= 1.0 - 0.32 * smoothstep(0.45, 0.8, streak);
      float worn = smoothstep(0.60, 0.78, grain * 0.72 + fine * 0.28);
      albedo = mix(albedo, vec3(0.62, 0.41, 0.29), worn * 0.5);
      gloss = 0.42 * (1.0 - worn);
    } else if (is == 1) {
      albedo = mix(vec3(0.42, 0.285, 0.215), vec3(0.70, 0.545, 0.42), tone) * (0.72 + 0.5 * grain) * (0.9 + 0.2 * fine);
    } else if (is == 2) {
      // Scales of sea-green tile, each fired a little apart from its neighbour.
      vec2 q = vec2(atan(n.x, n.z + 1e-4) * 9.0, p.y * 0.62);
      float px = fwidth(q.y);
      q.x += 0.5 * mod(floor(q.y), 2.0);
      float own = hash12(floor(q)), seam = smoothstep(0.32, 0.5, length(fract(q) - vec2(0.5, 0.62)));
      float drawn = 1.0 - smoothstep(0.25, 0.7, px);
      albedo = mix(vec3(0.028, 0.17, 0.175), vec3(0.075, 0.33, 0.30), mix(0.5, own, drawn)) * (1.0 - 0.45 * seam * drawn) * (0.8 + 0.4 * grain);
      gloss = 1.1;
    } else if (is == 3) {
      albedo = mix(vec3(0.115, 0.062, 0.022), vec3(0.09, 0.17, 0.135), smoothstep(0.52, 0.68, grain) * 0.75);
      metal = vec3(0.98, 0.60, 0.24) * (1.0 - 0.7 * smoothstep(0.52, 0.68, grain));
    } else if (is == 6) albedo = vec3(0.14, 0.085, 0.06) * (0.7 + 0.6 * fine);
    else albedo = vec3(0.075, 0.052, 0.05);
    if (p.y < 5.0) albedo = tideline(albedo, p.y, grain);
    col = albedo * daylight(p, n, open, vis);
    vec3 r = reflect(-v, n);
    if (gloss > 0.0 || metal.r > 0.0) {
      float f = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
      vec3 F = metal.r > 0.0 ? metal : vec3((0.035 + 0.6 * f) * gloss);
      vec3 seen = min(panoAt(vec3(r.x, abs(r.y), r.z), 4.5), vec3(3.0)) * (r.y < 0.0 ? 0.45 : 1.0);
      float cover = 1.0 - 0.9 * roofCover(p, r);
      col += F * seen * cover * (0.25 + 0.75 * open);
      col += uSunCol * vis * (metal.r > 0.0 ? metal * 1.6 : vec3(gloss * 0.7)) * pow(max(dot(n, normalize(v + uSunDir)), 0.0), metal.r > 0.0 ? 36.0 : 90.0);
    }
    col += rim(n, v, vis);
  }
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`;

/** Every piece of the kit, by the finish painted on its corners. */
export const kitMatter = (shared: Shared, uKindled: IUniform<number>) => new ShaderMaterial({
  uniforms: { ...shared, uKindled, uGrid: { value: 1 }, uInset: { value: 0 } }, vertexShader: KIT_VERT, fragmentShader: KIT_FRAG, side: DoubleSide,
});

const LAND_VERT = 'attribute vec4 aLand;\nvarying vec4 vLand;\n' + SURFACE_VERT.replace('vOwn = position;', 'vOwn = position;\n  vLand = aLand;');
const LAND_FRAG = /* glsl */ `
${AIR}
${PATH}
${DAYLIGHT}
varying vec4 vLand;    // open sky, how wild, the height of the wall here (0 on a floor), whether anyone built here
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN), v = -eyeTo();
  float wild = vLand.g, high = vLand.b, town = vLand.a;
  float big = fbm2(p.xz * 0.017), mid = fbm2(p.xz * 0.09 + p.y * 0.05), fine = noise2(p.xz * 0.8 + p.y * 0.6);
  float wall = smoothstep(0.55, 0.75, 1.0 - n.y);
  // Rock: beds of rose and ochre sandstone, tipped a little, the soft ones cut back by the weather.
  float bed = p.y * 0.34 + big * 5.0 + dot(p.xz, vec2(0.006, 0.011));
  float layer = noise2(vec2(bed, big * 3.0)), thin = noise2(vec2(bed * 3.7, 2.0 + mid));
  vec3 rock = mix(vec3(0.36, 0.205, 0.155), vec3(0.70, 0.475, 0.325), smoothstep(0.25, 0.75, layer * 0.65 + thin * 0.35));
  rock *= 0.72 + 0.5 * mid;
  n = normalize(n + (vec3(noise2(p.zy * 0.23), 0.5, noise2(p.xy * 0.23 + 3.0)) - 0.5) * vec3(1.0, 0.0, 1.0) * wild * 0.75 + vec3(0.0, (thin - 0.5) * 0.9 * wall * wild, 0.0));
  // On top, thin dry turf and thyme.
  float grown = smoothstep(0.62, 0.82, n.y) * smoothstep(3.0, 7.0, p.y + mid * 4.0) * smoothstep(0.28, 0.5, mid + 0.25 * fine);
  float tuft = noise2(p.xz * 2.7) * (1.0 - smoothstep(0.15, 0.6, fwidth(p.x) + fwidth(p.z)));
  vec3 turf = mix(vec3(0.085, 0.115, 0.045), vec3(0.42, 0.315, 0.12), smoothstep(0.25, 0.75, big * 0.55 + mid * 0.45) * 0.8 + fine * 0.2);
  turf *= 0.78 + 0.5 * fine - 0.3 * tuft;
  turf = mix(turf, vec3(0.31, 0.16, 0.27), smoothstep(0.56, 0.74, noise2(p.xz * 0.13 + 9.0)) * (0.35 + 0.45 * fine));
  turf = mix(turf, rock * 0.9, smoothstep(0.58, 0.72, fbm2(p.xz * 0.05 + 3.0)) * 0.7);
  vec3 natural = mix(rock, turf, grown);
  // Sand under and just over the water, ribbed by the tide.
  float rib = 0.5 + 0.5 * sin(dot(p.xz, vec2(1.1, 0.7)) + 6.0 * noise2(p.xz * 0.12));
  vec3 sand = mix(vec3(0.60, 0.46, 0.33), vec3(0.80, 0.66, 0.49), big + 0.12 * rib * (1.0 - smoothstep(0.1, 0.5, fwidth(p.x))));
  float grass_ = smoothstep(0.50, 0.66, fbm2(p.xz * 0.034 + 5.0)) * (1.0 - smoothstep(-3.4, -1.4, p.y));
  sand = mix(sand, vec3(0.055, 0.105, 0.05), grass_ * 0.82);
  natural = mix(sand, natural, smoothstep(1.2, 3.0, p.y + mid * 1.4 - 0.6) + (1.0 - smoothstep(1.2, 3.0, p.y + mid * 1.4 - 0.6)) * wall * wild);
  vec3 col;
  float built = (1.0 - smoothstep(0.25, 0.5, wild)) * town;
  float vis = sunOn(p, n);
  vec3 light = daylight(p, n, vLand.r, vis);
  if (built > 0.0) {
    vec3 made;
    float shade = 1.0, shine = 0.0;
    if (high > 0.5) {
      // A terrace wall: blind arches between piers, a base of rough stone, and a course of brass under the coping.
      float u = vUv.x / 8.6, y = vUv.y, px = max(fwidth(u) * 8.6, fwidth(y));
      float bay = (fract(u) - 0.5) * 8.6, top = high - 2.3;
      float r = min(3.0, top * 0.8), spring = max(top - r - 0.4, 0.8);
      float in_ = y < spring ? abs(bay) - r : length(vec2(bay, y - spring)) - r;
      in_ = max(in_, 0.9 - y);
      float soft = clamp(px, 0.06, 2.0), arch = 1.0 - smoothstep(-soft, soft, in_);
      arch *= smoothstep(4.2, 5.4, high) * (1.0 - smoothstep(2.0, 5.0, px));
      made = mix(vec3(0.70, 0.56, 0.44), vec3(0.80, 0.70, 0.60), hash12(vec2(floor(y / 1.15), floor(u * 3.0 + 0.5 * mod(floor(y / 1.15), 2.0)))));
      made *= 0.8 + 0.36 * mid - 0.22 * smoothstep(0.5, 0.8, noise2(vec2(vUv.x * 0.4, y * 0.06)));
      made = mix(made, vec3(0.40, 0.24, 0.17), arch * 0.55);
      shade = mix(1.0, 0.42 + 0.30 * smoothstep(0.0, 1.0, y / max(top, 1.0)), arch);
      float lip = (1.0 - smoothstep(0.12, 0.12 + soft, abs(in_ - 0.45))) * smoothstep(4.2, 5.4, high) * (1.0 - smoothstep(0.8, 2.2, px));
      made = mix(made, vec3(0.86, 0.76, 0.66), lip * 0.7);
      float brass = 1.0 - smoothstep(0.16, 0.16 + soft, abs(y - high + 1.25));
      made = mix(made, vec3(0.42, 0.23, 0.08), brass * 0.8);
      shine = brass;
      made = mix(made, vec3(0.82, 0.73, 0.63), smoothstep(high - 0.8, high - 0.8 + soft, y));
    } else {
      // Paving laid in rings, with beds of green let into it.
      vec2 q = vUv / 2.2;
      q.x += 0.5 * mod(floor(q.y), 2.0);
      float px = max(fwidth(q.x), fwidth(q.y));
      vec2 j = abs(fract(q) - 0.5);
      float seam = smoothstep(0.43, 0.49, max(j.x, j.y)) * (1.0 - smoothstep(0.12, 0.5, px));
      made = mix(vec3(0.60, 0.46, 0.35), vec3(0.76, 0.64, 0.52), mix(0.5, hash12(floor(q)), 1.0 - smoothstep(0.3, 1.0, px))) * (0.84 + 0.3 * mid) * (1.0 - 0.38 * seam);
      made = mix(made, turf * 1.1, smoothstep(0.54, 0.60, fbm2(p.xz * 0.055 + 2.0)));
      made = mix(sand, made, smoothstep(1.4, 2.2, p.y));
    }
    vec3 r = reflect(-v, n);
    vec3 madeCol = made * light * shade + shine * vec3(0.9, 0.55, 0.22) * 0.4 * min(panoAt(vec3(r.x, abs(r.y), r.z), 5.0), vec3(2.0)) * vLand.r;
    col = mix(natural * light, madeCol, built);
  } else col = natural * light;
  // Sand the last wave left wet gives the sky back.
  float wet = (1.0 - smoothstep(0.4, 2.0, p.y + mid)) * smoothstep(-0.2, 0.1, p.y) * smoothstep(0.8, 0.95, n.y);
  if (wet > 0.0) {
    vec3 r = reflect(-v, normalize(n + vec3(0.0, 2.0, 0.0)));
    col = mix(col * mix(1.0, 0.6, wet), panoAt(vec3(r.x, abs(r.y), r.z), 4.0), wet * (0.06 + 0.7 * pow(1.0 - clamp(v.y, 0.0, 1.0), 5.0)));
  }
  col += rim(n, v, vis) * (0.4 + 0.6 * wall);
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`;

/** Rock, sand, turf, and the terraces cut into them. */
export const landMatter = (shared: Shared) => new ShaderMaterial({
  uniforms: { ...shared, uGrid: { value: 1 }, uInset: { value: 0 } }, vertexShader: LAND_VERT, fragmentShader: LAND_FRAG,
});

const FALL_FRAG = /* glsl */ `
${AIR}
${PATH}
void main() {
  if (vP.y < uPlane) discard;
  float across = vUv.x, down = vUv.y;
  float px = fwidth(across);
  float t = down * 7.0 - uTime * 1.15;
  float n = noise2(vec2(across * 9.0, t)) * 0.5 + noise2(vec2(across * 23.0, t * 1.9 + 3.0)) * 0.3 + 0.2 * noise2(vec2(across * 57.0, t * 3.1));
  float side = smoothstep(0.0, 0.22, min(across, 1.0 - across));
  float k = smoothstep(0.20 + 0.16 * down, 0.58, n) * side * mix(0.95, 0.5, down * down);
  float mu = dot(eyeTo(), uSunDir);
  vec3 lit = uAmb * 1.1 + uSunCol * (0.24 + 0.6 * pow(max(mu, 0.0), 6.0)) * (0.3 + 0.7 * shadowVis(vP));
  gl_FragColor = vec4(airPath(lit, vP) * k, k);
}
`;
/** Water let go by a broken channel. Its texture runs across, and down from the lip. */
export const fallMatter = (shared: Shared) => new ShaderMaterial({
  uniforms: { ...shared, uGrid: { value: 1 }, uInset: { value: 0 } }, vertexShader: SURFACE_VERT, fragmentShader: FALL_FRAG,
  side: DoubleSide, transparent: true, premultipliedAlpha: true, depthWrite: false,
});
