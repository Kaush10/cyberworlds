// Build first. Does the picture hold still? In each world the clock is taken over and frames are drawn one by one, first
// through a steady turn and then while Interact is struck five times a second. Every frame is read back whole.
//   step     the most the mean brightness changes from one frame to the next, of 255
//   strobe   the most one frame stands out from the mean of the frames before and after it
//   press    the same, while Interact is struck
//   shimmer  how far the average pixel stands out in that way while the Voyager lies still
//   judder   at 144 Hz, how unevenly the eye moves: the spread of its steps over their mean
//   apart    share of pixels that differ by over 24 levels between the two depth modes after the same flight
// Then each world is flown from its beginning to its end, by what the goal plate asks for, at 30 frames a second:
//   flash    the most the whole screen goes lighter and back, or darker and back, within a fifth of a second
// Reversed depth is what a desktop card gives. The other pass takes it away, as an older browser does.
//   node scripts/flicker.mjs [--worlds=1,4] [--out=folder of the build] [--report] [--pictures=folder]
import { mkdir } from 'node:fs/promises';
import { build, preview } from 'vite';
import { launch, shut, watch } from './browser.mjs';

const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const worlds = (option('worlds') ?? '1,2,3,4,5,6,7').split(',').map((n) => n - 1);
const outDir = option('out') ?? 'dist';
const pictures = option('pictures');
/** A strobe of one level of 255 cannot be seen. */
const LIMIT = { step: 2, strobe: 1, press: 1, shimmer: 1, judder: 0.12, apart: 0.01 };
/** A tenth of white and back is what the web's own rule for safety calls one flash. A flight may not come near it. */
const FLASH = 12;
const [WIDE, HIGH] = [960, 600];

if (pictures) await mkdir(pictures, { recursive: true });
const pilot = await build({ logLevel: 'error', configFile: false, build: { write: false, lib: { entry: 'src/sim/world/pilot.ts', name: 'Pilot', formats: ['iife'] } } });
const server = await preview({ logLevel: 'error', preview: { port: 0 }, build: { outDir } });
const url = `http://localhost:${server.httpServer.address().port}/cyberworlds/?probe`;
const failures = [];
const rows = new Map(), flights = new Map();

/** In the page: draws so many frames of the held world and says how they differ. */
async function look({ frames, rate = 60, press = false, still = false }) {
  const { play, renderer } = window.journey.held;
  const gl = renderer.getContext();
  const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
  const data = new Uint8Array(w * h * 4);
  const means = [], eyes = [];
  let before, last, shimmer = 0;
  for (let i = 0; i < frames; i++) {
    const signal = press && i % 12 < 4;
    play.advance(1 / rate, () => ({ steer: still ? 0 : 0.35, throttle: still ? 0 : 0.6, rise: false, sink: false, leap: false, signal }));
    play.draw(1 / rate);
    const { x, y, z } = play.camera.position;
    eyes.push([x, y, z]);
    if (rate !== 60) continue;
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
    const now = new Uint8Array(w * h);
    let sum = 0;
    for (let p = 0, q = 0; p < now.length; p++, q += 4) sum += now[p] = (data[q] * 54 + data[q + 1] * 183 + data[q + 2] * 19) >> 8;
    means.push(sum / now.length);
    if (before) {
      let off = 0;
      for (let p = 0; p < now.length; p++) off += Math.abs(2 * last[p] - before[p] - now[p]);
      shimmer += off / 2 / now.length / (frames - 2);
    }
    [before, last] = [last, now];
    if (i % 20 === 0) await new Promise((r) => setTimeout(r));
  }
  const steps = eyes.slice(1).map((e, i) => Math.hypot(...e.map((v, k) => v - eyes[i][k])));
  const uneven = steps.slice(2).map((s, i) => Math.abs(steps[i + 1] - (steps[i] + s) / 2));
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const most = (a) => Math.max(0, ...a);
  let picture = '';
  for (let p = 0; last && p < last.length; p += 8192) picture += String.fromCharCode(...last.subarray(p, p + 8192));
  return {
    step: most(means.slice(1).map((m, i) => Math.abs(m - means[i]))),
    strobe: most(means.slice(2).map((m, i) => Math.abs(means[i + 1] - (means[i] + m) / 2))),
    shimmer,
    judder: mean(uneven) / Math.max(mean(steps), 1e-6),
    picture: btoa(picture),
  };
}

/** In the page: flies the held world to its end and says when the whole screen flashed most. */
async function fly() {
  const { play, renderer } = window.journey.held;
  const { state, world: { plan } } = play.realm;
  const gl = renderer.getContext();
  const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
  const data = new Uint8Array(w * h * 4), means = [];
  const worst = { flash: 0, at: 0 };
  while (state.story.act !== 'departed' && state.time < 400) {
    play.advance(1 / 30, (s) => window.Pilot.followGoal(plan, s));
    play.draw(1 / 30);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
    let sum = 0;
    for (let q = 0; q < data.length; q += 12) sum += data[q] * 54 + data[q + 1] * 183 + data[q + 2] * 19;
    means.push(sum / 256 / (data.length / 12));
    const [a, , , m, , , b] = means.slice(-7);
    const flash = Math.max(Math.min(m - a, m - b), Math.min(a - m, b - m));
    if (flash > worst.flash) Object.assign(worst, { flash, at: state.time - 0.1 });
    if (means.length % 30 === 0) await new Promise((r) => setTimeout(r));
  }
  if (state.story.act !== 'departed') throw new Error(`${plan.id} stopped at ${state.story.act}`);
  return worst;
}

