import {
  ACESFilmicToneMapping, AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry,
  DirectionalLight, DoubleSide, ExtrudeGeometry, FogExp2, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  Path, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, Scene, Shape, SphereGeometry, SpotLight, SRGBColorSpace, TorusGeometry,
  TubeGeometry, Vector3, WebGLRenderer, type Material,
} from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { FloatingStick, slew } from '../../src/input/shape';
import type { Glance } from '../../src/sim/follow';
import { PARTS, placed, type ShellPose } from '../../src/sim/shell';
import { handsAtRest, type Hands, type VoyagerEvent } from '../../src/sim/voyager';
import { Autopilot, FILM_START } from './autopilot';
import { CHANNEL, HATCH, SHAFT, WALL, type Box, type Course } from './course';
import { KEY_STEER } from './flyers';
import { FeelRun, type Body } from './run';

const params = new URLSearchParams(location.search);
const film = params.has('film');
const run = new FeelRun(Number(params.get('feel') ?? 1));

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: film });
renderer.setPixelRatio(film ? 1 : Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new Scene();
const HAZE = new Color(0x8d969c);
scene.background = HAZE;
scene.fog = new FogExp2(HAZE, 0.0011);
const camera = new PerspectiveCamera(54, innerWidth / innerHeight, 0.3, 6000);

scene.add(new HemisphereLight(0xb9c4cc, 0x2a2e31, 1.25));
const sun = new DirectionalLight(0xffe6c8, 3.2);
const SUN_DIR = new Vector3(-0.55, 0.42, 0.72).normalize();
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 1, far: 1600 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);

// ---------- the course ----------

const stone = new MeshStandardMaterial({ color: 0x8b9196, roughness: 0.92, metalness: 0 });
const darkStone = new MeshStandardMaterial({ color: 0x5d6267, roughness: 0.95 });
const box = new BoxGeometry(1, 1, 1);

function addBox(b: Box, mat: Material = stone): Mesh {
  const m = new Mesh(box, mat);
  m.scale.set(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
  m.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
}

/** A slab of wall `thick` deep along the segment a→b on the plan, from y0 to y1, pushed `off` metres to its left. */
function slab(a: { x: number; z: number }, b: { x: number; z: number }, off: number, thick: number, y0: number, y1: number, trim = 0): void {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l = Math.hypot(dx, dz);
  const nx = -dz / l;
  const nz = dx / l;
  const len = l - trim;
  const m = new Mesh(box, stone);
  m.scale.set(thick, y1 - y0, len);
  m.position.set(a.x + (dx / l) * (len / 2) + nx * off, (y0 + y1) / 2, a.z + (dz / l) * (len / 2) + nz * off);
  m.rotation.y = Math.atan2(dx, dz);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
}

/** A plan shape extruded upward from y0 by `height`. Plan points are (x, z). */
function extrudeUp(shape: Shape, y0: number, height: number): Mesh {
  const g = new ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 48 });
  g.rotateX(-Math.PI / 2);
  const m = new Mesh(g, stone);
  m.position.y = y0;
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
}
const rect = (x0: number, z0: number, x1: number, z1: number) => {
  const s = new Shape();
  s.moveTo(x0, -z0);
  s.lineTo(x1, -z0);
  s.lineTo(x1, -z1);
  s.lineTo(x0, -z1);
  s.lineTo(x0, -z0);
  return s;
};
const circle = (x: number, z: number, r: number) => {
  const p = new Path();
  p.absarc(x, -z, r, 0, Math.PI * 2, true);
  return p;
};

