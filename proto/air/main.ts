import { WebGLRenderer } from 'three';
import { Craft } from './craft';
import { Pipeline, type PassName } from './pipeline';
import { buildStandin } from './standins';
import { airFor, QUALITY, WEATHERS, WORLDS, type WorldId } from './worlds';

/**
 * Water, sky and air on their own page: ?world=1..7&q=high|medium&hour=name&weather=rain|ash|dust. `window.air` lets
 * a script step the clock, change the hour or weather, and read GPU time per pass; without a script the page plays,
 * and H steps through the world's hours, W through the weathers.
 */
const params = new URLSearchParams(location.search);
const id = Math.min(7, Math.max(1, Number(params.get('world') ?? 1))) as WorldId;
const quality = QUALITY[params.get('q') === 'medium' ? 'medium' : 'high'];
const sheet = WORLDS[id];
let hour = params.get('hour') ?? sheet.hour ?? null;
let weather = params.get('weather');
const air = airFor(sheet, hour, weather);
const hours = [sheet.hour ?? 'sheet', ...Object.keys(sheet.hours ?? {})];
const weathers = [null, ...Object.keys(WEATHERS)];

const canvas = document.querySelector('canvas')!;
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.autoClear = false;
const pipeline = new Pipeline(renderer, quality);
const standin = buildStandin(pipeline.shared, air);
const craft = new Craft(pipeline.shared, standin.route, air.water.floor === 'cloud' ? 7 : 1.1, innerWidth / innerHeight);
pipeline.mirror.add(craft.group);
pipeline.setWorld(air, standin);

function resize() {
  const w = innerWidth * renderer.getPixelRatio();
  const h = innerHeight * renderer.getPixelRatio();
  renderer.setSize(innerWidth, innerHeight, false);
  canvas.style.width = `${innerWidth}px`;
  canvas.style.height = `${innerHeight}px`;
  pipeline.setSize(w, h);
  craft.camera.aspect = innerWidth / innerHeight;
  craft.camera.updateProjectionMatrix();
}
resize();
addEventListener('resize', resize);

/** Puts the world at another hour or weather while it runs; null weather is the hour as the sheet has it. */
function retime(h: string | null, w: string | null) {
  hour = h;
  weather = w;
  pipeline.setWorld(airFor(sheet, hour, weather), standin);
}
addEventListener('keydown', (e) => {
  const next = <T,>(list: T[], at: T) => list[(list.indexOf(at) + 1) % list.length]!;
  if (e.key === 'h' || e.key === 'H') retime(next(hours, hour ?? hours[0]!), weather);
  if (e.key === 'w' || e.key === 'W') retime(hour, next(weathers, weather));
});

let time = Number(params.get('t') ?? 0);
let last = performance.now();
let auto = !params.has('script');

function frame(dt: number) {
  time += dt;
  craft.update(time, dt);
  standin.update(time);
  pipeline.render(craft.camera, time, dt, { x: craft.position.x, z: craft.position.z, heading: craft.heading, onWater: craft.onWater, halfLength: 1.9 });
}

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
    air: unknown;
  }
}

window.air = {
  get ready() {
    return pipeline.ready;
  },
  world: air.name,
  hours,
  weathers,
  /** Changes the hour and weather in place; await `ready` before reading a frame. */
  retime,
  quality: quality.name,
  /** Advances the world clock by `seconds` in steps of `dt`, rendering each step. */
  step(seconds: number, dt = 1 / 60) {
    for (let t = 0; t < seconds - 1e-6; t += dt) frame(dt);
  },
  read() {
    return { time, x: craft.position.x, z: craft.position.z, speed: craft.speed, heading: craft.heading, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls };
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
    return { available: pipeline.timers.available, ms: out, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  },
  play(on: boolean) {
    auto = on;
  },
};
