import { BoxGeometry, BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, Mesh, ShaderMaterial, TubeGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { bargeAt, barges } from './barges';
import { instanced } from './lights';
import { DYNAMIC, TOOLS } from './matter';
import { veil } from './veils';
import type { World, WorldInfo } from './world';

/** What a boat's parts give off by the matter they name: door light, red lamps; and how dark the rest is. */
const COLOR: Record<string, { albedo: number[]; glow: number[] }> = {
  dark: { albedo: [0.026, 0.021, 0.018], glow: [0, 0, 0] },
  rust: { albedo: [0.09, 0.04, 0.022], glow: [0, 0, 0] },
  slot: { albedo: [0, 0, 0], glow: [3.2, 1.15, 0.22] },
};
const RED = [18, 0.6, 0.5];

const VERT = /* glsl */ `
uniform float uReflect;
uniform float uTime;
uniform float uSunk;
attribute vec3 aAlbedo;
attribute vec3 aGlow;
attribute vec4 iBoat;      // x, how far along, which way it lies, size
attribute vec2 iFloat;     // how high it floats, and a number of its own
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec3 vAlbedo;
varying vec3 vGlow;
varying vec3 vOwn;
void main() {
  float yaw = iBoat.z, s = iBoat.w, z = iBoat.y;
  float c = cos(yaw), d = sin(yaw);
  float rock = sin(uTime * 0.8 + iFloat.y) * 0.018;
  vec3 l = vec3(position.x, position.y + position.z * rock, position.z - position.y * rock) * s;
  vec4 w = modelMatrix * vec4(iBoat.x + l.x * c + l.z * d, l.y + iFloat.x - uSunk, z - l.x * d + l.z * c, 1.0);
  vN = vec3(normal.x * c + normal.z * d, normal.y, -normal.x * d + normal.z * c);
  vAlbedo = aAlbedo;
  vGlow = aGlow;
  vOwn = position;
  vUv = vec2(0.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/** Bare iron with its own lamps, for what moves: a colour and a glow at each corner. */
export const BARE_FRAG = /* glsl */ `
${AIR}
${PATH}
${TOOLS}
${DYNAMIC}
varying vec3 vAlbedo;
varying vec3 vGlow;
varying vec3 vOwn;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  vec3 n = normalize(vN);
  vec3 v = -eyeTo();
  if (dot(n, v) < 0.0) n = -n;
  float patchy = rng(n3(vOwn * 0.9) * 0.6 + m3(vOwn * 3.1) * 0.4, 0.45, 0.58);
  float lap = smoothstep(0.03, 0.09, abs(fract(vOwn.x * 0.45) - 0.5));
  vec3 alb = mix(vAlbedo, vec3(0.13, 0.05, 0.022), patchy * 0.45) * mix(0.35, 1.0, lap);
  vec3 r = reflect(-v, n);
  float F = 0.05 + 0.65 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 col = alb * lightOn(vP, n) * 0.9 + F * panoAt(vec3(r.x, abs(r.y), r.z), 5.0) * step(0.0, r.y) * 0.6 + vGlow;
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;

/** One plain shape out of the design's boat: its hull, its boxes and its lamps, each corner with its own colour. */
function boatShape(world: World): BufferGeometry {
  const names = world.info.matter;
  const parts: BufferGeometry[] = [];
  const paint = (g: BufferGeometry, albedo: number[], glow: number[]) => {
    const n = g.getAttribute('position').count;
    g.setAttribute('aAlbedo', new Float32BufferAttribute(Array.from({ length: n }, () => albedo).flat(), 3));
    g.setAttribute('aGlow', new Float32BufferAttribute(Array.from({ length: n }, () => glow).flat(), 3));
    g.deleteAttribute('uv');
    parts.push(g);
  };
  for (const b of world.boxes) {
    if (b.group !== 'kit:boat') continue;
    const at = b.geometry.getAttribute('iAt'), size = b.geometry.getAttribute('iSize'), kind = b.geometry.getAttribute('iKind');
    for (let i = 0; i < b.count; i++) {
      const [w, d, h] = [size.getX(i) * 0.02, size.getY(i) * 0.02, size.getZ(i) * 0.02];
      const c = COLOR[names[kind.getZ(i)]!] ?? COLOR.dark!;
      paint(new BoxGeometry(w, h, d).rotateY((size.getW(i) * Math.PI) / 32767).translate(at.getX(i), at.getY(i) + h / 2, at.getZ(i)), c.albedo, c.glow);
    }
  }
  for (const m of world.meshes) {
    if (m.group !== 'kit:boat') continue;
    const from = m.geometry.getAttribute('aPos'), normal = m.geometry.getAttribute('aNormal');
    const pos = new Float32Array(m.verts * 3), nrm = new Float32Array(m.verts * 3);
    for (let i = 0; i < m.verts; i++) for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = m.place.min[k]! + from.getComponent(i, k) * m.place.step[k]!;
      nrm[i * 3 + k] = normal.getComponent(i, k);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nrm, 3));
    g.setIndex(m.geometry.index);
    paint(g, COLOR.dark!.albedo, COLOR.dark!.glow);
  }
  for (const l of world.lamps) {
    if (l.group !== 'kit:boat') continue;
    for (let i = 0; i < l.rows.length; i += 8) {
      const [x, y, z, w, h, d] = l.rows.subarray(i, i + 6) as unknown as [number, number, number, number, number, number];
      paint(new BoxGeometry(w, h, d).translate(x, y, z), [0, 0, 0], RED);
    }
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

/** The barges of the Cut, drawn where the rules have them. */
export function boats(shared: Shared, own: Shared, world: World): { mesh: Mesh; update(time: number): void } {
  const fleet = barges(world.info.boats);
  const g = instanced(boatShape(world), fleet.length);
  const at = new InstancedBufferAttribute(new Float32Array(fleet.length * 4), 4).setUsage(DynamicDrawUsage);
  const float = new InstancedBufferAttribute(new Float32Array(fleet.length * 2), 2).setUsage(DynamicDrawUsage);
  g.setAttribute('iBoat', at);
  g.setAttribute('iFloat', float);
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, ...own }, vertexShader: VERT, fragmentShader: BARE_FRAG, side: DoubleSide }));
  mesh.frustumCulled = false;
  return {
    mesh,
    update(time) {
      fleet.forEach((b, i) => {
        const now = bargeAt(b, time);
        at.setXYZW(i, b.x, now.z, now.yaw, (now.grown * b.length) / 26);
        float.setXY(i, now.y, b.z);
      });
      at.needsUpdate = float.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- the eight spouts
const JET_VERT = /* glsl */ `
uniform float uReflect;
uniform float uPumps;
attribute vec3 iFoot;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(position + iFoot, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = normal;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const JET_FRAG = /* glsl */ `
${AIR}
${PATH}
${TOOLS}
${DYNAMIC}
uniform float uPumps;
void main() {
  float t = vUv.x;
  float reach = rng(uPumps * 1.25 - t, 0.0, 0.12);
  float edge = rng(abs(dot(normalize(vN), eyeTo())), 0.05, 0.7);
  vec3 q = vec3(vP.x * 0.05, vP.y * 0.05 + t * 3.0, t * 14.0 - uTime * 1.1);
  float n = n3(q) * 0.6 + m3(q * vec3(3.0, 3.0, 1.6)) * 0.4;
  float a = rng(n, 0.30, 0.50) * edge * 0.98 * reach * (1.0 - 0.45 * t);
  if (a < 0.004) discard;
  vec3 col = vec3(0.75, 0.85, 1.0) * mix(0.48, 0.80, rng(n, 0.44, 0.66)) + 0.4 * uAmb;
  gl_FragColor = vec4(airPath(col, vP) * a, a);
}
`;

/** Once the pumps have power: eight columns of water over the machine's back and into the sea. */
export function spouts(shared: Shared, own: Shared, info: WorldInfo): Mesh {
  const line = Array.from({ length: 26 }, (_, i) => i / 25).map((t) => new Vector3(30 * t, 10 + 4 * 190 * t * (1 - t) - 125 * t * t, -(40 + 620 * t)));
  const curve = new CatmullRomCurve3(line);
  const tube = new TubeGeometry(curve, 40, 1, 12);
  const p = tube.getAttribute('position'), uv = tube.getAttribute('uv');
  const c = new Vector3(), v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = uv.getX(i);
    curve.getPointAt(t, c);
    v.fromBufferAttribute(p, i).sub(c).multiplyScalar(7 + 26 * t).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  const g = instanced(tube, info.spouts.length);
  g.setAttribute('iFoot', new InstancedBufferAttribute(new Float32Array(info.spouts.flatMap((h, i) => [-420 + 120 * i, h, 0])), 3));
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, ...own }, vertexShader: JET_VERT, fragmentShader: JET_FRAG, ...veil }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  return mesh;
}
