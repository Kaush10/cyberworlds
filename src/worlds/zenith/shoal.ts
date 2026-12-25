import { DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { HAZE } from './air';
import { STRENGTH } from './hours';
import { Copies, type Kit } from './kit';
import { SHEER } from './wires';

/** Nearer than this a craft is the design's own shape, past it a streak of its size and light. */
const SHAPE = 170;
const ROOM = 48;

const VERT = /* glsl */ `
uniform float uReflect;
uniform float uPxPerRad;
attribute vec3 iAt;
attribute vec4 iRun;       // the way it flies, and its dice
varying vec3 vP;
varying vec3 vMirror;
varying vec2 vUv;
varying float vCover;
void main() {
  vec3 to = iAt - cameraPosition;
  float dist = length(to), thin = 0.85, w = max(thin, 0.7 * dist / uPxPerRad), l = max(5.6, w);
  vCover = thin / w * smoothstep(${(SHAPE * 0.96).toFixed(1)}, ${SHAPE.toFixed(1)}, dist);
  vec3 side = normalize(cross(iRun.xyz, to));
  vec3 p = iAt + iRun.xyz * position.x * 2.0 * l + side * position.y * 2.0 * w;
  vUv = position.xy * 2.0;
  vMirror = p; vP = p;
  if (uReflect > 0.5) vP.y = -vP.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const FRAG = /* glsl */ `
${AIR}
${HAZE}
uniform float uReflect;
varying vec3 vP;
varying vec3 vMirror;
varying vec2 vUv;
varying float vCover;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  float a = (1.0 - smoothstep(0.55, 1.0, length(vUv))) * min(vCover * 1.6, 1.0);
  if (a < 0.02) discard;
  vec3 d = (uReflect > 0.5 ? vMirror : vP) - cameraPosition;
  float t = length(d);
  vec3 c = vec3(0.8) * 0.6 * mix(uGround, uAmb, 0.6) + vec3(1.0, 0.78, 0.5) * ${(4.5 * STRENGTH).toFixed(3)} * exp(-3.0 * dot(vUv, vUv));
  gl_FragColor = vec4(hazeOver(c, d / t, t) * a, a);
}
`;

interface Craft {
  lane: number;
  from: number;
  pace: number;
  aside: number;
  over: number;
  loose: Vector3;
}

/** Craft on their ways from town to town, in shoals. They open round the Voyager and close behind it, as fish do. */
export class Shoals {
  readonly group = new Group();
  private readonly lanes: { p: [Vector3, Vector3, Vector3, Vector3]; length: number }[] = [];
  private readonly all: Craft[] = [];
  private readonly at: InstancedBufferAttribute;
  private readonly run: InstancedBufferAttribute;
  private readonly shapes: Copies;
  private readonly p = new Vector3();
  private readonly d = new Vector3();
  private readonly side = new Vector3();
  private readonly up = new Vector3();
  private readonly m = new Matrix4();

  constructor(shared: Shared, kit: Kit, mouths: readonly Vector3[], share: number) {
    let seed = 8;
    const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const between = (a: number, b: number) => a + (b - a) * dice();
    for (let q = 0; q < 46; q++) {
      const i = Math.floor(dice() * mouths.length), j = Math.floor(dice() * mouths.length);
      const a = mouths[i]!.clone(), b = mouths[j]!.clone();
      a.y -= between(100, 700);
      b.y -= between(100, 700);
      const l = a.distanceTo(b);
      if (l < 500 || l > 2900) continue;
      const bow = new Vector3().subVectors(b, a).cross(new Vector3(0, 1, 0)).setLength(between(-0.45, 0.45) * l || 1);
      const p1 = a.clone().lerp(b, 0.3).add(bow), p2 = a.clone().lerp(b, 0.7).addScaledVector(bow, 0.8);
      p1.y += between(-220, 120);
      p2.y += between(-220, 120);
      const lane = this.lanes.push({ p: [a, p1, p2, b], length: l * 1.1 }) - 1, wide = 2 + Math.floor(dice() * 4), pace = between(26, 40);
      // They keep in shoals: thick here, nobody there.
      const knots = Array.from({ length: 2 + Math.floor(dice() * 3) }, () => dice());
      for (let c = 0; c < ((l / 26) * wide) * share; c++) {
        const loose = new Vector3(between(-5, 5), between(-4, 4), between(-5, 5));
        const from = dice() < 0.7 ? knots[Math.floor(dice() * knots.length)]! + (dice() + dice() - 1) * 0.13 : dice();
        this.all.push({ lane, from: (from + 1) % 1, pace: (pace * between(0.97, 1.03)) / this.lanes[lane]!.length, aside: Math.floor(dice() * wide) * 17, over: Math.floor(dice() * 2) * 14, loose });
      }
    }
    const quad = new PlaneGeometry(1, 1), g = new InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    this.at = new InstancedBufferAttribute(new Float32Array(this.all.length * 3), 3).setUsage(DynamicDrawUsage);
    this.run = new InstancedBufferAttribute(new Float32Array(this.all.length * 4), 4).setUsage(DynamicDrawUsage);
    g.setAttribute('iAt', this.at);
    g.setAttribute('iRun', this.run);
    g.instanceCount = this.all.length;
    const mesh = new Mesh(g, new ShaderMaterial({ uniforms: shared, vertexShader: VERT, fragmentShader: FRAG, ...SHEER }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 22;
    this.shapes = new Copies(kit, 'craft', ROOM);
    this.group.add(mesh, this.shapes.group);
  }

  update(eye: Vector3, time: number, voyager: { x: number; y: number; z: number }) {
    this.group.visible = eye.length() < 24000;
    if (!this.group.visible) return;
    this.shapes.begin();
    const { p, d, side, up, m, all, lanes, at, run } = this;
    const shape2 = SHAPE * SHAPE;
    const vx = voyager.x, vy = voyager.y, vz = voyager.z;
    const ex = eye.x, ey = eye.y, ez = eye.z;
    for (let i = 0; i < all.length; i++) {
      const c = all[i]!;
      const pts = lanes[c.lane]!.p;
      const a = pts[0], b = pts[1], e = pts[2], f = pts[3];
      const t = (((c.from + time * c.pace) % 1) + 1) % 1, u = 1 - t;
      const w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
      let px = a.x * w0 + b.x * w1 + e.x * w2 + f.x * w3;
      let py = a.y * w0 + b.y * w1 + e.y * w2 + f.y * w3;
      let pz = a.z * w0 + b.z * w1 + e.z * w2 + f.z * w3;
      const k0 = u * u, k1 = 2 * u * t, k2 = t * t;
      let dx = (b.x - a.x) * k0 + (e.x - b.x) * k1 + (f.x - e.x) * k2;
      let dy = (b.y - a.y) * k0 + (e.y - b.y) * k1 + (f.y - e.y) * k2;
      let dz = (b.z - a.z) * k0 + (e.z - b.z) * k1 + (f.z - e.z) * k2;
      const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      dx /= dl; dy /= dl; dz /= dl;
      const sl = Math.sqrt(dz * dz + dx * dx) || 1;
      const sx = -dz / sl, sz = dx / sl;
      const breath = Math.sin(time * 0.5 + c.from * 90);
      const offS = c.aside + c.loose.x + breath * 2;
      px += sx * offS + dx * c.loose.z;
      py += c.over + c.loose.y + Math.sin(time * 0.37 + c.from * 60) * 1.6 + dy * c.loose.z;
      pz += sz * offS + dz * c.loose.z;
      const x = px - vx, y = py - vy, z = pz - vz, near = x * x + y * y + z * z;
      if (near < 14400) {
        const r = Math.max(Math.sqrt(near), 0.5), push = (34 * Math.exp(-near / 1700)) / r;
        px += x * push;
        py += y * push;
        pz += z * push;
      }
      at.setXYZ(i, px, py, pz);
      run.setXYZW(i, dx, dy, dz, c.from);
      const ox = px - ex, oy = py - ey, oz = pz - ez;
      if (ox * ox + oy * oy + oz * oz < shape2) {
        p.set(px, py, pz);
        d.set(dx, dy, dz);
        side.set(sx, 0, sz);
        up.crossVectors(side, d);
        this.shapes.add(m.makeBasis(d, up, side).setPosition(p), c.from);
      }
    }
    at.needsUpdate = run.needsUpdate = true;
    this.shapes.end();
  }
}
