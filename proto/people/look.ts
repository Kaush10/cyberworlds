// Surfaces of the descendants and their quay, lit the way the air pipeline lights everything (its sky, sun, shadow
// and haze, and the mirror pass), plus the one light the pipeline does not have: the small amber lamps they carry.
// Every lit surface here sums the same short list of lamps, so a lamp really lights the wet floor, the wall beside it
// and the shells of the ones near it.

import { Color, DoubleSide, FrontSide, Matrix4, ShaderMaterial, Vector3, Vector4, type IUniform } from 'three'
import { AIR } from '../air/glsl'

export type Shared = Record<string, IUniform>

export const MAX_LAMPS = 28
export const MAX_SHADES = 12

/** The lamps every surface here is lit by, positions in world space, w = how far the light carries; and the bodies that
 * stand between it and the sun, each as the matrix that takes the world to that body as a unit ball. */
export function lampUniforms() {
  return {
    uLampP: { value: Array.from({ length: MAX_LAMPS }, () => new Vector4()) },
    uLampC: { value: Array.from({ length: MAX_LAMPS }, () => new Vector3()) },
    uLampN: { value: 0 },
    uShade: { value: Array.from({ length: MAX_SHADES }, () => new Matrix4()) },
    uShadeN: { value: 0 },
  }
}
export type Lamps = ReturnType<typeof lampUniforms>

const VERT = /* glsl */ `
uniform float uReflect;
attribute vec4 aLook;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec3 vObj;
varying vec3 vObjN;
varying vec4 vLook;
varying vec3 vInst;
varying vec2 vUv;
void main() {
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  vec4 w = m * vec4(position, 1.0);
  vec3 n = normalize(transpose(inverse(mat3(m))) * normal);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = n;
  if (uReflect > 0.5) { vP.y = -vP.y; vN.y = -vN.y; }
  vObj = position;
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
`

const LAMPS = /* glsl */ `
uniform vec4 uLampP[${MAX_LAMPS}];
uniform vec3 uLampC[${MAX_LAMPS}];
uniform int uLampN;
uniform mat4 uShade[${MAX_SHADES}];
uniform int uShadeN;
/** How much of the sun the bodies let through to p: long soft-edged shadows, softer the further they fall. */
float bodyShade(vec3 p, vec3 l) {
  float vis = 1.0;
  for (int i = 0; i < ${MAX_SHADES}; i++) {
    if (i >= uShadeN) break;
    vec3 o = (uShade[i] * vec4(p, 1.0)).xyz;
    vec3 d = mat3(uShade[i]) * l;
    float t = -dot(o, d) / dot(d, d);
    if (t <= 0.0 || dot(o, o) < 1.4) continue;
    float w = min(0.06 + t * 0.03, 0.7);
    vis *= 1.0 - (1.0 - smoothstep(1.0 - w, 1.0 + w, length(o + d * t))) * (1.0 - 0.4 * w);
  }
  return vis;
}
/** Diffuse light from the lamps at p, and their highlight for a surface of the given gloss (Blinn exponent). */
vec3 lampLight(vec3 p, vec3 n, vec3 v, float gloss, out vec3 spec) {
  vec3 d = vec3(0.0);
  spec = vec3(0.0);
  for (int i = 0; i < ${MAX_LAMPS}; i++) {
    if (i >= uLampN) break;
    vec3 l = uLampP[i].xyz - p;
    float r2 = dot(l, l);
    float reach = uLampP[i].w;
    if (r2 > reach * reach) continue;
    float r = sqrt(r2);
    l /= max(r, 1e-4);
    float fade = 1.0 - smoothstep(reach * 0.5, reach, r);
    vec3 c = uLampC[i] * fade / (r2 + 0.04);
    d += c * max(dot(n, l), 0.0);
    vec3 h = normalize(l + v);
    spec += c * pow(max(dot(n, h), 0.0), gloss) * (gloss + 8.0) * 0.04 * step(0.0, dot(n, l));
  }
  return d;
}
`

