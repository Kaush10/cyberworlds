// Build first. Plays the built page through all seven worlds, flown by what the goal plate asks for, on the real GPU.
// In each world it paces three stretches in real time and draws a frame for every half second of the rest, and it fails on
//   slow frames      a 95th percentile over 16.8 ms at 60 Hz (off with --4k, which is there to count). WebKit tells the time
//                    in whole milliseconds and a page with nothing on it has a 95th percentile of 18 there, so in WebKit it is
//                    a mean over 17 ms. In both, one refresh of the screen in a hundred missed: two frames that took
//                    the time of three. One late frame and one early is not a miss, and the game's clock evens it out
//   too much drawn   more triangles or draw calls in one frame, mirrors and shadows included, than the budget
//   heavy CPU / GC   excessive JS frame time, per-frame heap growth, or stalled world transitions
//   broken pixels    any NaN or infinity in the frame of light or in the shell's picture of the world
//   a dead end       a world its own goals do not finish, or a GL, shader or page error
//   node scripts/seven.mjs [chromium|webkit] [--4k] [--worlds=1,4] [--out=folder of the build] [--quality=High] [--profile]
import { build, preview } from 'vite';
import { webkit } from 'playwright';
import { launch, shut, watch } from './browser.mjs';

const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const engine = process.argv.includes('webkit') ? 'webkit' : 'chromium';
const ultra = process.argv.includes('--4k'), profile = process.argv.includes('--profile');
const worlds = (option('worlds') ?? '1,2,3,4,5,6,7').split(',').map((n) => n - 1);
const quality = option('quality') ?? 'High';
const TRIANGLES = 2_100_000;
const CALLS = 600;
const CPU_MS = 10;
const ALLOC_KB = 512;
const SWITCH_MS = 25_000;
/** Milliseconds: 60 Hz, and the jitter of a clock that is read in tenths. */
const P95 = 16.8;

const lib = await build({ logLevel: 'error', configFile: false, build: { write: false, lib: { entry: 'src/sim/world/pilot.ts', name: 'Pilot', formats: ['iife'] } } });
const server = await preview({ logLevel: 'error', preview: { port: 0 }, build: { outDir: option('out') ?? 'dist' } });
const browser = engine === 'webkit' ? await webkit.launch() : await launch();
const problems = [], rows = {};

/** In the page: flies the held world to its end. */
async function fly({ profile }) {
  const { play, renderer } = window.journey.held;
  const { realm } = play, { state } = realm, gl = renderer.getContext(), { timers } = realm.pipeline;
  const hands = (s) => window.Pilot.followGoal(realm.world.plan, s);
  const live = window.journey.live, advance = play.advance.bind(play);
  play.advance = (seconds) => advance(seconds, hands);
  // The Voyager's plates mirror a small cube of the world. One bad pixel in it blackens the whole ship.
  let shell;
  const aim = renderer.setRenderTarget.bind(renderer);
  renderer.setRenderTarget = (target, ...rest) => {
    if (target?.isWebGLCubeRenderTarget) shell = target;
    aim(target, ...rest);
  };
  const report = { peak: 0, calls: 0, broken: 0, errors: 0, gaps: [], cpu: [], allocBytes: 0, allocFrames: 0, gpu: {} };
  renderer.info.autoReset = false;
  const count = () => {
    const { triangles, calls } = renderer.info.render;
    if (triangles > report.peak) [report.peak, report.at] = [triangles, Math.round(state.time)];
    if (calls > report.calls) report.calls = calls;
    renderer.info.reset();
  };
  const buffers = new Map();
  const broken = (target, side) => {
    const n = target.width * target.height * 4;
    const data = buffers.get(target) ?? buffers.set(target, new Uint16Array(n)).get(target);
    renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, data, side);
    // The exponent of a half float is all ones in a NaN and in an infinity, and in nothing else.
    for (let i = 0; i < n; i++) if ((data[i] & 0x7c00) === 0x7c00) return 1;
    return 0;
  };
  const over = () => state.story.act === 'departed';
  const quick = async (seconds) => {
    const until = state.time + seconds;
    for (let i = 0; state.time < until && !over(); i++) {
      play.advance(0.5);
      play.draw(1 / 60);
      count();
      if (i % 8 === 0) {
        report.broken += broken(realm.pipeline.main);
        for (let side = 0; side < 6; side++) report.broken += broken(shell, side);
        await new Promise((r) => setTimeout(r));
      }
    }
  };
  const mem = () => performance.memory?.usedJSHeapSize ?? null;
  const pace = async () => {
    let frame = 0, prevHeap = mem();
    window.journey.live = (...args) => {
      const t0 = performance.now();
      live.apply(window.journey, args);
      const dt = performance.now() - t0;
      count();
      if (frame > 16) {
        report.cpu.push(dt);
        const h = mem();
        if (h !== null && prevHeap !== null) {
          if (h > prevHeap) report.allocBytes += h - prevHeap;
          report.allocFrames++;
        }
        prevHeap = h;
      } else {
        prevHeap = mem();
      }
    };
    timers.enabled = profile;
    let last;
    for (let i = 0; i < 100 && !over(); i++) {
      frame = i;
      const now = await new Promise(requestAnimationFrame);
      if (i > 16) report.gaps.push(now - last);
      last = now;
    }
    timers.enabled = false;
    window.journey.live = () => {};
  };
  window.journey.live = () => {};
  await quick(1);
  await pace();
  await quick(25);
  await pace();
  await quick(40);
  await pace();
  await quick(400);
  window.journey.live = live;
  for (let e = gl.getError(); e; e = gl.getError()) report.errors++;
  for (const [name, ms] of Object.entries(timers.samples)) if (ms.length) report.gpu[name] = +ms.sort((a, b) => a - b)[ms.length >> 1].toFixed(2);
  return { ...report, act: state.story.act, seconds: Math.round(state.time) };
}

