import { Frustum, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Quaternion, Vector3, WebGLRenderer } from 'three';
import { airFor, QUALITY } from '../../src/render/hours';
import { type PassName, Pipeline } from '../../src/render/pipeline';
import { pose, type VoyagerPose } from '../../src/voyager/pose';
import type { Lot } from '../../src/worlds/zenith/city';
import { LEVEL } from '../../src/worlds/zenith/floor';
import { ZENITH_AIR } from '../../src/worlds/zenith/hours';
import { buildZenith } from '../../src/worlds/zenith/plan';
import { ZenithStage } from '../../src/worlds/zenith/stage';

/**
 * World III in the game's renderer: ?q=high|medium&view=name. Drag to look, W A S D to move, Q and E down and up, Shift
 * faster; the number keys take the named views. `window.zenith` lets a script step the clock, place the eye and read
 * GPU time per pass. Places are the design's own: x east, y north, z up from the cloud.
 */
const params = new URLSearchParams(location.search);
const medium = params.get('q') === 'medium';
// Nothing here throws a live shadow, so the passes that march it are kept at next to nothing.
const quality = { ...QUALITY[medium ? 'medium' : 'high'], shaftSteps: 0, volume: 0.02, shadowMap: 16 };
const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.autoClear = false;
const pipeline = new Pipeline(renderer, quality);
const stage = await ZenithStage.load(renderer, pipeline.shared, medium ? { share: 0.5, steps: 40 } : { share: 0.5, steps: 72 }, buildZenith().listening);
const camera = new PerspectiveCamera(52, innerWidth / innerHeight, 0.15, 160000);

type Point = readonly [number, number, number];
interface View {
  eye: Point;
  look: Point;
  /** Across the frame, degrees. */
  fov: number;
}
const VIEWS: Record<string, View> = {
  arrive: { eye: [1500, -17000, 5900], look: [500, 0, 4150], fov: 45 },
  great: { eye: [-2300, -2700, 4000], look: [200, 300, 3600], fov: 70 },
  missing: { eye: [-257.89, 628.59, 4033.48], look: [222.73, 2046.87, 4137.58], fov: 70 },
  cost: { eye: [-990, -4297.55, 4137.6], look: [-963.62, -4201.09, 4121.1], fov: 78 },
  waiting: { eye: [1592.83, -1103.29, 3919.17], look: [1371.51, -1438.36, 3881.27], fov: 74 },
  run: { eye: [-1880, -985, 3962], look: [-1792.26, -936.18, 3963.5], fov: 82 },
  after: { eye: [-3400, -10800, 5700], look: [200, 0, 1750], fov: 62 },
  skim: { eye: [-1500, -9000, 1050], look: [600, 0, 1500], fov: 75 },
  sunward: { eye: [-2500, -5200, 1500], look: [900, 1200, 1100], fov: 75 },
};

let after = Number(params.get('after') ?? 0);
let lot: Lot = 'gone';
/** What listens, when nobody calls. */
const DIM = { wells: Array<number>(8).fill(0.1), row: Array<number>(8).fill(0.1) };
const DUSK = airFor(ZENITH_AIR, 'dusk', null);
pipeline.setWorld(airFor(ZENITH_AIR, 'sunset', null), stage.scenery);

let across = 60;
const free = { pos: new Vector3(), yaw: 0, pitch: 0 };
const engine = ([x, y, z]: Point) => new Vector3(x, z + LEVEL, -y);
function look() {
  camera.position.copy(free.pos);
  camera.rotation.set(free.pitch, free.yaw, 0, 'YXZ');
  camera.fov = (2 * Math.atan(Math.tan((across * Math.PI) / 360) / camera.aspect) * 180) / Math.PI;
  camera.updateProjectionMatrix();
}
function frameView({ eye, look: to, fov }: View) {
  free.pos.copy(engine(eye));
  const d = engine(to).sub(free.pos).normalize();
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
  free.pos.addScaledVector(step, dt * (on('ShiftLeft') ? 900 : 90));
  look();
}

