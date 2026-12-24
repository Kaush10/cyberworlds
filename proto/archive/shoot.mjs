// Frames and GPU cost of World IV in the game's renderer, headless on the real GPU.
//
//   node proto/archive/shoot.mjs <out folder> [--views great,canal] [--q high|medium] [--size 1440x810] [--dpr 2] [--profile]
//                                [--after] [--t 20] [--at "x,y,z>x,y,z>fov;..."]
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from '../../scripts/browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    views: { type: 'string', default: 'great' },
    at: { type: 'string', default: '' },
    q: { type: 'string', default: 'high' },
    size: { type: 'string', default: '1440x810' },
    dpr: { type: 'string', default: '2' },
    t: { type: 'string', default: '20' },
    after: { type: 'boolean', default: false },
    profile: { type: 'boolean', default: false },
  },
});
const out = path.resolve(positionals[0] ?? 'tmp/archive');
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(values.dpr) });
  await watch(page, problems);
  const t0 = Date.now();
  await page.goto(`http://localhost:${port}/cyberworlds/proto/archive/index.html?q=${values.q}&script&t=${values.t}${values.after ? '&after' : ''}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.archive?.ready, null, { timeout: 60000 });
  console.log(`first view ready in ${((Date.now() - t0) / 1000).toFixed(1)} s (dev server, cold)`);
  const shot = async (name) => {
    await page.evaluate(() => window.archive.step(0.05));
    const file = path.join(out, `${name}${values.q === 'high' ? '' : `-${values.q}`}.png`);
    await page.screenshot({ path: file });
    console.log(file, values.profile ? JSON.stringify(await page.evaluate(() => window.archive.profile(40))) : '');
  };
  for (const v of values.views.split(',').filter(Boolean)) {
    await page.evaluate((v) => window.archive.view(v), v);
    await shot(v);
  }
  let i = 0;
  for (const s of values.at.split(';').filter(Boolean)) {
    const [eye, to, fov] = s.split('>').map((p) => p.split(',').map(Number));
    await page.evaluate(([e, t, f]) => window.archive.eye(e, t, f), [eye, to, fov?.[0] ?? 70]);
    await shot(`at-${++i}`);
  }
  await page.close();
} finally {
  await shut(browser);
  await server.close();
}
if (problems.length) console.log('problems:\n' + problems.join('\n'));
process.exit(problems.length ? 1 : 0);
