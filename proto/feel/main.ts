import {
  ACESFilmicToneMapping, AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Fog,
  Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry,
  Points, PointsMaterial, Scene, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, WebGLRenderer, type Material,
} from 'three';
import { FloatingStick, slew } from '../../src/input/shape';
import type { Helm } from '../../src/sim/skiff';
import { FEELS } from '../../src/sim/tunings';
import { Autopilot, FILM_START } from './autopilot';
import type { Course } from './course';
import { KEY_STEER } from './flyers';
import { FeelRun, helmAtRest, type Pose, type RunEvent } from './run';

const params = new URLSearchParams(location.search);
const film = params.has('film');
const run = new FeelRun(Number(params.get('feel') ?? 1));

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: film });
renderer.setPixelRatio(film ? 1 : Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new Scene();
const SKY = new Color(0xa9dcef);
scene.background = SKY;
scene.fog = new Fog(0xc9e6ee, 60, 260);
const camera = new PerspectiveCamera(54, innerWidth / innerHeight, 0.1, 800);

scene.add(new HemisphereLight(0xdff3ff, 0xe0b48a, 1.4));
const sun = new DirectionalLight(0xfff0d8, 2.6);
sun.position.set(-60, 90, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -115, right: 115, top: 115, bottom: -115, near: 1, far: 260 });
sun.shadow.bias = -0.0004;
scene.add(sun);

/** The course in plain coloured blocks. */
function buildCourse(c: Course): { rings: Mesh[]; lights: Mesh[]; motes: Points; streaks: Points } {
  const mats = new Map<number, Material>();
  const mat = (color: number) => mats.get(color) ?? (mats.set(color, new MeshLambertMaterial({ color })), mats.get(color)!);
  const box = new BoxGeometry(1, 1, 1);
  for (const b of c.boxes) {
    const m = new Mesh(box, mat(b.color));
    m.scale.set(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
    m.position.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
    m.castShadow = b.kind !== 'quay';
    m.receiveShadow = true;
    scene.add(m);
    if (b.kind === 'house') {
      // A roof band and a row of dark windows, so height and scale read at a glance.
      const roof = new Mesh(box, mat(0x9a5a48));
      roof.scale.set(b.x1 - b.x0 + 0.4, 0.5, b.z1 - b.z0 + 0.4);
      roof.position.set((b.x0 + b.x1) / 2, b.y1 + 0.25, (b.z0 + b.z1) / 2);
      roof.castShadow = true;
      scene.add(roof);
      for (let y = b.y0 + 2.4; y < b.y1 - 1.5; y += 3.2) {
        const band = new Mesh(box, mat(0x4a5d6e));
        band.scale.set(b.x1 - b.x0 + 0.06, 1.1, b.z1 - b.z0 + 0.06);
        band.position.set((b.x0 + b.x1) / 2, y, (b.z0 + b.z1) / 2);
        const inner = new Mesh(box, mat(b.color));
        inner.scale.set(b.x1 - b.x0 + 0.1, 1.1, (b.z1 - b.z0) * 0.6);
        inner.position.copy(band.position);
        const inner2 = new Mesh(box, mat(b.color));
        inner2.scale.set((b.x1 - b.x0) * 0.6, 1.1, b.z1 - b.z0 + 0.1);
        inner2.position.copy(band.position);
        scene.add(band, inner, inner2);
      }
    }
  }
  const cyl = new CylinderGeometry(1, 1, 1, 24);
  for (const p of c.posts) {
    const m = new Mesh(cyl, mat(p.color));
    m.scale.set(p.r, p.y1 - p.y0, p.r);
    m.position.set(p.x, (p.y0 + p.y1) / 2, p.z);
    m.castShadow = true;
    scene.add(m);
    if (p.kind === 'buoy') {
      const top = new Mesh(new SphereGeometry(p.r * 1.1, 16, 12), mat(0xffffff));
      top.position.set(p.x, p.y1, p.z);
      scene.add(top);
    }
    if (p.kind === 'tower') {
      for (let y = 6; y < p.y1; y += 8) {
        const band = new Mesh(cyl, mat(0xe3b55f));
        band.scale.set(p.r + 0.3, 0.8, p.r + 0.3);
        band.position.set(p.x, y, p.z);
        scene.add(band);
      }
    }
  }
  const water = new Mesh(new PlaneGeometry(400, 400), new MeshStandardMaterial({ color: 0x2e9aa6, roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.88 }));
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  scene.add(water);
  const bed = new Mesh(new PlaneGeometry(400, 400), new MeshLambertMaterial({ color: 0x175a66 }));
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = -3;
  scene.add(bed);

  const ringMat = new MeshBasicMaterial({ color: 0x9ff7ff, transparent: true, opacity: 0.9 });
  const rings = c.rings.map((r) => {
    const m = new Mesh(new TorusGeometry(r.r, 0.16, 8, 48), ringMat.clone());
    m.position.set(r.x, r.y, r.z);
    m.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(r.dx, r.dy, r.dz));
    scene.add(m);
    return m;
  });
  const lightGeo = new SphereGeometry(0.28, 12, 8);
  const lightMat = new MeshBasicMaterial({ color: 0xffe9a0 });
  const lights = c.lights.map((l) => {
    const m = new Mesh(lightGeo, lightMat);
    m.position.set(l.x, l.y, l.z);
    scene.add(m);
    return m;
  });
  // Rising air shows as motes drifting up; the rush as streaks running along the water.
  const motes = points(c.lifts.reduce((n, l) => n + Math.round(l.r * 18), 0), 0xffffff, 0.35);
  const streaks = points(260, 0xe8ffff, 0.3);
  scene.add(motes, streaks);
  return { rings, lights, motes, streaks };
}

