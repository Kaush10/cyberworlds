// Plays the way into each world, a minute in it and the way out through the journey's own sound, faster than it is heard,
// and measures it: loudness, the loudest instant, and a picture of what sounds when.
//
//   node scripts/listen.mjs [out] [world 1..7 ...]
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { launch, watch } from './browser.mjs';

const [out = 'tmp/listen', ...asked] = process.argv.slice(2);
const worlds = asked.length ? asked.map(Number) : [1, 2, 3, 4, 5, 6, 7];
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await launch();

/** In the page: a world that is only its sound, gone through by the second. */
async function render({ base, world, RATE, SECONDS, after }) {
  const { Sound } = await import(`${base}src/journey/sound.ts`);
  const { WORLDS } = await import(`${base}src/journey/worlds.ts`);
  const ctx = new OfflineAudioContext(2, SECONDS * RATE, RATE);
  const sound = new Sound(ctx, ctx.destination);
  await sound.currents.ready;
  const at = { x: 0, y: 0, z: 0 };
  const v = { body: { glide: { value: 0 } }, at, yaw: 0, vel: { x: 0, y: 0, z: 0 }, mode: 'skim', touch: { medium: 'water' }, signal: { carrier: null } };
  const state = { voyager: v, angles: new Map(), heard: [], events: [], poses: new Map(), story: { act: 'start', beats: new Set() }, scene: {} };
  const id = ['meridian', 'canopy', 'zenith', 'archive', 'mountain', 'helios', 'continuum'][world - 1];
  const realm = { state, world: { plan: { id, ears: [{ id: 'e', part: 'p', at: { x: 40, y: 0, z: -80 }, tone: 392 }] } } };
  let camera, town;
  if (world === 3) {
    const { buildZenith, FIRST } = await import(`${base}src/worlds/zenith/plan.ts`);
    realm.world.plan.held = buildZenith().held;
    town = realm.world.plan.held[FIRST];
  }
  if (world === 6) {
    const { PerspectiveCamera } = await import(`${base}node_modules/three/build/three.module.js`);
    const { forgeVoice } = await import(`${base}src/worlds/helios/sound.ts`);
    const info = await (await fetch(`${base}helios/world.json`)).json();
    camera = new PerspectiveCamera();
    camera.position.set(-710, 48, 735);
    state.scene = { beat: 0, work: 1 };
    realm.voice = (ctx, out) => forgeVoice(ctx, out, info, state.scene);
  }
  if (world === 1) {
    const { Score } = await import(`${base}src/worlds/meridian/score.ts`);
    realm.voice = (c, to) => (realm.score = new Score(state, c, to));
  }
  const sings = WORLDS[world - 1];
  sound.towards(sings);
  let voice;
  const once = new Set();
  const when = (t, now, does) => now >= t && !once.has(t) && (once.add(t), does());
  for (let t = 0.1; t < SECONDS; t += 0.1) {
    void ctx.suspend(t).then(async () => {
      state.heard = [];
      state.events = [];
      if (t < 11) sound.flies(t > 5 && t < 6);
      if (world === 1) when(11.2, t, () => sound.kindles(sings));
      when(11, t, () => (voice = sound.enter(realm, sings)));
      state.time = ctx.currentTime;
      v.vel.z = -(t < 30 ? 30 : t < 45 ? 60 : 20);
      when(18, t, () => state.events.push({ kind: 'signal', carrier: false, medium: 'water' }, { kind: 'lit', ear: 'e', wave: 0 }));
      when(18.4, t, () => state.heard.push({ kind: 'answer', at: realm.world.plan.ears[0].at, made: 0, pitch: 392 }));
      when(22, t, () => (v.signal.carrier = 'water'));
      when(26, t, () => ((v.signal.carrier = null), state.story.beats.add('a').add('b')));
      when(30, t, () => ((v.mode = 'lift'), (v.touch.medium = 'air')));
      for (let ring = 1; ring <= 4; ring++) when(29 + ring * 2, t, () => voice.resonate(ring));
      when(43, t, () => voice.resonate(0));
      when(38, t, () => ((v.mode = 'fold'), (v.vel.y = -22)));
      when(41, t, () => ((v.mode = 'skim'), (v.touch.medium = 'water'), state.events.push({ kind: 'landed', medium: 'water' }), (v.vel.y = 0), state.story.beats.add('c').add('d')));
      when(46, t, () => ((v.mode = 'run'), (v.touch.medium = 'structure')));
      when(52, t, () => ((v.mode = 'skim'), (v.touch.medium = 'water')));
      ['rib', 'groan', 'tear', 'splash', 'curtain'].forEach((kind, i) => when(54 + 2.5 * i, t, () => state.heard.push({ kind, at: { x: 100 * (i - 2), y: 0, z: -200 }, made: 0, pitch: [220, 55][i], gain: 1 })));
      if (world === 1) {
        when(53, t, () => (state.story.act = 'crown'));
        when(68, t, () => {
          state.story.act = 'restart';
          state.scene.restart = state.time;
          state.events.push({ kind: 'latched', ear: 'e' });
        });
      }
      when(after, t, () => (state.story.act = 'after'));
      when(after + 28, t, () => (state.story.act = 'departed'));
      at.y = t < 30 || t > 41 ? 0 : 180 * Math.sin(Math.PI * (t - 30) / 11);
      if (town && t >= 30 && t < 41) {
        at.x = town.mouth.x + (36 - t) * 240;
        at.y = town.mouth.y - town.L * 0.86;
        at.z = town.mouth.z;
      } else at.x = at.z = 0;
      if (world === 4) {
        state.scene.wheel = Math.min(t, 68) * 1.5;
        state.scene.gaze = Math.max(0, Math.min(1, t - 55, 64 - t));
        state.angles.set('blade', Math.max(0, Math.min(1.75, t - 68)));
      }
      if (world === 6) {
        state.scene.beat = (t - 11) / 1.5;
        state.scene.work = t < after ? 1 : 0;
      }
      if (world === 7) {
        when(68, t, () => (state.story.act = 'answer'));
        state.scene.clock = Math.max(0, t - 68);
      }
      v.run = v.mode === 'run';
      v.body.glide.value = v.mode === 'lift' ? 1 : 0;
      if (voice) await voice.ready;
      voice?.step();
      if (realm.score) await realm.score.ready;
      if (t < after + 31) voice?.frame(camera, 0.1);
      when(after + 31, t, () => voice.stop());
      if (t >= after + 31) sound.flies(false);
      sound.frame();
      await ctx.resume();
    });
  }
  const buffer = await ctx.startRendering();
  const both = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const wav = new Int16Array(buffer.length * 2);
  for (let i = 0; i < buffer.length; i++) for (let c = 0; c < 2; c++) {
    const sample = both[c][i];
    if (!(Math.abs(sample) < 1)) throw new Error(`Bad sample at ${i / RATE}s on channel ${c}`);
    wav[i * 2 + c] = sample * 32767;
  }
  // Keep the sample stream out of the automation protocol and its logs.
  const download = document.createElement('a');
  download.href = URL.createObjectURL(new Blob([wav]));
  download.download = 'render.pcm';
  download.click();
}

