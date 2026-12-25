// Build first. Does the picture hold still? In each world the clock is taken over and frames are drawn one by one, first
// through a steady turn and then while Interact is struck five times a second. Every frame is read back whole.
//   step     the most the mean brightness changes from one frame to the next, of 255
//   strobe   the most one frame stands out from the mean of the frames before and after it
//   press    the same, while Interact is struck
//   shimmer  how far the average pixel stands out in that way while the Voyager lies still
//   judder   at 144 Hz, how unevenly the eye moves: the spread of its steps over their mean
//   apart    share of pixels that differ by over 24 levels between the two depth modes after the same flight
// Reversed depth is what a desktop card gives. The other pass takes it away, as an older browser does.
//   node scripts/flicker.mjs [--worlds=1,4] [--out=folder of the build] [--report] [--pictures=folder]
import { mkdir } from 'node:fs/promises';
import { preview } from 'vite';
import { launch, shut, watch } from './browser.mjs';

const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const worlds = (option('worlds') ?? '1,2,3,4,5,6,7').split(',').map((n) => n - 1);
const outDir = option('out') ?? 'dist';
const pictures = option('pictures');
/** A strobe of one level of 255 cannot be seen. */
const LIMIT = { step: 2, strobe: 1, press: 1, shimmer: 1, judder: 0.12, apart: 0.01 };
const [WIDE, HIGH] = [960, 600];

if (pictures) await mkdir(pictures, { recursive: true });
const server = await preview({ logLevel: 'error', preview: { port: 0 }, build: { outDir } });
const url = `http://localhost:${server.httpServer.address().port}/cyberworlds/?probe`;
const failures = [];
const rows = new Map();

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

async function pass(depth, some) {
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: WIDE, height: HIGH }, deviceScaleFactor: 1 });
    await watch(page, failures);
    if (depth === 'standard') await page.addInitScript(() => {
      const real = WebGL2RenderingContext.prototype.getExtension;
      WebGL2RenderingContext.prototype.getExtension = function (name) { return name === 'EXT_clip_control' ? null : real.call(this, name); };
    });
    await page.goto(url);
    // Taken over before any world has come, so both passes fly from the same first instant.
    await page.evaluate(() => { window.journey.live = () => {}; });
    await page.waitForFunction(() => window.journey.held && !window.journey.between);
    for (const world of some) {
      if (world) await page.evaluate((n) => void window.journey.go(n), world);
      await page.waitForFunction((n) => {
        const { held, between, crossing } = window.journey;
        return held?.world === n && !between && !crossing.up && held.play.realm.whole !== false && held.play.realm.pipeline.ready;
      }, world, { timeout: 60000 });
      const reversed = await page.evaluate(() => window.journey.held.renderer.capabilities.reversedDepthBuffer);
      if (reversed !== (depth === 'reversed')) failures.push(`${depth}: the page draws with ${reversed ? 'reversed' : 'standard'} depth`);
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
for (const f of failures) console.error(f);
process.exit(failures.length && !process.argv.includes('--report') ? 1 : 0);
