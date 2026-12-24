// Drives the traced prototype along its run with held keys and photographs it, headless on the real GPU.
//
//   node scripts/traced-shoot.mjs <outdir> [--size 1440x900] [--dpr 1] [--every 2] [--video] [--stats] [--keys]
//                                 [--only k1,k2] [--tilt 25] [--suffix=-25]
//     frames every `--every` seconds of world time along the route; --video saves 30 fps frames for ffmpeg;
//     --keys photographs the plan's views from fixed eyes instead (--only picks some by name); --stats measures the
//     start and the end; --tilt leans the ring to that many degrees instead of the plan's.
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
    keys: { type: 'boolean', default: false },
    tilt: { type: 'string', default: '' },
    suffix: { type: 'string', default: '' },
  },
});
const out = path.resolve(positionals[0] ?? 'tmp/traced/shots');
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);

// The run, as a player steers it: waypoints in engine metres (x east, z south), reached by holding W and tapping
// A or D. It starts 4 km north-north-west, low over the sea, with the whole ring in view, runs fast across open
// water through the Shards under the tear, then in under the glass to the landing in the bay. No cut, no loading.
const ROUTE = [[400, -900], [800, -620], [1100, -420], [1270, -300], [1290, -275]];
// The plan's views, from fixed eyes: [name, eye, look, fov, craft x, z, yaw].
const KEYS = [
  ['harbour', [1520, 16, -300], [700, 230, -560], 82, 1480, -315, Math.PI / 2],
  ['ledge', [1250, 5, -215], [500, 330, -640], 86, 1235, -235, Math.PI * 0.6],
  ['far-ne', [2600, 25, -2900], [300, 600, -300], 56, 2560, -2860, Math.PI * 0.2],
  ['far-s', [2200, 30, 3300], [0, 500, -300], 56, 2170, 3260, Math.PI * 0.8],
  ['up', [1098, 4, -176], [1098, 600, -179], 90, 1098, -200, Math.PI / 2],
  ['out', [900, 8, -900], [1250, 330, 0], 80, 890, -870, Math.PI * 1.1],
  // close over the glass, for the rain that lies in it
  ['over', [300, 195, -166], [500, 205, -250], 60, 2600, -2860, 0],
  ['crown', [120, 1345, -1375], [-60, 1270, -1425], 60, 2600, -2860, 0],
  ['saddle', [1800, 25, -470], [1490, 70, -90], 62, 2600, -2860, 0],
  ['west', [-1000, 20, -560], [-1450, 90, -90], 62, 2600, -2860, 0],
  // the harbour's mass renders, from their own eyes (their horizontal field made vertical for 16:10)
  ['quay', [1295.2, 5.4, -262.2], [903.1, 83.8, -270.0], 55.3, 1430, -262, Math.PI / 2],
  ['water', [1163.6, 2.2, -416.3], [775.6, 87.6, -369.7], 48.8, 1300, -440, Math.PI / 2],
  ['wide', [1080.9, 60, -801.2], [736.8, 100.0, -601.2], 47.3, 1200, -880, Math.PI / 2],
  ['arrive', [900, 9, -900], [766.3, 123.6, -540.9], 58.7, 950, -1040, Math.PI],
  ['far', [3600, 40, -4200], [3333.4, 81.0, -3904.7], 39.7, 3700, -4310, Math.PI],
];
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
  await page.goto(`http://localhost:${port}/cyberworlds/proto/traced/index.html${values.tilt ? `?tilt=${values.tilt}` : ''}`);
  await page.waitForFunction(() => window.__view?.ready, null, { timeout: 90000 });
  await page.evaluate(() => window.__view.advance(0.2));
  await page.waitForTimeout(500);
  if (values.stats) {
    const s = await page.evaluate(() => window.__view.stats(40));
    console.log('stats start', JSON.stringify(s));
  }
  console.log('plan', JSON.stringify(await page.evaluate(() => window.__view.plan)));
  if (values.keys) {
    for (const [name, eye, look, fov, cx, cz, yaw] of KEYS) {
      if (values.only && !values.only.split(',').includes(name)) continue;
      await page.evaluate(([x, z, y]) => window.__view.place(x, z, y), [cx, cz, yaw]);
      await page.evaluate(() => window.__view.advance(0.5));
      await page.evaluate(([e, l, f]) => window.__view.camera(e, l, f), [eye, look, fov]);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.screenshot({ path: path.join(out, `${name}${values.suffix}.jpg`), type: 'jpeg', quality: 92 });
      if (values.stats) console.log('stats', name, JSON.stringify(await page.evaluate(() => window.__view.stats(30))));
    }
    ROUTE.length = 0;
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
  if (values.stats && !values.keys) console.log('stats end', JSON.stringify(await page.evaluate(() => window.__view.stats(40))));
} finally {
  await shut(browser);
  await server.close();
}
