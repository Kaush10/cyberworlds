// Films the descendants and times what they cost.
//
//   node proto/people/capture.mjs film --run film|walk|end [--from 0] [--to 300] [--out dir]   frames at 30 a second
//   node proto/people/capture.mjs shots --run film|walk|end --at 0,10,20 [--out dir]           single frames
//   node proto/people/capture.mjs acts [--out dir]                          each act 60 m off, black on white
//   node proto/people/capture.mjs perf [--at 0,10]                          GPU and script cost, several times over
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from '../../scripts/browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    run: { type: 'string', default: 'film' },
    from: { type: 'string', default: '0' },
    to: { type: 'string', default: '300' },
    at: { type: 'string', default: '0' },
    out: { type: 'string', default: 'tmp/people3' },
    size: { type: 'string', default: '1600x900' },
  },
});
const mode = positionals[0] ?? 'film';
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
const problems = [];
try {
  const perf = mode === 'perf';
  // The acts are drawn as a 1600-pixel-wide, 54-degree view would show them, and cropped.
  const [width, height] = (perf ? '1440x900' : mode === 'acts' ? '520x260' : values.size).split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: perf ? 2 : 1 });
  await watch(page, problems);
  const run = mode === 'acts' ? 'acts' : values.run;
  await page.goto(`http://localhost:${port}/cyberworlds/proto/people/?run=${run}&dpr=${perf ? 2 : 1}`);
  await page.waitForFunction(() => window.__people?.ready, null, { timeout: 60000 });
  const out = path.resolve(values.out, run);
  await mkdir(out, { recursive: true });
  if (mode === 'film') {
    for (let i = Number(values.from); i < Number(values.to); i += 10) {
      const n = Math.min(10, Number(values.to) - i);
      const shots = await page.evaluate(([t, k]) => window.__people.frames(t, k), [i / 30, n]);
      await Promise.all(shots.map((s, k) => writeFile(path.join(out, `f${String(i + k).padStart(4, '0')}.jpg`), Buffer.from(s, 'base64'))));
    }
    console.log('frames', values.from, 'to', values.to);
  } else if (mode === 'shots') {
    for (const t of values.at.split(',').map(Number)) {
      await page.evaluate((x) => { for (let s = Math.max(0, x - 1); s <= x; s += 1 / 30) window.__people.frame(s); }, t);
      await page.screenshot({ path: path.join(out, `t${String(t).padStart(4, '0')}.png`) });
      console.log(t, JSON.stringify(await page.evaluate(() => [window.__people.near(100), window.__people.state()])));
    }
  } else if (mode === 'acts') {
    const fov = (2 * Math.atan((height / 1600) * Math.tan((27 * Math.PI) / 180)) * 180) / Math.PI;
    const n = await page.evaluate(() => window.__people.acts);
    for (let i = 0; i < n; i++) {
      console.log(i, await page.evaluate(([k, f]) => window.__people.silhouette(k, 60, f), [i, fov]));
      await page.screenshot({ path: path.join(out, `act${i}.png`) });
    }
  } else {
    for (const t of values.at.split(',').map(Number)) {
      await page.evaluate((x) => window.__people.frame(x), t);
      console.log(`t ${t}`, JSON.stringify(await page.evaluate(() => ({ within100: window.__people.near(100), ...window.__people.info() }))));
      for (let k = 0; k < 5; k++) console.log('  gpu', JSON.stringify(await page.evaluate(() => window.__people.timeGPU(60))));
    }
    console.log('script', JSON.stringify(await page.evaluate(() => window.__people.timeScript(600))));
  }
  await page.close();
} finally {
  await shut(browser);
  await server.close();
  if (problems.length) console.log(problems.join('\n'));
}
