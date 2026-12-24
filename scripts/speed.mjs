// What a world's frame costs on this machine's strongest and weakest graphics chip.
//
//   node scripts/speed.mjs meridian --views sunset,harbour [--page play.html] [--api play] [--chip weak,strong]
//                          [--q medium] [--size 1440x900] [--dpr 1] [--frames 40] [--out <folder for stills>] [--json <file>]
//
// The page is proto/<world>/index.html unless --page names another. It must put an object on window, named like the
// world unless --api names another, with: ready, view(name), step(seconds) and profile(frames).
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { shut, watch } from './browser.mjs';
import { busy, chipNamed, on, ticks } from './chips.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    views: { type: 'string' },
    page: { type: 'string', default: 'index.html' },
    api: { type: 'string' },
    chip: { type: 'string', default: 'weak,strong' },
    q: { type: 'string', default: 'medium' },
    query: { type: 'string', default: '' },
    size: { type: 'string', default: '1440x900' },
    dpr: { type: 'string', default: '1' },
    frames: { type: 'string', default: '40' },
    out: { type: 'string' },
    json: { type: 'string' },
  },
});
const world = positionals[0] ?? 'meridian';
const api = values.api ?? world;
const [width, height] = values.size.split('x').map(Number);

const wanted = values.chip.split(',').map((c) => [c, chipNamed(c)]);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const rows = [];
const problems = [];
try {
  for (const [label, chip] of wanted) {
    const before = ticks();
    await new Promise((r) => setTimeout(r, 1000));
    const idle = busy(before);
    const { browser, page, renderer } = await on(chip, { width, height, dpr: Number(values.dpr) }, ['--disable-gpu-vsync', '--disable-frame-rate-limit']);
    try {
      await watch(page, problems);
      console.log(`${label}: ${renderer}\nprocessor ${idle}% busy before the run`);
      await page.goto(`http://localhost:${server.httpServer.address().port}/cyberworlds/proto/${world}/${values.page}?script&q=${values.q}${values.query && `&${values.query}`}`, { waitUntil: 'commit' });
      await page.waitForFunction((api) => window[api]?.ready, api, { timeout: 120000 });
      for (const view of values.views.split(',')) {
        await page.evaluate(([api, v]) => window[api].view(v), [api, view]);
        await page.evaluate((api) => window[api].step(0.2), api);
        const start = ticks();
        const cost = await page.evaluate(([api, n]) => window[api].profile(n), [api, Number(values.frames)]);
        const row = { chip: label, renderer, q: values.q, page: values.page, view, busy: busy(start), ...cost };
        rows.push(row);
        console.log(`${view.padEnd(9)} frame ${String(cost.frame).padStart(6)} ms, page ${String(cost.page).padStart(5)} ms, card ${cost.ms.total.toFixed(1).padStart(5)} ms (slowest twentieth ${cost.late.toFixed(1)}), ${cost.calls} draws, processor ${row.busy}% |`, Object.entries(cost.ms).filter(([k]) => k !== 'total').map(([k, v]) => `${k} ${v.toFixed(2)}`).join('  '));
        if (values.out) {
          await mkdir(values.out, { recursive: true });
          await page.screenshot({ path: path.join(values.out, `${view}-${values.q}-${label}.png`) });
        }
      }
    } finally {
      await shut(browser);
    }
  }
} finally {
  await server.close();
}
if (values.json) await writeFile(values.json, JSON.stringify(rows, null, 1));
if (problems.length) console.log('problems:\n' + [...new Set(problems)].slice(0, 8).join('\n'));
process.exit(problems.length ? 1 : 0);
