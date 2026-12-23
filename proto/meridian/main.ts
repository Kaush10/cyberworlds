// The Glass Meridian in plain grey: blocks at true size, haze, a dark mirror sea, simple sounds. It draws only what
// `picture()` says; the world runs on its own fixed clock. ?film hands the controls to the pilot for filming.
import {
  ACESFilmicToneMapping, AdditiveBlending, BoxGeometry, BufferGeometry, CapsuleGeometry, Color, DirectionalLight, DoubleSide, FogExp2, Float32BufferAttribute,
  Group, HemisphereLight, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera,
  PlaneGeometry, Quaternion, Scene, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Follow } from '../../src/sim/follow';
import { newShell, PARTS, placed, stepShell, type ShellPose } from '../../src/sim/shell';
import { FEELS } from '../../src/sim/tunings';
import { bodyWorld } from '../../src/sim/world/body';
import { along, lineLength, nearestOnLine } from '../../src/sim/world/lines';
import { apply, POSE0, qEuler, type Vec3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import { NO_HANDS, type Hands } from '../../src/sim/world/voyager';
import { Pilot } from '../../src/worlds/meridian/pilot';
import { picture, type MeridianPicture } from '../../src/worlds/meridian/picture';
import { createMeridian, meridianState } from '../../src/worlds/meridian/world';

const params = new URLSearchParams(location.search);
const film = params.has('film');
const world = createMeridian();
let state = meridianState(world);
let pilot = film ? new Pilot(world) : null;
const feel = FEELS[1]!;
const feltWorld = bodyWorld(world.body);
let camera3 = new Follow(state.voyager.body, feel.framing, feel.tuning.cruise, feel.tuning.run);
const shell = newShell();
const sights = [{ x: 0, y: 2040, z: 0 }, { x: 1716, y: 16, z: -121 }];

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: film });
renderer.setPixelRatio(film ? 1 : Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);

const scene = new Scene();
const HAZE = new Color(0x9aa3a9);
scene.background = HAZE;
scene.fog = new FogExp2(HAZE, 0.00042);
const camera = new PerspectiveCamera(58, innerWidth / innerHeight, 0.5, 14000);
scene.add(new HemisphereLight(0xc4ccd2, 0x30353a, 1.4));
const sun = new DirectionalLight(0xfff0dc, 2.4);
sun.position.set(-0.4, 0.55, 0.73).multiplyScalar(5000);
scene.add(sun);

// The sea: flat, dark, a mirror.
const sea = new Reflector(new PlaneGeometry(30000, 30000), { color: 0x2a3036, textureWidth: 1024, textureHeight: 1024 });
sea.rotation.x = -Math.PI / 2;
scene.add(sea);

// ---------- the solids: one instanced mesh per look, each instance moved by its part every frame ----------

const LOOKS: Record<string, number> = { stone: 0x8e9499, rim: 0x9ba1a6, sunk: 0x5e6468, metal: 0x737a80, spine: 0x6c7378, glass: 0xb9c3c9, lamp: 0x6d6a62, seat: 0x7a7f84, hull: 0x80868b, hulls: 0x80868b };
type Slot = { part: string; local: Matrix4 };
const unit = new BoxGeometry(1, 1, 1);
const groups = new Map<string, { slots: Slot[]; mesh?: InstancedMesh }>();
for (const part of world.plan.parts)
  for (const s of part.solids) {
    const look = s.look && LOOKS[s.look] !== undefined ? s.look : 'stone';
    const key = s.ghost ? `${look}:ghost` : look;
    const q = s.rot ? qEuler(s.rot) : { x: 0, y: 0, z: 0, w: 1 };
    const local = new Matrix4().compose(new Vector3(s.at.x, s.at.y, s.at.z), new Quaternion(q.x, q.y, q.z, q.w), new Vector3(s.size.x, s.size.y, s.size.z));
    if (!groups.has(key)) groups.set(key, { slots: [] });
    groups.get(key)!.slots.push({ part: part.id, local });
  }
