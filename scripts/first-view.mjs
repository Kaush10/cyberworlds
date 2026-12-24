// How long a cold visitor waits for a world's first view: the built page, nothing cached, over a slow line.
//
//   node scripts/first-view.mjs meridian [--page index.html] [--query view=sunset] [--q medium] [--chip strong]
//                               [--mbit 50] [--delay 40] [--runs 3] [--files] [--shot <file>]
//
// The renderer marks `first view` when the card has finished the first whole picture (pipeline.ts). `all in` is when
// the last file has come. --files lists what was fetched, in the order it came, and what in public/ no page asked for.
import { rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { build, preview } from 'vite';
import { shut, watch } from './browser.mjs';
import { busy, chipNamed, on, ticks } from './chips.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    page: { type: 'string', default: 'index.html' },
    query: { type: 'string', default: '' },
    q: { type: 'string', default: 'medium' },
    chip: { type: 'string', default: 'strong' },
    mbit: { type: 'string', default: '50' },
    delay: { type: 'string', default: '40' },
    runs: { type: 'string', default: '3' },
    files: { type: 'boolean', default: false },
    shot: { type: 'string' },
  },
});
const world = positionals[0] ?? 'meridian';
const outDir = path.join(os.tmpdir(), `first-view-${process.pid}`);
const input = `proto/${world}/${values.page}`;
await build({ logLevel: 'error', build: { outDir, emptyOutDir: true, rolldownOptions: { input } } });
const server = await preview({ logLevel: 'error', build: { outDir }, preview: { port: 0 } });
const problems = [];
const firsts = [];
try {
  for (let run = 0; run < Number(values.runs); run++) {
    const { browser, page, renderer } = await on(chipNamed(values.chip), { width: 1440, height: 900, dpr: 1 });
    try {
      await watch(page, problems);
      const line = await page.context().newCDPSession(page);
      await line.send('Network.enable');
      const rate = (Number(values.mbit) * 1e6) / 8;
      await line.send('Network.emulateNetworkConditions', { offline: false, latency: Number(values.delay), downloadThroughput: rate, uploadThroughput: rate });
      const start = ticks();
      const base = server.resolvedUrls.local[0];
      await page.goto(`${base}${input}?q=${values.q}${values.query && `&${values.query}`}`, { waitUntil: 'commit' });
      await page.waitForFunction(() => performance.getEntriesByName('first view').length, null, { timeout: 30000 }).catch((e) => {
        throw new Error(`no first view: ${problems.join('; ') || e.message}`);
      });
      const load = busy(start);
      if (values.shot && run === 0) await page.screenshot({ path: values.shot });
      await page.waitForLoadState('networkidle');
      const got = await page.evaluate(() => ({
        first: performance.getEntriesByName('first view')[0].startTime,
        marks: performance.getEntriesByType('mark').map((m) => [m.name, Math.round(m.startTime)]),
        files: performance.getEntriesByType('resource').map((r) => ({ name: r.name.split('/').slice(4).join('/'), from: Math.round(r.startTime), to: Math.round(r.responseEnd), kb: Math.round(r.encodedBodySize / 1000) })),
      }));
      firsts.push(got.first);
      if (run === 0) console.log(`${values.chip}: ${renderer}`);
      const before = got.files.filter((f) => f.to <= got.first).reduce((a, f) => a + f.kb, 0);
      console.log(`first view ${(got.first / 1000).toFixed(2)} s after ${(before / 1000).toFixed(1)} MB; all in ${(Math.max(...got.files.map((f) => f.to)) / 1000).toFixed(2)} s, ${(got.files.reduce((a, f) => a + f.kb, 0) / 1000).toFixed(1)} MB; processor ${load}%`);
      if (run === 0 && got.marks.length > 1) console.log(got.marks.map(([n, t]) => `${n} ${t}`).join(', '));
      if (run === 0 && values.files) for (const f of got.files.sort((a, b) => a.to - b.to)) console.log(`${String(f.from).padStart(6)} to ${String(f.to).padStart(6)} ms ${String(f.kb).padStart(6)} KB  ${f.name}`);
    } finally {
      await shut(browser);
    }
  }
} finally {
  await server.close();
  await rm(outDir, { recursive: true, force: true });
}
console.log(`median ${(firsts.sort((a, b) => a - b)[firsts.length >> 1] / 1000).toFixed(2)} s at ${values.mbit} Mbit/s`);
if (problems.length) console.log('problems:\n' + [...new Set(problems)].slice(0, 8).join('\n'));
process.exit(problems.length ? 1 : 0);