let time = Number(params.get('t') ?? 20);
let auto = !params.has('script');
const flight = pose({ flight: 1 });
interface Craft {
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number;
  bank: number;
  pose: VoyagerPose;
}
const HIDDEN: Craft = { x: 0, y: -50, z: 0, heading: 0, pitch: 0, bank: 0, pose: flight };
/** Where the design put the Voyager: ahead of the eye, to the right, below, and how it lies. */
const AHEAD: Record<string, readonly [ahead: number, right: number, down: number, bank: number]> = { arrive: [95, 13, 17, -0.16], run: [24, -5.5, 3, 0.3] };
function craftIn(name: string): Craft {
  const a = AHEAD[name], v = VIEWS[name];
  if (!a || !v) return HIDDEN;
  const eye = engine(v.eye), f = engine(v.look).sub(eye).normalize();
  const r = new Vector3().crossVectors(f, new Vector3(0, 1, 0)).normalize(), u = new Vector3().crossVectors(r, f);
  const p = eye.addScaledVector(f, a[0]).addScaledVector(r, a[1]).addScaledVector(u, -a[2]);
  return { x: p.x, y: p.y, z: p.z, heading: Math.atan2(-f.x, -f.z), pitch: 0, bank: a[3], pose: flight };
}
let craft = HIDDEN;

function frame(dt: number) {
  time += dt;
  if (auto) walk(dt);
  stage.update({ time, after, lot, lit: DIM, voyager: craft }, camera.position);
  pipeline.turn(DUSK.sky, stage.dusk, 1);
  stage.voyager.light(renderer, pipeline.scene);
  pipeline.render(camera, time, dt, { x: craft.x, z: craft.z, heading: craft.heading, onWater: false, halfLength: 2.5 });
}

let last = performance.now();
function loop(now: number) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (auto) frame(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

const mixed = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Puts the Voyager on a way through the world, and the eye behind it. at gives places in the design's axes. */
function follow(at: (t: number) => Point, t: number, seat: { back: number; up: number; aside: number; fov: number; bank: number }) {
  const here = engine(at(t)), next = engine(at(t + 0.2)), later = engine(at(t + 1)), way = next.clone().sub(here).normalize();
  const turn = Math.atan2(later.x - next.x, later.z - next.z) - Math.atan2(way.x, way.z);
  craft = { x: here.x, y: here.y, z: here.z, heading: Math.atan2(-way.x, -way.z), pitch: Math.asin(way.y) * 0.7, bank: Math.atan2(Math.sin(turn), Math.cos(turn)) * seat.bank + 0.05 * Math.sin(t * 1.1), pose: flight };
  // The eye comes a little late, so the Voyager drifts in the frame as it turns.
  const was = engine(at(t - 0.5)), wayWas = here.clone().sub(was).normalize(), side = new Vector3(-wayWas.z, 0, wayWas.x).normalize();
  free.pos.copy(here).addScaledVector(wayWas, -seat.back).addScaledVector(side, seat.aside);
  free.pos.y += seat.up;
  const to = here.clone().addScaledVector(way, 60).sub(free.pos).normalize();
  free.yaw = Math.atan2(-to.x, -to.z);
  free.pitch = Math.asin(to.y);
  across = seat.fov;
  look();
}
const CUT_AT = 6.5;
/** Fifteen seconds: over the tops of the cloud toward the city, through one of them, then between the towns beside a busy walk. */
function film(t: number, dt: number) {
  auto = false;
  [lot, after] = ['gone', 0];
  if (t < CUT_AT) follow((s) => [mixed(-1500, -1130, s / 6.5) + 40 * Math.sin(s * 0.7), -9000 + 190 * s, 985 + 45 * Math.sin(s * 0.8 + 0.6) + 14 * s], t, { back: 21, up: 3.4, aside: 3, fov: 78, bank: 1.4 });
  else follow((s) => [-1905 + 41 * s + 9 * Math.sin(s * 0.5), -1005 + 18.2 * s + 9 * Math.cos(s * 0.6), 3960 + 1.5 * Math.sin(s * 0.9)], t - CUT_AT, { back: 17, up: 3.2, aside: 5.5, fov: 82, bank: 1.6 });
  frame(dt);
}
/** The lot, from the terrace: nine seconds before the mouth opens to the closing of the cloud, in one take. */
function fall(t: number, dt: number) {
  auto = false;
  [craft, after, lot] = [HIDDEN, 0, t - 9];
  // The eye leaves the terrace after the town, over the heads of the crowd, and goes down with it to where the cloud takes it.
  const v = VIEWS.cost!, k = ease(17, 37, t), j = 1 - k, turn = ease(18, 32, t);
  const over: Point = [-960, -4080, 4230], out: Point = [-640, -3900, 3700], low: Point = [-900, -4150, 2350], pit: Point = [100, -2069, 750];
  const eye = [0, 1, 2].map((i) => j ** 3 * v.eye[i]! + 3 * j * j * k * over[i]! + 3 * j * k * k * out[i]! + k ** 3 * low[i]!) as [number, number, number];
  const to = [0, 1, 2].map((i) => mixed(eye[i]! + (v.look[i]! - v.eye[i]!) * 22, pit[i]!, turn)) as [number, number, number];
  frameView({ eye, look: to, fov: v.fov });
  frame(dt);
}
/** The ending: the cloud opens over the marsh, in one take. */
function ending(t: number, dt: number) {
  auto = false;
  [craft, lot, after] = [HIDDEN, 'gone', Math.min(1, Math.max(0, (t - 1) / 13))];
  const v = VIEWS.after!, k = ease(0, 15, t);
  frameView({ eye: [v.eye[0] - 260 * (1 - k), v.eye[1] - 500 * (1 - k), v.eye[2] + 60 * (1 - k)], look: v.look, fov: v.fov });
  frame(dt);
}

const median = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]! : 0);

