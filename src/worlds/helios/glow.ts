import { AdditiveBlending, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Points, ShaderMaterial } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { onlyForShell } from '../../voyager/light';
import { BEAT } from './beat';
import { type Forge, FORGE, NEAR_LAMPS, SIGHT } from './matter';
import type { WorldInfo } from './shape';

const add = { transparent: true, blending: AdditiveBlending, depthWrite: false } as const;

/**
 * The white: a disc through the ball's middle that always faces the eye, so its edge wraps the ball from anywhere and
 * its middle is what stands in the seam. Rays of it reach out through the smoke. It thins away close to the ball,
 * where the real sky takes over.
 */
const RING_VERT = /* glsl */ `
uniform vec3 uBall;
varying vec2 vAt;
varying float vEdge;
varying float vNear;
varying vec3 vMirror;
varying vec3 vTo;
void main() {
  vec3 c = (modelMatrix * vec4(uBall, 1.0)).xyz;
  vec3 f = c - cameraPosition;
  float d = length(f);
  f /= d;
  vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  vec3 u = cross(r, f);
  float R = 600.0;
  vEdge = d * R / sqrt(max(d * d - R * R, 1e4));
  vNear = smoothstep(660.0, 1050.0, d);
  vAt = position.xy * 4400.0;
  vec3 w = c + r * vAt.x + u * vAt.y;
  vMirror = w;
  vTo = w - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
const RING_FRAG = /* glsl */ `
${AIR}
${FORGE}
uniform float uReflect;
uniform float uPlane;
uniform float uRingShow;
uniform float uPxPerRad;
varying vec2 vAt;
varying float vEdge;
varying float vNear;
varying vec3 vMirror;
varying vec3 vTo;
void main() {
  if (uReflect > 0.5 && vMirror.y > uPlane) discard;
  float r = length(vAt);
  if (r > 2200.0) discard;
  float x = max(r - vEdge, 0.0);
  float a = atan(vAt.y, vAt.x);
  // Rays: how thick the smoke stands along each bearing, drifting slowly, finer near the ball.
  float turn = uTime * 0.004;
  vec2 way = vAt / max(r, 1.0);
  float ray = noise2(way * 5.0 + turn + r * 0.0002) * 0.34 + noise2(way * 13.0 - turn * 1.7 + r * 0.0005) * 0.3 + noise2(way * 34.0 + turn) * 0.2 + noise2(vAt * 0.0032 + turn) * 0.16;
  ray = mix(0.4, 1.6, smoothstep(0.3, 0.7, ray));
  float px = length(vTo) / uPxPerRad;
  // The rim itself is a few metres of raw sun. Seen from far enough to be thinner than a pixel, it keeps its light.
  float rim = 9.0 * exp(-x / max(6.0, px * 0.8));
  float e = rim + (0.7 * exp(-x / 38.0) + 0.1 * exp(-x / 300.0)) * ray;
  e *= 1.0 - smoothstep(1100.0, 2050.0, r);
  gl_FragColor = vec4(vec3(1.0, 0.84, 0.62) * e * uRingShow * vNear, 1.0);
}
`;

/** The sun where it can be seen: from the top of the ball, from inside the gap, and, at the end, by everyone. */
const SUN_VERT = /* glsl */ `
uniform vec3 uSunWay;
varying vec3 vDir;
varying float vY;
void main() {
  mat3 m = mat3(modelMatrix);
  vec3 s = m * uSunWay;
  vec3 r = normalize(cross(s, vec3(0.0, 1.0, 0.0)));
  vec3 u = cross(r, s);
  vec3 d = s * 9000.0 + (r * position.x + u * position.y) * 26000.0;
  vDir = d;
  vY = m[1][1];
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + d, 1.0);
}
`;
const SUN_FRAG = /* glsl */ `
${AIR}
uniform vec3 uSunWay;
uniform float uSunShow;
uniform float uWhite;
uniform float uDay;
varying vec3 vDir;
varying float vY;
void main() {
  vec3 d = normalize(vDir);
  d.y *= vY;
  if (d.y < -0.02) discard;
  float a = acos(clamp(dot(d, uSunWay), -1.0, 1.0));
  float w = fwidth(a);
  float disc = (1.0 - smoothstep(0.03 - w, 0.03 + w, a)) * 220.0 + exp(-a / 0.037) * 7.5 + exp(-a / 0.24) * 1.0;
  // By day the air is clean: a disc of gold with its fire close round it.
  disc = mix(disc, (1.0 - smoothstep(0.027 - w, 0.027 + w, a)) * 60.0 + exp(-max(a - 0.027, 0.0) / 0.024) * 4.0 + exp(-a / 0.13) * 1.7, uDay);
  float cloud = 0.55 + 0.6 * fbm2(d.xy * 3.0 + uTime * 0.002);
  float white = exp(-a / 0.17) * cloud;
  float soft = 1.0 - smoothstep(0.7, 0.92, a);
  // Through more smoke the light goes from white to brass.
  gl_FragColor = vec4(mix(mix(vec3(1.0, 0.96, 0.9), vec3(1.0, 0.76, 0.38), uDay), mix(vec3(1.0, 0.7, 0.4), vec3(1.0, 0.44, 0.13), uDay), smoothstep(0.04, mix(0.5, 0.3, uDay), a)) * (disc * uSunShow + white * uWhite) * soft, 1.0);
}
`;

const LAMP_VERT = /* glsl */ `
${AIR}
${FORGE}
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
attribute vec2 aLook;      // how wide, and what: 0 a lamp, 1 a welder's arc, 2 a billet under a hammer, 3 the smoke that it lights
varying vec3 vCol;
varying vec3 vP;
varying vec3 vMirror;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vec4 v = viewMatrix * w;
  float dist = max(-v.z, 1.0);
  float px = aLook.x / dist * uPxPerRad;
  float shown = max(px, 2.6);
  // Far lamps are drawn as the design drew them: never less than nine tenths of a pixel of full light.
  // In the small picture the Voyager takes of the world, a pixel is wide: there they keep to their own light.
  float power = pow(max(px, 0.9 * min(uPxPerRad / 600.0, 1.0)) / shown, 2.0);
  float id = float(gl_VertexID);
  if (aLook.y > 1.5) {
    // A struck billet flares and throws its light on the smoke about it; it cools until the next blow.
    float warning = smoothstep(0.47, 0.89, fract(uBeat));
    float flare = exp(-fract(uBeat) * (aLook.y > 2.5 ? 5.0 : 7.0)) * uWork;
    vCol = aLook.y > 2.5 ? vec3(1.0, 0.86, 0.7) * 1.7 * flare * smoothstep(900.0, 2600.0, dist) : vec3(1.0, 0.9, 0.74) * mix(1.5, 60.0, smoothstep(120.0, 900.0, dist)) * power * flare;
    vCol += vec3(1.0, 0.238, 0.032) * warning * uWork * (aLook.y > 2.5 ? 0.84 : 8.0 * power);
  } else {
    float spark = aLook.y > 0.5 ? step(0.45, hash12(vec2(id, floor(uTime * 11.0)))) * 4.0 : 1.0;
    float own = 0.6 + 0.8 * hash12(vec2(id, 3.0));
    vCol = (aLook.y > 0.5 ? vec3(0.8, 0.9, 1.0) * uWork : mix(vec3(1.0, 0.66, 0.34), vec3(1.0, 0.8, 0.56), hash12(vec2(id, 9.0))) * uWindows * pulse(vP)) * 26.0 * power * spark * own;
  }
  gl_PointSize = shown;
  gl_Position = projectionMatrix * v;
  if (uReflect > 0.5 && vP.y < uPlane) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
