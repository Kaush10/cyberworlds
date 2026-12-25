// Renders the sound of each world through the journey's own mix, faster than it is heard, and measures it. A minute each:
// lying still, skimming, flying high, every trigger struck five times a second, the world once it is awake, and muted.
//   loud     LUFS of each stretch            peak    the highest true peak, dBTP
//   harsh    share of the sound from 2.5 kHz up while the triggers are struck
//   lifts    how much louder ten seconds of striking is than one press
//   beats    how far the level pulses at the rate of the strikes: 0 is a steady swell, 1 a hammer
//   node scripts/listen.mjs [out] [world 1..7 ...]
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { launch, shut, watch } from './browser.mjs';

const [out = 'tmp/listen', ...asked] = process.argv.slice(2);
const worlds = asked.length ? asked.map(Number) : [1, 2, 3, 4, 5, 6, 7];
const RATE = 48000;
const STRIKES = 5;
const PARTS = { still: [3, 12], press: [12, 15], skim: [16, 26], fly: [28, 38], strikes: [40, 50], awake: [54, 64], muted: [67, 70] };
const LIMIT = { peak: -2, harsh: 0.02, lifts: 4, beats: 0.12, still: -45, loudest: -16, muted: -70 };
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await launch();

/** In the page: a world that is only its sound, gone through by the frame. */
async function render({ base, world, RATE, STRIKES, SECONDS }) {
  const { Sound } = await import(`${base}src/journey/sound.ts`);
  const { WORLDS } = await import(`${base}src/journey/worlds.ts`);
  const { parseSettings } = await import(`${base}src/journey/settings.ts`);
  const ctx = new OfflineAudioContext(2, SECONDS * RATE, RATE);
  const settings = parseSettings(null);
  const sound = new Sound(ctx, ctx.destination, settings);
  await sound.air.ready;
  sound.towards(WORLDS[world - 1]);
  const voyager = { vel: { x: 0, y: 0, z: 0 }, mode: 'skim', touch: { medium: 'water' } };
  const state = { voyager, heard: [], events: [], story: { act: 'start', beats: new Set() } };
  const STEP = 0.05;
  for (let i = 1; i * STEP < SECONDS; i++) {
    void ctx.suspend(i * STEP).then(() => {
      const t = i * STEP;
      state.events = [];
      state.heard = [];
      const [skims, flies, strikes] = [t > 15 && t < 27, t > 27 && t < 39, t > 40 && t < 50];
      voyager.vel.z = skims ? -60 : flies ? -80 : 0;
      voyager.mode = flies ? 'lift' : 'skim';
      voyager.touch.medium = flies ? 'air' : 'water';
      if (i === 12 / STEP) state.events = [{ kind: 'signal' }];
      if (strikes && i % Math.round(1 / STRIKES / STEP) === 0) {
        state.events = [{ kind: 'signal' }, { kind: 'answer', ear: 'e' }, { kind: 'latched', ear: 'e' }, { kind: 'touch', medium: 'water', amount: 40 }];
        state.heard = ['tear', 'groan', 'engine', 'clunk', 'splash', 'curtain'].map((kind) => ({ kind, gain: 1 }));
      }
      if (t > 51) state.story.act = 'after';
      if (i === 65 / STEP || i === 70 / STEP || (t >= 76 && t < 77 && i % 2 === 0)) {
        settings.muted = !settings.muted;
        sound.set(settings);
      }
      if (i === 72 / STEP) sound.towards(WORLDS[world % WORLDS.length]);
      if (t >= 70 && i % 4 === 0) state.events = [{ kind: 'signal' }];
      sound.hear(state);
      sound.frame(t >= 72 && t < 73 ? undefined : state, t >= 74 && t < 75);
      return ctx.resume();
    });
  }
  const buffer = await ctx.startRendering();
  const pcm = new Float32Array(buffer.length * 2);
  for (let c = 0; c < 2; c++) buffer.getChannelData(c).forEach((x, i) => (pcm[i * 2 + c] = x));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([pcm]));
  a.download = 'render.pcm';
  a.click();
}

const measure = (file, [from, to]) => {
  const { status, stderr } = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-ss', `${from}`, '-to', `${to}`, '-i', file, '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-'], { encoding: 'utf8' });
  if (status) throw new Error(stderr);
  const last = stderr.slice(stderr.lastIndexOf('Summary:'));
  return { loud: Number(/I:\s+(-?[\d.]+)/.exec(last)[1]), peak: Number(/Peak:\s+(-?[\d.]+|-inf)/.exec(last)[1].replace('-inf', '-200')) };
};