try {
  const page = await browser.newPage({ viewport: ultra ? { width: 1920, height: 1080 } : { width: 960, height: 600 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(90000);
  await watch(page, problems);
  await page.addInitScript({ content: `${[lib].flat()[0].output[0].code};window.Pilot = Pilot;` });
  await page.addInitScript((quality) => localStorage.setItem('cyberworlds.settings', JSON.stringify({ quality })), quality);
  const boot0 = performance.now();
  await page.goto(`http://localhost:${server.httpServer.address().port}/cyberworlds/?probe`);
  await page.waitForFunction(() => window.journey?.held && !window.journey.between);
  const bootMs = Math.round(performance.now() - boot0);
  await page.keyboard.press('Enter');
  for (let idx = 0; idx < worlds.length; idx++) {
    const world = worlds[idx];
    const switch0 = performance.now();
    await page.waitForFunction((n) => {
      const { held, between, crossing } = window.journey;
      // A paced stretch can have started the automatic crossing already.
      if (!between && !crossing.up && held?.world !== n) void window.journey.go(n);
      return held?.world === n && !between && !crossing.up && held.play.realm.whole !== false && held.play.realm.pipeline.ready;
    }, world);
    const switchMs = idx === 0 && world === 0 ? bootMs : Math.round(performance.now() - switch0);
    const { gaps, cpu, allocBytes, allocFrames, gpu, ...run } = await page.evaluate(fly, { profile });
    const sorted = gaps.toSorted((a, b) => a - b), p95 = sorted[Math.floor(gaps.length * 0.95)], median = sorted[gaps.length >> 1];
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length, dropped = gaps.filter((ms, i) => ms + Math.min(gaps[i - 1] ?? ms, gaps[i + 1] ?? ms) > 42).length;
    const cpuMs = cpu.length ? +(cpu.reduce((a, b) => a + b, 0) / cpu.length).toFixed(2) : 0;
    const allocKB = allocFrames ? +(allocBytes / allocFrames / 1024).toFixed(1) : null;
    rows[`World ${world + 1}`] = { ...run, switchMs, cpuMs, ...(allocKB !== null ? { allocKB } : {}), median: +median.toFixed(2), p95: +p95.toFixed(2), mean: +mean.toFixed(2), dropped, ...gpu };
    if (run.act !== 'departed') problems.push(`World ${world + 1} stopped at "${run.act}"`);
    if (run.peak > TRIANGLES) problems.push(`World ${world + 1} draws ${run.peak} triangles`);
    if (run.calls > CALLS) problems.push(`World ${world + 1} issues ${run.calls} draw calls (cap ${CALLS})`);
    if (switchMs > SWITCH_MS) problems.push(`World ${world + 1} switch took ${switchMs} ms (cap ${SWITCH_MS})`);
    if (run.broken || run.errors) problems.push(`World ${world + 1}: ${run.broken} broken pictures, ${run.errors} GL errors`);
    if (ultra) continue;
    if (cpuMs > CPU_MS) problems.push(`World ${world + 1}: mean CPU ${cpuMs} ms (cap ${CPU_MS})`);
    if (allocKB !== null && allocKB > ALLOC_KB) problems.push(`World ${world + 1}: heap alloc ${allocKB} KB/frame (cap ${ALLOC_KB})`);
    if (engine === 'chromium' && p95 > P95 + 0.05) problems.push(`World ${world + 1}: p95 ${p95.toFixed(2)} ms`);
    if (mean > 17 || dropped > gaps.length / 100) problems.push(`World ${world + 1}: ${mean.toFixed(2)} ms a frame, ${dropped} of ${gaps.length} missed`);
  }
} finally {
  await shut(browser);
  await server.close();
}
console.table(rows);
for (const p of problems) console.error(p);
process.exit(problems.length ? 1 : 0);