const LAMP_FRAG = /* glsl */ `
${AIR}
${FORGE}
${SIGHT}
varying vec3 vCol;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  // Only what the air lets through; the air's own light is already behind it.
  vec3 through = sight(vec3(1.0), vP) - sight(vec3(0.0), vP);
  gl_FragColor = vec4(vCol * exp(-r2 * 2.6) * (1.0 - r2 * r2) * through, 1.0);
}
`;

const STEAM_VERT = /* glsl */ `
${AIR}
varying float vSun;
attribute vec4 iAt;        // place, strength
attribute vec3 iLook;      // width, height, warmth
varying vec2 vUv;
varying vec4 vLook;
varying vec3 vP;
varying vec3 vMirror;
uniform float uReflect;
uniform float uPlane;
void main() {
  vec3 c = (modelMatrix * vec4(iAt.xyz, 1.0)).xyz;
  vec3 f = normalize(c - cameraPosition);
  vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  vec3 u = cross(r, f) * sign(modelMatrix[1][1]);
  vec3 w = c + r * position.x * iLook.x + u * position.y * iLook.y;
  vUv = position.xy * 2.0;
  vLook = vec4(iLook, iAt.w);
  vSun = uSunCol.g > 0.0 ? shadowVis(vec3(w.x, abs(w.y), w.z)) : 1.0;
  vMirror = w;
  vP = w;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`;