const FRAG = /* glsl */ `
${AIR}
${LAMPS}
uniform float uReflect;
uniform vec3 uAlbedo;
uniform float uWet;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec3 vObj;
varying vec3 vObjN;
varying vec4 vLook;
varying vec3 vInst;
varying vec2 vUv;

vec3 airPath(vec3 col, vec3 p) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, p);
  vec3 m = vMirror;
  float s = cameraPosition.y / max(cameraPosition.y - m.y, 1e-3);
  vec3 w = cameraPosition + (m - cameraPosition) * s;
  return hazeTo(hazeTo(col, w, p), cameraPosition, w);
}

/** Bends the normal by a height field h over the surface, from screen derivatives. */
vec3 bumpN(vec3 n, vec3 p, float h, float k) {
  vec3 dpx = dFdx(p), dpy = dFdy(p);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
  float det = dot(dpx, r1);
  vec3 g = sign(det) * (hx * r1 + hy * r2);
  return normalize(abs(det) * n - k * g);
}

void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < -0.05) discard;
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(cameraPosition - (uReflect > 0.5 ? vMirror : p));
  vec3 col = uAlbedo;
  float wet = uWet;
  float gloss = 40.0;
  float h = 0.0;

#if defined(SHELL)
  // Banded across like agate or wet driftwood, in browns and greys; each one its own. The belly paler, softer, ribbed.
  vec3 o = vObj;
  float seed = vLook.x, old = vLook.y, tone = vLook.z, repair = vLook.w;
  float th = atan(o.z, o.y);
  float belly = smoothstep(-0.15, -0.6, vObjN.y);
  vec2 q = vec2(o.x * 0.55, th * 0.9) + seed * 13.0;
  float warp = fbm2(q * 1.7);
  float drift = o.x * 2.4 + sin(th + seed * 6.0) * 0.5 + warp * 2.6;
  vec2 ac = vec2(fract(seed * 3.7) * 2.4 - 1.2, 0.9 * (fract(seed * 5.1) - 0.5));
  float agate = length(vec2((o.x - ac.x) * 0.8, (th - ac.y) * 1.1)) * 4.0 + warp * 1.4;
  float g = mix(drift, agate, step(0.5, fract(seed * 7.31)));
  float band = fract(g);
  float line = smoothstep(0.0, 0.07, band) * smoothstep(1.0, 0.9, band);
  float layer = hash12(vec2(floor(g), seed * 91.0));
  vec3 brown = vec3(0.12, 0.08, 0.052), grey = vec3(0.17, 0.168, 0.16), pale = vec3(0.46, 0.38, 0.29);
  vec3 base = mix(brown, grey, tone);
  col = 0.6 * mix(base * 0.45, mix(base, pale, 0.7), layer) * (0.55 + 0.45 * line);
  float rib = 0.5 + 0.5 * cos(o.x * 6.2832 * 4.5);
  vec3 bellyCol = vec3(0.24, 0.2, 0.155) * (0.8 + 0.2 * rib);
  col = mix(col, bellyCol, belly);
  h = belly * rib * 0.006 + (1.0 - belly) * (1.0 - line) * 0.002;
  // Old ones: pale scars, salt dried in crusts low on the flanks.
  vec2 sd = normalize(vec2(1.0, 0.5 + seed));
  float sl = dot(vec2(o.x, th * 0.6), sd);
  float scarLine = abs(fract(sl * 1.4 + fbm2(vec2(o.x, th) * 2.0 + seed * 5.0) * 0.7) - 0.5);
  float scar = old * (1.0 - smoothstep(0.006, 0.016, scarLine)) * step(0.45, noise2(vec2(floor(sl * 1.4) * 3.1, seed * 40.0) + o.x * 0.4)) * (1.0 - belly);
  float salt = old * smoothstep(0.5, 0.75, fbm2(vec2(o.x * 2.2, th * 2.5) + seed * 7.0)) * smoothstep(0.55, -0.35, cos(th)) * (1.0 - belly * 0.6);
  col = mix(col, vec3(0.44, 0.4, 0.35), scar * 0.85);
  col = mix(col, vec3(0.52, 0.51, 0.48), salt * 0.8);
  h -= scar * 0.004;
  // One has been mended: a dark resin patch on its flank, a raised rim, bound across with cord.
  vec2 rp = vec2((o.x - 0.5) / 0.34, (th + 1.0) / 0.4);
  float pd = max(abs(rp.x), abs(rp.y));
  float inPatch = repair * (1.0 - smoothstep(0.92, 1.0, pd));
  float rim = repair * smoothstep(0.82, 0.95, pd) * (1.0 - smoothstep(1.0, 1.1, pd));
  float stitch = rim * step(0.55, fract((abs(rp.x) > abs(rp.y) ? rp.y : rp.x) * 5.0));
  col = mix(col, vec3(0.045, 0.034, 0.026), inPatch);
  col = mix(col, vec3(0.32, 0.27, 0.2), stitch);
  h += rim * 0.006 + stitch * 0.004;
  n = bumpN(n, p, h, 1.0);
  wet = clamp(0.2 + 0.8 * smoothstep(0.38, 0.62, fbm2(vec2(o.x * 1.1, th * 1.4) + seed * 3.0)) + belly * 0.25, 0.0, 1.0);
  wet *= (1.0 - salt) * (1.0 - scar * 0.6);
  wet = max(wet, inPatch);
  gloss = mix(18.0, 160.0, wet);
#elif defined(ROD)
  // Stilts: the sliding inner part pale and smooth like horn, the sleeve the shell's own dark.
  col = vInst;
  float streak = fbm2(vec2(vObj.y * 9.0, atan(vObj.z, vObj.x) * 2.0));
  col *= 0.8 + 0.4 * streak;
  wet = 0.55;
  gloss = 90.0;
#elif defined(STRAP)
  // The band: a dark woven strap, worn paler at its edges.
  float weave = step(0.5, fract(vUv.x * 60.0 + step(0.5, fract(vUv.y * 4.0)) * 0.5));
  col = mix(vec3(0.05, 0.052, 0.045), vec3(0.075, 0.07, 0.058), weave);
  col = mix(col, vec3(0.16, 0.14, 0.11), smoothstep(0.38, 0.5, abs(vUv.y - 0.5)));
  h = weave * 0.002;
  n = bumpN(n, p, h, 1.0);
  wet = 0.3;
  gloss = 14.0;
#elif defined(STONE)
  // The quay and the foot: dark, worn, wet. Standing water in the hollows of the deck holds the sky and the lamps.
  vec3 an = abs(n);
  vec2 f = an.y > 0.7 ? p.xz : an.x > an.z ? p.zy : p.xy;
  float grain = fbm2(f * 0.45);
  float slabs = smoothstep(0.0, 0.04, abs(fract(f.x / 2.4) - 0.5) * 2.0) * smoothstep(0.0, 0.05, abs(fract(f.y / 3.6) - 0.5) * 2.0);
  col *= (0.65 + 0.6 * grain) * (0.7 + 0.3 * slabs);
  if (an.y > 0.7) {
    float pool = smoothstep(0.48, 0.58, fbm2(f * 0.22 + 3.1)) + (1.0 - slabs) * 0.5;
    wet = clamp(0.45 + 0.55 * pool, 0.0, 1.0);
    gloss = mix(30.0, 900.0, pool);
  } else {
    float run = fbm2(vec2(f.x * 0.8, f.y * 0.08));
    wet = 0.25 + 0.4 * smoothstep(0.45, 0.7, run);
    col *= 0.8 + 0.3 * run;
    gloss = 30.0;
  }
#elif defined(IRON)
  col *= 0.8 + 0.4 * fbm2(vObj.xy * 4.0 + vObj.z);
  wet = 0.4;
  gloss = 60.0;
#endif

  col *= 1.0 - 0.35 * wet;
  vec3 L = sunFrom(p);
  float vis = shadowVis(p + n * 2.0);
  if (vis > 0.0) vis *= bodyShade(p, L);
  float ndl = max(dot(n, L), 0.0);
  vec3 sky = mix(uGround, uAmb, n.y * 0.5 + 0.5);
  vec3 spec;
  vec3 lamp = lampLight(p, n, v, gloss, spec);
  vec3 c = col * (uSunCol * ndl * vis + sky + lamp);
  float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 r = reflect(-v, n);
  // What a wet surface mirrors: the sky only where it looks up past the dark walls and bodies around it.
  vec3 env = uPanoOn > 0.5 ? panoAt(vec3(r.x, max(r.y, 0.02), r.z), clamp(9.0 - log2(gloss), 0.0, 7.0)) : uAmb;
  env = mix(uGround * 0.15, env, smoothstep(0.12, 0.55, r.y));
  c += (env * F + spec * mix(0.15, 1.0, wet)) * wet;
  c += uSunCol * pow(max(dot(r, L), 0.0), gloss) * vis * wet * F * 2.0;
  c = airPath(c, p);
  gl_FragColor = vec4(c, 1.0);
}
`

