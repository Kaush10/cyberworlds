// Before/after proof for render work: photographs the fixed views with the simulation frozen, then compares two sets.
//
//   node scripts/frames.mjs tmp/frames/before --quality high --state awake     still and moving frames of every view
//   node scripts/frames.mjs --diff tmp/frames/before tmp/frames/after          per-frame differences, worst first
//
// Each view gives one still frame from the pinned camera and two from the chase camera after the craft has flown on.
// Grain changes every frame, so the comparison also reads a quarter-resolution copy where grain averages out.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, ready, shut, watch } from './browser.mjs';
import { serveDist } from './serve.mjs';
import { seed, VIEWS } from './views.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    quality: { type: 'string', default: 'high' },
    state: { type: 'string', default: 'awake' },
    size: { type: 'string', default: '1280x800' },
    views: { type: 'string', default: Object.keys(VIEWS).join(',') },
    dist: { type: 'boolean', default: false },
    diff: { type: 'boolean', default: false },
  },
});

if (values.diff) await compare(positionals[0], positionals[1]);
else await capture(positionals[0]);

async function capture(dir) {
  await mkdir(dir, { recursive: true });
  const [width, height] = values.size.split('x').map(Number);
  const dev = values.dist ? null : await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
  const site = values.dist ? await serveDist() : { url: `http://localhost:${dev.httpServer.address().port}/cyberworlds/`, close: () => dev.close() };
  const browser = await launch();
  const problems = [];
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    await watch(page, problems);
    await seed(page, values.quality);
    await page.goto(`${site.url}?probe`);
    await ready(page);
    await page.addStyleTag({ content: '#overlay,.panel,.ui{visibility:hidden !important}' });
    const awake = values.state === 'awake';
    let first = true;
    for (const name of values.views.split(',')) {
      const { craft, view } = VIEWS[name];
      const pose = { craft, view, awake, title: name === 'title' };
      const settle = ({ craft, view, awake, title, freeze }) => {
        const probe = window.__cyberworlds;
        probe.open('none');
        probe.place(craft);
        if (title) probe.app.game.phase = 'title';
        probe.wake([awake, awake, awake]);
        probe.aim(view);
        probe.app.game.time = 300;
        probe.run(0.05);
        // Frozen in the same task, so no real-time frame can move the craft or the chase camera in between.
        if (freeze) probe.open('menu');
      };
      await page.evaluate(settle, pose);
      // Clips and blooms ease in over up to fourteen seconds, and grass grows in over the first few.
      await page.waitForTimeout(first ? 15000 : 2500);
      first = false;
      const shoot = async (label) => {
        await page.waitForTimeout(1200);
        await page.screenshot({ path: path.join(dir, `${values.quality}-${values.state}-${name}-${label}.png`) });
      };
      await page.evaluate(settle, { ...pose, freeze: true });
      await shoot('still');
      for (const step of [1, 2]) {
        await page.evaluate(() => {
          const probe = window.__cyberworlds;
          if (probe.app.game.phase === 'title') probe.app.game.phase = 'playing';
          probe.aim(null);
          probe.run(0.8, { throttle: 1 });
        });
        await shoot(`moving${step}`);
      }
    }
  } finally {
    await shut(browser);
    site.close();
  }
  if (problems.length) console.log(`problems: ${problems.slice(0, 5).join(' | ')}`);
  process.exit(problems.length ? 1 : 0);
}

async function compare(a, b) {
  const names = (await readdir(a)).filter((f) => f.endsWith('.png') && !f.endsWith('.diff.png'));
  const browser = await launch();
  const rows = [];
  try {
    const page = await browser.newPage();
    for (const name of names) {
      const pair = await Promise.all([readFile(path.join(a, name)), readFile(path.join(b, name)).catch(() => null)]);
      if (!pair[1]) {
        rows.push({ name, missing: true });
        continue;
      }
      const result = await page.evaluate(diff, pair.map((p) => p.toString('base64')));
      await writeFile(path.join(b, name.replace('.png', '.diff.png')), Buffer.from(result.heat, 'base64'));
      delete result.heat;
      rows.push({ name, ...result });
    }
  } finally {
    await shut(browser);
  }
  rows.sort((x, y) => (y.quarterMean ?? 0) - (x.quarterMean ?? 0));
  console.log(`${'frame'.padEnd(36)}${'mean'.padStart(7)}${'q mean'.padStart(8)}${'q p99.9'.padStart(9)}${'q >8'.padStart(9)}`);
  for (const r of rows) {
    if (r.missing) console.log(`${r.name.padEnd(36)} missing in ${b}`);
    else console.log(`${r.name.replace('.png', '').padEnd(36)}${r.mean.toFixed(2).padStart(7)}${r.quarterMean.toFixed(2).padStart(8)}${r.quarterP999.toFixed(1).padStart(9)}${(r.quarterOver8 * 100).toFixed(3).padStart(8)}%`);
  }
}

/** Runs in the page: mean absolute difference at full and quarter resolution, and a heat map of where they differ. */
async function diff([a, b]) {
  const load = async (data) => createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
  const [ia, ib] = await Promise.all([load(a), load(b)]);
  const read = (image, w, h) => {
    const canvas = new OffscreenCanvas(w, h);
    const g = canvas.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(image, 0, 0, w, h);
    return g.getImageData(0, 0, w, h).data;
  };
  const { width: w, height: h } = ia;
  const fa = read(ia, w, h);
  const fb = read(ib, w, h);
  let sum = 0;
  for (let i = 0; i < fa.length; i += 4) sum += (Math.abs(fa[i] - fb[i]) + Math.abs(fa[i + 1] - fb[i + 1]) + Math.abs(fa[i + 2] - fb[i + 2])) / 3;
  const qw = Math.floor(w / 4);
  const qh = Math.floor(h / 4);
  const qa = read(ia, qw, qh);
  const qb = read(ib, qw, qh);
  const d = new Float32Array(qw * qh);
  let qsum = 0;
  let over = 0;
  const heat = new ImageData(qw, qh);
  for (let p = 0; p < d.length; p++) {
    const i = p * 4;
    d[p] = Math.max(Math.abs(qa[i] - qb[i]), Math.abs(qa[i + 1] - qb[i + 1]), Math.abs(qa[i + 2] - qb[i + 2]));
    qsum += d[p];
    if (d[p] > 8) over++;
    const v = Math.min(255, d[p] * 8);
    heat.data.set([v, v * 0.4, qa[i + 1] * 0.25, 255], i);
  }
  const sorted = [...d].sort((x, y) => x - y);
  const canvas = new OffscreenCanvas(qw, qh);
  canvas.getContext('2d').putImageData(heat, 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return {
    mean: sum / (w * h),
    quarterMean: qsum / d.length,
    quarterP999: sorted[Math.floor(sorted.length * 0.999)],
    quarterOver8: over / d.length,
    heat: btoa(binary),
  };
}
