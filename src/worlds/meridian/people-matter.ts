import { Color, DoubleSide, FrontSide, ShaderMaterial } from 'three';
import { type LampField, LAMPLIGHT } from '../../render/lamplight';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { CLEFT } from './legs';

/**
 * What the people of World I are made of: shells banded like agate or wet driftwood, legs of the same horn worn pale below,
 * folds of skin at their roots, straps, iron and
 * lamp glass. Lit as the stone round them is, by the hour's sun and sky and by the lamps they carry.
 */
const VERT = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
attribute vec4 aLook;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec3 vObj;
varying vec3 vObjN;
varying vec4 vLook;
varying vec3 vInst;
varying vec2 vUv;
varying vec3 vFrom; // from the middle of the thing, in its own size
void main() {
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  vec3 at = position, face = normal;
  vObj = position;
#ifdef HORN
  // d metres up from the foot. The shaft has the girth it has there however far it is drawn in, and it bows.
  float size = length(m[0].xyz), len = length(m[1].xyz) / size, t = position.y, d = t * len, own = aLook.x;
  float knot = 0.0, slope = 0.0;
  for (int i = 0; i < 4; i++) {
    float e = (d - (0.42 + 0.68 * float(i) + 0.3 * fract(own * (3.1 + float(i))))) / 0.09, k = 0.07 * exp(-e * e);
    knot += k;
    slope -= 2.0 * e / 0.09 * k;
  }
  float wide = (0.84 + 0.32 * fract(own * 5.3)) * (0.038 + 0.1 * smoothstep(0.1, 3.0, d)) * smoothstep(${(CLEFT * 0.5).toFixed(2)}, ${(CLEFT * 1.15).toFixed(3)}, d);
  vec2 bent = aLook.w * len * vec2(4.0 * t * (1.0 - t), 0.5 * (fract(own * 9.1) - 0.5) * sin(6.2832 * t));
  vec2 bend = aLook.w * vec2(4.0 - 8.0 * t, 3.1416 * (fract(own * 9.1) - 0.5) * cos(6.2832 * t));
  at = vec3(position.x * wide * (1.0 + knot) + bent.x, t, position.z * wide * (1.0 + knot) + bent.y);
  face = vec3(position.x, -(dot(bend, position.xz) + wide * slope + 0.033) * len, position.z);
  vObj.y = d;
#endif
  vec4 w = m * vec4(at, 1.0);
  vec3 n = normalize(transpose(inverse(mat3(m))) * face);
  vMirror = w.xyz;
  vFrom = (w.xyz - m[3].xyz) / length(m[0].xyz);
  vP = w.xyz;
  vN = n;
  if (uReflect > 0.5) { vP.y = 2.0 * uPlane - vP.y; vN.y = -vN.y; vFrom.y = -vFrom.y; }
  vObjN = normal;
  vLook = aLook;
  vUv = uv;
#ifdef USE_INSTANCING_COLOR
  vInst = instanceColor;
#else
  vInst = vec3(1.0);
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAG = /* glsl */ `
${AIR}
${PATH}
${LAMPLIGHT}
uniform vec3 uAlbedo;
varying vec3 vObj;
varying vec3 vObjN;
varying vec4 vLook;
varying vec3 vInst;
varying vec3 vFrom;
/** Bends the normal by a height field h over the surface, from screen derivatives. */
vec3 bumpN(vec3 n, vec3 p, float h, float k) {
  k *= smoothstep(0.0, 0.4, dot(n, -eyeTo())); // seen edge on, a pixel spans too much of it to have a slope
  vec3 dpx = dFdx(p), dpy = dFdy(p);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
  float det = dot(dpx, r1);
  vec3 g = sign(det) * (hx * r1 + hy * r2);
  return normalize(abs(det) * n - k * g);
}

/** A pattern v, gone to its mean where a pixel spans too much of it to draw it: \`span\` in its own cells. */
float drawn(float v, float span) { return mix(0.5, v, 1.0 - smoothstep(0.2, 0.6, span)); }
/** Slow bends in the banding, with nothing jagged in them. */
float sway(vec2 p) { return noise2(p) * 0.64 + noise2(p * 2.03 + 7.1) * 0.3; }

const vec3 BROWN = vec3(0.12, 0.08, 0.052), GREY = vec3(0.17, 0.168, 0.16), PALE = vec3(0.46, 0.38, 0.29);
/** A mend: a dark resin patch with round corners, its raised rim bound across with cord. Returns how much is patch. */
float mend(vec2 at, inout vec3 col, inout float h) {
  vec2 q = at * at;
  float d = sqrt(sqrt(dot(q * q, vec2(1.0))));
  float patch_ = 1.0 - smoothstep(0.9, 1.0, d);
  float rim = smoothstep(0.76, 0.86, d) * (1.0 - smoothstep(1.06, 1.16, d));
  float along = (q.x > q.y ? at.y : at.x) * 2.5, soft = clamp(fwidth(along), 0.06, 0.4);
  float stitch = rim * (1.0 - smoothstep(0.2 - soft, 0.2 + soft, abs(fract(along) - 0.5)));
  col = mix(mix(col, vec3(0.085, 0.056, 0.036), patch_), vec3(0.3, 0.24, 0.17), stitch);
  h += rim * 0.004;
  return patch_;
}

void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = -eyeTo();
  vec3 col = uAlbedo;
  float wet = 0.3;
  float gloss = 40.0;
  float h = 0.0;

#if defined(SHELL)
  // Banded across like agate or wet driftwood, in browns and greys; each one its own. The belly paler, softer, ribbed.
  vec3 o = vObj;
  float seed = vLook.x, old = min(vLook.y, 1.25), tone = vLook.z;
  float th = atan(o.z, o.y);
  float belly = smoothstep(-0.15, -0.6, vObjN.y);
  vec2 q = vec2(o.x * 0.55, th * 0.9) + seed * 13.0;
  float warp = sway(q * 1.7);
  float drift = o.x * 2.4 + sin(th + seed * 6.0) * 0.5 + warp * 2.6;
  vec2 ac = vec2(fract(seed * 3.7) * 2.4 - 1.2, 0.9 * (fract(seed * 5.1) - 0.5));
  float agate = length(vec2((o.x - ac.x) * 0.8, (th - ac.y) * 1.1)) * 4.0 + warp * 1.4;
  float g = mix(drift, agate, step(0.5, fract(seed * 7.31)));
  float band = fract(g);
  float line = smoothstep(0.0, 0.07, band) * smoothstep(1.0, 0.9, band);
  float layer = hash12(vec2(floor(g), seed * 91.0));
  vec3 base = mix(BROWN, GREY, tone);
  col = 0.6 * mix(base * 0.45, mix(base, PALE, 0.7), layer) * (0.55 + 0.45 * line);
  // Close to, the bands are made of finer ones, hair-thin and never quite even, with pits worn along them.
  float px = fwidth(g);
  float hair = drawn(noise2(vec2(g * 17.0, th * 0.7 + seed * 9.0)), px * 17.0) * 0.6 + drawn(noise2(vec2(g * 41.0, th * 2.1)), px * 41.0) * 0.4;
  float pits = smoothstep(0.62, 0.8, drawn(noise2(vec2(o.x * 23.0, th * 13.0) + seed * 31.0), fwidth(o.x) * 23.0 + fwidth(th) * 13.0));
  col *= (0.5 + 0.95 * smoothstep(0.25, 0.75, hair)) * (1.0 - 0.45 * pits);
  float rib = 0.5 + 0.5 * cos(o.x * 6.2832 * 4.5);
  vec3 bellyCol = vec3(0.24, 0.2, 0.155) * (0.8 + 0.2 * rib) * (0.7 + 0.5 * hair);
  col = mix(col, bellyCol, belly);
  h = belly * rib * 0.006 + (1.0 - belly) * ((1.0 - line) * 0.002 + hair * 0.0012 - pits * 0.002);
  // Old ones: pale scars, salt dried in crusts low on the flanks.
  vec2 sd = normalize(vec2(1.0, 0.5 + seed));
  float sl = dot(vec2(o.x, th * 0.6), sd);
  float scarLine = abs(fract(sl * 1.4 + fbm2(vec2(o.x, th) * 2.0 + seed * 5.0) * 0.7) - 0.5);
  float scar = old * (1.0 - smoothstep(0.006, 0.016 + min(fwidth(scarLine), 0.03), scarLine)) * step(0.45, noise2(vec2(floor(sl * 1.4) * 3.1, seed * 40.0) + o.x * 0.4)) * (1.0 - belly);
  float salt = old * smoothstep(0.5, 0.75, fbm2(vec2(o.x * 2.2, th * 2.5) + seed * 7.0)) * smoothstep(0.55, -0.35, cos(th)) * (1.0 - belly * 0.6);
  col = mix(col, vec3(0.44, 0.4, 0.35), scar * 0.85);
  col = mix(col, vec3(0.52, 0.51, 0.48), salt * 0.8);
  h -= scar * 0.004;
  // A few have been mended once. The keeper has been mended all its life.
  float inPatch = 0.0;
  if (vLook.w > 0.5) inPatch = mend(vec2((o.x - 0.5) / 0.34, (th + 1.0) / 0.4), col, h);
  if (vLook.w > 1.5) {
    inPatch = max(inPatch, mend(vec2((o.x + 0.62 + th * 0.12) / 0.3, (th - 0.95) / 0.34), col, h));
    inPatch = max(inPatch, mend(vec2((o.x + 0.85) / 0.22, (th + 0.5) / 0.55), col, h));
    inPatch = max(inPatch, mend(vec2((o.x - 1.2 - th * 0.1) / 0.17, (th - 0.45) / 0.6), col, h));
    inPatch = max(inPatch, mend(vec2((o.x - 0.28) / 0.21, (th - 1.5) / 0.3), col, h));
  }
  n = bumpN(n, p, h, 1.0);
  wet = clamp(0.2 + 0.8 * smoothstep(0.38, 0.62, fbm2(vec2(o.x * 1.1, th * 1.4) + seed * 3.0)) + belly * 0.25, 0.0, 1.0);
  wet *= (1.0 - salt) * (1.0 - scar * 0.6);
  wet = max(wet * (0.45 + 0.55 * hair) * (1.0 - pits), inPatch);
  gloss = mix(18.0, 160.0, wet);
#elif defined(HORN) || defined(HOOF)
  // The shell's own horn, laid down ring on ring: dark at the root as the shell is, worn pale and split toward the foot.
  float seed = vLook.x, d = vObj.y, a = atan(vObj.z, vObj.x);
  vec2 way = normalize(vObj.xz + 1e-5);
  vec3 base = mix(BROWN, GREY, vLook.z);
  float run = sway(way * 0.9 + vec2(seed * 9.0, d * 1.3 + seed * 4.0));
  float g = d * 3.1 + run * 2.2 + seed * 7.0;
  float edge = fract(g);
  vec3 horn = mix(base * 0.5, mix(base, PALE, 0.7), hash12(vec2(floor(g), seed * 31.0))) * (0.6 + 0.4 * smoothstep(0.0, 0.1, edge) * smoothstep(1.0, 0.86, edge));
  float worn = 1.0 - smoothstep(0.1, 1.5, d + run * 0.5);
  col = 0.66 * mix(horn, mix(PALE, base, 0.25) * 0.8, worn * 0.75);
  float ringed = drawn(noise2(vec2(d * 64.0 + run * 9.0, dot(way, vec2(1.1, 0.6)) + seed * 5.0)), fwidth(d) * 64.0);
  float crack = noise2(way * 1.9 + vec2(seed * 8.0, d * 1.1)) - 0.5, thin = max(0.055, 3.0 * fwidth(crack));
  float split = 1.0 - (0.055 / thin) * (1.0 - smoothstep(0.0, thin, abs(crack)));
  col *= (0.68 + 0.55 * ringed) * (0.5 + 0.5 * split);
  h = ringed * 0.0011 + split * 0.002;
#ifdef HOOF
  col *= mix(0.42, 0.9, smoothstep(0.0, 0.1, d + run * 0.04));
#endif
  float bound = 0.0;
  if (vLook.y > 1.5 && seed > 0.5) { // the keeper's worst leg is splinted and bound round with cord
    float turn = d * 26.0 + a / 6.2832;
    bound = smoothstep(0.62, 0.66, d) * (1.0 - smoothstep(1.02, 1.06, d));
    float cord = abs(fract(turn) - 0.5) * 2.0;
    col = mix(col, vec3(0.2, 0.16, 0.11) * (1.0 - 0.75 * cord * cord), bound);
    h += bound * (1.0 - cord * cord) * 0.006;
  }
  n = bumpN(n, p, h, 1.0);
  wet = mix(0.35, 0.8, smoothstep(0.4, 0.0, d)) * (0.5 + 0.5 * ringed) * (1.0 - bound);
  gloss = mix(24.0, 90.0, wet);
#elif defined(FOLD)
  // Skin, the shell's brown gone soft: creased deep between the folds, fine wrinkles round each.
  float seed = vLook.x, y = vObj.y;
  vec2 way = normalize(vObj.xz + 1e-5);
  vec3 base = mix(BROWN, GREY, vLook.z);
  float fine = drawn(noise2(vec2(y * 90.0 + 3.0 * noise2(way * 2.0 + seed * 9.0), dot(way, vec2(1.2, 0.9)) + seed * 3.0)), fwidth(y) * 90.0);
  float lip = smoothstep(0.1, 0.19, length(vObj.xz) + max(0.0, y) * 0.3);
  // Up under the shell it is the shell again, banded as that is.
  float under = smoothstep(-0.14, 0.02, y);
  float strip = fract(y * 3.0 + sway(way * 0.8 + seed * 7.0) * 1.6);
  vec3 shell = 0.6 * mix(base * 0.5, mix(base, PALE, 0.55), smoothstep(0.0, 0.12, strip) * smoothstep(1.0, 0.8, strip) * 0.6);
  col = mix(mix(base * 0.35, base * 0.8 + 0.02, lip), shell, under) * (0.6 + 0.6 * fine);
  h = fine * 0.0022;
  n = bumpN(n, p, h, 1.0);
  wet = 0.3 + 0.3 * lip;
  gloss = 22.0;
#elif defined(STRAP)
  // The band: a dark woven strap, worn paler at its edges.
  float weave = mix(step(0.5, fract(vUv.x * 60.0 + step(0.5, fract(vUv.y * 4.0)) * 0.5)), 0.5, smoothstep(0.25, 0.7, fwidth(vUv.x) * 60.0));
  col = mix(vec3(0.05, 0.052, 0.045), vec3(0.075, 0.07, 0.058), weave);
  col = mix(col, vec3(0.16, 0.14, 0.11), smoothstep(0.38, 0.5, abs(vUv.y - 0.5)));
  h = weave * 0.002;
  n = bumpN(n, p, h, 1.0);
  wet = 0.3;
  gloss = 14.0;
#elif defined(CASE)
  // The shell of a lamp: banded as they are, and lit from inside by its own flame.
  float band = smoothstep(-0.5, 0.5, sin(vObj.x * 7.0 + 0.8 * sin(vObj.x * 2.3)));
  col = mix(vec3(0.03, 0.024, 0.019), vec3(0.12, 0.088, 0.062), band);
  wet = 0.35;
  gloss = 30.0;
#elif defined(IRON)
  col *= 0.8 + 0.4 * fbm2(vObj.xy * 4.0 + vObj.z);
  wet = 0.4;
  gloss = 60.0;
#endif

  col *= 1.0 - 0.35 * wet;
  float vis = shadowVis(p + n * 2.0) * bodyShade(p, uSunDir).x;
  vec3 sky = mix(uGround, skyAt(p, normalize(vec3(n.x, max(n.y, 0.0) + 0.5, n.z))), n.y * 0.5 + 0.5);
  vec3 spec;
  vec3 lamp = lampLight(p, n, v, gloss, uLampN, spec);
  vec3 c = col * (uSunCol * max(dot(n, uSunDir), 0.0) * vis + sky + lamp);
  float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 r = reflect(-v, n);
  // What a wet shell mirrors: the sky, where it looks up past the dark walls and the glass.
  vec3 env = panoAt(vec3(r.x, max(r.y, 0.02), r.z), clamp(9.0 - log2(gloss), 0.0, 7.0)) * (1.0 - 0.92 * roofCover(p, r));
  env = mix(uGround * 0.3, env, smoothstep(-0.1, 0.3, r.y));
  c += (env * F + spec * mix(0.15, 1.0, wet)) * wet;
  c += uSunCol * pow(max(dot(r, uSunDir), 0.0), gloss) * vis * wet * F * 2.0;
#ifdef CASE
  float near = max(dot(vFrom, vFrom), 0.3);
  c += col * vLook.x * vec3(26.0, 11.0, 3.4) * (max(dot(n, -vFrom) / sqrt(near), 0.0) + 0.02) / near;
#endif
  gl_FragColor = vec4(airPath(c, p), 1.0);
}
`;

/** How thick a leg is `d` metres up from its foot, as the shader draws it. */
export const girth = (d: number) => {
  const t = Math.min(1, Math.max(0, (d - 0.1) / 2.9));
  return 0.038 + 0.1 * t * t * (3 - 2 * t);
};

export type Matter = 'SHELL' | 'HORN' | 'HOOF' | 'FOLD' | 'STRAP' | 'CASE' | 'IRON';

export function peopleMaterial(shared: Shared, lamps: LampField, kind: Matter, albedo: [number, number, number] = [0.5, 0.5, 0.5]): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shared, ...lamps.uniforms, uAlbedo: { value: new Color(...albedo) } },
    defines: { [kind]: 1 },
    side: kind === 'CASE' ? DoubleSide : FrontSide,
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
}

const GLOW_FRAG = /* glsl */ `
${AIR}
${PATH}
varying vec3 vInst;
varying vec3 vFrom;
void main() {
  if (uReflect > 0.5 && vP.y < uPlane - 0.05) discard;
  // Old amber glass, thick at its edges, with one small flame hanging in it; cold and dim when the lamp is low or dead.
  vec3 v = -eyeTo();
  float edge = 1.0 - abs(dot(normalize(vN), v)), miss = length(cross(vFrom, v));
  vec3 c = vInst.r * (vec3(3.2, 1.3, 0.32) * mix(1.0, 0.3, edge * edge) + vec3(12.0, 5.8, 1.8) * exp(-miss * miss * 7.0)) + vec3(0.012, 0.012, 0.011);
  gl_FragColor = vec4(airPath(c, vP), 1.0);
}
`;

/** Lamp glass: the instance's red channel is how bright it burns now. */
export function lampGlass(shared: Shared): ShaderMaterial {
  return new ShaderMaterial({ uniforms: { ...shared }, vertexShader: VERT, fragmentShader: GLOW_FRAG });
}