function buildCourse(c: Course): { slits: Mesh[]; beam: Mesh<CylinderGeometry, MeshBasicMaterial> } {
  const { top, south, north, gap, foot } = WALL;
  addBox(c.west);
  // The east block: solid above the channel, hollowed by the shaft; below, only the faces and the channel's walls.
  const upper = rect(gap, north, 1600, south);
  upper.holes.push(circle(SHAFT.x, SHAFT.z, SHAFT.r));
  extrudeUp(upper, CHANNEL.top, top - CHANNEL.top);
  const portal = { z0: -40 - CHANNEL.width / 2, z1: -40 + CHANNEL.width / 2 };
  addBox({ x0: gap, x1: gap + 8, y0: foot, y1: CHANNEL.top, z0: north, z1: portal.z0 });
  addBox({ x0: gap, x1: gap + 8, y0: foot, y1: CHANNEL.top, z0: portal.z1, z1: south });
  addBox({ x0: gap, x1: 1600, y0: foot, y1: CHANNEL.top, z0: south - 8, z1: south });
  addBox({ x0: gap, x1: 1600, y0: foot, y1: CHANNEL.top, z0: north, z1: north + 8 });
  const P = CHANNEL.points;
  for (let k = 0; k < P.length - 1; k++)
    for (const side of [-1, 1]) slab(P[k]!, P[k + 1]!, side * (CHANNEL.width / 2 + 4), 8, foot, CHANNEL.top, k === P.length - 2 ? SHAFT.r * 0.75 : 0);
  // Round the bends, so the outer corners close.
  const post = new CylinderGeometry(CHANNEL.width / 2 + 8, CHANNEL.width / 2 + 8, CHANNEL.top - foot, 32, 1, true);
  for (const p of P.slice(1, -1)) {
    const m = new Mesh(post, new MeshStandardMaterial({ color: 0x8b9196, roughness: 0.92, side: BackSide }));
    m.position.set(p.x, (CHANNEL.top + foot) / 2, p.z);
    m.receiveShadow = true;
    scene.add(m);
  }
  // The shaft: a drum open toward the channel at its foot, closed above.
  const into = Math.atan2(P[P.length - 2]!.x - SHAFT.x, P[P.length - 2]!.z - SHAFT.z);
  const open = 1.7;
  const drumMat = new MeshStandardMaterial({ color: 0x8b9196, roughness: 0.9, side: BackSide });
  const low = new Mesh(new CylinderGeometry(SHAFT.r, SHAFT.r, CHANNEL.top - foot, 64, 1, true, into + open / 2, Math.PI * 2 - open), drumMat);
  low.position.set(SHAFT.x, (CHANNEL.top + foot) / 2, SHAFT.z);
  scene.add(low);
  const towerShape = rect(SHAFT.x - SHAFT.tower, SHAFT.z - SHAFT.tower, SHAFT.x + SHAFT.tower, SHAFT.z + SHAFT.tower);
  towerShape.holes.push(circle(SHAFT.x, SHAFT.z, SHAFT.r));
  extrudeUp(towerShape, top - 2, SHAFT.top - top + 2);
  for (const b of c.boxes) addBox(b, b.y1 - b.y0 < 40 ? darkStone : stone);
  const pillar = new CylinderGeometry(1, 1, 1, 24);
  for (const p of c.pillars) {
    const m = new Mesh(pillar, stone);
    m.scale.set(p.r, p.y1 - p.y0, p.r);
    m.position.set(p.x, (p.y0 + p.y1) / 2, p.z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }

  // Hatches, 4 m: the measure, near at hand and as specks far up the faces.
  const hatch = new InstancedMesh(new BoxGeometry(HATCH, HATCH, 0.5), new MeshStandardMaterial({ color: 0x2c2d2e, roughness: 0.7, metalness: 0.3 }), c.hatches.length);
  const o = new Object3D();
  c.hatches.forEach((h, i) => {
    o.position.set(h.x + h.nx * 0.1, h.y + HATCH / 2, h.z + h.nz * 0.1);
    o.rotation.set(0, Math.atan2(h.nx, h.nz), 0);
    o.updateMatrix();
    hatch.setMatrixAt(i, o.matrix);
  });
  hatch.receiveShadow = true;
  hatch.instanceColor = new InstancedBufferAttribute(new Float32Array(c.hatches.length * 3).fill(0.17), 3);
  scene.add(hatch);
  hatchMesh = hatch;

  // Slits of daylight in the channel's ceiling.
  const slitMat = new MeshBasicMaterial({ color: 0xfff1da });
  const slits = c.slits.map((s) => {
    const m = new Mesh(new BoxGeometry(CHANNEL.width - 4, 0.2, 2.5), slitMat);
    m.position.set(s.x, s.y - 0.1, s.z);
    scene.add(m);
    return m;
  });
  for (let k = 0; k < P.length - 1; k++) {
    const yaw = Math.atan2(P[k + 1]!.x - P[k]!.x, P[k + 1]!.z - P[k]!.z) + Math.PI / 2;
    slits.forEach((m) => {
      const near = Math.abs((m.position.x - P[k]!.x) * (P[k + 1]!.z - P[k]!.z) - (m.position.z - P[k]!.z) * (P[k + 1]!.x - P[k]!.x)) < 400;
      if (near) m.rotation.y = yaw;
    });
  }

  // The shaft of light, falling from its open top.
  const beam = new Mesh(
    new CylinderGeometry(SHAFT.r * 0.75, SHAFT.r * 0.92, SHAFT.top + 4, 48, 1, true),
    new MeshBasicMaterial({ color: 0xffe9c4, transparent: true, opacity: 0.12, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }),
  );
  beam.position.set(SHAFT.x, SHAFT.top / 2, SHAFT.z);
  scene.add(beam);

  // The cable, and the mooring at home with its small light.
  const cable = new Mesh(new TubeGeometry(new CatmullRomCurve3(c.cable.map((p) => new Vector3(p.x, p.y, p.z))), 400, 0.5, 6), new MeshStandardMaterial({ color: 0x3a3836, roughness: 0.6, metalness: 0.5 }));
  cable.castShadow = true;
  scene.add(cable);
  addBox({ x0: c.home.x - 1, x1: c.home.x + 1, y0: -6, y1: 4, z0: c.home.z - 1, z1: c.home.z + 1 }, darkStone);
  const lamp = new Mesh(new SphereGeometry(0.7, 16, 10), new MeshBasicMaterial({ color: 0xffd9a0 }));
  lamp.position.set(c.home.x, 4.8, c.home.z);
  scene.add(lamp);

  const water = new Reflector(new PlaneGeometry(8000, 8000), { color: 0x59636a, textureWidth: film ? 1920 : innerWidth * Math.min(devicePixelRatio, 2), textureHeight: film ? 1080 : innerHeight * Math.min(devicePixelRatio, 2) });
  water.rotation.x = -Math.PI / 2;
  scene.add(water);
  return { slits, beam };
}

let hatchMesh: InstancedMesh | null = null;
const world = buildCourse(run.course);

/** Speed of a signal through what carries it, m/s, and how far it reaches. */
const THROUGH = { air: { speed: 340, reach: 400 }, water: { speed: 1500, reach: 3000 }, structure: { speed: 5000, reach: 1e9 } };
const waves: { x: number; y: number; z: number; at: number; through: keyof typeof THROUGH }[] = [];
const ring = new Mesh(new TorusGeometry(1, 0.012, 6, 128), new MeshBasicMaterial({ color: 0xffe8c0, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
ring.rotation.x = Math.PI / 2;
scene.add(ring);
/**
 * The signal made visible: a pulse runs out through what the Voyager touches at that medium's speed, and every hatch
 * it reaches lights for a moment; through structure the whole connected wall answers at once. A carrier keeps them lit.
 */
function signals(b: Body, events: readonly VoyagerEvent[]): void {
  for (const e of events) {
    if (e.kind === 'pulse') {
      waves.push({ x: b.x, y: b.y, z: b.z, at: run.time, through: e.through });
      voyager.flash();
    }
  }
  const now = run.time;
  while (waves.length && now - waves[0]!.at > 6) waves.shift();
  const last = waves[waves.length - 1];
  if (last && last.through !== 'structure') {
    const r = (now - last.at) * THROUGH[last.through].speed * (last.through === 'water' ? 0.25 : 0.5);
    ring.scale.setScalar(Math.max(r, 0.01));
    ring.position.set(last.x, last.through === 'water' ? 0.05 : last.y, last.z);
    ring.rotation.x = last.through === 'water' ? Math.PI / 2 : 0;
    (ring.material as MeshBasicMaterial).opacity = Math.max(0, 0.9 - (now - last.at) * 0.5);
  } else (ring.material as MeshBasicMaterial).opacity = 0;
  if (!hatchMesh) return;
  const colors = hatchMesh.instanceColor!;
  run.course.hatches.forEach((h, i) => {
    let lit = 0;
    for (const w of waves) {
      const d = Math.hypot(h.x - w.x, h.y - w.y, h.z - w.z);
      const t = THROUGH[w.through];
      if (d > t.reach || (w.through === 'water' && h.y > 12)) continue;
      const since = now - w.at - d / t.speed;
      if (since > 0) lit = Math.max(lit, Math.exp(-since * 1.2) * (1 - since / 3));
    }
    if (b.carrier && b.touching === 'structure') lit = Math.max(lit, 0.55);
    const v = 0.17 + lit * 2.2;
    colors.setXYZ(i, v, v * 0.85, v * 0.6);
  });
  colors.needsUpdate = true;
}

// ---------- the Voyager ----------

/** Simple stand-ins for the five parts, placed and sized by the form blend and moved by their offsets. */
function buildVoyager(): { group: Group; apply(b: Body, s: ShellPose): void; flash(): void } {
  const group = new Group();
  const body = new Group();
  group.add(body);
  const shellMat = new MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.32, metalness: 0.1, side: DoubleSide });
  const keelMat = new MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.28, metalness: 0.2 });
  const coreMat = new MeshStandardMaterial({ color: 0xe8ebef, roughness: 0.25, metalness: 0.05, emissive: 0x1a1c1f });
  const core = new Mesh(new SphereGeometry(0.6, 40, 28), coreMat);
  core.castShadow = true;
  // The slit: a short upright stroke of light on the core, and the beam it throws where it looks.
  const slitMat = new MeshBasicMaterial({ color: 0xffe2b0 });
  const slit = new Mesh(new CapsuleGeometry(0.035, 0.14, 6, 12), slitMat);
  core.add(slit);
  const beam = new SpotLight(0xffe6c0, 0, 160, 0.32, 0.6, 1.4);
  const aim = new Object3D();
  core.add(beam, aim);
  beam.target = aim;
  // A petal: a thin crescent blade, a third of an ellipsoid shell pointed at both ends,
  // hollow toward local +x, fitted to a unit box so the form's sizes scale it exactly.
  const petalGeo = new SphereGeometry(0.5, 48, 24, -Math.PI / 3, (2 * Math.PI) / 3);
  petalGeo.rotateX(Math.PI / 2);
  petalGeo.computeBoundingBox();
  const pb = petalGeo.boundingBox!;
  petalGeo.translate(-(pb.min.x + pb.max.x) / 2, -(pb.min.y + pb.max.y) / 2, -(pb.min.z + pb.max.z) / 2);
  petalGeo.scale(1 / (pb.max.x - pb.min.x), 1 / (pb.max.y - pb.min.y), 1 / (pb.max.z - pb.min.z));
  const keelGeo = new SphereGeometry(0.5, 32, 12);
  const parts = {
    core,
    portPetal: new Mesh(petalGeo, shellMat),
    starboardPetal: new Mesh(petalGeo, shellMat),
    upperKeel: new Mesh(keelGeo, keelMat),
    lowerKeel: new Mesh(keelGeo, keelMat),
  };
  for (const m of Object.values(parts)) {
    m.rotation.order = 'YXZ';
    m.castShadow = true;
    body.add(m);
  }
  let flash = 0;
  return {
    group,
    flash: () => (flash = 1),
    apply(b, s) {
      group.position.set(b.x, b.y, b.z);
      group.rotation.set(0, b.yaw, 0);
      body.rotation.set(b.pitch, 0, b.roll, 'YXZ');
      const fl = s.form.flight;
      for (const part of PARTS) {
        const m = parts[part];
        const { at, size } = placed(s, part);
        const o = s.offsets[part];
        m.position.set(at[0], at[1], at[2]);
        if (part === 'core') continue;
        if (part === 'portPetal' || part === 'starboardPetal') {
          // Open toward the core on the water and at rest, open to the sky as a wing.
          const base = part === 'portPetal' ? fl * (Math.PI / 2) : Math.PI - fl * (Math.PI / 2);
          m.rotation.set(o.pitch, o.yaw, base + o.roll, 'YXZ');
          m.scale.set(size[0] + (size[1] - size[0]) * fl, size[1] + (size[0] - size[1]) * fl, size[2]);
        } else {
          m.rotation.set(o.pitch, o.yaw, o.roll, 'YXZ');
          m.scale.set(size[0], size[1], size[2]);
        }
      }
      // The core's own rotation turns the slit to where it looks.
      const r = 0.6;
      const cy = Math.cos(s.slit.pitch);
      const dx = -Math.sin(s.slit.yaw) * cy;
      const dz = -Math.cos(s.slit.yaw) * cy;
      const dy = Math.sin(s.slit.pitch);
      slit.position.set(dx * r, dy * r, dz * r);
      slit.lookAt(core.localToWorld(new Vector3(dx * 2, dy * 2, dz * 2)));
      slit.rotateX(Math.PI / 2);
      slit.scale.set(0.6 + s.slit.width * 0.8, 0.5 + s.slit.width, 0.6 + s.slit.width * 0.8);
      aim.position.set(dx * 10, dy * 10, dz * 10);
      beam.position.set(dx * 0.55, dy * 0.55, dz * 0.55);
      flash = Math.max(0, flash - 0.05);
      const g = Math.min(1, s.slit.glow + flash + (b.carrier ? 0.3 : 0));
      slitMat.color.setRGB(0.25 + g, 0.2 + g * 0.7, 0.12 + g * 0.45);
      beam.intensity = g * 700 * (0.4 + s.slit.width * 0.6);
      coreMat.emissive.setScalar(0.04 + 0.08 * g);
    },
  };
}