export type Kind = 'SHELL' | 'ROD' | 'STRAP' | 'STONE' | 'IRON'

export function litMaterial(shared: Shared, lamps: Lamps, kind: Kind, albedo: [number, number, number] = [0.5, 0.5, 0.5]): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shared, ...lamps, uAlbedo: { value: new Color(...albedo) }, uWet: { value: 0.3 } },
    defines: { [kind]: 1 },
    side: kind === 'STONE' || kind === 'IRON' ? DoubleSide : FrontSide,
    vertexShader: VERT,
    fragmentShader: FRAG,
  })
}

const GLOW_FRAG = /* glsl */ `
${AIR}
uniform float uReflect;
uniform vec3 uTint;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec3 vInst;
vec3 airPath(vec3 col, vec3 p) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, p);
  vec3 m = vMirror;
  float s = cameraPosition.y / max(cameraPosition.y - m.y, 1e-3);
  vec3 w = cameraPosition + (m - cameraPosition) * s;
  return hazeTo(hazeTo(col, w, p), cameraPosition, w);
}
void main() {
  if (uReflect > 0.5 && vP.y < -0.05) discard;
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - (uReflect > 0.5 ? vMirror : vP));
  // Glass with a hot core: brightest seen face on, a dim cold glass when the lamp is low or dead.
  float face = max(dot(n, v), 0.0);
  vec3 c = uTint * vInst.r * (0.35 + 0.65 * face * face) + vec3(0.012, 0.012, 0.011);
  gl_FragColor = vec4(airPath(c, vP), 1.0);
}
`

/** Lamp glass: emits its tint times the instance's red channel (how bright it burns now). */
export function glowMaterial(shared: Shared, tint: [number, number, number]): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shared, uTint: { value: new Color(...tint) } },
    vertexShader: VERT,
    fragmentShader: GLOW_FRAG,
  })
}
