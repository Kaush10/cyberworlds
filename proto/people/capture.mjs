// Films the descendants and times what they cost.
//
//   node proto/people/capture.mjs film --run far|near [--from 0] [--to 1200] [--out dir]   frames at 30 a second
//   node proto/people/capture.mjs perf [--run far]                                       GPU and script cost
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from '../../scripts/browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    run: { type: 'string', default: 'far' },
    from: { type: 'string', default: '0' },
    to: { type: 'string', default: '1200' },
    out: { type: 'string', default: 'tmp/people/film' },
    size: { type: 'string', default: '1280x720' },
  },
});
const mode = positionals[0] ?? 'film';
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
const problems = [];
try {
  const perf = mode === 'perf';
  const [width, height] = (perf ? '1440x900' : values.size).split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: perf ? 2 : 1 });
  await watch(page, problems);
  await page.goto(`http://localhost:${port}/cyberworlds/proto/people/?run=${values.run}&dpr=${perf ? 2 : 1}`);
  await page.waitForFunction(() => window.__people?.ready, null, { timeout: 60000 });
  if (mode === 'film') {
    const out = path.resolve(values.out, values.run);
    await mkdir(out, { recursive: true });
    for (let i = Number(values.from); i < Number(values.to); i++) {
      await page.evaluate((t) => window.__people.frame(t), i / 30);
      await page.screenshot({ path: path.join(out, `f${String(i).padStart(4, '0')}.png`) });
    }
    console.log('frames', values.from, 'to', values.to, JSON.stringify(await page.evaluate(() => window.__people.state())));
  } else {
    const res = {};
    for (const t of [12, 30]) {
      await page.evaluate((x) => window.__people.frame(x), t);
      const with_ = await page.evaluate(() => window.__people.timeGPU(60, false));
      const without = await page.evaluate(() => window.__people.timeGPU(60, true));
      const info = await page.evaluate(() => window.__people.info());
      const st = await page.evaluate(() => window.__people.state());
      res[`t${t}`] = { inView: st.inView, gpuWith: with_, gpuWithout: without, beingsGPU: with_ - without, ...info };
    }
    res.script = await page.evaluate(() => window.__people.timeScript(600));
    console.log(JSON.stringify(res, null, 1));
  }
  await page.close();
} finally {
  await shut(browser);
  await server.close();
  if (problems.length) console.log(problems.join('\n'));
}
