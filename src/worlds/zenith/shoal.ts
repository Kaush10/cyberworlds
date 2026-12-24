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
    const p = new Vector3(), d = new Vector3(), side = new Vector3(), up = new Vector3(), m = new Matrix4();
    this.all.forEach((c, i) => {
      const { p: [a, b, e, f] } = this.lanes[c.lane]!;
      const t = (((c.from + time * c.pace) % 1) + 1) % 1, u = 1 - t;
      const [w0, w1, w2, w3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      p.set(a.x * w0 + b.x * w1 + e.x * w2 + f.x * w3, a.y * w0 + b.y * w1 + e.y * w2 + f.y * w3, a.z * w0 + b.z * w1 + e.z * w2 + f.z * w3);
      const [k0, k1, k2] = [u * u, 2 * u * t, t * t];
      d.set((b.x - a.x) * k0 + (e.x - b.x) * k1 + (f.x - e.x) * k2, (b.y - a.y) * k0 + (e.y - b.y) * k1 + (f.y - e.y) * k2, (b.z - a.z) * k0 + (e.z - b.z) * k1 + (f.z - e.z) * k2).normalize();
      side.set(-d.z, 0, d.x).normalize();
      const breath = Math.sin(time * 0.5 + c.from * 90);
      p.addScaledVector(side, c.aside + c.loose.x + breath * 2);
      p.y += c.over + c.loose.y + Math.sin(time * 0.37 + c.from * 60) * 1.6;
      p.addScaledVector(d, c.loose.z);
      const x = p.x - voyager.x, y = p.y - voyager.y, z = p.z - voyager.z, near = x * x + y * y + z * z;
      if (near < 14400) {
        const r = Math.max(Math.sqrt(near), 0.5), push = (34 * Math.exp(-near / 1700)) / r;
        p.x += x * push;
        p.y += y * push;
        p.z += z * push;
      }
      this.at.setXYZ(i, p.x, p.y, p.z);
      this.run.setXYZW(i, d.x, d.y, d.z, c.from);
      if (p.distanceToSquared(eye) < SHAPE * SHAPE) {
        up.crossVectors(side, d);
        this.shapes.add(m.makeBasis(d, up, side).setPosition(p), c.from);
      }
    });
    this.at.needsUpdate = this.run.needsUpdate = true;
    this.shapes.end();
  }
}