for (const [key, g] of groups) {
  const [look, ghost] = key.split(':');
  const glass = look === 'glass';
  const mat = new MeshStandardMaterial({ color: LOOKS[look!] ?? 0x8e9499, roughness: glass ? 0.25 : 0.9, metalness: glass ? 0.3 : 0.05, transparent: !!ghost || glass, opacity: ghost ? 0.55 : glass ? 0.82 : 1 });
  g.mesh = new InstancedMesh(unit, mat, g.slots.length);
  scene.add(g.mesh);
}
const partM = new Matrix4();
const tmp = new Matrix4();
function placeSolids(p: MeridianPicture): void {
  for (const g of groups.values()) {
    g.slots.forEach((slot, i) => {
      const pose = p.parts.get(slot.part);
      if (!pose) {
        tmp.makeScale(0, 0, 0);
        g.mesh!.setMatrixAt(i, tmp);
        return;
      }
      partM.compose(new Vector3(pose.p.x, pose.p.y, pose.p.z), new Quaternion(pose.q.x, pose.q.y, pose.q.z, pose.q.w), new Vector3(1, 1, 1));
      g.mesh!.setMatrixAt(i, tmp.multiplyMatrices(partM, slot.local));
    });
    g.mesh!.instanceMatrix.needsUpdate = true;
  }
}

// The run lines: grooves and frames worn bright by use, so a line reads as a way.
const lineGeo = new BufferGeometry();
const lineMesh = new LineSegments(lineGeo, new LineBasicMaterial({ color: 0xe4e0d4, transparent: true, opacity: 0.7 }));
scene.add(lineMesh);
function placeLines(p: MeridianPicture): void {
  const pts: number[] = [];
  for (const l of world.plan.lines) {
    const pose = p.parts.get(l.part);
    if (!pose) continue;
    for (let i = 1; i < l.points.length; i++) {
      const a = apply(pose, { ...l.points[i - 1]!, y: l.points[i - 1]!.y - 1.4 });
      const b = apply(pose, { ...l.points[i]!, y: l.points[i]!.y - 1.4 });
      pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  lineGeo.setAttribute('position', new Float32BufferAttribute(pts, 3));
}

// Lamps, ears, waves.
const lampMesh = new InstancedMesh(new SphereGeometry(2.2, 10, 8), new MeshBasicMaterial({ color: 0xffffff }), 412);
scene.add(lampMesh);
const earMesh = new InstancedMesh(new SphereGeometry(1, 10, 8), new MeshBasicMaterial({ color: 0xffffff }), world.plan.ears.length);
scene.add(earMesh);
const AMBER = new Color(0xffb35c);
const DARK = new Color(0x3b3d40);
const COLD = new Color(0x8fd0ff);
const dummy = new Object3D();
function placeLights(p: MeridianPicture): void {
  p.lamps.forEach((l, i) => {
    dummy.position.set(l.at.x, l.at.y, l.at.z);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    lampMesh.setMatrixAt(i, dummy.matrix);
    lampMesh.setColorAt(i, l.lit ? AMBER : DARK);
  });
  lampMesh.instanceMatrix.needsUpdate = true;
  lampMesh.instanceColor!.needsUpdate = true;
  p.ears.forEach((e, i) => {
    const glow = Math.max(e.lit, e.hearing ? 0.8 : 0, e.latched ? 1 : 0);
    dummy.position.set(e.at.x, e.at.y, e.at.z);
    dummy.scale.setScalar(glow > 0.02 ? 1.2 + glow * 2.4 : 0.0001);
    dummy.updateMatrix();
    earMesh.setMatrixAt(i, dummy.matrix);
    earMesh.setColorAt(i, COLD.clone().multiplyScalar(0.4 + glow));
  });
  earMesh.instanceMatrix.needsUpdate = true;
  earMesh.instanceColor!.needsUpdate = true;
}
const waveMat = (c: number) => new MeshBasicMaterial({ color: c, transparent: true, opacity: 0.2, side: DoubleSide, depthWrite: false, blending: AdditiveBlending });
const waves = Array.from({ length: 6 }, () => new Mesh(new SphereGeometry(1, 32, 16), waveMat(0x9fd8ff)));
for (const w of waves) scene.add(w);
function placeWaves(p: MeridianPicture): void {
  waves.forEach((m, i) => {
    const w = p.waves[p.waves.length - 1 - i];
    m.visible = !!w && w.medium !== 'void';
    if (!w) return;
    // Structure carries a wave too fast to see grow: show it as a quick bright swell at its start.
    const r = w.medium === 'structure' ? 6 + w.age * 60 : Math.min(w.radius, 2500);
    m.position.set(w.origin.x, w.origin.y, w.origin.z);
    m.scale.setScalar(Math.max(r, 0.5));
    m.material.opacity = (w.carrier ? 0.12 : 0.22) * Math.max(0, 1 - w.age / (w.medium === 'structure' ? 1.2 : 4));
  });
}

// The crown lamp and its beam.
const crownLamp = new Mesh(new SphereGeometry(6, 20, 14), new MeshBasicMaterial({ color: 0x3b3d40 }));
const beam = new Mesh(new CapsuleGeometry(4, 3000, 4, 12), new MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending }));
scene.add(crownLamp, beam);
function placeCrown(p: MeridianPicture): void {
  const ring = p.parts.get('ring') ?? POSE0;
  const at = apply(ring, { x: 0, y: 2045, z: 0 });
  crownLamp.position.set(at.x, at.y, at.z);
  crownLamp.material.color.copy(DARK).lerp(AMBER, p.crown.lamp);
  // The beam runs down the lens axis, south and up through the tilt.
  const dir = new Vector3(0, Math.sin(-p.tilt) * 0 + 0.0, 1).applyQuaternion(new Quaternion(ring.q.x, ring.q.y, ring.q.z, ring.q.w)).normalize();
  beam.position.set(at.x + dir.x * 1500, at.y + dir.y * 1500, at.z + dir.z * 1500);
  beam.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir);
  beam.material.opacity = 0.35 * p.crown.beam;
}