const voyager = buildVoyager();
scene.add(voyager.group);

// ---------- water thrown, and motes in the air to feel speed by ----------

function points(n: number, color: number, size: number, opacity = 0.8): Points {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3).fill(-9999), 3));
  return new Points(g, new PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, sizeAttenuation: true }));
}

class Spray {
  readonly points = points(2400, 0xdfe6ea, 0.18, 0.75);
  private readonly pos = this.points.geometry.getAttribute('position').array as Float32Array;
  private readonly vel = new Float32Array(2400 * 3);
  private readonly life = new Float32Array(2400);
  private next = 0;
  constructor() {
    scene.add(this.points);
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, jitter: number): void {
    const i = this.next++ % 2400;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx + (Math.random() - 0.5) * jitter, vy + Math.random() * jitter, vz + (Math.random() - 0.5) * jitter], i * 3);
    this.life[i] = 0.6 + Math.random() * 0.6;
  }
  step(dt: number): void {
    for (let i = 0; i < 2400; i++) {
      if (this.life[i]! <= 0) continue;
      this.life[i]! -= dt;
      this.vel[i * 3 + 1]! -= 11 * dt;
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k]! += this.vel[i * 3 + k]! * dt;
      if (this.life[i]! <= 0 || this.pos[i * 3 + 1]! < -0.3) {
        this.life[i] = 0;
        this.pos[i * 3 + 1] = -9999;
      }
    }
    this.points.geometry.getAttribute('position').needsUpdate = true;
  }
}
const spray = new Spray();
const MOTES = 1800;
const motes = points(MOTES, 0xe9e2d4, 0.14, 0.55);
const motePos = motes.geometry.getAttribute('position').array as Float32Array;
for (let i = 0; i < MOTES * 3; i++) motePos[i] = (Math.sin(i * 91.7) * 0.5 + 0.5) * 120;
scene.add(motes);
const shaftMotes = points(900, 0xfff0d0, 0.5, 0.7);
scene.add(shaftMotes);

