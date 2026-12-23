import { AdditiveBlending, Color, ShaderMaterial, type IUniform } from 'three';
import { AIR } from './glsl';
import type { RGB } from './worlds';

export type Shared = Record<string, IUniform>;

/**
 * Plain grey stand-in surfaces: sun with the structure's own shadow, sky and ground light, light lost under water,
 * and the shared haze. In the reflection pass the scene is drawn mirrored; lighting and haze still use the true
 * position, and the haze follows the bent path eye to water to surface.
 */
const VERT = /* glsl */ `
uniform float uReflect;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
#ifdef USE_INSTANCING_COLOR
varying vec3 vInst;
#endif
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
#ifdef USE_INSTANCING_COLOR
  vInst = instanceColor;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAG = /* glsl */ `
${AIR}
uniform float uReflect;
uniform vec3 uAlbedo;
uniform vec3 uEmit;
uniform float uBed;
uniform vec3 uAbsorb;
uniform vec4 uGlowPos;
uniform vec3 uGlowCol;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
#ifdef USE_INSTANCING_COLOR
varying vec3 vInst;
#endif

float caustic(vec2 p) {
  vec2 q = p / 5.0;
  float a = noise2(q + vec2(uTime * 0.021, uTime * 0.013));
  float b = noise2(q * 1.37 - vec2(uTime * 0.017, -uTime * 0.019) + 0.5);
  return pow(1.0 - abs(a - b), 9.0);
}

/** Haze along the path the eye actually sees: straight, or bent at the water for the mirror. */
vec3 airPath(vec3 col, vec3 p) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, p);
  vec3 m = vMirror;
  float s = cameraPosition.y / max(cameraPosition.y - m.y, 1e-3);
  vec3 w = cameraPosition + (m - cameraPosition) * s;
  return hazeTo(hazeTo(col, w, p), cameraPosition, w);
}

void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < -0.05) discard;
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 L = sunFrom(p);
  vec3 albedo = uAlbedo;
#ifdef USE_INSTANCING_COLOR
  albedo *= vInst;
#endif
  if (uBed > 0.5) albedo *= 0.7 + 0.6 * fbm2(p.xz / 60.0);
  else if (uGrime > 0.0) {
    // Weather on every face: stains that run down, patches of repair, laid out on the face's own plane.
    vec3 an = abs(n);
    vec2 f = an.x > an.y && an.x > an.z ? p.zy : an.z > an.y ? p.xy : p.xz;
    float streak = fbm2(vec2(f.x / 11.0, f.y / 70.0));
    float repair = step(0.72, noise2(floor(f / vec2(14.0, 8.0)) * 0.37));
    float seam = smoothstep(0.0, 0.05, abs(fract(f.y / 16.0) - 0.5) * 2.0) * smoothstep(0.0, 0.03, abs(fract(f.x / 24.0) - 0.5) * 2.0);
    albedo *= mix(1.0, (0.72 + 0.5 * streak) * (1.0 - 0.18 * repair) * (0.7 + 0.3 * seam), uGrime);
  }
  float vis = shadowVis(p + n * 2.0);
  float ndl = max(dot(n, L), 0.0);
  vec3 sky = mix(uGround, uAmb, n.y * 0.5 + 0.5);
  // Faces near the waterline and in deep recesses see less sky.
  sky *= 0.55 + 0.45 * smoothstep(-2.0, 40.0, p.y);
  vec3 light = uSunCol * ndl * vis + sky + uFlash * vec3(0.5, 0.55, 0.7) * max(n.y * 0.5 + 0.5, 0.2) * 0.3;
  vec3 gd = uGlowPos.xyz - p;
  float gl = length(gd);
  light += uGlowCol * (0.3 + 0.7 * max(dot(n, gd / max(gl, 1.0)), 0.0)) / (1.0 + gl * gl / (uGlowPos.w * uGlowPos.w));
  if (p.y < 0.0) {
    float d = -p.y;
    float down = max(L.y, 0.2);
    vec3 sunIn = exp(-uAbsorb * d / down);
    light = uSunCol * ndl * vis * sunIn * (1.0 + 1.8 * caustic(p.xz + L.xz / down * d)) + sky * exp(-uAbsorb * d * 1.4);
  }
  vec3 col = albedo * light + uEmit;
  if (p.y >= 0.0) col = airPath(col, p);
  gl_FragColor = vec4(col, 1.0);
}
`;

export interface SolidOptions {
  emit?: RGB;
  bed?: boolean;
}

export function solidMaterial(shared: Shared, albedo: RGB, options: SolidOptions = {}): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      ...shared,
      uAlbedo: { value: new Color(...albedo) },
      uEmit: { value: new Color(...(options.emit ?? [0, 0, 0])) },
      uBed: { value: options.bed ? 1 : 0 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
}

/**
 * Lamps as points that never shrink below a pixel and a half: past that size they keep their energy by dimming
 * instead of vanishing, so a lit arc 3 km off stays a row of sparks and never flickers.
 */
const LAMP_VERT = /* glsl */ `
uniform float uReflect;
uniform float uPxPerRad;
attribute vec3 color;
attribute float size;
varying vec3 vColor;
varying vec3 vP;
varying vec3 vMirror;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  vec4 v = viewMatrix * w;
  float dist = max(-v.z, 1.0);
  float px = size / dist * uPxPerRad;
  float shown = max(px, 2.5);
  vColor = color * (px * px) / (shown * shown);
  gl_PointSize = shown;
  gl_Position = projectionMatrix * v;
  if (uReflect > 0.5 && vP.y < 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const LAMP_FRAG = /* glsl */ `
${AIR}
uniform float uReflect;
varying vec3 vColor;
varying vec3 vP;
varying vec3 vMirror;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 3.0) * 1.9;
  vec3 col = vColor * core;
  vec3 T, I;
  vec3 from = cameraPosition;
  if (uReflect > 0.5) {
    float s = cameraPosition.y / max(cameraPosition.y - vMirror.y, 1e-3);
    from = cameraPosition + (vMirror - cameraPosition) * s;
    vec3 d0 = from - cameraPosition;
    float t0 = length(d0);
    vec3 T0, I0;
    hazeSeg(cameraPosition, d0 / max(t0, 1e-3), t0, T0, I0);
    col *= T0;
  }
  vec3 d = vP - from;
  float t = length(d);
  hazeSeg(from, d / max(t, 1e-3), t, T, I);
  gl_FragColor = vec4(col * T, 1.0);
}
`;

export function lampMaterial(shared: Shared): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shared },
    vertexShader: LAMP_VERT,
    fragmentShader: LAMP_FRAG,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
}