// ---------- the Voyager: the movement's own stand-in, five parts sized by the shell ----------

function buildVoyager(): { group: Group; apply(at: Vec3, yaw: number, pitch: number, roll: number, s: ShellPose, glow: number): void } {
  const group = new Group();
  const body = new Group();
  group.add(body);
  const shellMat = new MeshStandardMaterial({ color: 0xe0e3e7, roughness: 0.32, metalness: 0.1, side: DoubleSide });
  const keelMat = new MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.28, metalness: 0.2 });
  const coreMat = new MeshStandardMaterial({ color: 0xe8ebef, roughness: 0.25, emissive: 0x1a1c1f });
  const core = new Mesh(new SphereGeometry(0.6, 32, 20), coreMat);
  const petalGeo = new SphereGeometry(0.5, 40, 20, -Math.PI / 3, (2 * Math.PI) / 3);
  petalGeo.rotateX(Math.PI / 2);
  petalGeo.computeBoundingBox();
  const pb = petalGeo.boundingBox!;
  petalGeo.translate(-(pb.min.x + pb.max.x) / 2, -(pb.min.y + pb.max.y) / 2, -(pb.min.z + pb.max.z) / 2);
  petalGeo.scale(1 / (pb.max.x - pb.min.x), 1 / (pb.max.y - pb.min.y), 1 / (pb.max.z - pb.min.z));
  const keelGeo = new SphereGeometry(0.5, 24, 10);
  const parts = { core, portPetal: new Mesh(petalGeo, shellMat), starboardPetal: new Mesh(petalGeo, shellMat), upperKeel: new Mesh(keelGeo, keelMat), lowerKeel: new Mesh(keelGeo, keelMat) };
  for (const m of Object.values(parts)) {
    m.rotation.order = 'YXZ';
    body.add(m);
  }
  return {
    group,
    apply(at, yaw, pitch, roll, s, glow) {
      group.position.set(at.x, at.y, at.z);
      group.rotation.set(0, yaw, 0);
      body.rotation.set(pitch, 0, roll, 'YXZ');
      const fl = s.form.flight;
      for (const part of PARTS) {
        const m = parts[part];
        const { at: p, size } = placed(s, part);
        const o = s.offsets[part];
        m.position.set(p[0], p[1], p[2]);
        if (part === 'core') continue;
        if (part === 'portPetal' || part === 'starboardPetal') {
          const base = part === 'portPetal' ? fl * (Math.PI / 2) : Math.PI - fl * (Math.PI / 2);
          m.rotation.set(o.pitch, o.yaw, base + o.roll, 'YXZ');
          m.scale.set(size[0] + (size[1] - size[0]) * fl, size[1] + (size[0] - size[1]) * fl, size[2]);
        } else {
          m.rotation.set(o.pitch, o.yaw, o.roll, 'YXZ');
          m.scale.set(size[0], size[1], size[2]);
        }
      }
      coreMat.emissive.setRGB(0.05 + glow * 0.5, 0.05 + glow * 0.4, 0.04 + glow * 0.25);
    },
  };
}
const voyager = buildVoyager();
scene.add(voyager.group);

