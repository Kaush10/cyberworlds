import { InstancedBufferAttribute, type IUniform, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { instanced } from './lights';
import { TOOLS } from './matter';
import { veil } from './veils';

/**
 * The swell that comes at the machine: long trains that bend, bunch into groups and never quite line up. The water's
 * surface, its foam and the bursts on the machine's back all ask the same trains, so a burst goes up where a crest hits.
 */
export const SURGE = /* glsl */ `
uniform float uCalm;
const vec2 COMES = vec2(0.26, -0.9656);          // the way the great train runs, in the design's plane
const float LONG = 330.0;
/** Turns of the great train that have passed a place: whole at each crest. */
float turns(vec2 q, float t) { return (sqrt(9.81 * 6.2832 / LONG) * t - 6.2832 / LONG * dot(COMES, q) - (n3(vec3(q * 0.0010, 2.0)) - 0.5) * 16.0) / 6.2832; }
/** Seven waves or so come big, then the sea draws breath. */
float bunch(vec2 q, float t) { return rng(n3(vec3((q - COMES * t * 11.0) * 0.0013, 5.0)), 0.36, 0.62, 0.35, 1.3); }
/** Height of the trains, metres. Crests are sharper than troughs. */
float surge(vec2 q, float t) {
  float a = 0.5 + 0.5 * cos(6.2832 * turns(q, t));
  float bend = (n3(vec3(q * 0.0017, 9.0)) - 0.5) * 14.0;
  float b = 0.5 + 0.5 * cos(0.0331 * dot(vec2(-0.17, -0.985), q) - 0.570 * t + bend);
  float c = 0.5 + 0.5 * cos(0.0571 * dot(vec2(0.58, -0.814), q) - 0.748 * t - bend * 1.3);
  float high = (pow(a, 2.4) - 0.34) * 31.0 * bunch(q, t) + (pow(b, 1.8) - 0.4) * 11.0 + (pow(c, 1.5) - 0.42) * 4.5;
  return high * mix(1.0, 0.5, uCalm);
}
`;

const VERT = /* glsl */ `
uniform float uReflect;
uniform float uTime;
${TOOLS}
${SURGE}
attribute vec4 iSeed;     // where along the machine, then three numbers of its own
attribute vec4 iMore;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec4 vLook;       // age 0..1, how thick, its own number, how small
varying vec2 vWide;       // metres across, and up
void main() {
  // The place on the seaward side of the back where this handful of water leaves the iron.
  float x = iSeed.x, up = mix(0.62, 1.25, iSeed.y);
  float crest = 470.0 + 135.0 * (1.0 - x * x / 640000.0);
  vec2 hull = vec2(20.0 + cos(up) * 332.0, 235.0 + pow(sin(up), 0.92) * (crest - 233.0));
  float period = sqrt(6.2832 * LONG / 9.81);
  float n = turns(vec2(x, 290.0), uTime);
  float wait = iMore.x * 2.2 + (up - 0.62) * 1.6;
  float t = fract(n) * period - wait;
  float hit = uTime - fract(n) * period;
  float force = bunch(vec2(x, 290.0), hit) * mix(1.0, 0.35, uCalm);
  vec3 own = hash3(vec3(iSeed.zw * 97.0, floor(n)));
  force *= mix(0.72, 1.1, own.z);
  bool fine = iMore.y > 0.65, spill = iMore.y < 0.35;
  const float DRAG = 0.30, FALL = 9.81 / DRAG;
  vec3 v = vec3((own.x - 0.5) * 22.0, mix(42.0, 118.0, own.y) * force, -mix(14.0, 34.0, iMore.z));   // along, up, out to sea
  float e = (1.0 - exp(-DRAG * max(t, 0.0))) / DRAG;
  // The storm carries it over the back; coming apart, it drops down the ribs into the city.
  float late = max(t - 5.0, 0.0);
  vec3 q = vec3(x + v.x * e + 7.0 * max(t, 0.0), hull.x + v.z * e - 26.0 * max(t, 0.0), hull.y + (v.y + FALL) * e - FALL * max(t, 0.0) - 2.6 * late * late);
  float life = mix(7.0, 13.5, iMore.w);
  float age = clamp(t / life, 0.0, 1.0);
  float vy = (v.y + FALL) * exp(-DRAG * max(t, 0.0)) - FALL - 5.2 * late;
  vec3 at = vec3(q.x, q.z, -q.y);
  vec3 to = at - cameraPosition;
  vec3 side = normalize(vec3(-to.z, 0.0, to.x) + 1e-4), fly = normalize(vec3(v.x * 0.3, vy, 34.0));
  // Drawn out along its flight as it leaves and as it falls, round while it hangs.
  float size = (fine ? mix(10.0, 62.0, sqrt(age)) : mix(26.0, 150.0, sqrt(age))) * mix(0.7, 1.2, own.x);
  vec3 tall = normalize(mix(vec3(0.0, 1.0, 0.0), fly - normalize(to) * dot(fly, normalize(to)) + vec3(0.0, 1e-3, 0.0), 0.8));
  float drawn = 1.0 + min(abs(vy) * 0.018, 1.3);
  if (spill) {
    // What came over the crest runs off it in curtains, between the ribs and down on the roofs.
    t -= 4.0;
    life = 8.0;
    age = clamp(t / life, 0.0, 1.0);
    float d = max(t, 0.0);
    at = vec3(x + 40.0 * (own.x - 0.5) + 5.0 * d, crest + 25.0 - 14.0 * d - 2.6 * d * d, mix(90.0, 240.0, iSeed.y) + 7.0 * d);
    size = mix(60.0, 110.0, own.y) * (0.75 + 0.9 * age);
    drawn = 1.25 + 0.5 * age;
    tall = vec3(0.0, 1.0, 0.0);
    to = at - cameraPosition;
    side = normalize(vec3(-to.z, 0.0, to.x) + 1e-4);
  }
  vec4 w = modelMatrix * vec4(at + side * position.x * size + tall * position.y * size * drawn, 1.0);
  vWide = size * vec2(1.0, drawn);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = side;
  vUv = position.xy * 2.0;
  float near = smoothstep(12.0, 90.0, length(to));
  vLook = vec4(age, smoothstep(0.35, 0.75, force) * smoothstep(0.0, spill ? 0.2 : 0.03, age) * (1.0 - smoothstep(0.6, 1.0, age)) * near, own.y * 40.0 + iMore.x * 9.0, fine ? 1.0 : spill ? 2.0 : 0.0);
  gl_Position = t < 0.0 || vLook.y < 0.004 || uReflect > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w;
}
`;

const FRAG = /* glsl */ `
${AIR}
${PATH}
${TOOLS}
uniform vec3 uCity;
uniform float uSunk;
varying vec4 vLook;
varying vec2 vWide;
void main() {
  float r = length(vUv);
  if (r > 1.0) discard;
  float age = vLook.x;
  bool spill = vLook.w > 1.5;
  // A soft body in metres of its own, not strokes: folds the wind has rolled, drawn out a little the way it falls, and
  // the water inside it falling faster than the whole.
  vec2 u = vUv * vWide * vec2(0.5, 0.31) / (spill ? 30.0 : mix(34.0, 16.0, vLook.w));
  u.y += age * (spill ? 3.4 : 1.6);
  float own = vLook.z;
  u += (vec2(n3(vec3(u * 0.6, own)), n3(vec3(u * 0.6 + 4.0, own + 3.0))) - 0.5) * 3.4;
  float n = n3(vec3(u, own + age)) * 0.6 + m3(vec3(u * 2.3, own - age)) * 0.27 + n3(vec3(u * 5.7, own)) * 0.13;
  // Whole in its middle, eaten into bays and rags at its edge, and worn through everywhere as it thins to mist.
  float whole = (1.0 - r * r) * 0.42 - 0.24;
  float body = smoothstep(-0.05, mix(0.10, 0.22, age), n - mix(0.47, 0.545, age) + whole) * smoothstep(1.0, 0.62, r);
  float a = body * vLook.y * mix(0.72, 0.24, sqrt(age));
  if (a < 0.004) discard;
  // Red water beaten white: grey sky on it from above, the red of the sea through it, the city's lamps from below as it comes down.
  float under = clamp((620.0 - vP.y + uSunk) / 260.0, 0.0, 1.0) * smoothstep(-160.0, 120.0, vP.z);
  float thick = smoothstep(0.42, 0.62, n + whole * 0.4);
  // Cloud light, most of its blue taken by the iron in the water.
  vec3 grey = mix(vec3(dot(uAmb, vec3(0.3, 0.55, 0.15))), uAmb, 0.3) * 2.8 + 0.10;
  vec3 col = mix(vec3(0.34, 0.075, 0.065), vec3(0.64, 0.55, 0.52), thick * (1.0 - 0.5 * age)) * grey + vec3(0.05, 0.006, 0.008) * (1.0 - thick) + uCity * 0.16 * under;
  // Lit by the rift in the cloud on its upper side.
  col *= 0.72 + 0.5 * clamp(vUv.y * 0.6 + 0.4 + (n - 0.5) * 2.0, 0.0, 1.0);
  gl_FragColor = vec4(airPath(col, vP) * a, a);
}
`;

const PLACES = 30;
const EACH = 56;

/** What goes up when a crest hits the machine's back, comes over it, and falls on the city. */
export function bursts(shared: Shared, own: Shared, uCalm: IUniform<number>): Mesh {
  const n = PLACES * EACH;
  const g = instanced(new PlaneGeometry(1, 1), n);
  let s = 77;
  const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const seed = Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 ? rnd() : -790 + (1580 * (Math.floor(i / 4 / EACH) + rnd())) / PLACES));
  g.setAttribute('iSeed', new InstancedBufferAttribute(seed, 4));
  g.setAttribute('iMore', new InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, rnd), 4));
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, ...own, uCalm }, vertexShader: VERT, fragmentShader: FRAG, ...veil }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 11;
  return mesh;
}
