// Include the cold six-sided reflection, the shadow map, wet decks and every pass of the frame.
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { TRIANGLES } from './budgets.mjs';
import { launch, watch } from './browser.mjs';

const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const problems = [];
let browser;
try {
  browser = await launch();
  const viewport = process.argv.includes('--4k') ? { width: 1920, height: 1080 } : { width: 960, height: 600 };
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  await watch(page, problems);
  await page.goto(`http://localhost:${server.httpServer.address().port}/cyberworlds/proto/helios/index.html?script&t=0&q=high`);
  await page.waitForFunction(() => window.viewer?.ready, null, { timeout: 120000 });
  const result = await page.evaluate(async () => {
    const v = window.viewer;
    const { renderer } = v.pipeline;
    const { info, domElement } = renderer;
    info.autoReset = false;
    const peaks = {};
    let frames = 0;
    const draw = (label) => {
      v.pipeline.reshadow();
      info.reset();
      v.step(1 / 60);
      peaks[label] = Math.max(peaks[label] ?? 0, info.render.triangles);
      frames++;
    };
    for (const name of v.views) {
      v.view(name);
      for (let face = 0; face < 6; face++) draw(name);
    }
    v.view('arrive');
    // Circle the bowl at the heights of the rim, water, galleries, jaws and the flight out.
    for (const [radius, height] of [[3050, 920], [1500, 60], [3600, 1900], [2150, 397], [850, 1000], [3010, 2700]]) {
      for (let i = 0; i < 16; i++) {
        const angle = i * Math.PI / 8;
        for (const fov of [60, 110, 132]) {
          v.look([radius * Math.sin(angle), height, radius * Math.cos(angle)], [0, 560, 0], fov);
          draw(`orbit ${radius} m`);
        }
        await new Promise(requestAnimationFrame);
      }
    }
    return { frames, peaks, error: renderer.getContext().getError(), size: [domElement.width, domElement.height] };
  });
  console.log(JSON.stringify({ ...result, problems }, null, 2));
  assert.deepEqual(problems, []);
  assert.equal(result.error, 0);
  for (const [view, count] of Object.entries(result.peaks)) assert.ok(count <= TRIANGLES, `${view} drew ${count} triangles`);
} finally {
  await browser?.close();
  await server.close();
}