function splash(b: Body, events: readonly VoyagerEvent[], dt: number): void {
  const fx = -Math.sin(b.yaw);
  const fz = -Math.cos(b.yaw);
  const onWater = b.y < 2.5 && b.y > 0.3 && b.support > 0.6;
  if (onWater && b.speed > 3) {
    const n = Math.round((b.speed * 4 + b.engage * 120) * dt);
    for (let i = 0; i < n; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const back = 1.5 + Math.random() * 1.5;
      spray.emit(b.x - fx * back - fz * side * 1.2, 0.1, b.z - fz * back + fx * side * 1.2, -fz * side * (1 + b.speed * 0.05) + fx * b.speed * 0.25, 0.8 + b.speed * 0.04, fx * side * (1 + b.speed * 0.05) + fz * b.speed * 0.25, 0.8);
    }
  }
  for (const e of events) {
    const burst = e.kind === 'touch' ? 160 * e.amount : e.kind === 'plunge' ? 260 * e.amount : e.kind === 'leap' ? 70 : e.kind === 'graze' ? 50 * e.amount : 0;
    if (b.y > 3 && e.kind !== 'graze') continue;
    for (let i = 0; i < burst; i++) {
      const a = Math.random() * Math.PI * 2;
      spray.emit(b.x + Math.cos(a) * 1.6, Math.max(0.1, b.y - 0.6), b.z + Math.sin(a) * 1.6, Math.cos(a) * 3 + fx * b.speed * 0.3, 2 + Math.random() * 3, Math.sin(a) * 3 + fz * b.speed * 0.3, 1.5);
    }
  }
  spray.step(dt);
}

