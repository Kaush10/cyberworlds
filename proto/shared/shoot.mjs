// Frames, films and GPU cost of any world's page in the game's renderer, headless on the real GPU.
//
//   node proto/shared/shoot.mjs <world> <out folder> [--views a,b,...] [--at "x,y,z>x,y,z@fov;..."] [--unplanned 3] [--every 4]
//                               [--q high|medium] [--size 1440x900] [--dpr 2] [--time 0] [--film 15] [--fps 30] [--profile]
//                               [--query "hour=sun"] [--jpg]
//
// <world> is a folder under proto/ whose page is made with proto/shared/viewer.ts. Named views are framed exactly; --at
// puts the eye anywhere; unplanned frames are taken every --every seconds of the Voyager's run, wherever it is. --film follows the run, or holds the last view named, and carries the world's sound if its page has any.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from '../../scripts/browser.mjs';

const text = (fallback) => ({ type: 'string', default: fallback });
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    views: text(''), at: text(''), unplanned: text('0'), every: text('4'), q: text('high'), size: text('1440x900'), dpr: text('2'), time: text('0'), warm: text('0.2'),
    film: text('0'), fps: text('30'), profile: { type: 'boolean', default: false }, query: text(''), jpg: { type: 'boolean', default: false },
  },
});
const [world, folder] = positionals;
if (!world) throw new Error('Name a world: node proto/shared/shoot.mjs <world> <out folder>');
const out = path.resolve(folder ?? `tmp/${world}`);
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
const problems = [];
const tag = [values.q, values.query.replace(/\w+=/g, '').replace(/&/g, '-')].filter(Boolean).join('-');
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(values.dpr) });
  await watch(page, problems);
  const t0 = Date.now();
  await page.goto(`http://localhost:${port}/cyberworlds/proto/${world}/index.html?q=${values.q}&script&t=${values.time}&${values.query}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.viewer?.ready, null, { timeout: 40000 }).catch((e) => {
    throw new Error(`The page never became ready.\n${problems.join('\n') || e.message}`);
  });
  const ready = () => page.waitForFunction(() => window.viewer.ready, null, { timeout: 20000 });
  const step = (s, dt = 1 / 60) => page.evaluate(([s, dt]) => window.viewer.step(s, dt), [s, dt]);
  await step(Number(values.warm));
  console.log(`first view after ${((Date.now() - t0) / 1000).toFixed(1)} s (dev server, cold)`);
  const kind = values.jpg ? 'jpg' : 'png';
  const shoot = async (name) => {
    const file = path.join(out, `${name}-${tag}.${kind}`);
    await page.screenshot({ path: file, ...(values.jpg ? { type: 'jpeg', quality: 92 } : {}) });
    const cost = values.profile ? await page.evaluate(() => window.viewer.profile(40)) : null;
    console.log(file, cost ? JSON.stringify(cost) : '');
  };
  for (const v of values.views ? values.views.split(',') : []) {
    await page.evaluate((v) => window.viewer.view(v), v);
    await ready();
    await step(0.1);
    await shoot(v);
  }
  for (const [i, spec] of (values.at ? values.at.split(';') : []).entries()) {
    const [, eye, look, fov] = /^([^>]+)>([^@]+)@?(.*)$/.exec(spec);
    await page.evaluate(([e, a, f]) => window.viewer.look(e, a, f), [eye.split(',').map(Number), look.split(',').map(Number), Number(fov) || 70]);
    await step(0.1);
    await shoot(`at-${i + 1}`);
  }
  // A film follows the Voyager, or holds the last view named.
  if (Number(values.unplanned) || (Number(values.film) && !values.views)) await page.evaluate(() => window.viewer.view(null));
  for (let i = 1; i <= Number(values.unplanned); i++) {
    await step(Number(values.every));
    await shoot(`run-${String(i).padStart(2, '0')}`);
    console.log(JSON.stringify(await page.evaluate(() => window.viewer.read())));
  }
  const seconds = Number(values.film);
  if (seconds > 0) {
    const fps = Number(values.fps);
    const film = path.join(out, `film-${tag}.mp4`);
    const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-vf', 'scale=1440:-2', film], { windowsHide: true, stdio: ['pipe', 'inherit', 'inherit'] });
    await page.evaluate(() => window.viewer.record());
    for (let f = 0; f < seconds * fps; f++) {
      await step(1 / fps, 1 / fps);
      if (!ffmpeg.stdin.write(await page.screenshot({ type: 'jpeg', quality: 92 }))) await once(ffmpeg.stdin, 'drain');
    }
    ffmpeg.stdin.end();
    await once(ffmpeg, 'close');
    const sound = await page.evaluate((fps) => window.viewer.soundtrack(fps), fps);
    if (sound) {
      const [wav, silent] = [film.replace(/mp4$/, 'wav'), film.replace(/mp4$/, 'silent.mp4')];
      await writeFile(wav, Buffer.from(sound, 'base64'));
      await rename(film, silent);
      await once(spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '224k', '-shortest', film], { windowsHide: true, stdio: 'inherit' }), 'close');
      await rm(silent);
    }
    console.log(film);
  }
  await page.close();
} finally {
  await shut(browser);
  await server.close();
}
if (problems.length) console.log('problems:\n' + problems.join('\n'));
process.exit(problems.length ? 1 : 0);