const RATE = 48000;

const heard = (file, from, to) => {
  const { status, stderr } = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-ss', String(from), '-to', String(to), '-i', file, '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-'], { encoding: 'utf8' });
  if (status) throw new Error(stderr);
  const last = stderr.slice(stderr.lastIndexOf('Summary:'));
  return { loud: Number(/I:\s+(-?[\d.]+)/.exec(last)[1]), peak: Number(/Peak:\s+(-?[\d.]+|-inf)/.exec(last)[1]) };
};
const one = async (world) => {
  // The restart runs for 118 seconds before the Voyager can answer.
  const after = world === 1 ? 186 : world === 7 ? 120 : 68;
  const SECONDS = after + 54;
  const page = await browser.newPage();
  page.setDefaultTimeout(180000);
  const problems = [];
  await watch(page, problems);
  // The live mix tolerates a lost recording. A partial mix cannot pass the audit.
  page.on('console', m => {
    if (m.type() === 'warning' && /Error:/.test(m.text())) problems.push(m.text().slice(0, 240));
  });
  // A same-origin document with the game's icon, without starting WebGL.
  const url = `${base}listen.html`;
  await page.route(url, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="icon" href="icon.svg">' }));
  await page.goto(url);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.evaluate(render, { base, world, RATE, SECONDS, after }),
  ]);
  if (problems.length) throw new Error(problems.join('\n'));
  const file = `${out}/${world}.wav`;
  const raw = await download.path();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', String(RATE), '-ac', '2', '-i', raw, file]);
  await page.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-lavfi', 'showspectrumpic=s=1600x500:scale=log:fscale=log:stop=12000:legend=1', `${out}/${world}.png`]);
  const parts = {
    cloud: [1, 11], water: [12, 30], air: [31, 41], run: [46, 52], things: [54, 67],
    ...(world === 1 && { restart: [69, 137], rise: [142, after] }),
    ...(world === 7 && { answers: [68, 120] }),
    after: [after + 2, after + 27], leaving: [after + 29, SECONDS - 2], full: [0, SECONDS],
  };
  const levels = Object.fromEntries(Object.entries(parts).map(([name, [a, b]]) => [name, heard(file, a, b)]));
  console.log(world, Object.entries(levels).map(([name, { loud, peak }]) => `${name} ${loud.toFixed(1)} LUFS peak ${peak.toFixed(1)}`).join(' | '));
  if (levels.full.peak > -2.5) throw new Error(`World ${world} exceeds -2.5 dBTP`);
  if (world === 1) {
    const opening = [levels.cloud.loud, levels.water.loud, levels.air.loud];
    if (Math.max(...opening) - Math.min(...opening) > 2) throw new Error('Opening, skim and flight differ by more than 2 LU');
    if (Math.abs(levels.restart.loud - levels.rise.loud) > 3) throw new Error('Restart recording and rising ring differ by more than 3 LU');
  }
  return levels.run.loud;
};
try {
  const runs = [];
  // Three at a time: each world renders in a page of its own.
  const left = [...worlds];
  await Promise.all([0, 1, 2].map(async () => {
    for (let world = left.shift(); world; world = left.shift()) runs[worlds.indexOf(world)] = await one(world);
  }));
  const spread = Math.max(...runs) - Math.min(...runs);
  console.log('Six-second runs (LUFS)', runs.join(' / '), 'spread', spread.toFixed(1), 'LU');
  if (spread > 2) throw new Error('Running levels differ by more than 2 LU');
} finally {
  await browser.close();
  await server.close();
}