const STEAM_FRAG = /* glsl */ `
${AIR}
varying float vSun;
${FORGE}
${SIGHT}
varying vec2 vUv;
varying vec4 vLook;
void main() {
  if (uReflect > 0.5 && vP.y < uPlane) discard;
  float e = dot(vUv, vUv);
  if (e > 1.0) discard;
  float seed = fract(vLook.x * 0.137 + vLook.y * 0.071) * 40.0;
  vec2 q = vUv * vec2(vLook.x / vLook.y, 0.75) * 1.5 + seed;
  q.y -= uTime * 0.09 * 60.0 / vLook.y;
  float warp = fbm2(q * 0.9 + uTime * 0.02);
  float n = fbm2(q * 1.6 + vec2(warp * 1.8, warp * 0.7));
  float a = (1.0 - smoothstep(0.02, 1.0, e)) * smoothstep(0.36, 0.72, n) * vLook.w;
  float mu = max(dot(-toEye(), uHazeDir), 0.0);
  vec3 lit = uA0 * (0.5 * (uAmb + uGround) + min((uShafts < 0.0 ? uSunCol * -uShafts : uHazeSun) * hg(mu, 0.6) * 0.0796, vec3(0.9)) * vSun);
  vec3 col = lit * mix(0.8, 1.9, smoothstep(0.45, 0.8, n));
  col = mix(col, vec3(0.9, 0.42, 0.18), vLook.z * uWork * (1.0 - smoothstep(-1.0, 0.2, vUv.y)) * (0.7 + 0.6 * exp(-fract(uBeat) * 5.0)));
  float near = smoothstep(2.0, 40.0, distance(vP, cameraPosition));
  a *= near;
  gl_FragColor = vec4(sight(col, vP) * a, a);
}
`;

const always = <T extends Mesh | Points>(o: T, order: number): T => {
  o.frustumCulled = false;
  o.renderOrder = order;
  return o;
};

export const ringOfLight = (shared: Shared, forge: Forge) =>
  always(new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ uniforms: { ...shared, ...forge }, vertexShader: RING_VERT, fragmentShader: RING_FRAG, side: DoubleSide, ...add })), 20);

export const sunItself = (shared: Shared, forge: Forge) =>
  always(new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ uniforms: { ...shared, ...forge }, vertexShader: SUN_VERT, fragmentShader: SUN_FRAG, side: DoubleSide, ...add })), 10);

/** `at` in metres; `look` is each lamp's width and whether it is an arc. */
export function lamps(shared: Shared, forge: Forge, at: Float32Array, look: Float32Array): Points {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(at, 3));
  g.setAttribute('aLook', new BufferAttribute(look, 2));
  return always(new Points(g, new ShaderMaterial({ uniforms: { ...shared, ...forge }, vertexShader: LAMP_VERT, fragmentShader: LAMP_FRAG, ...add })), 30);
}

