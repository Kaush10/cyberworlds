import { AdditiveBlending, CustomBlending, DoubleSide, InstancedBufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, BufferGeometry, Float32BufferAttribute } from 'three';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { instanced } from './lights';
import { DYNAMIC, TOOLS } from './matter';
import type { MeshPart, WorldInfo } from './world';

/** Premultiplied: it adds its own light and hides a share of what is behind. */
export const veil = { transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;

// ---------------------------------------------------------------- falling water
const FALL_VERT = /* glsl */ `
uniform float uReflect;
attribute vec4 aPos;
attribute vec2 aUv;
uniform vec3 uMin; uniform vec3 uStep; uniform vec2 uUvMin; uniform vec2 uUvStep;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(uMin + aPos.xyz * uStep, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  vN = vec3(0.0, 0.0, 1.0);
  vUv = uUvMin + aUv * uUvStep;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FALL_FRAG = /* glsl */ `
${AIR}
${PATH}
${TOOLS}
${DYNAMIC}
uniform float uPower;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  // One rope of water where it leaves the edge; the air tears its sides, spreads it and wears it to mist on the way down.
  float across = vP.x - vP.z, down = 1.0 - vUv.y;
  // A narrow one, off a roof and not off the machine, is thinner, and its pattern is drawn to its own width.
  float wide = fwidth(across) / max(fwidth(vUv.x), 1e-6), slim = 1.0 - smoothstep(8.0, 30.0, wide);
  float torn = 0.085 * mix(1.0, clamp(26.0 / max(wide, 1.0), 1.0, 7.0), slim);
  vec2 u = vec2(across * torn, (vP.y + uTime * 24.0) * 0.024);
  u += (vec2(n3(vec3(u * 0.7, uTime * 0.2)), n3(vec3(u * 0.7 + 5.0, 2.0))) - 0.5) * vec2(2.2, 3.0);
  float n = n3(vec3(u, 1.0 + uTime * 0.1)) * 0.58 + m3(vec3(u * 2.4, 7.0)) * 0.28 + n3(vec3(u * 6.0, 3.0)) * 0.14;
  float aside = (abs(vUv.x - 0.5) * 2.0 + (n - 0.5) * 1.6 * slim) / mix(0.55, 1.0, sqrt(down));
  float body = smoothstep(-0.04, mix(0.12, 0.2, down), n - mix(0.47, 0.52, down) + 0.17 - 0.34 * aside * aside) * (1.0 - smoothstep(0.7, 1.0, aside));
  // Close by, the rope is seen to be many threads, and rain-dark between them.
  float close = 1.0 - smoothstep(0.03, 0.22, fwidth(across));
  float fly = (vP.y + uTime * 26.0) * 0.03;
  float thread = n3(vec3(across * 0.8 + n3(vec3(across * 0.2, fly * 0.4, 4.0)) * 1.6, fly, 2.0)) * 0.6 + m3(vec3(across * 3.1, fly * 2.2, 5.0)) * 0.4;
  body *= mix(1.0, rng(thread, mix(0.5, 0.44, down), 0.66) * 0.85, close);
  float a = body * mix(0.75, 0.32, down) * mix(1.0, 0.45, slim) * rng(vUv.y + (n - 0.5) * 0.12 * slim, 1.0, 0.97) * rng(vUv.y, 0.0, 0.2) * uPower;
  if (a < 0.004) discard;
  vec3 col = vec3(0.30, 0.29, 0.28) * 0.12 + 0.35 * lightOn(vP, vec3(0.0));
  gl_FragColor = vec4(airPath(col, vP) * a, a);
}
`;

export function falls(shared: Shared, own: Shared, part: MeshPart): Mesh {
  const m = new ShaderMaterial({
    uniforms: { ...shared, ...own, uMin: { value: part.place.min }, uStep: { value: part.place.step }, uUvMin: { value: part.place.uvMin }, uUvStep: { value: part.place.uvStep } },
    vertexShader: FALL_VERT,
    fragmentShader: FALL_FRAG,
    ...veil,
  });
  const mesh = new Mesh(part.geometry, m);
  mesh.renderOrder = 10;
  return mesh;
}

// ---------------------------------------------------------------- steam and spray
const CARD_VERT = /* glsl */ `
uniform float uReflect;
uniform float uTime;
attribute vec3 iAt;
attribute vec3 iLook;     // width, height, kind: 0 steam, 1 spray, 2 torn off the swells
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying float vKind;
varying float vNear;
void main() {
  vec3 to = iAt - cameraPosition;
  vec3 r = normalize(vec3(-to.z, 0.0, to.x));
  vec4 w = modelMatrix * vec4(iAt + r * position.x * iLook.x + vec3(0.0, position.y * iLook.y, 0.0), 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  vN = r;
  vUv = position.xy * 2.0;
  vKind = iLook.z;
  vNear = smoothstep(30.0, 260.0, length(to));
  if (iLook.z > 1.5) {
    // Out at sea they blow along with the wind and come round again.
    float run = 24.0, way = 2400.0;
    float t = mod(uTime * run + iAt.x * 1.7, way) / way - 0.5;
    vec3 far = vec3(0.55, 0.0, 0.83) * t * 1100.0;
    w.xyz += far;
    vMirror = w.xyz;
    vP = w.xyz;
    vNear *= smoothstep(0.5, 0.36, abs(t));
  }
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const CARD_FRAG = /* glsl */ `
${AIR}
${PATH}
${TOOLS}
uniform float uPower;
varying float vKind;
varying float vNear;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  if (vKind > 1.5) {
    vec2 q2 = vec2((vP.x - vP.z) * 0.0085 - uTime * 0.05, vP.y * 0.02);
    float n2 = n3(vec3(q2, vUv.x)) * 0.62 + m3(vec3(q2 * 2.4, 3.0)) * 0.38;
    float edge = rng(length(vUv), 1.0, 0.1);
    float a2 = rng(n2, 0.43, 0.62) * 0.8 * edge * vNear * mix(1.0, uPower, 0.7);
    if (a2 < 0.004) discard;
    vec3 c2 = vec3(0.05, 0.06, 0.07) + uAmb * 0.8;
    gl_FragColor = vec4(airPath(c2, vP) * a2, a2);
    return;
  }
  float k = vKind;
  vec3 q = vec3(vP.x - vP.z, vP.y, vP.z * 0.5) * mix(0.012, 0.02, k) - vec3(uTime * mix(0.01, 0.05, k), uTime * mix(0.03, -0.02, k), 0.0);
  float n = n3(q) * 0.62 + m3(q * 2.3) * 0.38;
  float a = mix(rng(n, 0.42, 0.66) * 0.7, rng(n, 0.36, 0.66) * uPower, k) * rng(length(vUv), 1.0, 0.1) * vNear;
  if (a < 0.004) discard;
  vec3 col = mix(vec3(0.34, 0.186, 0.10), vec3(0.17, 0.13, 0.11), k);
  gl_FragColor = vec4(airPath(col, vP) * a, a);
}
`;

const KINDS: Readonly<Record<string, number>> = { steam: 0, spray: 1, drift: 2 };

export function steam(shared: Shared, own: Shared, info: WorldInfo): Mesh {
  const g = instanced(new PlaneGeometry(1, 1), info.cards.length);
  g.setAttribute('iAt', new InstancedBufferAttribute(new Float32Array(info.cards.flatMap(([, x, y, z]) => [x, y, z])), 3));
  g.setAttribute('iLook', new InstancedBufferAttribute(new Float32Array(info.cards.flatMap(([name, , , , w, h]) => [w, h, KINDS[name] ?? 0])), 3));
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, ...own }, vertexShader: CARD_VERT, fragmentShader: CARD_FRAG, ...veil }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 11;
  return mesh;
}