// ---------- the camera: the movement's follow, and on a run, a view down the line ahead ----------

const runView = { blend: 0, pos: new Vector3(), look: new Vector3() };
/**
 * On a run the line must run away ahead in the frame: look at a point well down the line, from behind and above the
 * line's own way. It reads the line 70 m ahead, so a climb's turn upward starts the camera's drop before the body
 * reaches it, and the lines stand 4 m off their faces so the view has room to swing round.
 */
function stepRunView(dt: number): void {
  const v = state.voyager;
  const line = v.run ? world.lines.get(v.run.line) : undefined;
  runView.blend += ((line ? 1 : 0) - runView.blend) * (1 - Math.exp(-(line ? 2.5 : 1.5) * dt));
  if (!line) return;
  const pose = state.poses.get(line.part) ?? POSE0;
  const near = nearestOnLine(line, pose, v.at);
  const dir = v.signal && v.body.runDir ? v.body.runDir : near.dir;
  const sense = near.dir.x * dir.x + near.dir.y * dir.y + near.dir.z * dir.z >= 0 ? 1 : -1;
  const ahead = along(line, pose, Math.max(0, Math.min(lineLength(line), near.s + sense * 70))).at;
  const way = new Vector3(ahead.x - v.at.x, ahead.y - v.at.y, ahead.z - v.at.z);
  if (way.lengthSq() < 1) way.set(-Math.sin(v.yaw), 0, -Math.cos(v.yaw));
  way.normalize();
  // Behind along the way and lifted; when the way climbs steeply, stand off from it sideways rather than under it.
  const steep = Math.abs(way.y);
  const side = new Vector3(-way.z, 0, way.x);
  if (side.lengthSq() < 0.01) side.set(Math.cos(v.yaw), 0, -Math.sin(v.yaw));
  side.normalize();
  const pos = new Vector3(v.at.x, v.at.y, v.at.z).addScaledVector(way, -16 * (1 - steep * 0.5)).add(new Vector3(0, 5 + steep * 4, 0)).addScaledVector(side, steep * 12);
  const k = 1 - Math.exp(-4 * dt);
  runView.pos.lerp(pos, runView.blend < 0.05 ? 1 : k);
  runView.look.lerp(new Vector3(ahead.x, ahead.y, ahead.z).lerp(new Vector3(v.at.x, v.at.y, v.at.z), 0.55), runView.blend < 0.05 ? 1 : k);
}

// ---------- sound: a few plain voices ----------

