// Cold first visit. Let the title stand on wall time, press Play, and then look back at the bay from the water.
import { mkdir, writeFile } from 'node:fs/promises';
import { preview } from 'vite';
import { launch, watch } from './browser.mjs';

const folder = process.argv[2] ?? 'tmp/harbour';
await mkdir(folder, { recursive: true });
const server = await preview({ logLevel: 'error', preview: { port: 0 } });
const problems = [];
let browser;
try {
  browser = await launch();
  const poster = process.argv.includes('--poster');
  const page = await browser.newPage({ viewport: { width: poster ? 1440 : 960, height: 600 }, deviceScaleFactor: 2 });
  await watch(page, problems);
  if (!process.argv.includes('--auto')) await page.addInitScript(() => localStorage.setItem('cyberworlds.quality', 'High'));
  await page.goto('http://localhost:' + server.httpServer.address().port + '/cyberworlds/?probe');
  await page.waitForFunction(() => window.journey);
  if (await page.evaluate(() => window.journey.crossing.up)) throw new Error('Fresh arrival hidden by the crossing');
  if (poster) {
    await page.evaluate(() => { window.journey.live = () => {}; });
    await page.waitForFunction(() => window.journey.held && !window.journey.between);
    await page.waitForTimeout(700);  // the canvas has come up over the old poster
    await page.screenshot({ path: folder + '/daybreak.png', style: '.name,.keys { visibility: hidden }' });
  } else await record(page);
} finally {
  await browser?.close();
  await server.close();
}

async function record(page) {
  await page.evaluate(() => {
    const j = window.journey, draw = j.live.bind(j);
    window.times = [];
    j.live = (held, dt, passed) => {
      const { renderer, play } = held;
      renderer.info.autoReset = false;
      renderer.info.reset();
      draw(held, dt, passed);
      const { time, voyager } = play.realm.state;
      window.times.push([performance.now(), time, passed * 1000, renderer.info.render.triangles, ...Object.values(voyager.at), ...play.camera.position.toArray()]);
    };
  });
  const capture = async name => page.screenshot({ path: folder + '/' + name + '.jpg', quality: 94 });
  for (const t of [0.5, 1, 2, 5]) {
    await page.waitForFunction(t => performance.now() >= t * 1000, t);
    await capture('t' + t);
  }
  await page.getByRole('button', { name: 'Play', exact: true }).press('Enter');
  for (const t of [1, 2, 3, 5, 8, 12]) {
    await page.waitForFunction(t => window.journey.held.play.realm.state.time >= t, t);
    await capture('play' + t);
  }
  await page.waitForFunction(() => window.journey.held?.play.realm.whole && !window.journey.crossing.up);
  const report = await page.evaluate(() => {
    const j = window.journey;
    j.live = () => {};
    const time = window.times, ms = time.slice(10).map(row => row[2]).sort((a,b) => a-b);
    return { first: time[0][0], ratio: j.held.renderer.getPixelRatio(), median: ms[Math.floor(ms.length / 2)], p95: ms[Math.floor(ms.length * .95)], peak: Math.max(...time.map(row => row[3])), time };
  });
  console.log({ ...report, time: report.time.length });
  const views = [
    ['inlet', [2490, 54, 1634], [200, 450, -700]],
    ['low', [2200, 4, 1370], [1130, 240, 0]],
    ['east', [1440, 12, 575], [1155, 42, -165]],
    ['stairs', [878, 9, -375], [1100, 32, -122]],
    ['quay', [540, 7, -240], [1010, 75, -180]],
    ['lagoon', [390, 6, -395], [16, 50, 1090]],
    ['pool', [684, 10, -1165], [633, 23, -1310]],
    ['channel', [320, 8, -539], [80, 18, -705]],
    ['passage', [2210, 35, 1090], [2540, 70, 825]],
    ['west', [-1780, 32, 510], [-360, 180, -470]],
    ['seaward', [1170, 64, 270], [2220, 110, 1200]],
  ];
  const records = [];
  for (const [name, from, to] of views) {
    const result = await page.evaluate(async ({from, to}) => {
      const { play, renderer } = window.journey.held;
      const v = ([x,y,z]) => ({ x, y, z });
      const frame = () => ({ position: v(from), look: v(to), up: v([0,1,0]), fov: 66 });
      let peak = 0;
      for (let k = 0; k < 8; k++) {
        await new Promise(requestAnimationFrame);
        renderer.info.reset();
        play.draw(1 / 60, frame);
        peak = Math.max(peak, renderer.info.render.triangles);
      }
      return { peak, error: renderer.getContext().getError() };
    }, { from, to });
    records.push({ name, ...result });
    await page.screenshot({ path: folder + '/' + name + '.jpg', quality: 94, style: '.said,.keys { visibility: hidden }' });
  }
  console.log(records, problems);
  await writeFile(folder + '/frames.json', JSON.stringify({ ...report, records, problems }));
  if (problems.length || report.peak >= 2500000 || records.some(r => r.error || r.peak >= 2500000)) process.exitCode = 1;
}
