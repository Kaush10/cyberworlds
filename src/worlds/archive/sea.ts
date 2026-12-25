import { BufferGeometry, DataTexture, DataUtils, DoubleSide, Float32BufferAttribute, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, RepeatWrapping, RGBAFormat, ShaderMaterial, Vector2, type Vector3 } from 'three';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { TOOLS } from './matter';
import { SURGE } from './surge';
import { SEA, square, SWELLS, type Swell, WIND } from './swell';

/** One square of the storm as a texture. */
function texture(s: Swell): DataTexture {
  const t = new DataTexture(Uint16Array.from(square(s), DataUtils.toHalfFloat), s.n, s.n, RGBAFormat, HalfFloatType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const COMMON = /* glsl */ `
uniform sampler2D uSwell0;
uniform sampler2D uSwell1;
uniform vec4 uRun0;      // turn (cos, sin), one over the length, metres run
uniform vec4 uRun1;
uniform vec2 uWay0;
uniform vec2 uWay1;
vec2 turnTo(vec2 p, vec4 r) { return vec2(p.x * r.x + p.y * r.y, -p.x * r.y + p.y * r.x); }
vec2 turnBack(vec2 p, vec4 r) { return vec2(p.x * r.x - p.y * r.y, p.x * r.y + p.y * r.x); }
vec2 uv0(vec2 q) { return (turnTo(q, uRun0) - uWay0 * uRun0.w) * uRun0.z; }
vec2 uv1(vec2 q) { return (turnTo(q, uRun1) - uWay1 * uRun1.w) * uRun1.z; }
/** Humps the wind drives before it, metres high. */
float heave(vec3 q) { return (n3(q * vec3(0.045, 0.045, 0.6)) - 0.5) * 34.0; }
vec3 drift(vec2 at) { return vec3(at - vec2(0.55, -0.83) * uTime * 7.0, uTime * 0.05); }
/** Metres out from the wall, or from the machine that stands in its breach. */
float offshore(vec2 q) {
  float t = smoothstep(720.0, 910.0, abs(q.x));
  float base = mix(-20.0, 120.0 - q.x * q.x / 26000.0, t);
  float d = q.y - base;
  return d < 2000.0 ? q.y - base * exp(-max(d, 0.0) / 700.0) : q.y;
}
float shoulder(vec2 q, float d) { return exp(-max(d, 0.0) / 170.0) * clamp((1250.0 - abs(q.x)) / 400.0, 0.0, 1.0); }
`;

const VERT = /* glsl */ `
uniform float uTime;
${TOOLS}
${SURGE}
uniform float uLevel;
${COMMON}
attribute vec2 aRing;     // how far out, and which way: a fan of rings about the eye
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec2 vAt;
varying float vZ;
varying float vOff;
varying float vNear;
void main() {
  float r = 3.0 * (exp(aRing.x * 10.3) - 1.0);
  vec2 q = vec2(cameraPosition.x, -cameraPosition.z) + r * vec2(cos(aRing.y), sin(aRing.y));
  float gap = r * 0.052 + 0.3;
  float d = offshore(q);
  vec4 a = textureLod(uSwell0, uv0(q), log2(max(gap * uRun0.z * 256.0, 1.0)));
  vec4 b = textureLod(uSwell1, uv1(q), log2(max(gap * uRun1.z * 256.0, 1.0)));
  vNear = shoulder(q, d);
  float pulse = 17.0 + 9.0 * sin(q.x * 0.011 + uTime * 0.23) + 6.0 * sin(q.x * 0.031 + 1.0 - uTime * 0.5);
  float roll = surge(q, uTime);
  // It piles up against the iron before it goes over.
  float hull = (1.0 - smoothstep(700.0, 900.0, abs(q.x))) * (1.0 - smoothstep(290.0, 520.0, q.y));
  float z = (a.x + b.x) * mix(0.55, 0.4, uCalm) + roll * (1.0 + 0.2 * hull) + hull * 7.0 + vNear * pulse * mix(1.0, 0.55, uCalm) + heave(drift(q)) * (1.0 - smoothstep(3.0, 14.0, gap));
  vec2 pull = (turnBack(a.yz, uRun0) + turnBack(b.yz, uRun1)) * clamp(d / 60.0, 0.0, 1.0);
  vec4 w = modelMatrix * vec4(q.x + pull.x, uLevel + z, -(q.y + pull.y), 1.0);
  vAt = q;
  vZ = (a.x + b.x) * 0.55 + roll;
  vOff = d;
  vMirror = w.xyz;
  vP = w.xyz;
  vN = vec3(0.0, 1.0, 0.0);
  vUv = vec2(0.0);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAG = /* glsl */ `
${AIR}
${PATH}
${TOOLS}
${SURGE}
${COMMON}
varying vec2 vAt;
varying float vZ;
varying float vOff;
varying float vNear;
uniform float uPxPerRad;
/** Both squares of the swell, for a pixel that covers that many metres. */
vec4 swellAt(vec2 q, float px) { return textureLod(uSwell0, uv0(q), log2(max(px * uRun0.z * 256.0, 1.0))) + textureLod(uSwell1, uv1(q), log2(max(px * uRun1.z * 256.0, 1.0))); }
float heightAt(vec2 q, float px) { return swellAt(q, px).x * 0.55 + surge(q, uTime); }
/** Wrinkles the size of a boat and of a person, metres high. */
float chop(vec3 q) { return heave(q) + (n3(q * vec3(0.16, 0.16, 1.0)) - 0.5) * 5.0 + (n3(q * vec3(0.47, 0.47, 2.0)) - 0.5) * 1.5; }
void main() {
  if (vOff < 0.0) discard;
  vec3 v = -eyeTo();
  float px = distance(vP, cameraPosition) / uPxPerRad * inversesqrt(max(abs(v.y), 0.02));
  float e = max(3.0, px);
  float h0 = heightAt(vAt, px);
  vec2 g = vec2(heightAt(vAt + vec2(e, 0.0), px) - h0, heightAt(vAt + vec2(0.0, e), px) - h0) / e;
  vec3 q = drift(vAt);
  float near = 1.0 - smoothstep(0.8, 6.0, px);
  if (near > 0.0) {
    float c = chop(q);
    g += vec2(chop(q + vec3(0.8, 0.0, 0.0)) - c, chop(q + vec3(0.0, 0.8, 0.0)) - c) / 0.8 * 0.5 * near;
  }
  vec3 n = normalize(vec3(-g.x, 1.0, g.y));
  float crest = clamp((vZ + 9.0) / 34.0, 0.0, 1.0);
  // White where a wave folds over or meets the iron, and nowhere else: one soft lace, drawn out by the wind.
  float fold = swellAt(vAt, px).w;
  float white = min(fold, 1.0) * 0.5 + 0.42 * smoothstep(0.62, 1.0, crest) + 0.5 * vNear * crest + 0.6 * exp(-vOff / 14.0);
  vec2 w = vec2(dot(q.xy, vec2(0.55, -0.83)), dot(q.xy, vec2(0.83, 0.55)));
  float lace = n3(vec3(w * vec2(0.05, 0.11), q.z * 2.0)) * 0.55 + n3(vec3(w * vec2(0.17, 0.34), 5.0)) * 0.3 + mix(0.5, n3(vec3(w * vec2(0.6, 0.9), 9.0)), near) * 0.15;
  float f = smoothstep(0.0, 0.34, white - lace + 0.06);
  // Deep water is nearly black. Where a crest stands thin against the sky, light comes through it.
  float thin = crest * crest * (0.35 + 0.65 * smoothstep(0.05, 0.55, length(g)));
  vec3 up = uAmb * (0.55 + 0.45 * n.y);
  // Nine hundred years of a rusting city have gone into it: that light is the colour of iron.
  float behind = pow(max(-dot(v, uSunDir), 0.0), 4.0);
  vec3 col = mix(vec3(0.0050, 0.0085, 0.0110), vec3(0.070, 0.022, 0.014), thin * thin) * (0.35 + up * 5.0) + uSunCol * vec3(0.16, 0.052, 0.018) * thin * behind;
  float F = 0.02 + 0.6 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 r = reflect(-v, n);
  r.y = abs(r.y);
  col += F * skyThrough(panoAt(r, 3.0 + 1.5 * smoothstep(1.0, 12.0, px)), vP, r);
  // The rift in the cloud lays a cold sheen down the faces turned to it.
  col += vec3(0.55, 0.74, 1.0) * 0.05 * pow(max(dot(n, normalize(vec3(-0.72, 0.62, -0.30))), 0.0), 8.0);
  // The low sun lays its road on the water. Far off, where a pixel holds many waves, their slopes widen it.
  vec3 h = normalize(v + uSunDir);
  float a2 = mix(0.012, 0.060, smoothstep(0.5, 9.0, px)), nh = max(dot(n, h), 0.0), den = nh * nh * (a2 - 1.0) + 1.0;
  col += uSunCol * uCalm * min(a2 / (den * den) * (0.02 + 0.98 * pow(1.0 - clamp(dot(v, h), 0.0, 1.0), 5.0)) * 0.25 / max(v.y, 0.06), 6.0) * smoothstep(-0.01, 0.03, uSunDir.y);
  col = mix(col, vec3(0.70, 0.68, 0.66) * (uAmb * 2.0 + 0.10 + uSunCol * (0.06 + 0.3 * behind)) * (0.7 + 0.3 * lace), f * 0.85);
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;

export interface RedSea {
  mesh: Mesh;
  /** 0 in the storm, 1 once the ending has laid it. */
  uCalm: { value: number };
  update(time: number, eye: Vector3, after: number): void;
}

/** The sea on the far side of the wall, 480 m over the streets, red with iron, breaking on the machine's back. */
export function redSea(shared: Shared, own: Shared): RedSea {
  const [long, short] = SWELLS;
  const run = (s: Swell) => ({ value: { x: Math.cos(s.turn), y: Math.sin(s.turn), z: 1 / s.length, w: 0 } });
  // In a square's own axes the wind stands at its heading.
  const way = (s: Swell) => ({ value: new Vector2(Math.cos(WIND - s.turn), Math.sin(WIND - s.turn)) });
  const u = { uSwell0: { value: texture(long) }, uSwell1: { value: texture(short) }, uRun0: run(long), uRun1: run(short), uWay0: way(long), uWay1: way(short), uCalm: { value: 0 }, uLevel: { value: SEA } };
  const RINGS = 214, SPOKES = 288;
  const at: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SPOKES; j++) at.push(i / RINGS, (j / SPOKES) * Math.PI * 2);
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SPOKES; j++) { const a = i * (SPOKES + 1) + j; index.push(a, a + SPOKES + 1, a + SPOKES + 2, a, a + SPOKES + 2, a + 1); }
  const g = new BufferGeometry();
  g.setAttribute('aRing', new Float32BufferAttribute(at, 2));
  g.setAttribute('position', new Float32BufferAttribute(new Float32Array((at.length / 2) * 3), 3));
  g.setIndex(index);
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, ...own, ...u }, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide }));
  // The high sea is behind the crest. Only the spills over the wall can reflect in the streets.
  mesh.material.userData.small = true;
  mesh.frustumCulled = false;
  return {
    mesh,
    uCalm: u.uCalm,
    update(time, eye, after) {
      // From down in the city the wall hides it, all but where it comes over the shoulders.
      mesh.visible = eye.y > 200;
      u.uRun0.value.w = time * long.speed;
      u.uRun1.value.w = time * short.speed;
      u.uCalm.value = after;
    },
  };
}