function points(n: number, color: number, size: number): Points {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
  return new Points(g, new PointsMaterial({ color, size, transparent: true, opacity: 0.8, depthWrite: false, blending: AdditiveBlending }));
}

/** The boat and its pilot in blocks, posed from the simulation. */
function buildSkiff(): { group: Group; apply(p: Pose, t: number): void } {
  const group = new Group();
  const hullMat = new MeshLambertMaterial({ color: 0x24477a });
  const trim = new MeshLambertMaterial({ color: 0xd9a441 });
  const cloth = new MeshLambertMaterial({ color: 0x2f8f7f });
  const skin = new MeshLambertMaterial({ color: 0xf2d0b0 });
  const scarf = new MeshLambertMaterial({ color: 0xd8483a });
  const add = (parent: Group, geo: BufferGeometry, m: Material, x: number, y: number, z: number) => {
    const mesh = new Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const body = new Group();
  group.add(body);
  add(body, new BoxGeometry(1.25, 0.45, 3.2), hullMat, 0, 0.2, 0.3);
  const bow = add(body, new ConeGeometry(0.62, 1.4, 4), hullMat, 0, 0.2, -1.95);
  bow.rotation.set(-Math.PI / 2, Math.PI / 4, 0);
  bow.scale.set(1, 1, 0.5);
  add(body, new BoxGeometry(1.3, 0.08, 3.25), trim, 0, 0.45, 0.3);
  const pilot = new Group();
  pilot.position.set(0, 0.45, 0.6);
  body.add(pilot);
  const hips = new Group();
  pilot.add(hips);
  add(hips, new BoxGeometry(0.42, 0.75, 0.3), new MeshLambertMaterial({ color: 0x3b3550 }), 0, 0.38, 0);
  const torso = new Group();
  torso.position.y = 0.78;
  hips.add(torso);
  add(torso, new BoxGeometry(0.5, 0.62, 0.32), cloth, 0, 0.31, 0);
  add(torso, new BoxGeometry(0.54, 0.14, 0.36), scarf, 0, 0.6, 0);
  const head = new Group();
  head.position.y = 0.7;
  torso.add(head);
  add(head, new BoxGeometry(0.3, 0.32, 0.3), skin, 0, 0.16, 0);
  add(head, new BoxGeometry(0.32, 0.12, 0.32), new MeshLambertMaterial({ color: 0x2b1d18 }), 0, 0.33, 0.02);
  const oar = new Group();
  oar.position.set(0, 0.45, 0);
  torso.add(oar);
  add(oar, new BoxGeometry(0.06, 0.06, 3.4), new MeshLambertMaterial({ color: 0x8a6a4a }), 0.55, -0.2, 0.6);
  add(oar, new BoxGeometry(0.05, 0.36, 0.7), trim, 0.55, -0.2, 2.2);
  // The wing that opens for a glide, and a small sail that fills for a surge.
  const wing = new Group();
  wing.position.set(0, 2.3, 0.3);
  body.add(wing);
  const wingMat = new MeshLambertMaterial({ color: 0xf6e7c8, side: 2 });
  add(wing, new BoxGeometry(6, 0.05, 1.5), wingMat, 0, 0, 0);
  add(wing, new BoxGeometry(0.05, 1.7, 0.05), trim, 0, -0.85, 0);
  const sail = new Group();
  sail.position.set(0, 0.45, -0.7);
  body.add(sail);
  add(sail, new CylinderGeometry(0.04, 0.04, 2.2, 6), trim, 0, 1.1, 0);
  const canvas = add(sail, new BoxGeometry(0.04, 1.6, 1.1), new MeshLambertMaterial({ color: 0xffd7a8 }), 0, 1.25, 0.6);

  return {
    group,
    apply(p, t) {
      group.position.set(p.x, p.y, p.z);
      group.rotation.set(0, p.yaw, 0);
      body.rotation.set(p.pitch, 0, p.roll, 'YXZ');
      // The pilot leans into the turn, crouches to push and to brace, looks where they will go.
      hips.rotation.z = p.lean - p.roll * 0.5;
      hips.position.y = -p.crouch * 0.28;
      torso.rotation.x = -p.crouch * 0.5 - (p.stroke < 0.42 ? Math.sin((p.stroke / 0.42) * Math.PI) * 0.25 : 0);
      head.rotation.y = p.look;
      // The oar sweeps back through the water in the drive and floats forward to the catch.
      const sweep = p.stroke < 0.42 ? -0.6 + (p.stroke / 0.42) * 1.2 : 0.6 - ((p.stroke - 0.42) / 0.58) * 1.2;
      oar.rotation.set(p.stroke < 0.42 ? 0.15 : -0.1, sweep * (p.air > 0 ? 0.2 : 1), 0);
      const open = Math.max(0, Math.min(1, p.glide));
      wing.scale.set(Math.max(open, 0.001), 1, Math.max(open, 0.001));
      wing.visible = open > 0.02;
      wing.rotation.z = -p.roll * 0.3;
      canvas.scale.z = 1 + p.surging * 0.8;
      canvas.position.x = p.surging * 0.25 + Math.sin(t * 9) * 0.02 * p.surging;
    },
  };
}

/** Spray and splashes: a pool of droplets thrown from the hull. */
class Spray {
  readonly points: Points;
  private readonly pos: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private next = 0;
  constructor(private readonly n = 1400) {
    this.points = points(n, 0xffffff, 0.14);
    (this.points.material as PointsMaterial).blending = 1;
    (this.points.material as PointsMaterial).opacity = 0.9;
    this.pos = this.points.geometry.getAttribute('position').array as Float32Array;
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.pos.fill(-999);
    scene.add(this.points);
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, jitter: number): void {
    const i = this.next++ % this.n;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx + (Math.random() - 0.5) * jitter, vy + Math.random() * jitter, vz + (Math.random() - 0.5) * jitter], i * 3);
    this.life[i] = 0.7 + Math.random() * 0.5;
  }
  step(dt: number): void {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i]! <= 0) continue;
      this.life[i]! -= dt;
      this.vel[i * 3 + 1]! -= 12 * dt;
      for (let k = 0; k < 3; k++) this.pos[i * 3 + k]! += this.vel[i * 3 + k]! * dt;
      if (this.life[i]! <= 0 || this.pos[i * 3 + 1]! < -0.2) {
        this.life[i] = 0;
        this.pos[i * 3 + 1] = -999;
      }
    }
    this.points.geometry.getAttribute('position').needsUpdate = true;
  }
}

