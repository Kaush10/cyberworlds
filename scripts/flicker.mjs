// Build first. Does the picture hold still? In each world the clock is taken over and frames are drawn one by one: through
// a steady turn, and again while the player presses Interact five times a second. Every frame is read back whole.
//   step     the most the mean brightness changes from one frame to the next, of 255
//   strobe   the most one frame stands out from the mean of the frames before and after it
//   shimmer  how far the average pixel does
//   judder   at 144 Hz, how unevenly the eye moves: the spread of its steps over their mean
// Reversed depth is what a desktop card gives; the second pass takes it away, as an older browser does.
//   node scripts/flicker.mjs [--worlds=1,4] [--out=folder of the build] [--report]
import { preview } from 'vite';
import { launch, shut, watch } from './browser.mjs';

const option = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const worlds = (option('worlds') ?? '1,2,3,4,5,6,7').split(',').map((n) => n - 1);
const outDir = option('out') ?? 'dist';
/** What a frame may do. A strobe of one level cannot be seen; the presses may add no more than that either. */
const LIMIT = { step: 2, strobe: 1, press: 1, shimmer: 2.5, judder: 0.12 };

const server = await preview({ logLevel: 'error', preview: { port: 0 }, build: { outDir } });
const url = `http://localhost:${server.httpServer.address().port}/cyberworlds/?probe`;
const failures = [];
const lines = [];

/** Runs in the page: draws `frames` frames of the held world at `rate` and says how they differ. */
async function look({ frames, rate, press }) {
  const { play, renderer } = window.journey.held;
  const gl = renderer.getContext();
  const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
  const data = new Uint8Array(w * h * 4);
  let before, last;
  const means = [], eyes = [];
  let shimmer = 0;
  for (let i = 0; i < frames; i++) {
    play.advance(1 / rate, () => ({ steer: 0.35, throttle: 0.6, leap: false, signal: press && i % 12 < 4 }));
    play.draw(1 / rate);
    const at = play.camera.position;
    eyes.push([at.x, at.y, at.z]);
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
    before = last;
    last = now;
    if (i % 20 === 0) await new Promise((r) => setTimeout(r));
  }
  const steps = eyes.slice(1).map((e, i) => Math.hypot(...e.map((v, k) => v - eyes[i][k])));
  const uneven = steps.slice(2).map((s, i) => Math.abs(steps[i + 1] - (steps[i] + s) / 2));
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const most = (a) => Math.max(0, ...a);
  return {
    step: most(means.slice(1).map((m, i) => Math.abs(m - means[i]))),
    strobe: most(means.slice(2).map((m, i) => Math.abs(means[i + 1] - (means[i] + m) / 2))),
    shimmer,
    judder: mean(uneven) / Math.max(mean(steps), 1e-6),
  };
}

async function pass(depth, some) {
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 });
    await watch(page, failures);
    if (depth === 'standard') await page.addInitScript(() => {
      const real = WebGL2RenderingContext.prototype.getExtension;
      WebGL2RenderingContext.prototype.getExtension = function (name) { return name === 'EXT_clip_control' ? null : real.call(this, name); };
    });
    await page.goto(url);
    await page.waitForFunction(() => window.journey?.held && !window.journey.between);
    for (const world of some) {
      if (world) await page.evaluate((n) => window.journey.go(n), world);
      else await page.evaluate(() => window.journey.wake());
      await page.waitForFunction((n) => window.journey.held?.world === n && !window.journey.between && !window.journey.crossing.up && window.journey.held.play.realm.whole !== false && window.journey.held.play.realm.pipeline.ready, world, { timeout: 60000 });
      const reversed = await page.evaluate(() => {
        window.journey.live = () => {};
        return window.journey.held.renderer.capabilities.reversedDepthBuffer;
      });
      if (reversed !== (depth === 'reversed')) failures.push(`${depth}: the page draws with ${reversed ? 'reversed' : 'standard'} depth`);
      await page.evaluate(look, { frames: 60, rate: 60, press: false });
      const turn = await page.evaluate(look, { frames: 150, rate: 60, press: false });
      const press = await page.evaluate(look, { frames: 150, rate: 60, press: true });
      const { judder } = await page.evaluate(look, { frames: 144, rate: 144, press: false });
      const row = { world: world + 1, depth, step: Math.max(turn.step, press.step), strobe: turn.strobe, press: press.strobe, shimmer: Math.max(turn.shimmer, press.shimmer), judder };
      lines.push(row);
      for (const [name, most] of Object.entries(LIMIT)) if (row[name] > most) failures.push(`world ${world + 1}, ${depth} depth: ${name} ${row[name].toFixed(2)} over ${most}`);
    }
  } finally {
    await shut(browser);
  }
}

try {
  await Promise.all([pass('reversed', worlds), pass('standard', worlds)]);
} finally {
  await server.httpServer.close();
}
lines.sort((a, b) => a.world - b.world || a.depth.localeCompare(b.depth));
console.table(lines.map((l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v]))));
for (const f of failures) console.error(f);
process.exit(failures.length && !process.argv.includes('--report') ? 1 : 0);
