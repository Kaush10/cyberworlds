// Pictures of the Voyager in its worlds, headless on the real GPU.
//
//   node proto/voyager/shoot.mjs <out folder> <shots.json> [--size 1440x900] [--dpr 1] [--only name,name]
//
// shots.json: { "name": { "world": "1", ...Shot } }, see Shot in main.ts. One page is opened per world.
// A shot with `seconds` is a Scene of the film, and becomes numbered frames, 30 to the second.
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from '../../scripts/browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { size: { type: 'string', default: '1440x900' }, dpr: { type: 'string', default: '1' }, only: { type: 'string', default: '' }, profile: { type: 'boolean', default: false } },
});
const [out, list] = positionals.map((p) => path.resolve(p));
await mkdir(out, { recursive: true });
const FPS = 30;
const only = values.only.split(',').filter(Boolean);
const shots = Object.entries(JSON.parse(await readFile(list, 'utf8'))).filter(([name]) => !only.length || only.includes(name));
const [width, height] = values.size.split('x').map(Number);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const browser = await launch();
const problems = [];
try {
  for (const world of new Set(shots.map(([, s]) => s.world ?? '1'))) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(values.dpr) });
    await watch(page, problems);
    await page.goto(`http://localhost:${server.httpServer.address().port}/cyberworlds/proto/voyager/index.html?world=${world}`, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.voyager?.ready, null, { timeout: 60000 });
    for (const [name, shot] of shots.filter(([, s]) => (s.world ?? '1') === world)) {
      if (shot.seconds) {
        await page.evaluate((s) => window.voyager.begin(s), shot);
        for (let i = 0; i < shot.seconds * FPS; i++) {
          await page.evaluate(([s, t, dt]) => window.voyager.play(s, t, dt), [shot, i / FPS, 1 / FPS]);
          await page.screenshot({ path: path.join(out, `${name}-${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 95 });
        }
        continue;
      }
      await page.evaluate((s) => window.voyager.shot(s), shot);
      await page.screenshot({ path: path.join(out, `${name}.png`) });
      if (values.profile) console.log(name, JSON.stringify(await page.evaluate((s) => window.voyager.profile(s), shot)));
    }
    await page.close();
  }
} finally {
  await shut(browser);
  await server.close();
}
if (problems.length) console.log(problems.join('\n').slice(0, 3000));
process.exit(problems.length ? 1 : 0);