const world = buildCourse(run.course);
const skiff = buildSkiff();
scene.add(skiff.group);
const spray = new Spray();
const hud = document.getElementById('hud')!;

/** Water thrown by what the boat does: a curtain off a dug-in edge, a burst on landing, a swirl at each stroke. */
function splash(p: Pose, events: readonly RunEvent[], dt: number): void {
  const fx = -Math.sin(p.yaw);
  const fz = -Math.cos(p.yaw);
  const sx = -fz;
  const sz = fx;
  const outward = p.roll > 0 ? 1 : -1;
  const n = Math.round(p.spray * 220 * dt + (p.speed > 6 && p.air === 0 ? 30 * dt : 0));
  for (let i = 0; i < n; i++) {
    const back = 0.2 + Math.random() * 1.6;
    const side = outward * 0.7;
    spray.emit(p.x - fx * back + sx * side, 0.15, p.z - fz * back + sz * side, sx * outward * (2 + p.spray * 4) - fx * p.speed * 0.2, 1.5 + p.spray * 3.5, sz * outward * (2 + p.spray * 4) - fz * p.speed * 0.2, 1.2);
  }
  for (const e of events) {
    const burst = e.kind === 'splash' ? 120 * e.amount : e.kind === 'leap' ? 60 : e.kind === 'stroke' ? 10 : e.kind === 'graze' ? 40 * e.amount : e.kind === 'surge' ? 50 : 0;
    for (let i = 0; i < burst; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = e.kind === 'stroke' ? 0.4 : 1.8;
      const ox = e.kind === 'stroke' ? fx * -1.9 + sx * 0.7 : 0;
      const oz = e.kind === 'stroke' ? fz * -1.9 + sz * 0.7 : 0;
      spray.emit(p.x + ox + Math.cos(a) * r, 0.1, p.z + oz + Math.sin(a) * r, Math.cos(a) * 3, 2.5 + Math.random() * 3, Math.sin(a) * 3, 1.5);
    }
  }
  spray.step(dt);
}

