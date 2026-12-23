// Films the scripted player on the feel course, one deterministic frame at a time, headless on the real GPU.
//
//   node scripts/feel-film.mjs <out folder> [--seconds 66] [--feels 0,1,2] [--size 1920x1080] [--sheet 3] [--at 5,20]
//
// For each feel it writes <name>.mp4 and <name>.json (the camera and body of every frame). --sheet N also keeps a
// frame every N seconds as <name>-<second>.jpg. --at takes stills at those seconds only, with no film.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut } from './browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    seconds: { type: 'string', default: '66' },
    feels: { type: 'string', default: '0,1,2' },
    size: { type: 'string', default: '1920x1080' },
    sheet: { type: 'string', default: '0' },
    at: { type: 'string', default: '' },
  },
});
const out = path.resolve(positionals[0] ?? 'tmp/feel');
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const FPS = 30;
const NAMES = ['calm', 'lively', 'daring'];
const at = values.at ? values.at.split(',').map((s) => Math.round(Number(s) * FPS)) : null;

const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
try {
  for (const feel of values.feels.split(',').map(Number)) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => console.error('page error', e.message));
    page.on('console', (m) => m.type() === 'error' && console.error('console', m.text()));
    await page.goto(`http://localhost:${port}/cyberworlds/proto/feel/?film&feel=${feel}`);
    await page.waitForFunction(() => 'feel' in window, null, { timeout: 60000 });
    await page.evaluate((f) => window.feel.start(f), feel);
    const name = NAMES[feel];
    const ffmpeg = at
      ? null
      : spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium', path.join(out, `${name}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
    const frames = [];
    const total = at ? Math.max(...at) + 1 : Number(values.seconds) * FPS;
    const every = Number(values.sheet) * FPS;
    for (let i = 0; i < total; i++) {
      frames.push(await page.evaluate((dt) => window.feel.frame(dt), 1 / FPS));
      if (at && !at.includes(i)) continue;
      const shot = await page.screenshot({ type: 'jpeg', quality: 90 });
      if (at || (every > 0 && i % every === 0)) await writeFile(path.join(out, `${name}-${String(Math.round(i / FPS)).padStart(2, '0')}.jpg`), shot);
      if (ffmpeg && !ffmpeg.stdin.write(shot)) await new Promise((r) => ffmpeg.stdin.once('drain', r));
    }
    if (ffmpeg) {
      ffmpeg.stdin.end();
      await new Promise((r) => ffmpeg.on('close', r));
    }
    await writeFile(path.join(out, `${name}.json`), JSON.stringify(frames));
    await page.close();
    console.log(name, 'filmed', frames.length, 'frames');
  }
} finally {
  await shut(browser);
  await server.close();
}
