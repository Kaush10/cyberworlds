// Stages a moment of the running game and photographs it, headless on the real GPU.
//
//   node scripts/shoot.mjs out.png [options]
//     --do "<js>"      runs in the page with `probe` in scope before the wait (repeatable)
//     --wait 2         seconds of real play before the shot
//     --size 1440x900  viewport          --dpr 1       device pixel ratio
//     --quality high   render profile    --keep-ui     leave the interface visible
//     --shots 3        frames, one per --wait, saved as out-1.png, out-2.png ...
//     --dist           serve the built ./dist instead of the dev server
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer, preview } from 'vite';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    do: { type: 'string', multiple: true, default: [] },
    wait: { type: 'string', default: '1.5' },
    size: { type: 'string', default: '1440x900' },
    dpr: { type: 'string', default: '1' },
    quality: { type: 'string', default: 'high' },
    shots: { type: 'string', default: '1' },
    'keep-ui': { type: 'boolean', default: false },
    dist: { type: 'boolean', default: false },
  },
});
const out = path.resolve(positionals[0] ?? 'tmp/shot.png');
const [width, height] = values.size.split('x').map(Number);

const server = values.dist
  ? await preview({ logLevel: 'error', preview: { port: 0 } })
  : await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();

const browser = await chromium.launch({
  headless: true,
  channel: 'chromium',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'],
});
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(values.dpr) });
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') {
      failed ||= m.type() === 'error';
      console.log(`[${m.type()}] ${m.text().slice(0, 1800)}`);
    }
  });
  page.on('pageerror', (e) => {
    failed = true;
    console.log(`[page] ${e.stack?.slice(0, 1200)}`);
  });
  await page.addInitScript((quality) => {
    localStorage.setItem(
      'cyberworlds.save',
      JSON.stringify({ version: 1, realm: 'glass-meridian', progress: { relays: [], crossed: false }, craft: { x: 0, y: 0, z: 0, yaw: 0 }, settings: { quality, volume: 0 } }),
    );
  }, values.quality);
  await page.goto(`http://localhost:${port}/cyberworlds/?probe`);
  await page.waitForFunction(() => window.__cyberworlds?.ready, null, { timeout: 60000 });
  if (!values['keep-ui']) await page.addStyleTag({ content: '#overlay{display:none!important}' });
  for (const code of values.do) await page.evaluate((source) => new Function('probe', source)(window.__cyberworlds), code);
  const shots = Number(values.shots);
  for (let i = 1; i <= shots; i++) {
    await page.waitForTimeout(Number(values.wait) * 1000);
    const file = shots > 1 ? out.replace(/\.png$/, `-${i}.png`) : out;
    await page.screenshot({ path: file });
    const read = await page.evaluate(async () => {
      const start = performance.now();
      for (let i = 0; i < 30; i++) await new Promise(requestAnimationFrame);
      const { stats, phase, craft } = window.__cyberworlds.read();
      return { phase, x: Math.round(craft.x), y: Math.round(craft.y), z: Math.round(craft.z), frameMs: +((performance.now() - start) / 30).toFixed(1), ...stats };
    });
    console.log(file, JSON.stringify(read));
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
