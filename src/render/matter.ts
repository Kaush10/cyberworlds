import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, type IUniform, type Matrix3, Points, ShaderMaterial, type Texture } from 'three';
import type { RGB } from './hours';
import { AIR } from './optics';

export type Shared = Record<string, IUniform>;

/**
 * Every surface of a world: drawn once into the frame, and once more upside down into the mirror. Lighting and haze
 * always use the true position; in the mirror the haze follows the bent path eye to water to surface, and whatever
 * lies under the water is cut away.
 */
const VERT = /* glsl */ `
uniform float uReflect;
uniform float uGrid;
uniform float uInset;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
#ifdef TILED
attribute vec2 aTile;
#endif
#ifdef SLAT
attribute vec3 aSlat;
varying vec3 vSlat;
#endif
void main() {
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  vec4 w = m * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = normalize(mat3(m) * normal);
  if (uReflect > 0.5) { vP.y = -vP.y; vN.y = -vN.y; }
  vUv = uv;
#ifdef TILED
  vec2 b = vec2(uv.x, 1.0 - uv.y) * (1.0 - 2.0 * uInset) + uInset + aTile;
  vUv = vec2(b.x, uGrid - b.y) / uGrid;
#endif
#ifdef SLAT
  vSlat = aSlat;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** Haze along the path the eye actually sees: straight, or bent at the water for the mirror. */
const PATH = /* glsl */ `
uniform float uReflect;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
vec3 airPath(vec3 col, vec3 p) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, p);
  float s = cameraPosition.y / max(cameraPosition.y - vMirror.y, 1e-3);
  vec3 w = cameraPosition + (vMirror - cameraPosition) * s;
  return hazeTo(hazeTo(col, w, p), cameraPosition, w);
}
vec3 eyeTo() { return normalize((uReflect > 0.5 ? vMirror : vP) - cameraPosition); }
`;

/**
 * Stone and ceramic under traced light: a flat albedo times the irradiance the bake stored as sqrt(E / 3), scaled
 * from the bake's sun to this hour's. A tiled mesh is one module drawn many times, each copy reading its own tile.
 */
const BAKED_FRAG = /* glsl */ `
${AIR}
${PATH}
uniform sampler2D uLight;
uniform vec3 uAlbedo;
uniform float uSheen;
uniform float uEmit;
uniform float uBake;
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < -0.05) discard;
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 t = texture(uLight, vUv).rgb;
  vec3 e = t * t * 3.0 * uBake;
  vec3 col = uAlbedo * e;
  if (uSheen > 0.0) {
    vec3 v = -eyeTo();
    float lit = clamp(dot(t * t, vec3(0.33)) * 4.5 - 0.3, 0.0, 1.0);
    col += uSunCol * pow(max(dot(n, normalize(v + uSunDir)), 0.0), 120.0) * uSheen * lit;
  }
  col += uAlbedo * uEmit;
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`;

export interface BakedOptions {
  albedo: RGB;
  sheen?: number;
  emit?: number;
  tiled?: { grid: number; inset: number };
}

export function bakedMaterial(shared: Shared, lightmap: Texture, o: BakedOptions): ShaderMaterial {
  return new ShaderMaterial({
    defines: o.tiled ? { TILED: 1 } : {},
    uniforms: {
      ...shared,
      uLight: { value: lightmap },
      uAlbedo: { value: new Color(...o.albedo) },
      uSheen: { value: o.sheen ?? 0 },
      uEmit: { value: o.emit ?? 0 },
      uGrid: { value: o.tiled?.grid ?? 1 },
      uInset: { value: o.tiled?.inset ?? 0 },
    },
    vertexShader: VERT,
    fragmentShader: BAKED_FRAG,
  });
}

/** What moves or was never baked: the sun with the structure's shadow, sky from above, the dark sea from below. */
const LIVE_FRAG = /* glsl */ `
${AIR}
${PATH}
uniform vec3 uAlbedo;
uniform float uSheen;
uniform vec3 uEmit;
uniform float uGrain;
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < -0.05) discard;
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = -eyeTo();
  float vis = shadowVis(p + n * 2.0);
  vec3 sky = mix(uGround, skyAt(p, normalize(vec3(n.x, max(n.y, 0.0) + 0.5, n.z))), n.y * 0.5 + 0.5) * (0.55 + 0.45 * smoothstep(-2.0, 40.0, p.y));
  // Weathered stone: blotches, and stains run down by the rain.
  vec3 an = abs(n);
  vec2 q = an.x > an.y && an.x > an.z ? vMirror.zy : an.z > an.y ? vMirror.xy : vMirror.xz;
  float st = fbm2(q * 0.11) * 0.5 + fbm2(vec2(q.x * 0.6, q.y * 0.05)) * 0.5;
  vec3 albedo = uAlbedo * mix(1.0, mix(0.5, 1.25, st), uGrain);
  vec3 col = albedo * (uSunCol * max(dot(n, uSunDir), 0.0) * vis + sky);
  col += uSunCol * pow(max(dot(n, normalize(v + uSunDir)), 0.0), 60.0) * uSheen * vis;
  // Wet faces give back the sky, or the dark glass where the lens hangs over them.
  vec3 r = reflect(-v, n);
  float F = (0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0)) * uSheen;
  col += F * panoAt(vec3(r.x, abs(r.y), r.z), 3.0) * (1.0 - 0.92 * roofCover(p, r));
  col += uAmb * pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.04 + uEmit;
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`;

export function liveMaterial(shared: Shared, albedo: RGB, sheen = 0, emit: RGB = [0, 0, 0], grain = 0): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      ...shared,
      uAlbedo: { value: new Color(...albedo) },
      uSheen: { value: sheen },
      uEmit: { value: new Color(...emit) },
      uGrain: { value: grain },
      uGrid: { value: 1 },
      uInset: { value: 0 },
    },
    vertexShader: VERT,
    fragmentShader: LIVE_FRAG,
  });
}

/**
 * Glass of the lens: a blade 28 m deep in a 1.6 m black frame, 31.2 m in all. Through it the far sky stands enlarged:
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
uniform mat3 uRingInv;
varying vec3 vSlat;
float hashS(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noiseS(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hashS(i), hashS(i + vec2(1, 0)), f.x), mix(hashS(i + vec2(0, 1)), hashS(i + vec2(1, 1)), f.x), f.y); }
float fbmS(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noiseS(p); p *= 2.03; a *= 0.5; } return s; }
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < -0.05) discard;
  vec3 v = eyeTo();
  vec3 n = normalize(vN);
  // Into the ring's own frame, where the lens is the plane z = 0.
  vec3 vr = uRingInv * v;
  vec3 pr = uRingInv * (uReflect > 0.5 ? vMirror : vP);
  vec3 sr = uRingInv * uSunDir;
  float ang = vSlat.x, seed = vSlat.y, len = vSlat.z;
  float ey = min(vUv.y, 1.0 - vUv.y) * 31.2;
  float frame = 1.0 - smoothstep(1.5, 1.6 + fwidth(ey), ey);
  vec2 sd0 = vr.xy / max(abs(vr.z), 0.08);
  vec2 jog = vec2((seed - 0.5) * 0.03, ang * 2.6);
  vec2 lp = vec2(pr.x, pr.y - uCy) / uRin;
  vec2 sq = lp * 0.55 + sd0 * 0.2 + jog;
  float across = dot(sq, vec2(0.62, 0.78)) - 0.03;
  float alongR = dot(sq, vec2(0.78, -0.62));
  float river = exp(-across * across / 0.007);
  float dust = fbmS(sq * 7.0 + 11.0);
  float lanes = smoothstep(0.48, 0.72, fbmS(vec2(alongR * 5.0, across * 26.0) + 4.0));
  vec3 field = vec3(0.0025, 0.0045, 0.0025);
  field += vec3(0.09, 0.07, 0.042) * river * (0.08 + 2.2 * dust * dust * dust) * (1.0 - 0.9 * lanes);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float sc = 80.0 * pow(2.15, fi);
    vec2 g = (sd0 + jog * (1.0 + 0.35 * (3.0 - fi))) * sc;
    vec2 c = floor(g);
    float dens = (0.018 + 0.10 * river * (1.0 - 0.7 * lanes)) * (i == 0 ? 0.3 : 1.0);
    float star = step(1.0 - dens, hashS(c + fi * 17.0)) * pow(hashS(c + 7.0 + fi), 3.0);
    vec2 o = vec2(hashS(c + 3.1), hashS(c + 5.7)) - 0.5;
    float px = max(length(fwidth(g)), 1e-4);
    float rad = max(0.18, px * 0.7);
    star *= (1.0 - smoothstep(0.0, rad, length(fract(g) - 0.5 - o * 0.6))) * min(1.0, (0.18 * 0.18) / (rad * rad));
    field += mix(vec3(1.0, 0.80, 0.55), vec3(0.8, 0.92, 1.0), hashS(c + 9.3) * (1.0 - 0.7 * river)) * star * (i == 0 ? 7.0 : i == 1 ? 3.6 : i == 2 ? 2.0 : 1.2);
  }
  vec3 sunC = uSunCol * 0.18;
  // The sun behind the glass: a deep green, brightest toward the sun, a little more or less per blade.
  float c = max(dot(v, uSunDir), 0.0);
  float broad = pow(c, 8.0), tight = pow(c, 24.0);
  float pass = (0.7 + 0.6 * seed) * (1.0 - 4.0 * abs(ang));
  vec3 glow = (vec3(0.004, 0.014, 0.009) * (0.1 + 1.3 * broad) + vec3(0.30, 0.50, 0.38) * tight) * pass;
  // The sun on the near side of the glass lights its underside: a green sheen from the blade's body.
  float under = max(dot(n * sign(dot(n, -v)), uSunDir), 0.0);
  glow += vec3(0.003, 0.008, 0.006) * under * (0.6 + 0.4 * seed);
  // The lit lip of the frame along each blade's lower edge: a thin green line on its face, its light spread over the
  // pixel when it is thinner, and the whole of the edge itself, which at a slant is what draws the plane.
  float d0 = vUv.y * 31.2;
  float pw = max(fwidth(d0), 1e-3);
  vec3 nr = uRingInv * n;
  float side = step(abs(nr.z), 0.5);
  float lip = side > 0.5 ? step(nr.y, -0.5) : clamp((min(d0 + pw * 0.5, 0.5) - max(d0 - pw * 0.5, 0.0)) / pw, 0.0, 1.0);
  // A blade at a wrong angle throws the sun back as one glint: a spot as tall as the blade, dying away along it.
  float ca = cos(ang * 9.0), sa = sin(ang * 9.0);
  vec3 s1 = vec3(sr.x, sr.y * ca - sr.z * sa, sr.y * sa + sr.z * ca);
  float cb = cos((seed - 0.5) * 2.2), sb = sin((seed - 0.5) * 2.2);
  vec3 s2 = vec3(s1.x * cb + s1.z * sb, s1.y, -s1.x * sb + s1.z * cb);
  float spec = pow(max(dot(vr, s2), 0.0), 220.0);
  float along = abs(vUv.x - (0.12 + 0.76 * fract(seed * 7.13))) * len;
  float across2 = (vUv.y - 0.5) * 31.2;
  float spot = exp(-(along * along) / (60.0 + 240.0 * seed) - across2 * across2 / 90.0);
  float flash = spec * (2.6 * spot + 0.12 * exp(-along / 45.0));
  vec3 col = (field + glow) * uGlow + mix(sunC, vec3(dot(sunC, vec3(0.33))), 0.45) * flash * 5.0;
  // The faces give back a little of the sky: the lens stays the darkest thing against it.
  vec3 rr = reflect(v, n);
  float F = pow(1.0 - abs(dot(n, v)), 5.0) * 0.08 + 0.006 + 0.015 * smoothstep(0.02, 0.075, abs(ang));
  col = mix(col, panoAt(vec3(rr.x, abs(rr.y), rr.z), 4.0) * vec3(0.3, 0.45, 0.38), min(F, 1.0));
  col = mix(col, vec3(0.004) * uAmb, side > 0.5 ? 1.0 : frame);
  col += vec3(0.10, 0.42, 0.26) * uGlow * lip * (1.0 + 2.0 * pow(c, 8.0));
  gl_FragColor = vec4(airPath(col, p), mix(0.96, 1.0, frame));
}
`;

