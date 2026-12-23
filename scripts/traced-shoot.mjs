// Drives the traced prototype along its run with held keys and photographs it, headless on the real GPU.
//
//   node scripts/traced-shoot.mjs <outdir> [--size 1440x900] [--dpr 1] [--every 2] [--video]
//     frames every `--every` seconds of world time along the route; --video saves 60 fps frames for ffmpeg.
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut } from './browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    size: { type: 'string', default: '1440x900' },
    dpr: { type: 'string', default: '1' },
    every: { type: 'string', default: '2' },
    video: { type: 'boolean', default: false },
    stats: { type: 'boolean', default: false },
    only: { type: 'string', default: '' },
    seconds: { type: 'string', default: '0' },
  },
});
const out = path.resolve(positionals[0] ?? 'tmp/traced/shots');
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);

// The run, as a player steers it: waypoints in engine metres, reached by holding W and tapping A or D.
// It starts 4 km out, low over the sea, with the whole ring in view, runs fast across open water, slows at the
// west foot and passes between its two piers, under the ring, and out the other side. No cut, no loading.
const ROUTE = [[-560, 520], [-330, 172], [400, 172]];
const wrap = (a) => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
function steer(s, wp) {
  const dx = wp[0] - s.x;
  const dz = wp[1] - s.z;
  const off = wrap(Math.atan2(-dx, -dz) - s.yaw - s.yawRate * 0.3);
  const keys = ['KeyW'];
  if (off > 0.05) keys.push('KeyA');
  if (off < -0.05) keys.push('KeyD');
  return { keys, dist: Math.hypot(dx, dz) };
}

const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(values.dpr) });
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && console.log(`[${m.type()}] ${m.text().slice(0, 1500)}`));
  page.on('pageerror', (e) => console.log(`[page] ${e.stack?.slice(0, 1200)}`));
  await page.goto(`http://localhost:${port}/cyberworlds/proto/traced/index.html`);
  await page.waitForFunction(() => window.__view?.ready, null, { timeout: 90000 });
  await page.evaluate(() => window.__view.advance(0.2));
  await page.waitForTimeout(500);
  if (values.stats) {
    const s = await page.evaluate(() => window.__view.stats(40));
    console.log('stats', JSON.stringify(s));
  }
  const tick = values.video ? 1 / 30 : Number(values.every);
  const STEP = values.video ? 1 / 30 : 0.1;
  let shot = 0;
  let clock = 0;
  let next = values.video ? 0 : tick * 0.5;
  let wpi = 0;
  const limit = Number(values.seconds ?? 0) || 1e9;
  while (wpi < ROUTE.length && clock < limit) {
    const st = await page.evaluate(() => window.__view.read());
    const { keys, dist } = steer(st, ROUTE[wpi]);
    if (dist < Math.max(9, st.speed * 0.35)) {
      wpi++;
      continue;
    }
    await page.evaluate(([d, k]) => window.__view.advance(d, k), [STEP, keys]);
    clock += STEP;
    if (clock >= next - 1e-6) {
      next += tick;
      shot++;
      const name = values.video ? `v${String(shot).padStart(4, '0')}.jpg` : `f${String(shot).padStart(2, '0')}.jpg`;
      if (!values.only || values.only.split(',').includes(String(shot))) {
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        await page.screenshot({ path: path.join(out, name), type: 'jpeg', quality: values.video ? 92 : 90 });
      }
    }
  }
  console.log('shots', shot, await page.evaluate(() => JSON.stringify(window.__view.read())));
} finally {
  await shut(browser);
  await server.close();
}
