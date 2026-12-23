// Photographs the harbour page from the offline renders' views, headless on the real GPU.
//
//   node scripts/harbour-shoot.mjs <outdir> [--views water,quay] [--size 1440x900] [--dpr 2] [--risen 0] [--stats]
//   --look x,y,z,dx,dy,dz,hfov[,name] adds a free view (engine axes); repeatable.
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut } from './browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    views: { type: 'string', default: 'water,quay,wide,arrive,far' },
    size: { type: 'string', default: '1440x900' },
    dpr: { type: 'string', default: '2' },
    risen: { type: 'string', default: '0' },
    stats: { type: 'boolean', default: false },
    look: { type: 'string', multiple: true, default: [] },
  },
});
const out = path.resolve(positionals[0] ?? 'tmp/harbour/shots');
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(values.dpr) });
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && console.log(`[${m.type()}] ${m.text().slice(0, 1500)}`));
  page.on('pageerror', (e) => console.log(`[page] ${e.stack?.slice(0, 1200)}`));
  await page.goto(`http://localhost:${port}/cyberworlds/proto/harbour/index.html?risen=${values.risen}`);
  await page.waitForFunction(() => window.__harbour?.ready, null, { timeout: 120000 });
  await page.evaluate(() => window.__harbour.hold(3));
  const shots = values.views ? values.views.split(',').map((v) => [v, null]) : [];
  for (const l of values.look) {
    const p = l.split(',');
    shots.push([p[7] ?? `look-${shots.length}`, p.slice(0, 7).map(Number)]);
  }
  for (const [name, look] of shots) {
    if (look) await page.evaluate((a) => window.__harbour.look(a.slice(0, 3), a.slice(3, 6), a[6]), look);
    else await page.evaluate((v) => window.__harbour.view(v), name);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
    await page.screenshot({ path: path.join(out, `${name}.png`) });
    if (values.stats) console.log('stats', name, JSON.stringify(await page.evaluate(() => window.__harbour.stats(40))));
  }
} finally {
  await shut(browser);
}
process.exit(); // the server would wait for connections the browser never closed
