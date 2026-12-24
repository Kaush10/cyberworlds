import { CatmullRomCurve3, PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import { airFor, QUALITY, WEATHERS } from '../../src/render/hours';
import { type PassName, Pipeline } from '../../src/render/pipeline';
import { bayGround, bayPlans, gapAt, onBay, onQuay, STAGE } from '../../src/sim/bay';
import { initPeople, stepPeople } from '../../src/sim/people';
import { pose } from '../../src/voyager/pose';
import { MERIDIAN_AIR } from '../../src/worlds/meridian/hours';
import { MeridianStage } from '../../src/worlds/meridian/stage';

/**
 * World I in the game's renderer: ?q=high|medium&hour=dusk|overcast&weather=rain&lean=50&view=name. Without a view the
 * Voyager crosses the harbour under the glass and a chase camera follows it. `window.meridian` lets a script step the
 * clock, change the lean, frame a view and read GPU time per pass. H steps the hours, W the weathers, [ and ] the lean.
 * The people live their day along the bay. ?run=visit brings the Voyager in to the landing; ?run=end stands the ring up
 * and every lamp with it.
 */
const params = new URLSearchParams(location.search);
const quality = QUALITY[params.get('q') === 'medium' ? 'medium' : 'high'];
let hour = params.get('hour') ?? MERIDIAN_AIR.hour;
let weather = params.get('weather');
let lean = Number(params.get('lean') ?? 50);
const run = params.get('run');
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

/** A place on the landing, `du` metres along the bay from the middle of its gap, `v` out, `y` over the stone. */
function land(du: number, v: number, y: number): Vector3 {
  const p = onBay(gapAt(STAGE) + du / (1 - v / 1000), v);
  return new Vector3(p.x, bayGround(p.x, p.z) + y, p.z);
}
const toward = (from: Vector3, to: Vector3) => to.clone().sub(from);

/** Views to judge against the paintings: an eye, a direction, and the horizontal field of view in degrees. */
const VIEWS: Record<string, { eye: Vector3; look: Vector3; fov: number }> = {
  harbour: { eye: bay(1230, 230, 2.2), look: new Vector3(-1, 0.22, 0.12), fov: 72 },
  ledge: { eye: bay(1312, 40, 5.4), look: new Vector3(-1, 0.2, -0.02), fov: 80 },
  wide: { eye: bay(1330, 620, 60), look: new Vector3(-0.86, 0.1, 0.5), fov: 70 },
  arrive: { eye: new Vector3(900, 9, -900), look: new Vector3(-0.35, 0.3, 0.94), fov: 84 },
  'far-ne': { eye: new Vector3(3600, 40, -4200), look: new Vector3(-0.65, 0.1, 0.72), fov: 60 },
  'far-s': { eye: new Vector3(-600, 50, 3800), look: new Vector3(0.2, 0.16, -1), fov: 64 },
  up: { eye: bay(1150, 20, 4), look: new Vector3(-0.15, 1, 0.25), fov: 90 },
  // The people: a pair greeting on the landing 5 m off, those on the landing 20 m off, some on the quay 60 m off.
  near5: { eye: land(17.6, 50.8, 1.7), look: toward(land(17.6, 50.8, 1.7), land(14.4, 46, 2.6)), fov: 82 },
  feet: { eye: land(12.6, 55.2, 1.1), look: toward(land(12.6, 55.2, 1.1), land(9, 57.6, 1.15)), fov: 60 },
  keeper: { eye: land(79, 14.2, 2), look: toward(land(79, 14.2, 2), land(87, 11.4, 2.5)), fov: 62 },
  near20: { eye: land(37, 44, 2.6), look: toward(land(37, 44, 2.6), land(16, 49.5, 3.6)), fov: 62 },
  near60: { eye: land(24, 108, 3.4), look: toward(land(24, 108, 3.4), land(12, 48, 7)), fov: 54 },
  visit: { eye: land(37, 41, 4.4), look: toward(land(37, 41, 4.4), land(8, 54, 6.2)), fov: 74 },
  voyager: { eye: land(-3, 95, 3.6), look: toward(land(-3, 95, 3.6), land(9, 48, 6.6)), fov: 58 },
  end: { eye: land(37, 43, 3.2), look: toward(land(37, 43, 3.2), land(10, 51, 9.5)), fov: 84 },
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

/** In from the west over the sea, slowing to a stop off the landing's edge. */
const visit = new CatmullRomCurve3([[-150, 210], [-90, 140], [-38, 92], [1, 78]].map(([du, v]) => land(du!, v!, 0)), false, 'centripetal');
const VISIT = 11;

function fly(t: number, dt: number) {
  const coming = run === 'visit' ? 1 - (1 - Math.min(1, Math.max(0, (t - DAY) / VISIT))) ** 2.2 : 0;
  craft.s = run === 'visit' ? coming : (craft.s + (craft.speed * dt) / runLength) % 1;
  const p = (run === 'visit' ? visit : route).getPointAt(craft.s);
  const tangent = (run === 'visit' ? visit : route).getTangentAt(craft.s);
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

/** How long the people have been at their day when the clock of a run starts. */
const DAY = 17;
let time = Number(params.get('t') ?? 0);
const plans = bayPlans();
let people = initPeople(plans);
let steps = 0;

/** Brings the people on to `t` in steps of a 120th. They rise with the ring: 0 at 50 degrees, 1 at 10. */
function live(t: number) {
  while (steps < Math.round(t * 120)) {
    const voyager = run === 'end' || (run === 'visit' && steps < DAY * 120) ? null : craft.pos;
    people = stepPeople(people, plans, { time: ++steps / 120, voyager, glass: null, act: 'quiet', rise: Math.max(0, (50 - lean) / 40), ground: onQuay, posts: stage.posts }, 1 / 120);
  }
}
let auto = !params.has('script');
const water = pose({ water: 1 });

function frame(dt: number) {
  time += dt;
  if (run === 'end') {
    const e = Math.min(1, Math.max(0, (time - DAY - 1.2) / 7.3));
    lean = 50 - 40 * e * e * (3 - 2 * e);
  }
  fly(time, dt);
  live(time);
  stage.people.update(people, camera);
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
  /** Lets the people's day run to `seconds` without drawing it. */
  day(seconds = DAY) {
    for (; time < seconds; time += 1 / 60) {
      fly(time, 1 / 60);
      live(time);
    }
  },
  people: () => people.beings.map((b) => ({ id: b.id, x: b.x, z: b.z, tilt: Math.round(b.tilt * 57.3), mood: b.mood, away: Math.hypot(b.x - camera.position.x, b.z - camera.position.z) })),
  /** Median GPU time of whole frames, taken in turn with and without the people so that a slow moment falls on both. */
  async peopleCost(pairs = 60) {
    const took: Record<'with' | 'without', number[]> = { with: [], without: [] };
    for (let i = 0; i < pairs * 2; i++) {
      const on = i % 2 === 0;
      stage.people.show(on);
      pipeline.timers.enabled = true;
      pipeline.timers.reset();
      frame(0);
      for (let k = 0; k < 30 && Object.values(pipeline.timers.samples).filter((s) => s.length).length < 6; k++) {
        await new Promise((r) => requestAnimationFrame(r));
        pipeline.timers.poll();
      }
      took[on ? 'with' : 'without'].push(Object.values(pipeline.timers.samples).reduce((a, s) => a + (s[0] ?? 0), 0));
    }
    stage.people.show(true);
    pipeline.timers.enabled = false;
    const t0 = performance.now();
    for (let i = 0; i < 600; i++) {
      live((time += 1 / 60));
      stage.people.update(people, camera);
    }
    return { with: median(took.with), without: median(took.without), difference: median(took.with.map((w, i) => w - took.without[i]!)), script: (performance.now() - t0) / 600 };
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