const SPARK_VERT = /* glsl */ `
${AIR}
${FORGE}
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
attribute vec4 aSpark;     // its bearing, how fast it goes out and up, and its number
varying vec3 vCol;
varying vec3 vP;
varying vec3 vMirror;
void main() {
  // Scale flies off a billet as the ram lands, skips once on the deck and goes out.
  float t = fract(uBeat) * ${BEAT.toFixed(1)};
  float life = 0.35 + 0.8 * fract(aSpark.w * 7.31);
  float again = fract(aSpark.w * 3.7 + floor(uBeat) * 0.618);
  float a = aSpark.x + again * 6.2832;
  float drag = (1.0 - exp(-2.2 * t)) / 2.2;
  float h = 4.0 + aSpark.z * drag - 4.9 * t * t;
  vec3 l = position + vec3(cos(a) * aSpark.y * drag, max(h, 0.15 + 0.35 * abs(sin(t * 9.0 + again * 6.0)) * step(h, 0.15)), sin(a) * aSpark.y * drag);
  vec4 w = modelMatrix * vec4(l, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vec4 v = viewMatrix * w;
  float px = (0.14 + 0.3 * fract(aSpark.w * 5.3)) / max(-v.z, 1.0) * uPxPerRad;
  float shown = max(px, 2.2);
  float left = max(1.0 - t / life, 0.0);
  vCol = mix(vec3(1.0, 0.36, 0.1), vec3(1.0, 0.82, 0.55), left) * 220.0 * left * pow(px / shown, 2.0) * uWork;
  gl_PointSize = shown;
  gl_Position = projectionMatrix * v;
  if (left <= 0.0 || uWork <= 0.0 || (uReflect > 0.5 && vP.y < uPlane)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
/** Sparks to a hammer. */
const SPARKS = 260;

export function sparks(shared: Shared, forge: Forge, { at, along, n, step }: WorldInfo['hammers']): Points {
  const g = new BufferGeometry();
  const spots: number[] = [];
  const look: number[] = [];
  for (let i = 0; i < n * SPARKS; i++) {
    const own = (i * 0.61803) % 1;
    const fast = ((i * 0.7548) % 1) ** 2;
    spots.push(...at.map((c, k) => c + along[k]! * step * Math.floor(i / SPARKS)));
    look.push(own * 6.2832, 14 + 60 * fast, 3 + 24 * ((i * 0.5698) % 1), own);
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3));
  g.setAttribute('aSpark', new BufferAttribute(new Float32Array(look), 4));
  return always(new Points(g, new ShaderMaterial({ uniforms: { ...shared, ...forge }, vertexShader: SPARK_VERT, fragmentShader: LAMP_FRAG, ...add })), 31);
}

/** How far out over the water a blow is seen to run, metres. */
const RUN = 230;

/** Each blow's light on the swell beside the pier: it leaves the kerb as the ram lands and runs out, glitter by glitter. */
export function wash(shared: Shared, forge: Forge, { at, along, right, n, step }: WorldInfo['hammers']): Mesh {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-RUN, 0, 50, RUN, 0, 50, RUN, 0, RUN, -RUN, 0, RUN]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = n;
  const m = always(new Mesh(g, new ShaderMaterial({
    uniforms: { ...shared, ...forge, uAt: { value: at }, uAlong: { value: along }, uRight: { value: right } },
    vertexShader: /* glsl */ `
