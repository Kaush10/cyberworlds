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