const motesPos = world.motes.geometry.getAttribute('position').array as Float32Array;
const streakPos = world.streaks.geometry.getAttribute('position').array as Float32Array;
function animateAir(t: number): void {
  let i = 0;
  for (const l of run.course.lifts) {
    const n = Math.round(l.r * 18);
    for (let k = 0; k < n; k++, i++) {
      const a = k * 2.399;
      const r = l.r * Math.sqrt((k * 0.618) % 1) * 0.8;
      motesPos.set([l.x + Math.cos(a + t * 0.3) * r, ((k * 3.7 + t * l.speed * 0.6) % l.top), l.z + Math.sin(a + t * 0.3) * r], i * 3);
    }
  }
  world.motes.geometry.getAttribute('position').needsUpdate = true;
  const s = run.course.streams[0]!;
  for (let k = 0; k < 260; k++) {
    const x = s.x0 + 3 + ((k * 7.31) % (s.x1 - s.x0 - 6));
    const span = s.z1 - s.z0;
    const z = s.z1 - (((k * 13.7 + t * s.speed * 1.1) % span) + span) % span;
    streakPos.set([x, 0.08, z], k * 3);
  }
  world.streaks.geometry.getAttribute('position').needsUpdate = true;
  world.rings.forEach((m, i) => m.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.04));
  world.lights.forEach((m, i) => {
    m.visible = run.taken[i]! <= run.time;
    m.position.y = run.course.lights[i]!.y + Math.sin(t * 2.4 + i * 0.7) * 0.12;
  });
}

