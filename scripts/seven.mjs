// Build first. Each pilot supplies hands to the production page at the normal 120 Hz.
// Advance several seconds per drawing between the real-time arrival samples.
import { mkdir, writeFile } from 'node:fs/promises';
import { build, preview } from 'vite';
import { webkit } from 'playwright';
import { launch, watch } from './browser.mjs';

const engine = process.argv[2] ?? 'chromium';
const folder = process.argv[3] ?? 'tmp/seven/' + engine;
await mkdir(folder, { recursive: true });
const pilots = await build({ logLevel: 'error', build: { write: false, lib: { entry: 'scripts/pilots.mjs', name: 'Pilots', formats: ['iife'] } } });
const server = await preview({ logLevel: 'error', preview: { port: 0 } });
const problems = [], records = [];
let browser, controls;
try {
  browser = engine === 'webkit' ? await webkit.launch({ headless: true }) : await launch();
  const page = await browser.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 2 });
  await watch(page, problems);
  page.on('console', (m) => {
    if (m.type() === 'warning' && /GL_INVALID|GL_ERROR|WebGL: INVALID|shader error/i.test(m.text()) && !problems.includes(m.text())) {
      console.error(m.text());
      problems.push(m.text());
    }
    if (m.type() === 'error') console.error(m.text().slice(0, 250));
  });
  page.on('pageerror', e => console.error(e.message, e.stack?.slice(0, 380)));
  await page.addInitScript({ content: (Array.isArray(pilots) ? pilots[0] : pilots).output[0].code });
  await page.addInitScript(() => !localStorage.getItem('cyberworlds.quality') && localStorage.setItem('cyberworlds.quality', 'High'));
  const url = 'http://localhost:' + server.httpServer.address().port + '/cyberworlds/?probe';
  await page.goto(url);
  await page.waitForFunction(() => window.journey);
  await page.evaluate(() => {
    const j = window.journey;
    const live = j.live.bind(j);
    window.restoreLive = () => { j.live = live; };
    j.live = (held, dt, passed) => {
      if (held !== window.current) {
        const { play, renderer, world } = held;
        window.current = held;
        const pilot = window.pilots[world](play.realm.world);
        const rec = window.rec = { world, pilot, peak: 0, mode: 'wait', frames: [], flags: [], errors: [] };
        const advance = play.advance.bind(play);
        play.advance = (seconds) => {
          const time = rec.mode === 'run' ? 2 : rec.mode === 'pace' ? seconds : 0;
          if (time) advance(time, (state, step) => pilot.hands(state, step));
        };
        renderer.info.autoReset = false;
      }
      const { renderer, play, world } = held;
      const r = window.rec, state = play.realm.state;
      renderer.info.reset();
      live(held, dt, passed);
      const n = renderer.info.render.triangles;
      if (n > r.peak) { r.peak = n; r.peakAt = state.time; }
      if (r.mode === 'pace') r.frames.push(passed * 1000);
      if (r.mode !== 'run') return;
      const { act, since } = state.story;
      if (act === 'departed') { r.mode = 'done'; return; }
      if (state.time > [1300, 210, 470, 440, 450, 610, 230][world]) r.mode = 'stuck';
      const vista = [65, 17, 33, 38, 25, 25, 39][world];
      if (!r.flags.includes('vista') && state.time >= vista) r.mode = 'vista';
      if (world === 6 && act === 'answer' && state.scene.clock >= 43 && !r.flags.includes('awakened')) r.mode = 'awakened';
      const label = world === 6 ? 'flyover' : 'awakened';
      if (act === 'after' && since >= [3, 9, 13, 40, 35, 65, 17][world] && !r.flags.includes(label)) r.mode = label;
    };
  });
  for (let world = 0; world < 7; world++) {
    await page.waitForFunction(i => window.rec?.world === i && !window.journey.crossing.up && window.current.play.realm.whole !== false, world, { timeout: 120000 });
    const snap = async (label) => {
      await page.evaluate(async () => {
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
      });
      await page.screenshot({ path: folder + '/' + (world + 1) + '-' + label + '.jpg', type: 'jpeg', quality: 94 });
      await page.evaluate(label => {
        const gl = window.current.renderer.getContext();
        const error = gl.getError();
        if (error) window.rec.errors.push(error);
        window.rec.flags.push(label);
      }, label);
    };
    await snap('arrival');
    console.log(world + 1, 'arrival', problems.length);
    await page.evaluate(() => window.rec.mode = 'pace');
    await page.waitForFunction(() => window.rec.frames.length >= 74, null, { timeout: 60000 });
    await page.evaluate(() => window.rec.mode = 'run');
    for (;;) {
      await page.waitForFunction(() => window.rec.mode !== 'run', null, { timeout: 300000 });
      const report = await page.evaluate(() => {
        const { world, mode, peak, peakAt, flags, errors, pilot, frames } = window.rec;
        const { time, story, voyager } = window.current.play.realm.state;
        const samples = frames.slice(10).sort((a,b) => a-b);
        return { world: world + 1, mode, act: story.act, time, phase: pilot.name, at: voyager.at, peak, peakAt, flags, errors, frames: samples.length, median: samples[Math.floor(samples.length / 2)], p95: samples[Math.floor(samples.length * 0.95)] };
      });
      console.log(JSON.stringify(report));
      if (report.mode === 'stuck') throw new Error('Pilot stopped at ' + report.phase);
      if (report.mode === 'done') {
        records.push(report);
        if (report.errors.length || report.flags.length !== (world === 6 ? 4 : 3) || (world === 5 && report.peak > 2500000)) problems.push(report);
        break;
      }
      await snap(report.mode);
      await page.evaluate(() => window.rec.mode = 'run');
    }
  }
  await page.waitForFunction(() => window.journey.atlas.open && !window.journey.held);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cyberworlds.journey')));
  if (Object.values(saved).filter(s => s.act === 'departed').length !== 7) problems.push('Incomplete save');
  await page.evaluate(() => window.restoreLive());
  const { checkControls } = await import('./controls.mjs');
  controls = await checkControls(page, folder);
} catch (error) {
  problems.push(String(error));
  throw error;
} finally {
  await browser?.close();
  await server.close();
  await writeFile(folder + '/report.json', JSON.stringify({ engine, records, controls, problems }, null, 2));
  console.log('Problems', problems);
}
if (problems.length) process.exitCode = 1;
