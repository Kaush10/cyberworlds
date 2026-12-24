// Frames, films and GPU cost of World I in the game's renderer, headless on the real GPU.
//
//   node proto/meridian/shoot.mjs <out folder> [--views harbour,ledge,...] [--unplanned 3] [--every 4] [--q high|medium]
//                                 [--size 1440x900] [--dpr 2] [--film 15] [--fps 30] [--profile] [--hour overcast]
//                                 [--weather rain] [--lean 50]
//
// Named views are framed exactly; unplanned frames are taken every --every seconds of the Voyager's run, wherever it is.
import { execFileSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from '../../scripts/browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    views: { type: 'string', default: '' },
    unplanned: { type: 'string', default: '0' },
    every: { type: 'string', default: '4' },
    q: { type: 'string', default: 'high' },
    size: { type: 'string', default: '1440x900' },
    dpr: { type: 'string', default: '2' },
    film: { type: 'string', default: '0' },
    fps: { type: 'string', default: '30' },
    warm: { type: 'string', default: '2' },
    profile: { type: 'boolean', default: false },
    hour: { type: 'string', default: '' },
    weather: { type: 'string', default: '' },
    lean: { type: 'string', default: '50' },
  },
});
const out = path.resolve(positionals[0] ?? 'tmp/meridian');
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
const problems = [];
const tag = [values.q, values.hour, values.weather, values.lean !== '50' ? `lean${values.lean}` : ''].filter(Boolean).join('-');
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(values.dpr) });
  await watch(page, problems);
  page.on('console', (m) => m.type() === 'error' && console.log(`[page] ${m.text().slice(0, 1500)}`));
  const query = `q=${values.q}&script&lean=${values.lean}${values.hour ? `&hour=${values.hour}` : ''}${values.weather ? `&weather=${values.weather}` : ''}`;
  const t0 = Date.now();
  await page.goto(`http://localhost:${port}/cyberworlds/proto/meridian/index.html?${query}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.meridian?.ready, null, { timeout: 60000 });
  console.log(`first view ready in ${((Date.now() - t0) / 1000).toFixed(1)} s (dev server, cold)`);
  const step = (s, dt = 1 / 60) => page.evaluate(([s, dt]) => window.meridian.step(s, dt), [s, dt]);
  await step(Number(values.warm));
  const views = values.views ? values.views.split(',') : [];
  for (const v of views) {
    await page.evaluate((v) => window.meridian.view(v), v);
    await step(0.1);
    const file = path.join(out, `${v}-${tag}.png`);
    await page.screenshot({ path: file });
    const cost = values.profile ? await page.evaluate(() => window.meridian.profile(60)) : null;
    console.log(file, cost ? JSON.stringify(cost) : '');
  }
  await page.evaluate(() => window.meridian.view(null));
  for (let i = 1; i <= Number(values.unplanned); i++) {
    await step(Number(values.every));
    const file = path.join(out, `run-${tag}-${String(i).padStart(2, '0')}.png`);
    await page.screenshot({ path: file });
    const cost = values.profile ? await page.evaluate(() => window.meridian.profile(60)) : null;
    console.log(file, JSON.stringify(await page.evaluate(() => window.meridian.read())), cost ? JSON.stringify(cost) : '');
  }
  const seconds = Number(values.film);
  if (seconds > 0) {
    const fps = Number(values.fps);
    const dir = path.join(out, `film-${tag}`);
    await mkdir(dir, { recursive: true });
    await page.evaluate(() => window.meridian.film(0));
    for (let f = 0; f < seconds * fps; f++) {
      await step(1 / fps, 1 / fps / 2);
      await page.screenshot({ path: path.join(dir, `${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 90 });
    }
    const film = path.join(out, `film-${tag}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, '%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-vf', 'scale=1440:-2', film]);
    await rm(dir, { recursive: true });
    console.log(film);
  }
  await page.close();
} finally {
  await shut(browser);
  await server.close();
}
if (problems.length) console.log('problems:\n' + problems.join('\n'));
process.exit(problems.length ? 1 : 0);
