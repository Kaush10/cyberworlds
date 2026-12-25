import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { HAZE } from './air';
import { TOOLS } from './matter';

/** Premultiplied, and it keeps its depth: the cloud must know how far off even half a pixel of wire is. Drawn after all that is solid. */
export const SHEER = { transparent: true, depthWrite: true, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;

/** What a wire is made of. */
export type Strand = 'steel' | 'rope' | 'bone' | 'water' | 'signal' | 'walk';
const STRAND: Record<Strand, number> = { steel: 0, rope: 1, bone: 2, water: 3, signal: 4, walk: 5 };

export interface Wire {
  strand: Strand;
  /** World places and thickness (half the width), four numbers a point. */
  points: Float32Array;
  /** How far it swings in the wind at its middle, metres. */
  swing: number;
}

const VERT = /* glsl */ `
uniform float uReflect;
uniform float uPxPerRad;
uniform float uTime;
uniform float uJolt;
attribute vec4 aSide;      // the way it runs, and which edge
attribute vec4 aKind;      // half its width, metres along, matter, how far it swings here
varying vec3 vP;
varying vec3 vMirror;
varying float vAcross;
varying float vAlong;
varying float vCover;
varying vec3 vRun;
flat varying int vKind;
void main() {
  vec3 p = (modelMatrix * vec4(position, 1.0)).xyz, run = normalize(mat3(modelMatrix) * aSide.xyz);
  float w0 = sin(uTime * 0.63 + p.x * 0.0021 + p.z * 0.0013) + 0.4 * sin(uTime * 1.31 + p.z * 0.004);
  p += vec3(0.8, 0.25, -0.5) * w0 * aKind.w * (1.0 + uJolt);
  vec3 to = p - cameraPosition;
  // The light climbs the middle steel, a little out from it toward the eye: in the same place the two would tear.
  if (aKind.z == 4.0) { p += normalize(cross(run, cross(run, to))) * 3.0; to = p - cameraPosition; }
  float dist = length(to);
  // Never under a pixel and a quarter: thinner than that it stays as wide and dims.
  float own = aKind.x;
  // A walk is a flat band: seen from the side it is a quarter as thick.
  if (aKind.z > 4.5) { float flat_ = to.y / dist; own *= sqrt(mix(0.07, 1.0, flat_ * flat_)); }
  float w = max(own, 0.62 * dist / uPxPerRad);
  vCover = min(own / w, 1.0);
  p += normalize(cross(run, to)) * aSide.w * w;
  vAcross = aSide.w; vAlong = aKind.y; vRun = run; vKind = int(aKind.z + 0.5);
  vMirror = p; vP = p;
  if (uReflect > 0.5) vP.y = -vP.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAG = /* glsl */ `
${AIR}
${HAZE}
${TOOLS}
uniform float uReflect;
uniform float uSignal;     // how far up the thread the line of light has climbed, metres over the marsh
uniform float uDusk;
varying vec3 vP;
varying vec3 vMirror;
varying float vAcross;
varying float vAlong;
varying float vCover;
varying vec3 vRun;
flat varying int vKind;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  vec3 d = (uReflect > 0.5 ? vMirror : vP) - cameraPosition;
  float t = length(d);
  d /= t;
  vec3 side = normalize(cross(vRun, d));
  vec3 n = normalize(side * vAcross - d * sqrt(max(1.0 - vAcross * vAcross, 0.0)));
  float a = vCover;
  vec3 e = mix(uGround, uAmb, n.y * 0.5 + 0.5);
  vec3 c;
  if (vKind == 0) {
    vec3 r = reflect(d, n);
    c = vec3(0.55, 0.55, 0.57) * (0.55 * e + 0.6 * panoAt(vec3(r.x, abs(r.y), r.z), 5.0)) + uSunCol * (0.12 * max(dot(n, uSunDir), 0.0) + 0.5 * pow(max(dot(r, uSunDir), 0.0), 8.0));
  } else if (vKind == 1 || vKind == 2 || vKind == 5) c = vec3(0.70, 0.66, 0.58) * (0.85 * e + uSunCol * 0.2 * max(dot(n, uSunDir), 0.0));
  else if (vKind == 3) {
    float f = soft(vec3(vAcross * 1.7 + vAlong * 0.01, vP.y * 0.05 + uTime * 0.9, vP.x * 0.02)) * 0.6 + soft(vec3(vAcross * 5.0, vP.y * 0.14 + uTime * 1.7, vP.z * 0.05)) * 0.4;
    a *= ramp(f, 0.40, 0.62) * 0.6 * (1.0 - vAcross * vAcross) * (1.0 - smoothstep(120.0, 300.0, vAlong) * 0.9);
    c = vec3(0.92, 0.95, 1.0) * 0.8 * e;
  } else {
    if (vP.y > uSignal) discard;
    float core = 1.0 - vAcross * vAcross;
    c = mix(vec3(1.0, 0.52, 0.24), vec3(1.0, 0.86, 0.66) * 3.0, core);
  }
  if (a < 0.01) discard;
  gl_FragColor = vec4(hazeOver(c, d, t) * a, a);
}
`;

/** All the wires of the world in one drawing: thread, stays, ropes, kerbs, falling water. */
export function wires(shared: Shared, all: readonly Wire[]): Mesh {
  const n = all.reduce((s, w) => s + w.points.length / 4, 0);
  const pos = new Float32Array(n * 6), side = new Float32Array(n * 8), kind = new Float32Array(n * 8);
  const index: number[] = [];
  let v = 0;
  const run = new Vector3();
  for (const w of all) {
    const p = w.points, m = p.length / 4;
    let s = 0;
    for (let i = 0; i < m; i++) {
      const a = Math.max(i - 1, 0) * 4, b = Math.min(i + 1, m - 1) * 4, o = i * 4;
      run.set(p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!).normalize();
      if (i) s += Math.hypot(p[o]! - p[o - 4]!, p[o + 1]! - p[o - 3]!, p[o + 2]! - p[o - 2]!);
      const slack = Math.sin((Math.PI * i) / (m - 1)) * w.swing;
      for (const e of [-1, 1]) {
        pos.set([p[o]!, p[o + 1]!, p[o + 2]!], v * 3);
        side.set([run.x, run.y, run.z, e], v * 4);
        kind.set([p[o + 3]!, s, STRAND[w.strand], slack], v * 4);
        v++;
      }
      if (i) index.push(v - 4, v - 3, v - 2, v - 3, v - 1, v - 2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aSide', new BufferAttribute(side, 4));
  g.setAttribute('aKind', new BufferAttribute(kind, 4));
  g.setIndex(index);
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: shared, vertexShader: VERT, fragmentShader: FRAG, ...SHEER }));
  mesh.name = 'wires';
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  return mesh;
}

const DOT_VERT = /* glsl */ `
uniform float uReflect;
uniform float uPxPerRad;
attribute vec4 iAt;        // world place, radius
attribute vec4 iColor;     // light, and how much of it is lit: a lamp that is out is not there
varying vec3 vP;
varying vec3 vMirror;
varying vec2 vUv;
varying vec4 vLit;
void main() {
  vec3 p = iAt.xyz, to = p - cameraPosition;
  float dist = length(to), w = max(iAt.w, 0.75 * dist / uPxPerRad);
  vec3 r = normalize(cross(to, vec3(0.0, 1.0, 0.0))), u = normalize(cross(r, to));
  float k = iAt.w / w;
  // A far lamp keeps the light it gives, up to what a point can still carry on the eye.
  vLit = vec4(iColor.rgb * max(k * k, 0.02), iColor.a);
  p += (r * position.x + u * position.y) * 2.0 * w * 1.4;
  vUv = position.xy * 2.0 * 1.4;
  vMirror = p; vP = p;
  if (uReflect > 0.5) vP.y = -vP.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const DOT_FRAG = /* glsl */ `
${AIR}
${HAZE}
uniform float uReflect;
varying vec3 vP;
varying vec3 vMirror;
varying vec2 vUv;
varying vec4 vLit;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  float a = (1.0 - smoothstep(0.7, 1.4, length(vUv))) * vLit.a;
  if (a < 0.02) discard;
  vec3 d = (uReflect > 0.5 ? vMirror : vP) - cameraPosition;
  float t = length(d);
  gl_FragColor = vec4(hazeOver(vLit.rgb, d / t, t) * a, a);
}
`;

export interface Lamp {
  at: Vector3;
  radius: number;
  color: readonly [number, number, number];
}

/** How bright each of some lamps is now, against what it was made with. */
export function shine(mesh: Mesh, all: readonly Lamp[], levels: ArrayLike<number>): void {
  const light = mesh.geometry.getAttribute('iColor');
  all.forEach(({ color: [r, g, b] }, i) => light.setXYZW(i, r * levels[i]!, g * levels[i]!, b * levels[i]!, Math.min(levels[i]!, 1)));
  light.needsUpdate = true;
}

/** Small lamps, each a round light that never falls under a pixel and a half. */
export function lamps(shared: Shared, all: readonly Lamp[]): Mesh {
  const quad = new PlaneGeometry(1, 1);
  const g = new InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  g.setAttribute('iAt', new InstancedBufferAttribute(new Float32Array(all.flatMap((l) => [l.at.x, l.at.y, l.at.z, l.radius])), 4));
  g.setAttribute('iColor', new InstancedBufferAttribute(new Float32Array(all.flatMap((l) => [...l.color, 1])), 4));
  g.instanceCount = all.length;
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: shared, vertexShader: DOT_VERT, fragmentShader: DOT_FRAG, ...SHEER }));
  mesh.name = 'dots';
  mesh.frustumCulled = false;
  mesh.renderOrder = 21;
  return mesh;
}
