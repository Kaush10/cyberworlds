// Photographs the test wall of each world along its slow flight, films World I, and times the cost.
//
//   node proto/surface/capture.mjs shots [--worlds 1,2] [--out dir]    four views a world: 3 m, 20 m, 150 m, 1.5 km
//   node proto/surface/capture.mjs film  [--world 1] [--frames 240]     frames for the flight film (ffmpeg joins them)
//   node proto/surface/capture.mjs perf  [--worlds 1]                   GPU ms, full-screen wall at 1440x900@2x
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from '../../scripts/browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    worlds: { type: 'string', default: '1' },
    world: { type: 'string', default: '1' },
    frames: { type: 'string', default: '240' },
    from: { type: 'string', default: '0' },
    to: { type: 'string' },
    out: { type: 'string', default: 'tmp/surface/shots' },
    low: { type: 'boolean', default: false },
    size: { type: 'string', default: '1440x900' },
  },
});
const mode = positionals[0] ?? 'shots';
const out = path.resolve(values.out);
await mkdir(out, { recursive: true });
const VIEWS = { '3m': 3, '20m': 20, '150m': 150, '1500m': 1500 };
const s = (d) => Math.log(d / 3) / Math.log(500);

const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
const problems = [];
const open = async (world, { dpr = 1, mirror = true, low = values.low, size = values.size } = {}) => {
  const [width, height] = size.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr });
  await watch(page, problems);
  await page.goto(`http://localhost:${port}/cyberworlds/proto/surface/?world=${world}&low=${low ? 1 : 0}&mirror=${mirror ? 1 : 0}`);
  await page.waitForFunction(() => window.__surface?.ready, null, { timeout: 60000 });
  return page;
};
const shot = async (page, file) => {
  await page.evaluate(() => window.__surface.render());
  await page.screenshot({ path: file });
};

try {
  if (mode === 'shots') {
    for (const w of values.worlds.split(',').map(Number)) {
      const page = await open(w);
      for (const [name, d] of Object.entries(VIEWS)) {
        await page.evaluate((v) => window.__surface.setView(v), s(d));
        await shot(page, path.join(out, `w${w}-${name}${values.low ? '-low' : ''}.png`));
      }
      await page.close();
      console.log('world', w, 'done');
    }
  } else if (mode === 'film') {
    const page = await open(Number(values.world), { size: '1280x720' });
    const n = Number(values.frames);
    const to = Number(values.to ?? n);
    for (let i = Number(values.from); i < to; i++) {
      // Eased so the camera lingers near the wall and at the end, and moves on a log scale of distance.
      const t = i / (n - 1);
      const e = t * t * (3 - 2 * t);
      await page.evaluate((v) => window.__surface.setView(v), e);
      await shot(page, path.join(out, `f${String(i).padStart(4, '0')}.png`));
    }
    console.log('frames', values.from, 'to', to);
  } else if (mode === 'perf') {
    for (const w of values.worlds.split(',').map(Number)) {
      for (const low of [false, true]) {
        const page = await open(w, { dpr: 2, mirror: false, low });
        const r = await page.evaluate(async () => {
          const S = window.__surface;
          const res = {};
          for (const [name, d] of [['face20m', 20], ['face3m', 3]]) {
            S.setFace(d);
            S.shadows(false);
            res[`${name}`] = await S.timeGPU(40);
            res[`${name}Plain`] = await S.timeGPU(40, true);
          }
          return res;
        });
        const f = (x) => x.toFixed(3);
        console.log(`world ${w} ${low ? 'low ' : 'high'}  ` + Object.entries(r).map(([k, v]) => `${k} ${f(v)} ms`).join('  '));
        await page.close();
      }
    }
  }
} finally {
  await shut(browser);
  await server.close();
  if (problems.length) console.log(problems.join('\n'));
}
