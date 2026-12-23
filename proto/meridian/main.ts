import { CatmullRomCurve3, PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import { airFor, QUALITY, WEATHERS } from '../../src/render/hours';
import { type PassName, Pipeline } from '../../src/render/pipeline';
import { pose } from '../../src/voyager/pose';
import { MERIDIAN_AIR } from '../../src/worlds/meridian/hours';
import { MeridianStage } from '../../src/worlds/meridian/stage';

/**
 * World I in the game's renderer: ?q=high|medium&hour=dusk|overcast&weather=rain&lean=50&view=name. Without a view the
 * Voyager crosses the harbour under the glass and a chase camera follows it. `window.meridian` lets a script step the
 * clock, change the lean, frame a view and read GPU time per pass. H steps the hours, W the weathers, [ and ] the lean.
 */
const params = new URLSearchParams(location.search);
const quality = QUALITY[params.get('q') === 'medium' ? 'medium' : 'high'];
let hour = params.get('hour') ?? MERIDIAN_AIR.hour;
let weather = params.get('weather');
let lean = Number(params.get('lean') ?? 50);
const hours = [MERIDIAN_AIR.hour, ...Object.keys(MERIDIAN_AIR.hours ?? {})];
const weathers = [null, ...Object.keys(WEATHERS)];

const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.autoClear = false;
const pipeline = new Pipeline(renderer, quality);
const air = airFor(MERIDIAN_AIR, hour, weather);
const stage = await MeridianStage.load(pipeline.shared);
stage.setHour(air);
pipeline.setWorld(air, stage.scenery);
const camera = new PerspectiveCamera(52, innerWidth / innerHeight, 0.5, 120000);

/** The bay's foot line: an arc open to the sea, centre x 930, 1,150 north, radius 1,000. `v` is metres out to sea. */
function bay(x: number, v: number, y: number): Vector3 {
  const a = Math.asin((x - 930) / 1000);
  const r = 1000 - v;
  return new Vector3(930 + r * Math.sin(a), y, -(1150 - r * Math.cos(a)));
}

/** Views to judge against the paintings: an eye, a direction, and the horizontal field of view in degrees. */
const VIEWS: Record<string, { eye: Vector3; look: Vector3; fov: number }> = {
  harbour: { eye: bay(1230, 230, 2.2), look: new Vector3(-1, 0.22, 0.12), fov: 72 },
  ledge: { eye: bay(1312, 40, 5.4), look: new Vector3(-1, 0.2, -0.02), fov: 80 },
  wide: { eye: bay(1330, 620, 60), look: new Vector3(-0.86, 0.1, 0.5), fov: 70 },
  arrive: { eye: new Vector3(900, 9, -900), look: new Vector3(-0.35, 0.3, 0.94), fov: 84 },
  'far-ne': { eye: new Vector3(3600, 40, -4200), look: new Vector3(-0.65, 0.1, 0.72), fov: 60 },
  'far-s': { eye: new Vector3(-600, 50, 3800), look: new Vector3(0.2, 0.16, -1), fov: 64 },
  up: { eye: bay(1150, 20, 4), look: new Vector3(-0.15, 1, 0.25), fov: 90 },
  water: { eye: bay(1000, 120, 1.6), look: new Vector3(-0.9, -0.08, 0.3), fov: 70 },
};
let view = params.get('view');

/** The Voyager's run across the harbour, under the glass: out of the west shallows, along the quays, past the landing. */
const route = new CatmullRomCurve3([bay(420, 260, 0), bay(600, 150, 0), bay(800, 95, 0), bay(1000, 80, 0), bay(1180, 90, 0), bay(1330, 130, 0), bay(1500, 260, 0)], false, 'centripetal');
const runLength = route.getLength();
const craft = { s: 0, speed: 26, heading: 0, bank: 0, pos: new Vector3() };
const chase = { pos: new Vector3(), look: new Vector3(), started: false };

function frameView(name: string) {
  const v = VIEWS[name]!;
  const aspect = innerWidth / innerHeight;
  camera.fov = (2 * Math.atan(Math.tan((v.fov * Math.PI) / 360) / aspect) * 180) / Math.PI;
  camera.position.copy(v.eye);
  camera.lookAt(v.eye.clone().add(v.look));
  camera.updateProjectionMatrix();
}

function fly(t: number, dt: number) {
  craft.s = (craft.s + (craft.speed * dt) / runLength) % 1;
  const p = route.getPointAt(craft.s);
  const tangent = route.getTangentAt(craft.s);
  const heading = Math.atan2(-tangent.x, -tangent.z);
  let turn = heading - craft.heading;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  craft.heading = heading;
  craft.bank += ((-turn / Math.max(dt, 1e-3)) * 0.4 - craft.bank) * Math.min(1, dt * 3);
  craft.pos.set(p.x, 1.45 + Math.sin(t * 1.6) * 0.04, p.z);
  const fwd = new Vector3(-Math.sin(heading), 0, -Math.cos(heading));
  const wantPos = craft.pos.clone().addScaledVector(fwd, -13).setY(4.2);
  const wantLook = craft.pos.clone().addScaledVector(fwd, 40).add(new Vector3(0, 9, 0));
  if (!chase.started) {
    chase.pos.copy(wantPos);
    chase.look.copy(wantLook);
    chase.started = true;
  }
  chase.pos.lerp(wantPos, 1 - Math.exp(-dt * 4));
  chase.look.lerp(wantLook, 1 - Math.exp(-dt * 6));
  if (!view) {
    camera.fov = 58;
    camera.updateProjectionMatrix();
    camera.position.copy(chase.pos);
    camera.lookAt(chase.look);
  }
}

function resize() {
  const w = innerWidth * renderer.getPixelRatio();
  const h = innerHeight * renderer.getPixelRatio();
  renderer.setSize(innerWidth, innerHeight, false);
  pipeline.setSize(w, h);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (view) frameView(view);
}
resize();
addEventListener('resize', resize);

function retime(h: string, w: string | null) {
  hour = h;
  weather = w;
  const a = airFor(MERIDIAN_AIR, hour, weather);
  stage.setHour(a);
  pipeline.setWorld(a, stage.scenery);
}
addEventListener('keydown', (e) => {
  const next = <T,>(list: T[], at: T) => list[(list.indexOf(at) + 1) % list.length]!;
  if (e.key === 'h' || e.key === 'H') retime(next(hours, hour), weather);
  if (e.key === 'w' || e.key === 'W') retime(hour, next(weathers, weather));
  if (e.key === '[') lean = Math.min(50, lean + 2);
  if (e.key === ']') lean = Math.max(10, lean - 2);
});

let time = Number(params.get('t') ?? 0);
let auto = !params.has('script');
const water = pose({ water: 1 });

function frame(dt: number) {
  time += dt;
  fly(time, dt);
  const v = { x: craft.pos.x, y: craft.pos.y, z: craft.pos.z, heading: craft.heading, pitch: 0, bank: craft.bank, pose: water };
  if (stage.update({ time, lean, voyager: v, ears: [] })) pipeline.reshadow();
  pipeline.render(camera, time, dt, { x: craft.pos.x, z: craft.pos.z, heading: Math.atan2(-Math.cos(craft.heading), -Math.sin(craft.heading)), onWater: true, halfLength: 2.5 });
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

declare global {
  interface Window {
    meridian: unknown;
  }
}

window.meridian = {
  get ready() {
    return pipeline.ready;
  },
  views: Object.keys(VIEWS),
  retime,
  /** Frames a named view, or null for the chase camera. */
  view(name: string | null) {
    view = name;
    if (name) frameView(name);
  },
  lean(degrees: number) {
    lean = degrees;
  },
  /** Advances the world clock by `seconds` in steps of `dt`, rendering each step. */
  step(seconds: number, dt = 1 / 60) {
    for (let t = 0; t < seconds - 1e-6; t += dt) frame(dt);
  },
  read() {
    return { time, x: craft.pos.x, z: craft.pos.z, lean, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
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
    const out: Partial<Record<PassName | 'total', number>> = {};
    let total = 0;
    for (const [k, v] of Object.entries(pipeline.timers.samples)) {
      const m = median(v);
      out[k as PassName] = +m.toFixed(3);
      total += m;
    }
    out.total = +total.toFixed(3);
    renderer.info.autoReset = false;
    renderer.info.reset();
    frame(1 / 60);
    renderer.info.autoReset = true;
    return { available: pipeline.timers.available, ms: out, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  },
  play(on: boolean) {
    auto = on;
  },
};