const api = {
  pipeline,
  get ready() {
    return pipeline.ready;
  },
  views: Object.keys(VIEWS),
  view(name: string) {
    craft = craftIn(name);
    lot = name === 'cost' ? 7.8 : 'gone';
    after = name === 'after' ? 1 : 0;
    frameView(VIEWS[name]!);
  },
  /** Puts the eye at a place, looking at another. */
  eye: (eye: Point, to: Point, fov = 70) => frameView({ eye, look: to, fov }),
  after(x: number) {
    after = x;
  },
  lot(x: Lot) {
    lot = x;
  },
  /** One frame of a film, t seconds into it. */
  film,
  fall,
  ending,
  /** Advances the world clock by `seconds` in steps of `dt`, rendering each step. */
  step(seconds: number, dt = 1 / 60) {
    for (let t = 0; t < seconds - 1e-6; t += dt) frame(dt);
  },
  /** Triangles in view now, by what they belong to, most first. */
  who(): [string, number, number][] {
    const seen = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), all = new Map<string, [number, number]>();
    stage.scenery.group.traverseVisible((o) => {
      if (!(o instanceof Mesh) || !o.layers.test(camera.layers) || (o.frustumCulled && !seen.intersectsObject(o))) return;
      const g = o.geometry, drawn = Math.min(g.drawRange.count, g.index ? g.index.count : g.getAttribute('position').count) / 3;
      const n = drawn * (o instanceof InstancedMesh ? o.count : g instanceof InstancedBufferGeometry ? g.instanceCount : 1), name = o.name || o.parent?.name || '?', was = all.get(name) ?? [0, 0];
      all.set(name, [was[0] + n, was[1] + 1]);
    });
    return [...all].map(([k, [n, draws]]): [string, number, number] => [k, Math.round(n), draws]).sort((a, b) => b[1] - a[1]);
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
    zenith: typeof api;
  }
}
window.zenith = api;
