// Frames, films and GPU cost of World I in the game's renderer, headless on the real GPU.
//
//   node proto/meridian/shoot.mjs <out folder> [--views harbour,ledge,...] [--unplanned 3] [--every 4] [--q high|medium]
//                                 [--size 1440x900] [--dpr 2] [--film 15] [--over] [--fps 30] [--profile] [--hour overcast]
//                                 [--weather rain] [--lean 50] [--run visit|end] [--day 17] [--at 0,6,12] [--people]
//                                 [--scatter 3 --seed 1] [--slide 12] [--places file.json] [--chip strong|weak]
//
// --film films the climb up the first rib, or with --over the way over the torn edge into the lakes; --from starts it so
// many seconds in.
// --run films a scene of the people from its own view; --day lets their day run first, --at takes stills at those seconds,
// from --see x,y,z,x,y,z,fov (an eye, what it looks at) if given;
// --people times the frame with and without them.
// --slide films each named view for 1.5 s while the eye drifts sideways at so many metres a second, without loss, so that
// scripts/shimmer.py can count what crawls or sparkles.
// --scatter takes that many frames from chance places about 60 m from the harbour's foot, and as many 3 km off.
// --places adds views of its own to the named ones: { "name": [eye x, y, z, looks at x, y, z, field of view] }.
// Named views are framed exactly; unplanned frames are taken every --every seconds of the Voyager's run, wherever it is.
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { shut, watch } from '../../scripts/browser.mjs';
import { chipNamed, on } from '../../scripts/chips.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    views: { type: 'string', default: '' },
    unplanned: { type: 'string', default: '0' },
    every: { type: 'string', default: '4' },
    q: { type: 'string', default: 'high' },
    size: { type: 'string', default: '1440x900' },
    dpr: { type: 'string', default: '2' },
    film: { type: 'string', default: '0' },
    over: { type: 'boolean', default: false },
    from: { type: 'string', default: '0' },
    fps: { type: 'string', default: '30' },
    warm: { type: 'string', default: '2' },
    profile: { type: 'boolean', default: false },
    hour: { type: 'string', default: '' },
    weather: { type: 'string', default: '' },
    lean: { type: 'string', default: '50' },
    run: { type: 'string', default: '' },
    day: { type: 'string', default: '17' },
    at: { type: 'string', default: '' },
    people: { type: 'boolean', default: false },
    scatter: { type: 'string', default: '0' },
    seed: { type: 'string', default: '1' },
    slide: { type: 'string', default: '0' },
    places: { type: 'string', default: '' },
    see: { type: 'string', default: '' },
    chip: { type: 'string', default: 'strong' },
  },
});
const out = path.resolve(positionals[0] ?? 'tmp/meridian');
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const { browser, page } = await on(chipNamed(values.chip), { width, height, dpr: Number(values.dpr) });
const problems = [];
const tag = [values.q, values.hour, values.weather, values.lean !== '50' ? `lean${values.lean}` : ''].filter(Boolean).join('-');
try {
  await watch(page, problems);
  page.on('console', (m) => m.type() === 'error' && console.log(`[page] ${m.text().slice(0, 1500)}`));
  const query = `q=${values.q}&script&lean=${values.lean}${values.hour ? `&hour=${values.hour}` : ''}${values.weather ? `&weather=${values.weather}` : ''}${values.run ? `&run=${values.run}` : ''}`;
  const t0 = Date.now();
  await page.goto(`http://localhost:${port}/cyberworlds/proto/meridian/index.html?${query}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.meridian?.ready, null, { timeout: 60000 });
  console.log(`first view ready in ${((Date.now() - t0) / 1000).toFixed(1)} s (dev server, cold)`);
  const step = (s, dt = 1 / 60) => page.evaluate(([s, dt]) => window.meridian.step(s, dt), [s, dt]);
  await page.evaluate((s) => window.meridian.day(s), Number(values.day));
  await step(values.run ? 1e-3 : Number(values.warm));
  const places = values.places ? JSON.parse(await readFile(values.places, 'utf8')) : {};
  const views = values.views ? values.views.split(',') : Object.keys(places);
  const go = (v) => page.evaluate(([v, p]) => (p ? window.meridian.place(p.slice(0, 3), p.slice(3, 6), p[6]) : window.meridian.view(v)), [v, places[v]]);
  for (const v of views) {
    await go(v);
    await step(0.1);
    const file = path.join(out, `${v}-${tag}.png`);
    await page.screenshot({ path: file });
    if (values.people) for (let k = 0; k < 5; k++) console.log(v, JSON.stringify(await page.evaluate(() => window.meridian.peopleCost(40))));
    const cost = values.profile ? await page.evaluate(() => window.meridian.profile(60)) : null;
    console.log(file, cost ? JSON.stringify(cost) : '');
  }
  let seed = Number(values.seed) * 7919;
  const chance = (lo, hi) => lo + (hi - lo) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2 * Number(values.scatter); i++) {
    const near = i % 2 === 0;
    const turn = near ? chance(-0.45, 0.45) : chance(0, 2 * Math.PI);
    const eye = near ? [930 + 940 * Math.sin(turn), chance(1.5, 30), -1150 + 940 * Math.cos(turn)] : [3000 * Math.cos(turn), chance(3, 120), 3000 * Math.sin(turn)];
    const at = near ? [eye[0] + chance(-200, 200), chance(10, 160), eye[2] + chance(-60, 200)] : [chance(-600, 900), chance(200, 500), chance(-600, 0)];
    await page.evaluate(([eye, at, fov]) => window.meridian.place(eye, at, fov), [eye, at, chance(60, 85)]);
    await step(0.1);
    const file = path.join(out, `chance-${near ? '60m' : '3km'}-${tag}-${values.seed}${(i >> 1) + 1}.png`);
    await page.screenshot({ path: file });
    console.log(file, eye.map(Math.round).join(' '));
  }
  for (const v of Number(values.slide) ? views : []) {
    const dir = path.join(out, `slide-${v}`);
    await mkdir(dir, { recursive: true });
    await go(v);
    for (let f = 0; f < 1.5 * Number(values.fps); f++) {
      await page.evaluate((m) => window.meridian.slide(m), Number(values.slide) / Number(values.fps));
      await step(1 / Number(values.fps), 1 / Number(values.fps));
      await page.screenshot({ path: path.join(dir, `${String(f).padStart(4, '0')}.png`) });
    }
    const file = path.join(out, `slide-${v}-${tag}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', values.fps, '-i', path.join(dir, '%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv444p', '-crf', '8', file]);
    await rm(dir, { recursive: true });
    console.log(file);
  }
  await page.evaluate((v) => window.meridian.view(v), values.run || null);
  if (values.see) await page.evaluate((n) => window.meridian.place(n.slice(0, 3), n.slice(3, 6), n[6]), values.see.split(',').map(Number));
  let clock = 0;
  for (const t of values.at ? values.at.split(',').map(Number) : []) {
    await step(Math.max(t - clock, 0.001), 1 / 30);
    clock = t;
    const file = path.join(out, `${values.run}-${String(t).padStart(4, '0')}.png`);
    await page.screenshot({ path: file });
    console.log(file, JSON.stringify(await page.evaluate(() => window.meridian.people().filter((b) => b.away < 60))));
  }
  for (let i = 1; i <= Number(values.unplanned); i++) {
    await step(Number(values.every));
    const file = path.join(out, `run-${tag}-${String(i).padStart(2, '0')}.png`);
    await page.screenshot({ path: file });
    const cost = values.profile ? await page.evaluate(() => window.meridian.profile(60)) : null;
    console.log(file, JSON.stringify(await page.evaluate(() => window.meridian.read())), cost ? JSON.stringify(cost) : '');
  }
  const seconds = Number(values.film);
  if (seconds > 0) {
    const fps = Number(values.fps);
    const dir = path.join(out, `film-${tag}`);
    await mkdir(dir, { recursive: true });
    if (!values.run) await page.evaluate(([t, over]) => window.meridian.film(t, over), [Number(values.from), values.over]);
    for (let f = 0; f < seconds * fps; f++) {
      await step(1 / fps, 1 / fps / 2);
      await page.screenshot({ path: path.join(dir, `${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 90 });
    }
    const film = path.join(out, `film-${tag}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(dir, '%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-vf', 'scale=1440:-2', film]);
    await rm(dir, { recursive: true });
    console.log(film);
  }
  await page.close();
} finally {
  await shut(browser);
  await server.close();
}
if (problems.length) console.log('problems:\n' + problems.join('\n'));
process.exit(problems.length ? 1 : 0);