uniform vec3 uAt, uAlong, uRight;
varying vec3 vP;
varying vec3 vMirror;
flat varying vec3 vFrom;
void main() {
  vFrom = uAt + uAlong * ${step.toFixed(1)} * float(gl_InstanceID);
  vP = vMirror = vec3(0.0, 0.7, 0.0) + vec3(vFrom.x, 0.0, vFrom.z) + uAlong * position.x + uRight * position.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`,
    fragmentShader: /* glsl */ `
${AIR}
${FORGE}
${SIGHT}
flat varying vec3 vFrom;
float swell(vec2 q) { return noise2(q * 0.16 + uTime * 0.21) * 1.6 + noise2(q.yx * 0.55 - uTime * 0.4) * 0.55 + noise2(q * 1.7 + uTime * 0.9) * 0.16; }
void main() {
  if (uReflect > 0.5 || uWork <= 0.0) discard;
  vec2 out_ = vP.xz - vFrom.xz;
  float d = length(out_);
  float f = fract(uBeat - d / 330.0);
  float wave = exp(-f * 6.0) * smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(${(RUN * 0.45).toFixed(1)}, ${RUN.toFixed(1)}, d));
  if (wave < 0.004) discard;
  float px = length(fwidth(vP.xz));
  vec3 v = toEye();
  float lit = 0.3;
  if (px < 9.0) {
    vec2 e = vec2(0.35, 0.0);
    float h = swell(vP.xz);
    vec2 slope = (vec2(swell(vP.xz + e.xy), swell(vP.xz + e.yx)) - h) / e.x * (1.0 - smoothstep(1.0, 9.0, px));
    vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
    // The faces of the swell that lean toward the blow take its light; the rest stay dark.
    float lean = dot(n.xz, -out_ / d) / 0.55;
    lit = pow(clamp(lean, 0.0, 1.0), 2.0) * (1.0 + 5.0 * smoothstep(0.55, 0.95, lean));
    lit = mix(lit, 0.3, smoothstep(2.0, 9.0, px));
  }
  float fres = 0.12 + 0.88 * pow(1.0 - clamp(v.y, 0.0, 1.0), 3.0);
  vec3 col = vec3(1.0, 0.86, 0.68) * wave * lit * fres;
  gl_FragColor = vec4(sight(col, vP) - sight(vec3(0.0), vP), 1.0);
}`,
    side: DoubleSide,
    ...add,
  })), 29);
  return m;
}

/** The light of the blows: one flare to a hammer, and the smoke about it. */
export function flares(shared: Shared, forge: Forge, { at, along, n, step }: WorldInfo['hammers']): Points {
  const spots = Array.from({ length: 2 * n }, (_, i) => at.map((c, k) => c + along[k]! * step * (i >> 1) + (k === 1 ? 5 + 16 * (i % 2) : 0)));
  return lamps(shared, forge, new Float32Array(spots.flat()), new Float32Array(spots.flatMap((_, i) => (i % 2 ? [95, 3] : [13, 2]))));
}

/**
 * The fires near by, for the Voyager's own small picture of the world. What burns in them is far smaller than the light
 * they are given to throw on stone, so there each hangs as a soft ball that throws the shell the same.
 */
export function firesForShell(shared: Shared, forge: Forge): Mesh {
  const quad = new PlaneGeometry(2, 2);
  const g = new InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  g.instanceCount = NEAR_LAMPS;
  const m = new Mesh(g, new ShaderMaterial({
    uniforms: { ...shared, ...forge },
    vertexShader: /* glsl */ `
${AIR}
${FORGE}
varying vec2 vAt;
varying vec3 vCol;
void main() {
  vec4 fire = uFireAt[gl_InstanceID];
  vec4 v = viewMatrix * vec4(fire.xyz, 1.0);
  float r = max(1.2, 0.13 * length(v.xyz));
  vAt = position.xy;
  float flash = fire.w > 1.5 ? blow(length(v.xyz)) : 1.0;
  vCol = flash * uFireCol[gl_InstanceID] * 5.5 / (r * r) * step(0.5, fire.w);
  gl_Position = projectionMatrix * (v + vec4(position.xy * r, 0.0, 0.0));
}`,
    fragmentShader: /* glsl */ `
varying vec2 vAt;
varying vec3 vCol;
void main() {
  float k = max(1.0 - dot(vAt, vAt), 0.0);
  gl_FragColor = vec4(vCol * k * k, 1.0);
}`,
    ...add,
    depthTest: false,
  }));
  return onlyForShell(always(m, 40));
}

export function steam(shared: Shared, forge: Forge, cards: WorldInfo['steam']): Mesh {
  const quad = new PlaneGeometry(1, 1);
  const g = new InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  g.setAttribute('iAt', new InstancedBufferAttribute(new Float32Array(cards.flatMap((c) => [...c.at, c.k])), 4));
  g.setAttribute('iLook', new InstancedBufferAttribute(new Float32Array(cards.flatMap((c) => [c.w, c.h, c.warm])), 3));
  g.instanceCount = cards.length;
  const m = new ShaderMaterial({ uniforms: { ...shared, ...forge }, vertexShader: STEAM_VERT, fragmentShader: STEAM_FRAG, side: DoubleSide, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, depthWrite: false });
  return always(new Mesh(g, m), 25);
}
