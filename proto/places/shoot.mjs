// Frames and GPU cost of World I's places beyond the harbour, headless on the real GPU.
//
//   node proto/places/shoot.mjs <out folder> [view,view,...] [--q high|medium] [--size 1664x936] [--dpr 1] [--profile]
//                               [--eye x,y,z --dir x,y,z --fov 80 --set '{"lean":25}' --name odd]
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from '../../scripts/browser.mjs';
import { VIEWS } from './views.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { q: { type: 'string', default: 'high' }, size: { type: 'string', default: '1664x936' }, dpr: { type: 'string', default: '1' }, profile: { type: 'boolean', default: false }, eye: { type: 'string' }, dir: { type: 'string' }, fov: { type: 'string', default: '80' }, set: { type: 'string', default: '{}' }, name: { type: 'string', default: 'odd' } },
});
const out = path.resolve(positionals[0] ?? 'tmp/places');
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const list = (s) => s.split(',').map(Number);
const shots = (positionals[1] ?? '').split(',').filter(Boolean).flatMap((n) => Object.keys(VIEWS).filter((k) => k === n || k.startsWith(`${n}-`)).map((k) => [k, VIEWS[k]]));
if (values.eye) shots.push([values.name, { eye: list(values.eye), dir: list(values.dir), fov: Number(values.fov), set: JSON.parse(values.set) }]);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const browser = await launch();
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(values.dpr) });
  await watch(page, problems);
  page.on('console', (m) => m.type() === 'error' && console.log(`[page] ${m.text().slice(0, 1800)}`));
  await page.goto(`http://localhost:${server.httpServer.address().port}/cyberworlds/proto/places/index.html?q=${values.q}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.places?.ready, null, { timeout: 90000 });
  for (const [name, v] of shots) {
    await page.evaluate((v) => {
      window.places.set({ lean: 50, curtain: undefined, ...v.set });
      window.places.look(v.eye, v.dir, v.fov);
      window.places.step(0.3);
    }, v);
    const file = path.join(out, `${name}${values.q === 'medium' ? '-medium' : ''}.png`);
    await page.screenshot({ path: file });
    console.log(file, values.profile ? JSON.stringify(await page.evaluate(() => window.places.profile(60))) : '');
  }
} finally {
  await shut(browser);
  await server.close();
}
if (problems.length) console.log('problems:\n' + [...new Set(problems)].slice(0, 12).join('\n'));
process.exit(problems.length ? 1 : 0);
