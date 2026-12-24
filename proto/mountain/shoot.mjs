// Frames and GPU cost of World V in the game's renderer, headless on the real GPU.
//
//   node proto/mountain/shoot.mjs <out folder> [--views arrival,lip] [--q high|medium] [--size 1440x900] [--dpr 2] [--profile]
//                                 [--drop metres] [--at "x,y,z>x,y,z>fov;..."]
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from '../../scripts/browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    views: { type: 'string', default: 'arrival' },
    at: { type: 'string', default: '' },
    q: { type: 'string', default: 'high' },
    size: { type: 'string', default: '1440x900' },
    dpr: { type: 'string', default: '2' },
    drop: { type: 'string', default: '' },
    profile: { type: 'boolean', default: false },
  },
});
const out = path.resolve(positionals[0] ?? 'tmp/mountain/shots');
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
setTimeout(() => shut(browser).finally(() => process.exit(2)), 5 * 60e3).unref();
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(values.dpr) });
  await watch(page, problems);
  const t0 = Date.now();
  await page.goto(`http://localhost:${port}/cyberworlds/proto/mountain/index.html?q=${values.q}&script`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.mountain?.ready, null, { timeout: 90000 });
  console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const shot = async (name) => {
    if (values.drop) await page.evaluate((d) => window.mountain.drop(d), Number(values.drop));
    await page.evaluate(() => window.mountain.step(0.1));
    await page.waitForFunction(() => window.mountain.ready);
    await page.evaluate(() => window.mountain.step(0.05));
    const file = path.join(out, `${name}.png`);
    await page.screenshot({ path: file });
    console.log(file, values.profile ? JSON.stringify(await page.evaluate(() => window.mountain.profile(30))) : '');
  };
  for (const name of values.views.split(',').filter(Boolean)) {
    await page.evaluate((v) => window.mountain.view(v), name);
    await shot(name);
  }
  for (const [k, spec] of values.at.split(';').filter(Boolean).entries()) {
    const [eye, to, fov] = spec.split('>');
    await page.evaluate(([e, t, f]) => window.mountain.eye(e, t, f), [eye.split(',').map(Number), to.split(',').map(Number), Number(fov ?? 70)]);
    await shot(`at-${k}`);
  }
} catch (e) {
  problems.push(e.message.split('\n')[0]);
}
for (const p of new Set(problems)) console.log('  ', p);
await Promise.all([shut(browser), Promise.race([server.close(), new Promise((r) => setTimeout(r, 3000))])]);
process.exit(problems.length ? 1 : 0);