let audio: AudioContext | null = null;
function tone(freq: number, gain: number, seconds: number, type: OscillatorType = 'sine'): void {
  if (!audio) return;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(gain, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + seconds);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + seconds);
}
const VOICES: Record<string, [number, number, OscillatorType]> = { groan: [48, 3, 'sawtooth'], creak: [140, 0.8, 'triangle'], tear: [70, 2.5, 'sawtooth'], clunk: [60, 0.6, 'square'], click: [900, 0.15, 'square'], clack: [400, 0.3, 'square'], grind: [55, 2, 'sawtooth'] };
function sounds(p: MeridianPicture): void {
  for (const s of p.heard) {
    const [f, d, t] = VOICES[s.kind] ?? [s.pitch ?? 220, 1.2, 'sine' as OscillatorType];
    tone(s.pitch ?? f, 0.12 * (s.gain ?? 1), d, t);
  }
  for (const e of state.events) {
    if (e.kind === 'signal') tone(e.carrier ? 330 : 520, 0.08, e.carrier ? 0.6 : 0.25);
    if (e.kind === 'lit') tone(world.plan.ears.find((x) => x.id === e.ear)?.tone ?? 660, 0.05, 0.9);
  }
}

// ---------- hands ----------

const keys = new Set<string>();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (!audio) audio = new AudioContext();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('pointerdown', () => (keys.add('Pointer'), audio ??= new AudioContext()));
addEventListener('pointerup', () => keys.delete('Pointer'));
function readHands(): Hands {
  const on = (...c: string[]) => (c.some((k) => keys.has(k)) ? 1 : 0);
  const look = new Vector3();
  camera.getWorldDirection(look);
  return { steer: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), throttle: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), leap: !!on('Space'), signal: !!on('ShiftLeft', 'ShiftRight', 'Pointer'), aim: { x: look.x, y: look.y, z: look.z } };
}

// ---------- the clock ----------

const hud = document.getElementById('hud')!;
const words = document.getElementById('words')!;
let debt = 0;
function advance(seconds: number): void {
  debt += seconds;
  while (debt >= STEP) {
    debt -= STEP;
    const hands = pilot ? pilot.hands(state, STEP) : readHands();
    step(world, state, hands, STEP);
    camera3.step(state.voyager.body, feltWorld, { yaw: 0, pitch: 0 }, STEP);
    stepShell(shell, state.voyager.body, hands.steer, sights, camera3.towering, STEP);
    stepRunView(STEP);
    if (!film) sounds(picture(world, state));
  }
}

function draw(): MeridianPicture {
  const p = picture(world, state);
  placeSolids(p);
  placeLines(p);
  placeLights(p);
  placeWaves(p);
  placeCrown(p);
  const b = state.voyager.body;
  voyager.apply(state.voyager.at, b.yaw, b.pitch.value, b.roll.value, shell.pose, b.signal.carrier ? 0.6 : 0);
  const view = camera3.view;
  const k = runView.blend;
  camera.position.set(view.position.x, view.position.y, view.position.z).lerp(runView.pos, k);
  const look = new Vector3(view.look.x, view.look.y, view.look.z).lerp(runView.look, k);
  camera.fov = view.fov + k * 6;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  camera.lookAt(look);
  renderer.render(scene, camera);
  words.textContent = p.words ?? '';
  words.style.opacity = p.words ? '1' : '0';
  hud.textContent = film ? '' : `${state.voyager.mode} · ${state.voyager.touch.medium}${state.voyager.run ? ` · ${state.voyager.run.line}` : ''}  —  W go · A/D steer · Space leap/fold · Shift or click: signal (tap, hold aimed where you look)`;
  return p;
}

addEventListener('resize', () => renderer.setSize(innerWidth, innerHeight));
if (!film) {
  let last = performance.now();
  const loop = (now: number) => {
    advance(Math.min(0.1, (now - last) / 1000));
    last = now;
    draw();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

Object.assign(window, {
  meridian: {
    /** Back to the first second, with the pilot at the controls. */
    start(): void {
      state = meridianState(world);
      pilot = new Pilot(world);
      camera3 = new Follow(state.voyager.body, feel.framing, feel.tuning.cruise, feel.tuning.run);
      debt = 0;
    },
    /** Moves the world on by `seconds` of play and draws one frame. */
    frame(seconds: number) {
      advance(seconds);
      const p = draw();
      return { t: state.time, phase: pilot?.name ?? '', act: state.story.act, words: p.words ?? '', at: state.voyager.at, mode: state.voyager.mode, run: state.voyager.run?.line ?? '' };
    },
  },
  NO_HANDS,
});
