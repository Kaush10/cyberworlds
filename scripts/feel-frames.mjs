// Frame cost of the feel prototype along the filmed course: milliseconds per frame, simulation and drawing together,
// timed in batches of 30 frames drawn back to back and then read back, so the GPU's work is counted too.
//
//   node scripts/feel-frames.mjs [--feel 1] [--seconds 72] [--size 1920x1080]
//
// The machine may be shared, so run it twice and trust the lower of the two.
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut } from './browser.mjs';

const { values } = parseArgs({
  options: {
    feel: { type: 'string', default: '1' },
    seconds: { type: 'string', default: '72' },
    size: { type: 'string', default: '1920x1080' },
  },
});
const [width, height] = values.size.split('x').map(Number);
const BATCH = 30;

const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(`http://localhost:${port}/cyberworlds/proto/feel/?film&feel=${values.feel}`);
  await page.waitForFunction(() => 'feel' in window, null, { timeout: 60000 });
  await page.evaluate((f) => window.feel.start(f), Number(values.feel));
  const batches = [];
  for (let i = 0; i < (Number(values.seconds) * 30) / BATCH; i++) {
    batches.push(
      await page.evaluate((n) => {
        const gl = document.querySelector('canvas').getContext('webgl2');
        const px = new Uint8Array(4);
        const t0 = performance.now();
        let stage = '';
        for (let k = 0; k < n; k++) stage = window.feel.frame(1 / 30).stage;
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return { ms: (performance.now() - t0) / n, stage };
      }, BATCH),
    );
  }
  const sorted = batches.map((b) => b.ms).sort((a, b) => a - b);
  const pick = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  const worst = batches.reduce((a, b) => (b.ms > a.ms ? b : a));
  const byStage = {};
  for (const b of batches) (byStage[b.stage] ??= []).push(b.ms);
  console.log(`ms per frame at ${values.size}: median ${pick(0.5).toFixed(2)}, 95th ${pick(0.95).toFixed(2)}, worst ${worst.ms.toFixed(2)} (${worst.stage})`);
  console.log(Object.entries(byStage).map(([s, a]) => `${s} ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2)}`).join(' · '));
} finally {
  await shut(browser);
  await server.close();
}
