// The front page itself, played with real keys in a real browser, headless on the real GPU.
//
//   node scripts/journey.mjs <out> [step ...] [--dpr 1] [--size 1440x900] [--engine chromium|webkit] [--built] [--saves '<json>']
//
// A step is a number of seconds to wait, down:KeyW, up:KeyW and tap:KeyM for a key, @name for a still, `part` to wait until
// the world is live, `fps` for how smoothly the page and the crossing run over two seconds, or go:<world> to cross to one.
import { mkdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { webkit } from 'playwright';
import { createServer, preview } from 'vite';
import { launch, shut, watch } from './browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { dpr: { type: 'string', default: '1' }, size: { type: 'string', default: '1440x900' }, engine: { type: 'string', default: 'chromium' }, built: { type: 'boolean', default: false }, saves: { type: 'string', default: '' } },
});
const [out, ...steps] = positionals;
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const server = values.built ? await preview({ logLevel: 'error', preview: { port: 0 } }) : await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const browser = values.engine === 'webkit' ? await webkit.launch() : await launch();
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(values.dpr) });
  await watch(page, problems);
  if (values.saves) await page.addInitScript((text) => localStorage.setItem('cyberworlds.journey', text), values.saves);
  const began = Date.now();
  const since = () => ((Date.now() - began) / 1000).toFixed(2);
  const frames = () => new Promise((done) => {
    const gaps = [];
    let last = performance.now();
    const from = last;
    const tick = () => {
      const now = performance.now();
      gaps.push(now - last);
      last = now;
      if (now - from < 2000) requestAnimationFrame(tick);
      else done({ fps: Math.round((gaps.length * 1000) / (now - from)), longest: Math.round(Math.max(...gaps)) });
    };
    requestAnimationFrame(tick);
  });
  await page.goto(`http://localhost:${server.httpServer.address().port}/cyberworlds/?probe`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.journey);
  await page.evaluate(() => window.journey.crossing.shown);
  console.log(`${since()} s  the journey is up`);
  for (const step of steps) {
    if (/^[\d.]+$/.test(step)) await page.waitForTimeout(Number(step) * 1000);
    else if (step.startsWith('down:')) await page.keyboard.down(step.slice(5));
    else if (step.startsWith('up:')) await page.keyboard.up(step.slice(3));
    else if (step.startsWith('tap:')) await page.keyboard.press(step.slice(4));
    else if (step[0] === '@') await page.screenshot({ path: `${out}/${step.slice(1)}.jpg`, type: 'jpeg', quality: 90 });
    else if (step.startsWith('go:')) await page.evaluate((n) => void window.journey.go(n), Number(step.slice(3)) - 1);
    else if (step === 'part') {
      await page.waitForFunction(() => window.journey.held && !window.journey.between && !window.journey.crossing.up, null, { timeout: 90000 });
      console.log(`${since()} s  the world is live`);
    } else if (step === 'fps') {
      const [thread] = page.workers();
      console.log(`${since()} s `, { page: await page.evaluate(frames), ...((await page.evaluate(() => window.journey.crossing.up)) && { crossing: await thread.evaluate(frames) }) });
    }
  }
  console.log(await page.evaluate(() => ({ world: window.journey.held?.world, act: window.journey.held?.play.realm.state.story.act, saves: localStorage.getItem('cyberworlds.journey') })));
} finally {
  await shut(browser);
  await server.close();
}
for (const p of problems) console.error(p);
process.exit(problems.length ? 1 : 0);
