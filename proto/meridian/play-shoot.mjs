// Stills and films of World I played by the scripted player, headless on the real GPU.
//
//   node proto/meridian/play-shoot.mjs <out> --at 5,20,60            stills at those seconds of the play
//   node proto/meridian/play-shoot.mjs <out.mp4> --film 100-130 [--speed 8] [--fps 30]
//        [--from harbour|station|crown] [--ride 7] [--dive 40] [--size 1280x720] [--q high|medium]
//
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut, watch } from '../../scripts/browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    at: { type: 'string', default: '' },
    film: { type: 'string', default: '' },
    speed: { type: 'string', default: '1' },
    fps: { type: 'string', default: '30' },
    from: { type: 'string', default: '' },
    ride: { type: 'string', default: '' },
    dive: { type: 'string', default: '' },
    size: { type: 'string', default: '1280x720' },
    q: { type: 'string', default: 'high' },
  },
});
const out = path.resolve(positionals[0] ?? 'tmp/play');
await mkdir(values.film ? path.dirname(out) : out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const browser = await launch();
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width, height } });
  await watch(page, problems);
  const query = `script&q=${values.q}${values.ride ? `&ride=${values.ride}` : values.dive ? `&dive=${values.dive}` : '&pilot'}${values.from ? `&from=${values.from}` : ''}`;
  await page.goto(`http://localhost:${server.httpServer.address().port}/cyberworlds/proto/meridian/play.html?${query}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.play?.ready, null, { timeout: 90000 });
  const read = () => page.evaluate(() => window.play.read());
  /** Goes to a moment of the play, undrawn but for the last half second, so wakes and springs are as they would be. */
  const to = async (t) => {
    let now = (await read()).t;
    while (now < t - 0.5) {
      await page.evaluate((s) => window.play.skip(s), Math.min(5, t - 0.5 - now));
      now = (await read()).t;
    }
    while (now < t - 0.01) now = (await page.evaluate(() => window.play.frame(1 / 30))).t;
  };
  if (values.film) {
    const [a, b] = values.film.split('-').map(Number);
    await to(a);
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', values.fps, '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-preset', 'fast', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const each = Number(values.speed) / Number(values.fps);
    let last;
    for (let t = a; t < b; t += each) {
      last = await page.evaluate((s) => window.play.frame(s), each);
      if (!ff.stdin.write(await page.screenshot({ type: 'jpeg', quality: 92 }))) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end();
    await new Promise((r) => ff.on('close', r));
    console.log(out, JSON.stringify(last));
  } else
    for (const t of values.at.split(',').map(Number)) {
      await to(t);
      await writeFile(path.join(out, `${String(t).padStart(5, '0')}.jpg`), await page.screenshot({ type: 'jpeg', quality: 90 }));
      console.log(JSON.stringify(await read()));
    }
} finally {
  await shut(browser);
  await server.close();
}
if (problems.length) console.log('problems:\n' + [...new Set(problems)].slice(0, 12).join('\n'));
process.exit(problems.length ? 1 : 0);
