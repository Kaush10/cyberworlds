// Plays the way into each world, a minute in it and the way out through the journey's own sound, faster than it is heard,
// and measures it: loudness, the loudest instant, and a picture of what sounds when.
//
//   node scripts/listen.mjs <out> [world 1..7 ...]
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { launch } from './browser.mjs';

const [out, ...asked] = process.argv.slice(2);
const worlds = asked.length ? asked.map(Number) : [1, 2, 3, 4, 5, 6, 7];
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await launch();

/** In the page: a world that is only its sound, gone through by the second. */
async function render({ base, world, RATE, SECONDS }) {
  const { Sound } = await import(`${base}src/journey/sound.ts`);
  const { WORLDS } = await import(`${base}src/journey/worlds.ts`);
  const ctx = new OfflineAudioContext(2, SECONDS * RATE, RATE);
  const sound = new Sound(ctx, ctx.destination);
  const at = { x: 0, y: 0, z: 0 };
  const v = { at, yaw: 0, vel: { x: 0, y: 0, z: 0 }, mode: 'skim', touch: { medium: 'water' }, signal: { carrier: null } };
  const state = { voyager: v, heard: [], events: [], poses: new Map(), story: { act: 'start', beats: new Set() }, scene: {} };
  const realm = { state, world: { plan: { ears: [{ id: 'e', part: 'p', at: { x: 40, y: 0, z: -80 }, tone: 392 }] } } };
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
      when(11, t, () => (voice = sound.enter(realm, sings)));
      if (world === 1 && t < 12) while (!realm.score?.stems.size && t > 11) await new Promise((r) => setTimeout(r, 50));
      v.vel.z = -(t < 30 ? 30 : t < 45 ? 60 : 20);
      when(18, t, () => state.events.push({ kind: 'signal', carrier: false, medium: 'water' }, { kind: 'lit', ear: 'e', wave: 0 }));
      when(18.4, t, () => state.heard.push({ kind: 'answer', at: realm.world.plan.ears[0].at, made: 0, pitch: 392 }));
      when(22, t, () => (v.signal.carrier = 'water'));
      when(26, t, () => ((v.signal.carrier = null), state.story.beats.add('a').add('b')));
      when(30, t, () => ((v.mode = 'lift'), (v.touch.medium = 'air')));
      when(38, t, () => ((v.mode = 'fold'), (v.vel.y = -22)));
      when(41, t, () => ((v.mode = 'skim'), (v.touch.medium = 'water'), state.events.push({ kind: 'landed', medium: 'water' }), (v.vel.y = 0), state.story.beats.add('c').add('d')));
      when(46, t, () => ((v.mode = 'run'), (v.touch.medium = 'structure')));
      when(52, t, () => ((v.mode = 'skim'), (v.touch.medium = 'water')));
      ['rib', 'groan', 'tear', 'splash', 'curtain'].forEach((kind, i) => when(54 + 2.5 * i, t, () => state.heard.push({ kind, at: { x: 100 * (i - 2), y: 0, z: -200 }, made: 0, pitch: [220, 55][i], gain: 1 })));
      when(68, t, () => (state.story.act = 'after'));
      when(96, t, () => (state.story.act = 'departed'));
      voice?.step();
      if (t < 99) voice?.frame({}, 0.1);
      when(99, t, () => voice.stop());
      if (t >= 99) sound.flies(false);
      sound.frame();
      await ctx.resume();
    });
  }
  const buffer = await ctx.startRendering();
  const both = [buffer.getChannelData(0), buffer.getChannelData(1)];
  const wav = new Int16Array(buffer.length * 2);
  for (let i = 0; i < buffer.length; i++) for (let c = 0; c < 2; c++) wav[i * 2 + c] = Math.max(-1, Math.min(1, both[c][i])) * 32767;
  const bytes = new Uint8Array(wav.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}

const RATE = 48000;
const SECONDS = 122;
const heard = (file, from, to) => {
  const said = execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -ss ${from} -to ${to} -i "${file}" -af ebur128=peak=true -f null - 2>&1`], { encoding: 'utf8' });
  const last = said.slice(said.lastIndexOf('Summary:'));
  return { loud: Number(/I:\s+(-?[\d.]+)/.exec(last)[1]), peak: Number(/Peak:\s+(-?[\d.]+|-inf)/.exec(last)[1]) };
};
const one = async (world) => {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(world, e.message));
  await page.goto(`${base}icon.svg`);
  const wav = await page.evaluate(render, { base, world, RATE, SECONDS });
  const file = `${out}/${world}.wav`;
  const raw = Buffer.from(wav, 'base64');
  const head = Buffer.alloc(44);
  head.write('RIFF', 0), head.writeUInt32LE(36 + raw.length, 4), head.write('WAVEfmt ', 8), head.writeUInt32LE(16, 16), head.writeUInt16LE(1, 20), head.writeUInt16LE(2, 22);
  head.writeUInt32LE(RATE, 24), head.writeUInt32LE(RATE * 4, 28), head.writeUInt16LE(4, 32), head.writeUInt16LE(16, 34), head.write('data', 36), head.writeUInt32LE(raw.length, 40);
  writeFileSync(file, Buffer.concat([head, raw]));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-lavfi', 'showspectrumpic=s=1600x500:scale=log:fscale=log:stop=12000:legend=1', `${out}/${world}.png`]);
  const parts = { cloud: [1, 11], water: [12, 30], air: [31, 41], run: [46, 52], things: [54, 67], after: [70, 95], leaving: [97, 120] };
  console.log(world, Object.entries(parts).map(([name, [a, b]]) => { const { loud, peak } = heard(file, a, b); return `${name} ${loud.toFixed(1)} LUFS peak ${peak.toFixed(1)}`; }).join(' | '));
  await page.close();
};
try {
  for (let i = 0; i < worlds.length; i += 4) await Promise.all(worlds.slice(i, i + 4).map(one));
} finally {
  await browser.close();
  await server.close();
}