function render(dt: number, events: readonly RunEvent[]): void {
  const { pose, view } = run.sample();
  skiff.apply(pose, run.time);
  splash(pose, events, dt);
  animateAir(run.time);
  camera.fov = view.fov;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  camera.position.set(view.position.x, view.position.y, view.position.z);
  camera.lookAt(view.look.x, view.look.y, view.look.z);
  camera.rotateZ(view.roll);
  renderer.render(scene, camera);
  const f = run.feel.tuning.name;
  hud.innerHTML = film ? `<b>${f}</b>` : `<b>${f}</b> &nbsp; 1 calm · 2 lively · 3 daring<br>W row (tap on the beat) · A/D steer · Space leap, hold to glide · Shift surge · R restart`;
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

const stick = new FloatingStick(70);
const touch = { leap: false, surge: false };
let stickId: number | null = null;
const pads = [document.getElementById('leap')!, document.getElementById('surge')!];
addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') document.body.classList.add('touch');
  const t = e.target as HTMLElement;
  if (t.id === 'leap') touch.leap = true;
  else if (t.id === 'surge') touch.surge = true;
  else if (t.dataset.feel) run.choose(Number(t.dataset.feel));
  else if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.6 && stickId === null) {
    stickId = e.pointerId;
    stick.start(e.clientX, e.clientY);
  }
});
addEventListener('pointermove', (e) => e.pointerId === stickId && stick.move(e.clientX, e.clientY));
const lift = (e: PointerEvent) => {
  const t = e.target as HTMLElement;
  if (t === pads[0]) touch.leap = false;
  if (t === pads[1]) touch.surge = false;
  if (e.pointerId === stickId) {
    stickId = null;
    stick.end();
  }
};
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);

const helm = helmAtRest();
let keySteer = 0;
function readHands(dt: number): Helm {
  const on = (...codes: string[]) => (codes.some((c) => keys.has(c)) ? 1 : 0);
  keySteer = slew(keySteer, on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), dt, KEY_STEER);
  const pad = navigator.getGamepads?.().find((g) => g?.connected);
  const dead = (v: number) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88);
  const padSteer = pad ? dead(pad.axes[0] ?? 0) : 0;
  const padRow = pad?.buttons[7]?.value ?? 0;
  helm.steer = Math.max(-1, Math.min(1, keySteer + padSteer + stick.value.x));
  helm.throttle = Math.max(on('KeyW', 'ArrowUp'), padRow, stick.active && stick.value.y > 0.35 ? 1 : 0) - Math.max(on('KeyS', 'ArrowDown'), stick.value.y < -0.6 ? 1 : 0, pad?.buttons[6]?.pressed ? 1 : 0);
  helm.leap = on('Space') === 1 || touch.leap || pad?.buttons[0]?.pressed === true;
  helm.surge = on('ShiftLeft', 'ShiftRight') === 1 || touch.surge || pad?.buttons[2]?.pressed === true || pad?.buttons[5]?.pressed === true;
  return helm;
}

// ---------- the loop, or the film ----------
if (film) {
  const pilot = new Autopilot();
  Object.assign(window, {
    feel: {
      start(feel: number) {
        run.choose(feel);
        run.reset(FILM_START);
        const c = FEELS[feel]!.tuning.cruise;
        run.skiff.vx = -Math.sin(FILM_START.yaw) * c;
        run.skiff.vz = -Math.cos(FILM_START.yaw) * c;
      },
      frame(dt: number) {
        const events = run.advance(dt, pilot.read(run));
        render(dt, events);
        const { view } = run.sample();
        return { t: run.time, view: JSON.parse(JSON.stringify(view)), x: run.skiff.x, y: run.skiff.y, z: run.skiff.z, yaw: run.skiff.yaw, speed: Math.hypot(run.skiff.vx, run.skiff.vz) };
      },
    },
  });
} else {
  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const events = run.advance(dt, readHands(dt));
    render(dt, events);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
