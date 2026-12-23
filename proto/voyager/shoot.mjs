// Photographs the Voyager proto headless on the real GPU.
//   node proto/voyager/shoot.mjs OUTDIR name='{"pose":"water","view":"game"}' ... [--size 1672x941]
//   node proto/voyager/shoot.mjs OUTDIR --film 14 --fps 30 --from 0 --to 7 [--size 1280x720]
//   node proto/voyager/shoot.mjs OUTDIR --motion RECORDING.json --frames skim:300,leap:60,leap-close:60:studio
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut } from '../../scripts/browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    size: { type: 'string', default: '1672x941' },
    film: { type: 'string' },
    fps: { type: 'string', default: '30' },
    from: { type: 'string', default: '0' },
    to: { type: 'string' },
    motion: { type: 'string' },
    frames: { type: 'string', default: '' },
  },
});
const [outdir, ...shots] = positionals;
mkdirSync(outdir, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && console.log(`[${m.type()}] ${m.text().slice(0, 1500)}`));
  page.on('response', (r) => r.status() >= 400 && console.log('[http]', r.status(), r.url()));
  page.on('pageerror', (e) => console.log(`[page] ${e.stack?.slice(0, 1500)}`));
  await page.goto(`http://localhost:${port}/cyberworlds/proto/voyager/index.html`);
  await page.waitForFunction(() => window.__voyager?.ready, null, { timeout: 60000 });
  const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  if (values.film) {
    const fps = Number(values.fps);
    const to = Number(values.to ?? values.film);
    for (let i = Math.round(Number(values.from) * fps); i < Math.round(to * fps); i++) {
      await page.evaluate((t) => window.__voyager.film(t), i / fps);
      await frame();
      await page.screenshot({ path: path.join(outdir, `f${String(i).padStart(4, '0')}.jpg`), quality: 92, type: 'jpeg' });
    }
  }
  if (values.motion) {
    const recording = JSON.parse(readFileSync(values.motion, 'utf8'));
    for (const spec of values.frames.split(',').filter(Boolean)) {
      const [name, index, studio] = spec.split(':');
      const { body, shell, view, t } = recording[Number(index)];
      await page.evaluate(([f, s]) => window.__voyager.motion(f, s), [{ body, shell, view }, studio]);
      await frame();
      await page.screenshot({ path: path.join(outdir, `${name}.png`) });
      console.log(name, `t=${t.toFixed(2)}`, body.mode, shell.mood, JSON.stringify(shell.form));
    }
  }
  for (const spec of shots) {
    const at = spec.indexOf('=');
    const name = spec.slice(0, at);
    await page.evaluate((s) => window.__voyager.show(s), JSON.parse(spec.slice(at + 1)));
    await frame();
    await page.screenshot({ path: path.join(outdir, `${name}.png`) });
    console.log(name, JSON.stringify(await page.evaluate(() => window.__voyager.info())));
  }
} finally {
  await shut(browser);
  await server.close();
}
