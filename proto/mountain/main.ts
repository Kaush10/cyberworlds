import { PerspectiveCamera, Quaternion, Vector3, WebGLRenderer } from 'three';
import { QUALITY } from '../../src/render/hours';
import { Pipeline } from '../../src/render/pipeline';
import { pose } from '../../src/voyager/pose';
import { MOUNTAIN_AIR } from '../../src/worlds/mountain/hours';
import { loadRock } from '../../src/worlds/mountain/rock';
import { MountainStage } from '../../src/worlds/mountain/stage';

/**
 * World V in the game's renderer: ?q=high|medium&view=name&drop=metres. Drag to look, W A S D to move, Q and E down and
 * up, Shift faster; the number keys take the named views. `window.mountain` lets a script step the clock, place the eye,
 * move the mountain and read GPU time per pass.
 */
const params = new URLSearchParams(location.search);
const quality = { ...QUALITY[params.get('q') === 'medium' ? 'medium' : 'high'], shaftSteps: 0, volume: 0.02, shadowMap: 16 };
const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.autoClear = false;
const pipeline = new Pipeline(renderer, quality);
const stage = await MountainStage.load(pipeline.shared, await loadRock());
const camera = new PerspectiveCamera(52, innerWidth / innerHeight, 0.3, 160000);

type Point = readonly [number, number, number];
interface View {
  eye: Point;
  look: Point;
  /** Across the frame, degrees. */
  fov: number;
  /** How far the mountain has come down. */
  drop?: number;
}
const VIEWS: Record<string, View> = {
  arrival: { eye: [-1900, 9, 5600], look: [-1100, 330, 0], fov: 58 },
  lip: { eye: [-2235, 262, -40], look: [-1500, 230, -260], fov: 70 },
  inside: { eye: [-1300, 214, 260], look: [-200, 250, 100], fov: 78 },
  fall: { eye: [-2300, 300, -420], look: [-2120, 230, -250], fov: 66 },
  moving: { eye: [-900, 160, 5200], look: [-200, 300, 0], fov: 56, drop: -30 },
  after: { eye: [3600, 60, 1400], look: [1500, 210, 200], fov: 58, drop: -40 },
  top: { eye: [-600, 2600, 3500], look: [-60, 1200, 0], fov: 60 },
};

let drop = Number(params.get('drop') ?? 0);
pipeline.setWorld(MOUNTAIN_AIR, stage.scenery);
let whole = false;
void pipeline.whole().then(() => (whole = true));

let across = 60;
const free = { pos: new Vector3(), yaw: 0, pitch: 0 };
function look() {
  camera.position.copy(free.pos);
  camera.rotation.set(free.pitch, free.yaw, 0, 'YXZ');
  camera.fov = (2 * Math.atan(Math.tan((across * Math.PI) / 360) / camera.aspect) * 180) / Math.PI;
  camera.updateProjectionMatrix();
}
function frameView({ eye, look: to, fov, drop: d }: View) {
  free.pos.set(...eye);
  const dir = new Vector3(...to).sub(free.pos).normalize();
  free.yaw = Math.atan2(-dir.x, -dir.z);
  free.pitch = Math.asin(dir.y);
  across = fov;
  drop = d ?? Number(params.get('drop') ?? 0);
  look();
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  pipeline.setSize(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio());
  camera.aspect = innerWidth / innerHeight;
  look();
}
frameView(VIEWS[params.get('view') ?? 'arrival'] ?? VIEWS.arrival!);
resize();
addEventListener('resize', resize);

const held = new Set<string>();
addEventListener('keydown', (e) => {
  held.add(e.code);
  const view = Object.values(VIEWS)[Number(e.key) - 1];
  if (view) frameView(view);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());
canvas.addEventListener('pointerdown', (e) => canvas.setPointerCapture(e.pointerId));
canvas.addEventListener('pointermove', (e) => {
  if (!e.buttons) return;
  free.yaw += e.movementX * 0.0025;
  free.pitch = Math.max(-1.55, Math.min(1.55, free.pitch + e.movementY * 0.0025));
});
function walk(dt: number) {
  const on = (code: string) => (held.has(code) ? 1 : 0);
  const step = new Vector3(on('KeyD') - on('KeyA'), 0, on('KeyS') - on('KeyW')).applyQuaternion(camera.getWorldQuaternion(new Quaternion()));
  step.y += on('KeyE') - on('KeyQ');
  free.pos.addScaledVector(step, dt * (on('ShiftLeft') ? 600 : 60));
  free.pos.y = Math.max(free.pos.y, 0.6);
  look();
}

let time = Number(params.get('t') ?? 20);
const auto = !params.has('script');
const HIDDEN = { x: 0, y: -50, z: 0, heading: 0, pitch: 0, bank: 0, pose: pose({ water: 1 }) };

function frame(dt: number) {
  time += dt;
  if (auto) walk(dt);
  stage.update({ time, drop, turn: time * 0.02, flow: stage.rock.info.falls.map(() => 1), after: 0, pull: 0, answers: [], voyager: HIDDEN }, camera);
  stage.voyager.light(renderer, pipeline.scene);
  pipeline.render(camera, time, dt, { x: HIDDEN.x, z: HIDDEN.z, heading: 0, onWater: false, halfLength: 2.5 });
}

let last = performance.now();
function loop(now: number) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (auto) frame(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

const api = {
  pipeline,
  stage,
  renderer,
  get ready() {
    return whole && pipeline.ready;
  },
  views: Object.keys(VIEWS),
  view(name: string) {
    frameView(VIEWS[name]!);
  },
  /** Puts the eye at a place, looking at another. */
  eye: (eye: Point, to: Point, fov = 70) => frameView({ eye, look: to, fov, drop }),
  drop(d: number) {
    drop = d;
  },
  /** Advances the world clock by `seconds` in steps of `dt`, rendering each step. */
  step(seconds: number, dt = 1 / 60) {
    for (let t = 0; t < seconds - 1e-6; t += dt) frame(dt);
  },
  profile: (frames?: number) => pipeline.profile(() => frame(1 / 60), frames),
};

declare global {
  interface Window {
    mountain: typeof api;
  }
}
window.mountain = api;
