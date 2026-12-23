// Unplanned frames, films and GPU cost of the water, sky and air page, headless on the real GPU.
//
//   node proto/air/shoot.mjs <out folder> [--worlds 1,4] [--q high|medium] [--frames 6] [--every 3]
//                            [--size 1440x900] [--dpr 2] [--film 10] [--fps 30] [--profile] [--warm 4]
//                            [--hour overcast] [--weather rain|ash|dust]
//
// The craft flies its own loop; a frame is taken every --every seconds of world time, wherever it happens to be.
import { execFileSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from '../../scripts/browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    worlds: { type: 'string', default: '1,2,3,4,5,6,7' },
    q: { type: 'string', default: 'high' },
    frames: { type: 'string', default: '6' },
    every: { type: 'string', default: '3' },
    size: { type: 'string', default: '1440x900' },
    dpr: { type: 'string', default: '2' },
    film: { type: 'string', default: '0' },
    fps: { type: 'string', default: '30' },
    warm: { type: 'string', default: '4' },
    start: { type: 'string', default: '0' },
    profile: { type: 'boolean', default: false },
    hour: { type: 'string', default: '' },
    weather: { type: 'string', default: '' },
  },
});
const out = path.resolve(positionals[0] ?? 'tmp/air');
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
const problems = [];
try {
  for (const world of values.worlds.split(',').map(Number)) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(values.dpr) });
    await watch(page, problems);
    page.on('console', (m) => m.type() === 'error' && console.log(`[w${world}] ${m.text().slice(0, 1500)}`));
    await page.goto(`http://localhost:${port}/cyberworlds/proto/air/index.html?world=${world}&q=${values.q}&script&t=${values.start}${values.hour ? `&hour=${values.hour}` : ''}${values.weather ? `&weather=${values.weather}` : ''}`);
    await page.waitForFunction(() => window.air?.ready, null, { timeout: 60000 });
    const step = (s, dt = 1 / 60) => page.evaluate(([s, dt]) => window.air.step(s, dt), [s, dt]);
    await step(Number(values.warm));
    const tag = [`w${world}`, values.q, values.hour, values.weather].filter(Boolean).join('-');
    for (let i = 1; i <= Number(values.frames); i++) {
      await step(Number(values.every));
      const file = path.join(out, `${tag}-${String(i).padStart(2, '0')}.png`);
      await page.screenshot({ path: file });
      console.log(file, JSON.stringify(await page.evaluate(() => window.air.read())));
    }
    if (values.profile) {
      for (let run = 1; run <= 2; run++) console.log(`profile ${tag} run ${run}`, JSON.stringify(await page.evaluate(() => window.air.profile(90))));
    }
    const seconds = Number(values.film);
    if (seconds > 0) {
      const fps = Number(values.fps);
      const dir = path.join(out, `${tag}-film`);
      await mkdir(dir, { recursive: true });
      for (let f = 0; f < seconds * fps; f++) {
        await step(1 / fps, 1 / fps / 2);
        await page.screenshot({ path: path.join(dir, `${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 90 });
      }
      const film = path.join(out, `${tag}.mp4`);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, '%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-vf', 'scale=1440:-2', film]);
      await rm(dir, { recursive: true });
      console.log(film);
    }
    await page.close();
  }
} finally {
  await shut(browser);
  await server.close();
}
if (problems.length) console.log('problems:\n' + problems.join('\n'));
process.exit(problems.length ? 1 : 0);
