// Frames and GPU cost of World III in the game's renderer, headless on the real GPU.
//
//   node proto/zenith/shoot.mjs <out folder> [--views great,arrive] [--q high|medium] [--size 1440x900] [--dpr 2] [--profile]
//                                [--film name.mp4 --seconds 15 --fps 30 --of film|fall|ending]  [--after] [--t 20] [--moments fall:0,9,17] [--at "x,y,z>x,y,z>fov;..."]
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from '../../scripts/browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    views: { type: 'string', default: 'great' },
    at: { type: 'string', default: '' },
    q: { type: 'string', default: 'high' },
    size: { type: 'string', default: '1440x900' },
    dpr: { type: 'string', default: '2' },
    t: { type: 'string', default: '20' },
    moments: { type: 'string', default: '' },
    after: { type: 'boolean', default: false },
    profile: { type: 'boolean', default: false },
    film: { type: 'string', default: '' },
    of: { type: 'string', default: 'film' },
    from: { type: 'string', default: '0' },
    seconds: { type: 'string', default: '15' },
    fps: { type: 'string', default: '30' },
  },
});
const out = path.resolve(positionals[0] ?? 'tmp/zenith/shots');
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(values.dpr) });
  await watch(page, problems);
  const t0 = Date.now();
  await page.goto(`http://localhost:${port}/cyberworlds/proto/zenith/index.html?q=${values.q}&script&t=${values.t}${values.after ? '&after' : ''}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.zenith?.ready, null, { timeout: 60000 });
  console.log(`first view ready in ${((Date.now() - t0) / 1000).toFixed(1)} s (dev server, cold)`);
  const shot = async (name) => {
    await page.evaluate(() => window.zenith.step(0.05));
    // A page opened at the ending asks for its sky in its first frame.
    await page.waitForFunction(() => window.zenith.ready);
    await page.evaluate(() => window.zenith.step(0.05));
    const file = path.join(out, `${name}${values.q === 'high' ? '' : `-${values.q}`}.png`);
    await page.screenshot({ path: file });
    console.log(file, values.profile ? JSON.stringify(await page.evaluate(() => window.zenith.profile(40))) : '');
  };
  if (values.film) {
    // The Voyager's own way through the world, one frame at a time, so a busy machine changes nothing in the picture.
    const fps = Number(values.fps);
    const count = Math.round(Number(values.seconds) * fps);
    const pipe = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(out, values.film)], { stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true });
    for (let i = 0; i < count; i++) {
      await page.evaluate(([of, t, dt]) => window.zenith[of](t, dt), [values.of, Number(values.from) + i / fps, 1 / fps]);
      const jpg = await page.screenshot({ type: 'jpeg', quality: 95 });
      if (!pipe.stdin.write(jpg)) await new Promise((r) => pipe.stdin.once('drain', r));
    }
    pipe.stdin.end();
    await new Promise((r) => pipe.once('close', r));
    console.log(path.join(out, values.film));
  }
  for (const v of values.views.split(',').filter(Boolean)) {
    await page.evaluate((v) => window.zenith.view(v), v);
    await shot(v);
  }
  const [of, times] = values.moments.split(':');
  for (const t of (times ?? '').split(',').filter(Boolean)) {
    await page.evaluate(([of, t]) => { for (let i = 3; i >= 0; i--) window.zenith[of](t - i / 60, 1 / 60); }, [of, Number(t)]);
    await page.waitForFunction(() => window.zenith.ready);
    await page.screenshot({ path: path.join(out, `${of}-${t}.png`) });
    console.log(path.join(out, `${of}-${t}.png`), values.profile ? JSON.stringify(await page.evaluate(() => window.zenith.profile(40))) : '');
  }
  let i = 0;
  for (const s of values.at.split(';').filter(Boolean)) {
    const [eye, to, fov] = s.split('>').map((p) => p.split(',').map(Number));
    await page.evaluate(([e, t, f]) => window.zenith.eye(e, t, f), [eye, to, fov?.[0] ?? 70]);
    await shot(`at-${++i}`);
  }
  await page.close();
} finally {
  await shut(browser);
  await server.close();
}
if (problems.length) console.log('problems:\n' + problems.join('\n'));
process.exit(problems.length ? 1 : 0);
