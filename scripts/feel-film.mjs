// Films the scripted player on the feel course, one deterministic frame at a time, headless on the real GPU.
//
//   node scripts/feel-film.mjs <out folder> [--seconds 20] [--feels 0,1,2] [--size 1920x1080] [--stills 4]
//
// For each feel it writes <name>.mp4, <name>.json (the camera of every frame, for the jerk check) and a few stills.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, shut } from './browser.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { seconds: { type: 'string', default: '20' }, feels: { type: 'string', default: '0,1,2' }, size: { type: 'string', default: '1920x1080' }, stills: { type: 'string', default: '0' } },
});
const out = path.resolve(positionals[0] ?? 'tmp/feel');
await mkdir(out, { recursive: true });
const [width, height] = values.size.split('x').map(Number);
const FPS = 30;
const NAMES = ['calm', 'lively', 'daring'];

const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await launch();
try {
  for (const feel of values.feels.split(',').map(Number)) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => console.error('page error', e.message));
    await page.goto(`http://localhost:${port}/cyberworlds/proto/feel/?film&feel=${feel}`);
    await page.waitForFunction(() => 'feel' in window, null, { timeout: 30000 });
    await page.evaluate((f) => window.feel.start(f), feel);
    const name = NAMES[feel];
    const ffmpeg = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', path.join(out, `${name}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
    const frames = [];
    const total = Number(values.seconds) * FPS;
    const stills = Number(values.stills);
    for (let i = 0; i < total; i++) {
      frames.push(await page.evaluate((dt) => window.feel.frame(dt), 1 / FPS));
      const shot = await page.screenshot({ type: 'jpeg', quality: 92 });
      if (!ffmpeg.stdin.write(shot)) await new Promise((r) => ffmpeg.stdin.once('drain', r));
      if (stills > 0 && i % Math.floor(total / stills) === Math.floor(total / stills / 2)) await writeFile(path.join(out, `${name}-${String(i).padStart(3, '0')}.jpg`), shot);
    }
    ffmpeg.stdin.end();
    await new Promise((r) => ffmpeg.on('close', r));
    await writeFile(path.join(out, `${name}.json`), JSON.stringify(frames));
    await page.close();
    console.log(name, 'filmed', frames.length, 'frames');
  }
} finally {
  await shut(browser);
  await server.close();
}