// ---------------------------------------------------------------- the beam
const BEAM_VERT = /* glsl */ `
uniform float uReflect;
uniform vec3 uFrom;
uniform vec3 uAlong;
uniform float uLength;
uniform float uSpread;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
void main() {
  vec3 u = normalize(cross(uAlong, vec3(0.0, 1.0, 0.0)));
  vec3 v = cross(uAlong, u);
  vec3 ring = u * cos(position.y) + v * sin(position.y);
  vec4 w = modelMatrix * vec4(uFrom + uAlong * (4.0 + position.x * uLength) + ring * (37.0 + position.x * uLength * uSpread), 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  vN = normalize(ring - uAlong * uSpread);
  vUv = position.xy;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const BEAM_FRAG = /* glsl */ `
${AIR}
${PATH}
${TOOLS}
uniform vec3 uBeam;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  float f = abs(dot(normalize(vN), eyeTo()));
  float st = rng(n3(vec3(vUv.x * 20.0 - uTime * 0.25, vUv.y * 9.0, 0.0)), 0.3, 0.7, 0.6, 1.25);
  // An eye in the light itself sees the air round it, not a wall of it.
  float near = smoothstep(20.0, 420.0, distance(vP, cameraPosition));
  gl_FragColor = vec4(uBeam * near * pow(f, 1.6) * pow(max(1.0 - vUv.x, 0.0), 1.5) * st, 1.0);
}
`;

export interface Beam {
  mesh: Mesh;
  aim(from: Vector3, along: Vector3, length: number, spread: number): void;
}

/** Lamp light in the rain: brightest at the lamp and along its middle. It adds light and hides nothing. */
export function beam(shared: Shared, own: Shared, color: Vector3): Beam {
  const N = 48;
  const M = 14;
  const at: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) at.push(i / M, (j / N) * Math.PI * 2, 0);
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j; index.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setIndex(index);
  const u = { uFrom: { value: new Vector3() }, uAlong: { value: new Vector3(1, 0, 0) }, uLength: { value: 1300 }, uSpread: { value: 0.25 }, uBeam: { value: color } };
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, ...own, ...u }, vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  return {
    mesh,
    aim(from, along, length, spread) {
      u.uFrom.value.copy(from);
      u.uAlong.value.copy(along);
      u.uLength.value = length;
      u.uSpread.value = spread;
    },
  };
}
