import { WebGLRenderer } from 'three';
import { Craft } from './craft';
import { Pipeline, type PassName } from './pipeline';
import { buildStandin } from './standins';
import { QUALITY, WORLDS, type WorldId } from './worlds';

/**
 * Water, sky and air on their own page: ?world=1..7&q=high|medium. `window.air` lets a script step the clock and
 * read GPU time per pass; without a script the page simply plays.
 */
const params = new URLSearchParams(location.search);
const id = Math.min(7, Math.max(1, Number(params.get('world') ?? 1))) as WorldId;
const quality = QUALITY[params.get('q') === 'medium' ? 'medium' : 'high'];
const air = WORLDS[id];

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
  ready: true,
  world: air.name,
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