/** `ringInv` turns world directions into the ring's own frame; `glow` scales the light the glass gives of itself. */
export function glassMaterial(shared: Shared, cy: number, rIn: number, ringInv: Matrix3, glow: IUniform<number>): ShaderMaterial {
  return new ShaderMaterial({
    defines: { SLAT: 1 },
    side: DoubleSide,
    transparent: true,
    depthWrite: true,
    uniforms: { ...shared, uCy: { value: cy }, uRin: { value: rIn }, uRingInv: { value: ringInv }, uGlow: glow, uGrid: { value: 1 }, uInset: { value: 0 } },
    vertexShader: VERT,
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
  if (uReflect > 0.5 && p.y < -0.05) discard;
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
    vertexShader: VERT,
    fragmentShader: DISC_FRAG,
  });
}

/**
 * Lamps as points that never shrink below a pixel and a half: past that size they keep their energy by dimming
 * instead of vanishing, so a lit arc 3 km off stays a row of sparks and never flickers. `size` is in metres.
 */
const LAMP_VERT = /* glsl */ `
uniform float uReflect;
uniform float uPxPerRad;
uniform float uSize;
attribute float lit;
varying vec3 vP;
varying vec3 vMirror;
varying float vPower;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  vec4 v = viewMatrix * w;
  float dist = max(-v.z, 1.0);
  float px = uSize / dist * uPxPerRad;
  float shown = max(px, 2.5);
  vPower = lit * (px * px) / (shown * shown);
  gl_PointSize = shown;
  gl_Position = projectionMatrix * v;
  if (uReflect > 0.5 && vP.y < 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const LAMP_FRAG = /* glsl */ `
