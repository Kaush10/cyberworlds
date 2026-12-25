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
  float hull = smoothstep(900.0, 700.0, abs(q.x)) * smoothstep(520.0, 290.0, q.y);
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
float heightAt(vec2 q, vec2 dx, vec2 dy) { return (textureGrad(uSwell0, uv0(q), dx * uRun0.z, dy * uRun0.z).x + textureGrad(uSwell1, uv1(q), dx * uRun1.z, dy * uRun1.z).x) * 0.55 + surge(q, uTime); }
float lump(vec3 q, float seen) {
  float h = heave(q) + (m3(q * 0.19) - 0.5) * 9.0;
  if (seen > 0.0) h += ((n3(q * 0.5) - 0.5) * 3.2 + (m3(q * 1.4) - 0.5) * 0.9) * seen;
  return h;
}
void main() {
  if (vOff < 0.0) discard;
  vec2 dx = dFdx(vAt), dy = dFdy(vAt);
  float px = max(length(dx), length(dy));
  float e = max(3.0, px);
  float h0 = heightAt(vAt, dx, dy);
  vec2 g = vec2(heightAt(vAt + vec2(e, 0.0), dx, dy) - h0, heightAt(vAt + vec2(0.0, e), dx, dy) - h0) / e;
  float crest = clamp((vZ + 11.0) / 34.0, 0.0, 1.0);
  float fold = textureGrad(uSwell0, uv0(vAt), dx * uRun0.z, dy * uRun0.z).w + textureGrad(uSwell1, uv1(vAt), dx * uRun1.z, dy * uRun1.z).w;
  float foam = min(fold * 1.5, 1.4) + vNear * 1.1 + 0.25 * exp(-vOff / 60.0);
  // Along and across the wind; the wrinkles run with the waves under them.
  vec3 q3 = drift(vAt);
  vec2 q = q3.xy;
  float al = dot(q, vec2(0.55, -0.83)), ac = dot(q, vec2(0.83, 0.55));
  // Lumps the size of a boat, humps the size of a man: heights in metres, lit by their slope.
  float seen = 1.0 - smoothstep(0.8, 6.0, px);
  float l0 = lump(q3, seen);
  vec2 bump = vec2(lump(q3 + vec3(0.7, 0.0, 0.0), seen), lump(q3 + vec3(0.0, 0.7, 0.0), seen)) - l0;
  // Foam heaps on the lumps where the waves fold, is pitted and torn there, and trails off downwind in threads.
  float heap = n3(vec3(al * 0.05, ac * 0.13, 2.0 + uTime * 0.05)) * 0.6 + n3(vec3(al * 0.16, ac * 0.42, 4.0)) * 0.4;
  float pits = 0.5;
  if (px < 3.0) {
    pits = n3(q3 * 0.8 + 3.0) * 0.45 + m3(q3 * 2.1) * 0.35 + n3(q3 * 5.3) * 0.2;
    pits = mix(0.5, 0.5 + (pits - 0.5) * 2.1, 1.0 - smoothstep(0.5, 3.0, px));
  }
  float whole = clamp(foam * 0.75 + 0.85 * smoothstep(0.3, 0.85, crest) + l0 * 0.08 - 0.1, 0.0, 1.0);
  float f = smoothstep(0.0, 0.30, heap - (0.67 - 0.25 * whole) + (pits - 0.5) * 0.18);
  // A net of torn lines with dark water in its holes, whole only where a crest is just going over.
  float net = 0.5;
  if (px < 4.0) {
    float a = n3(vec3(al * 0.10, ac * 0.24, 6.0 + uTime * 0.07)), b = n3(vec3(ac * 0.30 + 3.0, al * 0.12, 9.0 - uTime * 0.05));
    net = mix(1.0 - smoothstep(0.0, 0.13, abs(a - b)), 0.5, smoothstep(1.0, 4.0, px));
  }
  f *= mix(0.22 + 0.78 * net, 1.0, 0.75 * f * f * smoothstep(0.5, 0.95, crest));
  float thread = n3(vec3(al * 0.012, ac * 0.16, 0.0)) * 0.6 + n3(vec3(al * 0.05, ac * 0.5, 4.0)) * 0.4;
  f = max(f, smoothstep(0.55, 0.68, thread) * smoothstep(0.42, 0.62, pits) * 0.3 * crest);
  // Long rows the gale has combed over the backs of the swells, broken where a wave has just turned them under.
  float row = n3(vec3(al * 0.0035, ac * 0.050, 11.0)) * 0.6 + n3(vec3(al * 0.011, ac * 0.17, 13.0)) * 0.4;
  float worn = mix(0.55, smoothstep(0.30, 0.66, pits * 0.6 + thread * 0.4), 1.0 - smoothstep(2.0, 9.0, px));
  f = max(f, smoothstep(0.53, 0.66, row) * worn * mix(0.34, 0.2, uCalm) * (0.35 + 0.65 * crest));
  // Backwash curls along the hull, then tears into the wind.
  float wash = vOff + 3.5 * heap + 1.8 * sin(al * 0.04 - uTime * 1.25);
  float fringe = (1.0 - smoothstep(1.5, 9.0, wash)) * smoothstep(0.24, 0.65, pits + 0.25 * thread);
  f = max(f * 0.72, fringe * 0.8);
  float gust = rng(n3(vec3(al * 0.0045, ac * 0.010, 7.0)), 0.44, 0.60);
  g += bump / 0.7 * (0.7 + 0.6 * f);
  vec3 n = normalize(vec3(-g.x, 1.0, g.y));
  vec3 v = -eyeTo();
  float lit = rng(crest + l0 * 0.06, 0.32, 1.05);
  vec3 body = mix(vec3(0.010, 0.0016, 0.0034), vec3(0.046, 0.0045, 0.007), lit);
  vec3 alb = mix(body, vec3(0.40, 0.36, 0.38) * mix(0.55, 1.0, clamp(pits * 1.6 - 0.3, 0.0, 1.0)), f);
  // The moon in its rift, the grey light under the cloud over open water, and the sky itself.
  vec3 light = vec3(0.45, 0.62, 1.0) * mix(9.0, 1.5, uCalm) * max(dot(n, vec3(-0.6, 0.62, -0.5)), 0.0) * 0.318 + vec3(0.80, 0.86, 1.0) * 3.4 * max(dot(n, vec3(-0.93, 0.20, -0.18)), 0.0) * 0.318 + uAmb;
  vec3 col = alb * light;
  // Thin at the top, a wave is stained glass: the light behind it comes through as wine.
  float thin = lit * lit * lit * (0.45 + 0.55 * smoothstep(0.0, 0.5, length(g)));
  col += mix(mix(vec3(0.022, 0.0012, 0.004), vec3(0.36, 0.016, 0.022), thin), vec3(0.25, 0.23, 0.27), f) * 0.07;
  float rough = mix(0.10, 0.6, f) + gust * 0.22;
  // Broken water never comes near a full mirror: some of every patch faces the eye.
  float F = 0.02 + 0.34 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 r = reflect(-v, n);
  r.y = abs(r.y);
  col += F * (1.0 - 0.8 * f) * (1.0 - 0.45 * gust) * skyThrough(panoAt(r, 3.0 + rough * 4.0), vP, r);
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