function animateAir(t: number): void {
  // Motes fill a box round the eye and wrap, so the air itself streams past at speed.
  const c = camera.position;
  const S = 120;
  for (let i = 0; i < MOTES; i++) {
    for (let k = 0; k < 3; k++) {
      const centre = k === 0 ? c.x : k === 1 ? c.y : c.z;
      let p = motePos[i * 3 + k]!;
      p = (((p - centre + S / 2) % S) + S) % S + centre - S / 2;
      motePos[i * 3 + k] = p;
    }
    if (motePos[i * 3 + 1]! < 0.3) motePos[i * 3 + 1]! += S * 0.5;
  }
  motes.geometry.getAttribute('position').needsUpdate = true;
  const sp = shaftMotes.geometry.getAttribute('position').array as Float32Array;
  for (let i = 0; i < 900; i++) {
    const a = i * 2.399 + t * 0.15;
    const r = SHAFT.r * 0.85 * Math.sqrt((i * 0.618) % 1);
    sp[i * 3] = SHAFT.x + Math.cos(a) * r;
    sp[i * 3 + 1] = (i * 0.29 + t * 9) % (SHAFT.top + 10);
    sp[i * 3 + 2] = SHAFT.z + Math.sin(a) * r;
  }
  shaftMotes.geometry.getAttribute('position').needsUpdate = true;
  world.beam.material.opacity = 0.1 + 0.02 * Math.sin(t * 0.7);
}

