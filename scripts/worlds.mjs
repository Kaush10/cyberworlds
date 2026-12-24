// Opens every world in the game's renderer and fails if any of it does not compile, load or run: a shared shader can
// break in the one world that asks for it, and neither the types nor the tests see that.
//
//   node scripts/worlds.mjs [world ...]        all of proto/ that has a stage of its own when none is named
//
// Small frames of each named view go to tmp/worlds/, for whoever judges the merge.
import { mkdir, readdir, stat } from 'node:fs/promises';
import { createServer } from 'vite';
import { launch, shut, watch } from './browser.mjs';

const has = (file) => stat(file).then(() => true, () => false);
const staged = async () => {
  const names = [];
  for (const name of await readdir('src/worlds')) if ((await has(`src/worlds/${name}/stage.ts`)) && (await has(`proto/${name}/index.html`))) names.push(name);
  return names;
};
const worlds = process.argv.length > 2 ? process.argv.slice(2) : await staged();
await mkdir('tmp/worlds', { recursive: true });
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null, forwardConsole: false } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();

async function check(world) {
  const problems = [];
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  await watch(page, problems);
  const from = Date.now();
  const ready = () => page.waitForFunction((w) => (window.viewer ?? window[w])?.ready, world, { timeout: 90000 });
  let seen = 0;
  try {
    await page.goto(`http://localhost:${port}/cyberworlds/proto/${world}/index.html?q=high&script&t=0`, { waitUntil: 'commit' });
    await ready();
    const views = await page.evaluate((w) => (window.viewer ?? window[w]).views, world);
    for (const view of views) {
      await page.evaluate(([w, v]) => (window.viewer ?? window[w]).view(v), [world, view]);
      await ready();
      await page.evaluate((w) => (window.viewer ?? window[w]).step(0.1), world);
      await page.screenshot({ path: `tmp/worlds/${world}-${view}.jpg`, type: 'jpeg', quality: 80 });
      seen++;
    }
    if (!seen) problems.push('It names no views.');
  } catch (e) {
    problems.push(e.message.split('\n')[0]);
  }
  await page.close();
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${world}: ${seen} views in ${((Date.now() - from) / 1000).toFixed(0)} s`);
  for (const p of new Set(problems)) console.log(`     ${p}`);
  return problems.length === 0;
}

// One at a time: four of them together fill the card, which then drops them all.
let fine = true;
for (const world of worlds) fine = (await check(world)) && fine;
await Promise.all([shut(browser), Promise.race([server.close(), new Promise((r) => setTimeout(r, 3000))])]);
process.exit(fine ? 0 : 1);