/** Share of the power above `hz`, by a one-pole pair run over the samples. */
function above(x, hz) {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / RATE);
  let [a, b, high, all] = [0, 0, 0, 0];
  for (const s of x) {
    a += k * (s - a);
    b += k * (s - a - b);
    const h = s - a - b;
    high += h * h;
    all += s * s;
  }
  return high / all;
}

/** How far the level swings at `hz`, against its mean. */
function beats(x, hz) {
  const size = RATE / 100;
  const level = Array.from({ length: Math.floor(x.length / size) }, (_, i) => Math.sqrt(x.subarray(i * size, (i + 1) * size).reduce((s, v) => s + v * v, 0) / size));
  const mean = level.reduce((s, v) => s + v, 0) / level.length;
  let [re, im] = [0, 0];
  level.forEach((v, i) => {
    re += (v - mean) * Math.cos((2 * Math.PI * hz * i) / 100);
    im += (v - mean) * Math.sin((2 * Math.PI * hz * i) / 100);
  });
  return (2 * Math.hypot(re, im)) / level.length / mean;
}

const failures = [];
async function one(world) {
  const page = await browser.newPage();
  page.setDefaultTimeout(180000);
  const problems = [];
  await watch(page, problems);
  // A page of the same origin that starts no game.
  const url = `${base}listen.html`;
  await page.route(url, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="icon" href="icon.svg">' }));
  await page.goto(url);
  const [download] = await Promise.all([page.waitForEvent('download'), page.evaluate(render, { base, world, RATE, STRIKES, SECONDS: 80 })]);
  const raw = await download.path();
  const file = `${out}/${world}.wav`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', raw, '-c:a', 'pcm_f32le', file]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-lavfi', 'showspectrumpic=s=1400x480:scale=log:fscale=log:stop=12000:legend=1', `${out}/${world}.png`]);
  const bytes = readFileSync(raw);
  const all = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
  await page.close();
  const struck = new Float32Array((PARTS.strikes[1] - PARTS.strikes[0]) * RATE);
  for (let i = 0; i < struck.length; i++) struck[i] = all[(PARTS.strikes[0] * RATE + i) * 2];
  const parts = Object.fromEntries(Object.entries(PARTS).map(([name, span]) => [name, measure(file, span)]));
  // At 70 s unmute, cross to the next world, pause, resume and toggle mute at 10 Hz.
  if (all.subarray(67 * RATE * 2, 70 * RATE * 2).some((sample) => sample !== 0)) failures.push(`world ${world}: audible output while muted`);
  let jump = 0, restored = 0;
  for (let i = 70 * RATE * 2; i < all.length; i++) {
    jump = Math.max(jump, Math.abs(all[i] - all[i - 2]));
    if (i >= 78 * RATE * 2) restored = Math.max(restored, Math.abs(all[i]));
  }
  if (jump > 0.05 || restored < 0.01) failures.push(`world ${world}: sample step ${jump}, restored peak ${restored}`);
  const row = {
    jump: +jump.toFixed(4), restored: +restored.toFixed(3),
    ...Object.fromEntries(Object.entries(parts).map(([name, { loud }]) => [name, loud])),
    peak: Math.max(...Object.values(parts).map((p) => p.peak)),
    harsh: +above(struck, 2500).toFixed(4),
    lifts: +(parts.strikes.loud - parts.press.loud).toFixed(1),
    beats: +beats(struck, STRIKES).toFixed(3),
  };
  const wrong = {
    peak: row.peak > LIMIT.peak, harsh: row.harsh > LIMIT.harsh, lifts: row.lifts > LIMIT.lifts, beats: row.beats > LIMIT.beats, muted: row.muted > LIMIT.muted,
    still: row.still < LIMIT.still, loudest: Math.max(row.skim, row.fly, row.strikes, row.awake) > LIMIT.loudest,
  };
  for (const [name, is] of Object.entries(wrong)) if (is) failures.push(`world ${world}: ${name}, limit ${LIMIT[name]}`);
  failures.push(...problems.map((p) => `world ${world}: ${p}`));
  return row;
}

try {
  const rows = {};
  const left = [...worlds];
  await Promise.all([0, 1, 2, 3].map(async () => {
    for (let world = left.shift(); world; world = left.shift()) rows[world] = await one(world);
  }));
  console.table(rows);
  writeFileSync(`${out}/levels.json`, JSON.stringify(rows, null, 2));
  for (const f of failures) console.error(f);
  process.exitCode = failures.length ? 1 : 0;
} finally {
  await shut(browser);
  await server.close();
}
process.exit();