// ---------- the frame ----------

const hud = document.getElementById('hud')!;
const lookDir = new Vector3();
function render(dt: number, events: readonly VoyagerEvent[]): void {
  const { body, shell, view } = run.sample();
  voyager.apply(body, shell);
  signals(body, events);
  splash(body, events, dt);
  camera.fov = view.fov;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  camera.position.set(view.position.x, view.position.y, view.position.z);
  camera.lookAt(view.look.x, view.look.y, view.look.z);
  animateAir(run.time);
  // The sun's shadow follows the Voyager.
  sun.target.position.set(body.x, body.y, body.z);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 800);
  lookDir.set(0, 0, 0);
  renderer.render(scene, camera);
  const f = run.feel.tuning.name;
  const speed = `${Math.round(body.speed)} m/s`;
  hud.innerHTML = film
    ? `<b>${f}</b> &nbsp; ${speed} &nbsp; ${body.mode} · ${body.touching} &nbsp; <i>${shell.mood}</i>`
    : `<b>${f}</b> &nbsp; ${speed} &nbsp; ${body.mode} · ${body.touching} &nbsp; <i>${shell.mood}</i><br>1 calm · 2 lively · 3 daring<br>W go · A/D steer · Space leap; in the air fold, again to spread; on a run jump off · Shift or click: signal (tap a pulse, hold a carrier) · right-drag look · R restart`;
}

// ---------- hands ----------

const keys = new Set<string>();
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') run.choose(Number(e.code.slice(-1)) - 1);
  if (e.code === 'KeyR') run.reset();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
addEventListener('resize', () => renderer.setSize(innerWidth, innerHeight));

