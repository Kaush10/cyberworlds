import { Color, FrontSide, ShaderMaterial } from 'three';
import { type LampField, LAMPLIGHT } from '../../render/lamplight';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';

/**
 * What the people of World I are made of: shells banded like agate or wet driftwood, stilts pale as horn, straps, iron
 * and lamp glass. Lit as the stone round them is, by the hour's sun and sky and by the lamps they carry.
 */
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
  vec3 v = -eyeTo();
  vec3 col = uAlbedo;
  float wet = 0.3;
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
  // Close to, the bands are made of finer ones, hair-thin and never quite even, with pits worn along them.
  float hair = noise2(vec2(g * 17.0, th * 0.7 + seed * 9.0)) * 0.6 + noise2(vec2(g * 41.0, th * 2.1)) * 0.4;
  float pits = smoothstep(0.62, 0.8, noise2(vec2(o.x * 23.0, th * 13.0) + seed * 31.0));
  col *= (0.5 + 0.95 * smoothstep(0.25, 0.75, hair)) * (1.0 - 0.45 * pits);
  float rib = 0.5 + 0.5 * cos(o.x * 6.2832 * 4.5);
  vec3 bellyCol = vec3(0.24, 0.2, 0.155) * (0.8 + 0.2 * rib) * (0.7 + 0.5 * hair);
  col = mix(col, bellyCol, belly);
  h = belly * rib * 0.006 + (1.0 - belly) * ((1.0 - line) * 0.002 + hair * 0.0012 - pits * 0.002);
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
  vec2 rp = vec2((o.x - 0.5) / 0.34, (th + 1.0) / 0.4), rq = rp * rp;
  float pd = sqrt(sqrt(dot(rq * rq, vec2(1.0)))); // square with rounded corners
  float inPatch = repair * (1.0 - smoothstep(0.9, 1.0, pd));
  float rim = repair * smoothstep(0.76, 0.86, pd) * (1.0 - smoothstep(1.06, 1.16, pd));
  float along = (rq.x > rq.y ? rp.y : rp.x) * 2.5, soft = clamp(fwidth(along), 0.06, 0.4);
  float stitch = rim * (1.0 - smoothstep(0.2 - soft, 0.2 + soft, abs(fract(along) - 0.5)));
  col = mix(col, vec3(0.085, 0.056, 0.036), inPatch);
  col = mix(col, vec3(0.3, 0.24, 0.17), stitch);
  h += rim * 0.004;
  n = bumpN(n, p, h, 1.0);
  wet = clamp(0.2 + 0.8 * smoothstep(0.38, 0.62, fbm2(vec2(o.x * 1.1, th * 1.4) + seed * 3.0)) + belly * 0.25, 0.0, 1.0);
  wet *= (1.0 - salt) * (1.0 - scar * 0.6);
  wet = max(wet * (0.45 + 0.55 * hair) * (1.0 - pits), inPatch);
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
#elif defined(IRON)
  col *= 0.8 + 0.4 * fbm2(vObj.xy * 4.0 + vObj.z);
  wet = 0.4;
  gloss = 60.0;
#endif

  col *= 1.0 - 0.35 * wet;
  float vis = shadowVis(p + n * 2.0) * bodyShade(p, uSunDir).x;
  vec3 sky = mix(uGround, skyAt(p, normalize(vec3(n.x, max(n.y, 0.0) + 0.5, n.z))), n.y * 0.5 + 0.5);
  vec3 spec;
  vec3 lamp = lampLight(p, n, v, gloss, spec);
  vec3 c = col * (uSunCol * max(dot(n, uSunDir), 0.0) * vis + sky + lamp);
  float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 r = reflect(-v, n);
  // What a wet shell mirrors: the sky, where it looks up past the dark walls and the glass.
  vec3 env = panoAt(vec3(r.x, max(r.y, 0.02), r.z), clamp(9.0 - log2(gloss), 0.0, 7.0)) * (1.0 - 0.92 * roofCover(p, r));
  env = mix(uGround * 0.3, env, smoothstep(-0.1, 0.3, r.y));
  c += (env * F + spec * mix(0.15, 1.0, wet)) * wet;
  c += uSunCol * pow(max(dot(r, uSunDir), 0.0), gloss) * vis * wet * F * 2.0;
  gl_FragColor = vec4(airPath(c, p), 1.0);
}
`;

export type Matter = 'SHELL' | 'ROD' | 'STRAP' | 'IRON';

export function peopleMaterial(shared: Shared, lamps: LampField, kind: Matter, albedo: [number, number, number] = [0.5, 0.5, 0.5]): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shared, ...lamps.uniforms, uAlbedo: { value: new Color(...albedo) } },
    defines: { [kind]: 1 },
    side: FrontSide,
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
}

const GLOW_FRAG = /* glsl */ `
${AIR}
${PATH}
uniform vec3 uTint;
varying vec3 vInst;
void main() {
  if (uReflect > 0.5 && vP.y < -0.05) discard;
  // Glass with a hot core: brightest seen face on, a dim cold glass when the lamp is low or dead.
  float face = max(dot(normalize(vN), -eyeTo()), 0.0);
  vec3 c = uTint * vInst.r * (0.35 + 0.65 * face * face) + vec3(0.012, 0.012, 0.011);
  gl_FragColor = vec4(airPath(c, vP), 1.0);
}
`;

/** Lamp glass: gives off its tint times the instance's red channel, how bright it burns now. */
export function lampGlass(shared: Shared, tint: Color): ShaderMaterial {
  return new ShaderMaterial({ uniforms: { ...shared, uTint: { value: tint } }, vertexShader: VERT, fragmentShader: GLOW_FRAG });
}