/** The game in a page of its own, its clock taken over before any world has come, so that every pass flies from the same first instant. */
async function open(browser, size, depth) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
  page.setDefaultTimeout(150_000);
  await watch(page, failures);
  await page.addInitScript({ content: `${[pilot].flat()[0].output[0].code};window.Pilot = Pilot;` });
  if (depth === 'standard') await page.addInitScript(() => {
    const real = WebGL2RenderingContext.prototype.getExtension;
    WebGL2RenderingContext.prototype.getExtension = function (name) { return name === 'EXT_clip_control' ? null : real.call(this, name); };
  });
  return page;
}
async function start(page) {
  await page.goto(url);
  await page.evaluate(() => { window.journey.live = () => {}; });
  await page.waitForFunction(() => window.journey.held && !window.journey.between);
}
async function enter(page, world, depth) {
  await page.evaluate((n) => { if (window.journey.held.world !== n) void window.journey.go(n); }, world);
  await page.waitForFunction((n) => {
    const { held, between, crossing } = window.journey;
    return held?.world === n && !between && !crossing.up && held.play.realm.whole !== false && held.play.realm.pipeline.ready;
  }, world);
  const reversed = await page.evaluate(() => window.journey.held.renderer.capabilities.reversedDepthBuffer);
  if (reversed !== (depth === 'reversed')) failures.push(`${depth}: the page draws with ${reversed ? 'reversed' : 'standard'} depth`);
}

async function flight(depth, some) {
  const browser = await launch();
  try {
    const page = await open(browser, { width: 400, height: 250 }, depth);
    await start(page);
    for (const world of some) {
      await enter(page, world, depth);
      flights.set(`${world + 1} ${depth}`, await page.evaluate(fly));
    }
  } finally {
    await shut(browser);
  }
}

async function pass(depth, some) {
  const browser = await launch();
  try {
    const page = await open(browser, { width: WIDE, height: HIGH }, depth);
    await start(page);
    for (const world of some) {
      await enter(page, world, depth);
      await page.evaluate(look, { frames: 40 });
      const turn = await page.evaluate(look, { frames: 110 });
      const press = await page.evaluate(look, { frames: 110, press: true });
      await page.evaluate(look, { frames: 420, rate: 144, still: true });
      const rest = await page.evaluate(look, { frames: 30, still: true });
      if (pictures) await page.screenshot({ path: `${pictures}/${world + 1}-${depth}.png` });
      const { judder } = await page.evaluate(look, { frames: 100, rate: 144 });
      const row = { step: Math.max(turn.step, press.step), strobe: turn.strobe, press: press.strobe, shimmer: rest.shimmer, judder };
      rows.set(`${world + 1} ${depth}`, { ...row, picture: Buffer.from(press.picture, 'base64') });
    }
  } finally {
    await shut(browser);
  }
}

try {
  const [some, rest] = [worlds.filter((_, i) => i % 2 === 0), worlds.filter((_, i) => i % 2)];
  await Promise.all([some, rest].filter((w) => w.length).flatMap((w) => [pass('reversed', w), pass('standard', w)]));
  for (const depth of ['reversed', 'standard']) await Promise.all([0, 1, 2].map((lane) => worlds.filter((_, i) => i % 3 === lane)).filter((w) => w.length).map((w) => flight(depth, w)));
} finally {
  await server.httpServer.close();
}
for (const world of worlds) {
  const [a, b] = ['reversed', 'standard'].map((depth) => rows.get(`${world + 1} ${depth}`));
  const apart = a.picture.reduce((n, v, i) => n + (Math.abs(v - b.picture[i]) > 24), 0) / a.picture.length;
  for (const row of [a, b]) {
    delete row.picture;
    row.apart = apart;
  }
}
console.table(Object.fromEntries([...rows].sort(([a], [b]) => a.localeCompare(b)).map(([name, row]) => {
  for (const [what, most] of Object.entries(LIMIT)) if (row[what] > most) failures.push(`world ${name}: ${what} ${row[what].toFixed(3)} over ${most}`);
  return [name, Object.fromEntries(Object.entries(row).map(([k, v]) => [k, +v.toFixed(3)]))];
})));
console.table(Object.fromEntries([...flights].sort(([a], [b]) => a.localeCompare(b)).map(([name, { flash, at }]) => {
  if (flash > FLASH) failures.push(`world ${name}: the screen flashes by ${flash.toFixed(1)} of 255 at ${at.toFixed(1)} s`);
  return [name, { flash: +flash.toFixed(2), at: +at.toFixed(1) }];
})));
for (const f of failures) console.error(f);
process.exit(failures.length && !process.argv.includes('--report') ? 1 : 0);