const glance: Glance = { yaw: 0, pitch: 0 };
const stick = new FloatingStick(70);
const touch = { leap: false, signal: false };
let mouseSignal = false;
let stickId: number | null = null;
let lookId: number | null = null;
let lookAt = { x: 0, y: 0 };
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') document.body.classList.add('touch');
  const t = e.target as HTMLElement;
  if (t.id === 'leap') touch.leap = true;
  else if (t.id === 'signal') touch.signal = true;
  else if (t.dataset.feel) run.choose(Number(t.dataset.feel));
  else if (e.pointerType === 'mouse' && e.button === 0) mouseSignal = true;
  else if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && stickId === null) {
    stickId = e.pointerId;
    stick.start(e.clientX, e.clientY);
  } else if (lookId === null && (e.pointerType !== 'mouse' || e.button === 2)) {
    lookId = e.pointerId;
    lookAt = { x: e.clientX, y: e.clientY };
  }
});
addEventListener('pointermove', (e) => {
  if (e.pointerId === stickId) stick.move(e.clientX, e.clientY);
  if (e.pointerId === lookId) {
    glance.yaw -= (e.clientX - lookAt.x) * 0.005;
    glance.pitch -= (e.clientY - lookAt.y) * 0.004;
    lookAt = { x: e.clientX, y: e.clientY };
  }
});
const lift = (e: PointerEvent) => {
  const t = e.target as HTMLElement;
  if (t.id === 'leap') touch.leap = false;
  if (t.id === 'signal') touch.signal = false;
  if (e.pointerType === 'mouse' && e.button === 0) mouseSignal = false;
  if (e.pointerId === stickId) {
    stickId = null;
    stick.end();
  }
  if (e.pointerId === lookId) lookId = null;
};
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);

const hands = handsAtRest();
let keySteer = 0;
function readHands(dt: number): Hands {
  const on = (...codes: string[]) => (codes.some((c) => keys.has(c)) ? 1 : 0);
  keySteer = slew(keySteer, on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), dt, KEY_STEER);
  const pad = navigator.getGamepads?.().find((g) => g?.connected);
  const dead = (v: number) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88);
  hands.steer = Math.max(-1, Math.min(1, keySteer + (pad ? dead(pad.axes[0] ?? 0) : 0) + stick.value.x));
  const padY = pad ? -dead(pad.axes[1] ?? 0) : 0;
  const go = Math.max(on('KeyW', 'ArrowUp'), padY > 0.3 ? 1 : 0, pad?.buttons[5]?.pressed ? 1 : 0, stick.active ? 1 : 0);
  const brake = Math.max(on('KeyS', 'ArrowDown'), padY < -0.5 ? 1 : 0, pad?.buttons[6]?.value ?? 0, stick.active && stick.value.y < -0.6 ? 1 : 0);
  hands.throttle = go - brake;
  hands.leap = on('Space') === 1 || touch.leap || pad?.buttons[0]?.pressed === true;
  // The signal sits where a finger can hold it through a run or a glide: Shift under the little finger, the mouse, a trigger.
  hands.signal = on('ShiftLeft', 'ShiftRight', 'KeyE') === 1 || mouseSignal || touch.signal || (pad?.buttons[7]?.value ?? 0) > 0.4;
  if (pad) {
    glance.yaw -= dead(pad.axes[2] ?? 0) * 2.4 * dt;
    glance.pitch -= dead(pad.axes[3] ?? 0) * 1.6 * dt;
  }
  return hands;
}

// ---------- the loop, or the film ----------

if (film) {
  const pilot = new Autopilot();
  Object.assign(window, {
    feel: {
      start(feel: number) {
        run.choose(feel);
        run.reset(FILM_START, run.feel.tuning.cruise);
        pilot.restart();
      },
      frame(dt: number) {
        const events = run.advance(dt, pilot.read(run));
        render(dt, events);
        const { view, body, shell } = run.sample();
        return { t: run.time, view: JSON.parse(JSON.stringify(view)), body: { ...body }, shell: structuredClone(shell), stage: pilot.stage, tipped: run.camera.tipped };
      },
    },
  });
} else {
  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const events = run.advance(dt, readHands(dt), glance);
    glance.yaw = glance.pitch = 0;
    render(dt, events);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}


