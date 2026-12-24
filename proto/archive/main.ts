import { PerspectiveCamera, Quaternion, Vector3, WebGLRenderer } from 'three';
import { airFor, QUALITY } from '../../src/render/hours';
import { type PassName, Pipeline } from '../../src/render/pipeline';
import { pose, type VoyagerPose } from '../../src/voyager/pose';
import { ARCHIVE_AIR } from '../../src/worlds/archive/hours';
import { ArchiveStage } from '../../src/worlds/archive/stage';

/**
 * World IV in the game's renderer: ?q=high|medium&view=name. Drag to look, W A S D to move, Q and E down and up, Shift
 * faster; the number keys take the named views. `window.archive` lets a script step the clock, place the eye and read
 * GPU time per pass.
 */
const params = new URLSearchParams(location.search);
// Nothing here throws a sun's shadow, so the passes that march it are kept at next to nothing.
const quality = { ...QUALITY[params.get('q') === 'medium' ? 'medium' : 'high'], shaftSteps: 0, volume: 0.02, shadowMap: 16 };
const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.autoClear = false;
const pipeline = new Pipeline(renderer, quality);
const stage = await ArchiveStage.load(pipeline.shared);
const camera = new PerspectiveCamera(52, innerWidth / innerHeight, 0.15, 120000);

type Point = readonly [number, number, number];
interface View {
  eye: Point;
  look: Point;
  /** Across the frame, degrees. */
  fov: number;
}
/** The design's own eyes, then places nobody planned. */
const VIEWS: Record<string, View> = Object.fromEntries(Object.entries(stage.info.views).map(([name, [eye, look, fov]]) => [name, { eye, look, fov }]));

let hour = '';
let after = params.has('after') ? 1 : 0;
function retime() {
  const h = after > 0.5 ? 'after' : 'storm';
  if (h === hour) return;
  hour = h;
  const air = airFor(ARCHIVE_AIR, hour, null);
  stage.setHour(air);
  pipeline.setWorld(air, stage.scenery);
}
retime();

let across = 60;
const free = { pos: new Vector3(), yaw: 0, pitch: 0 };
function look() {
  camera.position.copy(free.pos);
  camera.position.y += stage.lift;
  camera.rotation.set(free.pitch, free.yaw, 0, 'YXZ');
  camera.fov = (2 * Math.atan(Math.tan((across * Math.PI) / 360) / camera.aspect) * 180) / Math.PI;
  camera.updateProjectionMatrix();
}
function frameView({ eye, look: to, fov }: View) {
  free.pos.set(...eye);
  const d = new Vector3(...to).sub(free.pos).normalize();
  free.yaw = Math.atan2(-d.x, -d.z);
  free.pitch = Math.asin(d.y);
  across = fov;
  look();
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  pipeline.setSize(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio());
  camera.aspect = innerWidth / innerHeight;
  look();
}
frameView(VIEWS[params.get('view') ?? 'great'] ?? VIEWS.great!);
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
  free.pos.addScaledVector(step, dt * (on('ShiftLeft') ? 400 : 60));
  free.pos.y = Math.max(free.pos.y, 0.6);
  look();
}

let time = Number(params.get('t') ?? 20);
let auto = !params.has('script');
const water = pose({ water: 1 });
const flight = pose({ flight: 1 });
/** Where the design put the Voyager in each of its views, and how it goes there. */
interface Craft {
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number;
  bank: number;
  pose: VoyagerPose;
}
const HIDDEN: Craft = { x: 0, y: -50, z: 0, heading: 0, pitch: 0, bank: 0, pose: water };
const CRAFT: Record<string, Craft> = {
  canal: { ...HIDDEN, x: 32, y: 0.62, z: 3221, heading: 0.13 },
  far: { ...HIDDEN, x: -969.8, y: 756.5, z: -2522.2, heading: -2.784, pitch: -0.056, bank: -0.42, pose: flight },
  ribs: { ...HIDDEN, x: -94, y: 421.9, z: 428.7, heading: 0, pitch: 0.993, pose: flight },
  cost: { ...HIDDEN, x: 1048, y: 0.62, z: 437.5, heading: -Math.PI / 2 },
};
let craft = HIDDEN;

function frame(dt: number) {
  time += dt;
  if (auto) walk(dt);
  stage.update({ time, after, voyager: craft }, camera.position);
  look();
  pipeline.render(camera, time, dt, { x: craft.x, z: craft.z, heading: craft.heading, onWater: craft.y > 0 && craft.y < 2, halfLength: 2.5 });
}

let last = performance.now();
function loop(now: number) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (auto) frame(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

const median = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]! : 0);

const api = {
  get ready() {
    return pipeline.ready;
  },
  views: Object.keys(VIEWS),
  view(name: string) {
    craft = CRAFT[name] ?? HIDDEN;
    frameView(VIEWS[name]!);
  },
  /** Puts the eye at a place, looking at another. */
  eye: (eye: Point, to: Point, fov = 70) => frameView({ eye, look: to, fov }),
  after(x: number) {
    after = x;
    retime();
  },
  /** Advances the world clock by `seconds` in steps of `dt`, rendering each step. */
  step(seconds: number, dt = 1 / 60) {
    for (let t = 0; t < seconds - 1e-6; t += dt) frame(dt);
  },
  /** Renders `frames` frames back to back and returns the median GPU time of each pass in ms. */
  async profile(frames = 60) {
    pipeline.timers.enabled = true;
    pipeline.timers.reset();
    for (let i = 0; i < frames; i++) {
      frame(1 / 60);
      await new Promise((r) => requestAnimationFrame(r));
    }
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      pipeline.timers.poll();
    }
    pipeline.timers.enabled = false;
    const ms: Partial<Record<PassName | 'total', number>> = {};
    let total = 0;
    for (const [k, v] of Object.entries(pipeline.timers.samples)) {
      const m = median(v);
      ms[k as PassName] = +m.toFixed(2);
      total += m;
    }
    ms.total = +total.toFixed(2);
    renderer.info.autoReset = false;
    renderer.info.reset();
    frame(1 / 60);
    renderer.info.autoReset = true;
    return { available: pipeline.timers.available, ms, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  },
};

declare global {
  interface Window {
    archive: typeof api;
  }
}
window.archive = api;