${AIR}
uniform float uReflect;
uniform vec3 uLamp;
varying vec3 vP;
varying vec3 vMirror;
varying float vPower;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  vec3 col = uLamp * vPower * exp(-r2 * 3.0) * 1.9;
  vec3 T, I;
  vec3 from = cameraPosition;
  if (uReflect > 0.5) {
    float s = cameraPosition.y / max(cameraPosition.y - vMirror.y, 1e-3);
    from = cameraPosition + (vMirror - cameraPosition) * s;
    vec3 d0 = from - cameraPosition;
    float t0 = length(d0);
    hazeSeg(cameraPosition, d0 / max(t0, 1e-3), t0, T, I);
    col *= T;
  }
  vec3 d = vP - from;
  float t = length(d);
  hazeSeg(from, d / max(t, 1e-3), t, T, I);
  gl_FragColor = vec4(col * T, 1.0);
}
`;

/** Points of lamp light at `at`, each `size` metres across, each as lit as `lit` says (1 when it is left out). */
export function lampPoints(shared: Shared, at: readonly number[], size: number, lamp: Color, lit?: readonly number[]): Points {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('lit', new Float32BufferAttribute(lit ?? new Array<number>(at.length / 3).fill(1), 1));
  const points = new Points(
    g,
    new ShaderMaterial({
      uniforms: { ...shared, uSize: { value: size }, uLamp: { value: lamp } },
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
