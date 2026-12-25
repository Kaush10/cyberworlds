// Build first. Each pilot supplies hands to the production page at the normal 120 Hz.
// Advance several seconds per drawing between the real-time pacing samples.
import { mkdir, writeFile } from 'node:fs/promises';
import { build, preview } from 'vite';
import { webkit } from 'playwright';
import { measure, slowScenes, TRIANGLES } from './budgets.mjs';
import { launch, watch } from './browser.mjs';

const engine = process.argv[2] ?? 'chromium';
const profile = process.argv.includes('--profile');
const auto = process.argv.includes('--auto');
const ultra = process.argv.includes('--4k');
const angles = process.argv.includes('--angles') || (engine === 'chromium' && !auto && !ultra);
const viewport = ultra ? { width: 1920, height: 1080 } : { width: 960, height: 600 };
const folder = process.argv.slice(3).find(s => !s.startsWith('--')) ?? 'tmp/seven/' + engine;
await mkdir(folder, { recursive: true });
const pilots = await build({ logLevel: 'error', build: { write: false, lib: { entry: 'scripts/pilots.mjs', name: 'Pilots', formats: ['iife'] } } });
const server = await preview({ logLevel: 'error', preview: { port: 0 } });
const problems = [], records = [];
let browser, controls = {};
try {
  browser = engine === 'webkit' ? await webkit.launch({ headless: true }) : await launch();
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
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
  if (!auto) await page.addInitScript(() => !localStorage.getItem('cyberworlds.quality') && localStorage.setItem('cyberworlds.quality', 'High'));
  const url = 'http://localhost:' + server.httpServer.address().port + '/cyberworlds/?probe';
  await page.goto(url);
  await page.waitForFunction(() => window.journey);
  await page.locator('.title').evaluate(node => Promise.all(node.getAnimations({ subtree: true })
    .filter(a => a.effect.getTiming().iterations === 1).map(a => a.finished)));
  await page.waitForFunction(() => window.journey.held && !window.journey.between);
  await page.screenshot({ path: folder + '/title.jpg', quality: 94 });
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
          // Sample the moving hall of mirrors more often. Both the wet
          // floor and the sea can see all six images while crossing a bay.
          const stride = world === 0 && play.realm.state.story.act === 'bays' ? 0.25 : 2;
          const time = rec.mode === 'run' ? stride : rec.mode === 'pace' ? seconds : 0;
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
      if (state.story.act === 'after' && window.journey.sound.ensemble.sky) r.fullMix = true;
      if (r.mode === 'pace') r.frames.push(passed * 1000);
      if (r.mode !== 'run') return;
      const error = renderer.getContext().getError();
      if (error) r.errors.push(error);
      const { act, since } = state.story;
      if (act === 'departed') { r.mode = 'done'; return; }
      if (state.time > [1300, 210, 470, 440, 450, 610, 230][world]) r.mode = 'stuck';
      if (!r.flags.includes('motion') && state.time >= [32, 9, 18, 16, 14, 12, 20][world]) r.mode = 'motion';
      const vista = [65, 17, 33, 38, 25, 25, 39][world];
      if (!r.flags.includes('vista') && state.time >= vista) r.mode = 'vista';
      if (world === 6 && state.words?.line.id === 'end' && !r.flags.includes('epilogue')) r.mode = 'epilogue';
      if (world === 6 && act === 'answer' && state.scene.clock >= 43 && !r.flags.includes('awakened')) r.mode = 'awakened';
      const label = world === 6 ? 'flyover' : 'awakened';
      if (act === 'after' && since >= [3, 9, 13, 40, 35, 65, 17][world] && !r.flags.includes(label)) r.mode = label;
    };
  });
  await page.keyboard.press('w');
  await page.waitForFunction(() => window.journey.audio?.state === 'running');
  for (let world = 0; world < 7; world++) {
    await page.waitForFunction(i => window.rec?.world === i && !window.journey.crossing.up && window.current.play.realm.whole !== false, world, { timeout: 120000 });
    const snap = async (label) => {
      await page.evaluate(async () => {
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
      });
      await page.waitForFunction(() => {
        const said = document.querySelector('.said');
        const line = window.current.play.realm.state.words?.line.text;
        return line ? said.textContent === line && +said.style.opacity === 1 : +said.style.opacity === 0;
      });
      await page.screenshot({ path: folder + '/' + (world + 1) + '-' + label + '.jpg', type: 'jpeg', quality: 94 });
      const wide = ['arrival', 'arrival', 'vista', 'arrival', 'arrival', 'vista', 'flyover'][world];
      if (!ultra && label === wide) {
        await page.setViewportSize({ width: 960, height: 405 });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await page.screenshot({ path: folder + '/' + (world + 1) + '-wide.jpg', quality: 94, style: '.keys,.said { visibility: hidden }' });
        await page.setViewportSize({ width: 960, height: 600 });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      }
      await page.evaluate(label => {
        const gl = window.current.renderer.getContext();
        const error = gl.getError();
        if (error) window.rec.errors.push(error);
        window.rec.flags.push(label);
      }, label);
    };
    const pace = async () => {
      await page.evaluate(profile => {
        const { timers } = window.current.play.realm.pipeline;
        if (profile) timers.reset();
        timers.enabled = profile;
        window.rec.frames = [];
        window.rec.mode = 'pace';
      }, profile);
      await page.waitForFunction(() => window.rec.frames.length >= 74, null, { timeout: 60000 });
      const { samples, ...detail } = await page.evaluate(() => {
        const { timers } = window.current.play.realm.pipeline;
        timers.enabled = false;
        const gpu = {};
        for (const [name, values] of Object.entries(timers.samples)) {
          const times = values.slice(10).sort((a, b) => a - b);
          if (times.length) gpu[name] = +times[Math.floor(times.length / 2)].toFixed(2);
        }
        const ratio = window.current.renderer.getPixelRatio();
        return { samples: window.rec.frames.slice(10, 74), ratio, ...(Object.keys(gpu).length && { gpu }) };
      });
      return { ...measure(samples), ...detail, samples };
    };
    await snap('arrival');
    if (angles) {
      // Orbit the launch point while the pilot waits.
      const views = {};
      for (const [name, yaw] of [['low', 0], ['turn', 1.18], ['reverse', Math.PI]]) {
        views[name] = await page.evaluate(async yaw => {
          const { play, renderer, world } = window.current;
          const { state, world: { plan } } = play.realm;
          const { at, lie } = state.voyager;
          const a = Math.atan2(lie.fwd.z, lie.fwd.x) + yaw;
          const position = { ...at, y: yaw ? at.y + 7 : (plan.waterline ?? 0) + 2 };
          if (!yaw && world === 6) {
            position.x += 9 * Math.cos(a);
            position.z += 9 * Math.sin(a);
          }
          const look = { x: at.x + 100 * Math.cos(a), y: position.y + 12, z: at.z + 100 * Math.sin(a) };
          const draw = play.draw.bind(play);
          play.draw = dt => draw(dt, () => ({ position, look, up: { x: 0, y: 1, z: 0 }, fov: 70 }));
          for (let k = 0; k < 5; k++) await new Promise(requestAnimationFrame);
          const error = renderer.getContext().getError();
          if (error) window.rec.errors.push(error);
          return { position, look, triangles: renderer.info.render.triangles };
        }, yaw);
        await page.screenshot({ path: folder + '/' + (world + 1) + '-' + name + '.jpg', quality: 94, style: '.keys,.said { visibility: hidden }' });
        await page.evaluate(() => { delete window.current.play.draw; });
      }
      console.log('views', JSON.stringify(views));
    }
    console.log(world + 1, 'arrival', problems.length);
    const timing = { arrival: await pace() };
    await page.evaluate(() => window.rec.mode = 'run');
    for (;;) {
      await page.waitForFunction(() => window.rec.mode !== 'run', null, { timeout: 300000 });
      const report = await page.evaluate(() => {
        const { world, mode, peak, peakAt, flags, errors, pilot, fullMix } = window.rec;
        const { time, story, voyager, ears } = window.current.play.realm.state;
        const latched = [...ears].filter(([, ear]) => ear.latched).map(([id]) => id);
        return { world: world + 1, mode, act: story.act, time, phase: pilot.name, at: voyager.at, peak, peakAt, flags, errors, latched, fullMix };
      });
      console.log(JSON.stringify(report));
      if (report.mode === 'stuck') throw new Error('Pilot stopped at ' + report.phase);
      if (report.mode === 'done') {
        const summary = measure(...Object.values(timing).map(t => t.samples));
        console.log('timing', JSON.stringify({ ...timing, summary }, (key, value) => key === 'samples' ? undefined : value));
        records.push({ ...report, timing, summary });
        for (const scene of slowScenes(timing, ultra)) {
          const { median, p95 } = timing[scene];
          problems.push(`World ${world + 1} ${scene} too slow (median ${median.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms)`);
        }
        if (!report.fullMix || !report.latched.length || report.errors.length || report.flags.length !== (world === 6 ? 6 : 4) || report.peak > TRIANGLES) problems.push(report);
        break;
      }
      await snap(report.mode);
      if (report.mode === 'motion' || report.mode === 'awakened') timing[report.mode] = await pace();
      await page.evaluate(() => window.rec.mode = 'run');
    }
  }
  await page.waitForFunction(() => window.journey.atlas.open && !window.journey.held);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cyberworlds.journey')));
  if (Object.values(saved).filter(s => s.act === 'departed').length !== 7) problems.push('Incomplete save');
  await page.evaluate(() => window.restoreLive());
  const { checkControls } = await import('./controls.mjs');
  if (!auto && !ultra) controls = await checkControls(page, folder);
  const fallback = await browser.newPage();
  await watch(fallback, problems);
  await fallback.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...options) {
      return kind === 'webgl2' ? null : get.call(this, kind, ...options);
    };
  });
  await fallback.goto(url);
  await fallback.getByText('This journey needs WebGL 2.', { exact: true }).waitFor();
  controls.fallback = true;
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