/**
 * Glass of the great lens (World I): dark sheets that hold the far sky enormously enlarged, a dying field of stars by
 * daylight, with a pale band where they still crowd. Stars never shrink under a pixel: below that they dim instead.
 * The sheets lie in the plane x = 0, so the field is laid out in (z, y).
 */
const LENS_FRAG = /* glsl */ `
${AIR}
uniform float uReflect;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;

vec3 stars(vec2 q, float px, float cellSize, float density, float bright) {
  vec2 g = q / cellSize;
  vec2 c = floor(g);
  vec3 col = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 cc = c + vec2(float(i), float(j));
    float h = hash12(cc);
    if (h > density) continue;
    vec2 sp = cc + hash22(cc + 7.1);
    float d = length(g - sp) * cellSize;
    float b = pow(hash12(cc + 3.3), 5.0) * bright + bright * 0.04;
    float r = max(px * 0.7, cellSize * 0.05);
    float e = cellSize * 0.05 / r;
    vec3 tint = mix(vec3(1.0, 0.82, 0.55), vec3(0.85, 0.92, 1.0), hash12(cc + 9.9));
    col += tint * b * e * e * exp(-d * d / (r * r));
  }
  return col;
}

void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < -0.05) discard;
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(cameraPosition - (uReflect > 0.5 ? vMirror : p));
  vec2 q = vec2(p.z, p.y);
  float px = length(fwidth(q));
  // The band where stars still crowd runs corner to corner across the lens.
  float band = exp(-pow((q.y - 480.0 - q.x * 0.55) / 260.0, 2.0));
  float dust = fbm2(q / 180.0);
  vec3 s = stars(q, px, 16.0, 0.28 + 0.6 * band * dust, 16.0);
  s += stars(q + 31.0, px, 7.0, 0.25 + 0.6 * band * smoothstep(0.35, 0.7, dust), 9.0);
  s += stars(q + 57.0, px, 3.5, 0.3 + 0.6 * band, 5.0);
  // Stars too many and too small to draw one by one: their sum, a milky glow along the band.
  vec3 glow = vec3(0.9, 0.75, 0.55) * band * smoothstep(0.25, 0.8, dust) * 0.3 + vec3(0.45, 0.55, 0.6) * dust * 0.012;
  float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 r = reflect(-v, n);
  vec3 sky = uPanoOn > 0.5 ? panoAt(vec3(r.x, abs(r.y), r.z), 4.0) : uAmb;
  vec3 col = vec3(0.005, 0.016, 0.014) + s + glow + sky * F * 0.25;
  // The structure's shadow and the sun's glare on the glass.
  vec3 L = sunFrom(p);
  float spec = pow(max(dot(reflect(-L, n), v), 0.0), 400.0) * shadowVis(p + n * 2.0);
  col += uSunCol * spec * 3.0;
  if (uReflect < 0.5) col = hazeTo(col, cameraPosition, p);
  else {
    vec3 m = vMirror;
    float t = cameraPosition.y / max(cameraPosition.y - m.y, 1e-3);
    vec3 w = cameraPosition + (m - cameraPosition) * t;
    col = hazeTo(hazeTo(col, w, p), cameraPosition, w);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

export function lensMaterial(shared: Shared): ShaderMaterial {
  return new ShaderMaterial({ uniforms: { ...shared }, vertexShader: VERT, fragmentShader: LENS_FRAG, side: 2 });
}
