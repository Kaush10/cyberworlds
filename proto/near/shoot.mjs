// Frames, unplanned frames and GPU cost of the near view of World I, headless on the real GPU.
//
//   node proto/near/shoot.mjs <out folder> [--views target,ledge] [--unplanned 5] [--seed 1] [--profile] [--size 1440x900] [--dpr 2]
//
// Unplanned frames: a seeded walk picks the place and the look; nobody composes them.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from '../../scripts/browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    views: { type: 'string', default: 'target' },
    unplanned: { type: 'string', default: '0' },
    seed: { type: 'string', default: '1' },
    size: { type: 'string', default: '1440x900' },
    dpr: { type: 'string', default: '2' },
    profile: { type: 'boolean', default: false },
    sheet: { type: 'boolean', default: false },
    q: { type: 'string', default: 'high' },
  },
});
const out = path.resolve(positionals[0] ?? 'tmp/near');
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(values.dpr) });
  await watch(page, problems);
  page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 2000)));
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`http://localhost:${port}/cyberworlds/proto/near/index.html?script&q=${values.q}`);
  await page.waitForFunction(() => window.near?.ready, null, { timeout: 90000 });
  console.log('stats', JSON.stringify(await page.evaluate(() => window.near.stats)));
  const step = (s) => page.evaluate((s) => window.near.step(s), s);
  for (const v of values.views.split(',').filter(Boolean)) {
    await page.evaluate((v) => window.near.view(v), v);
    await step(0.5);
    const file = path.join(out, `${v}.png`);
    await page.screenshot({ path: file });
    console.log(file, JSON.stringify(await page.evaluate(() => window.near.read())));
  }
  let s = Number(values.seed) * 7919;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 1; i <= Number(values.unplanned); i++) {
    // A player's places: on the water off the ledge, on the ledge, low over it; looking anywhere but straight down.
    const where = rnd();
    const sAlong = -60 + rnd() * 260;
    const outM = where < 0.45 ? 22 + rnd() * 45 : where < 0.8 ? 6 + rnd() * 16 : 3 + rnd() * 30;
    const y = where < 0.45 ? 0.8 + rnd() * 2 : where < 0.8 ? 3 + rnd() * 1.5 : 6 + rnd() * 20;
    const yaw = (rnd() - 0.5) * Math.PI * 2;
    const pitch = (rnd() - 0.35) * 0.6;
    await page.evaluate((a) => window.near.place(...a), [sAlong, outM, y, yaw, pitch, 55]);
    await step(0.4);
    const file = path.join(out, `unplanned-${values.seed}-${i}.png`);
    await page.screenshot({ path: file });
    console.log(file, JSON.stringify({ s: +sAlong.toFixed(1), out: +outM.toFixed(1), y: +y.toFixed(1), yaw: +yaw.toFixed(2), pitch: +pitch.toFixed(2) }));
  }
  if (values.sheet) {
    const n = await page.evaluate(() => window.near.sheetCount);
    for (let i = 0; i < n; i++)
      for (const [k, yaw] of [0, 2.1, 4.2].entries()) {
        const name = await page.evaluate(([i, y]) => window.near.sheet(i, y), [i, yaw]);
        await step(0.3);
        await page.screenshot({ path: path.join(out, `sheet-${String(i).padStart(2, '0')}-${name}-${k}.png`) });
      }
  }
  if (values.profile) {
    await page.evaluate(() => window.near.view('target'));
    for (const empty of [true, false, true, false]) {
      await page.evaluate((e) => window.near.empty(e), empty);
      console.log(`profile ${empty ? 'empty' : 'near '}`, JSON.stringify(await page.evaluate(() => window.near.profile(90))));
    }
  }
  await page.close();
} finally {
  await shut(browser);
  await server.close();
}
if (problems.length) console.log('problems:\n' + problems.join('\n'));
process.exit(problems.length ? 1 : 0);
