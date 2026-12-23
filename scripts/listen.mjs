// Plays a scripted journey through the real audio engine in an OfflineAudioContext, headless, and writes
// what a mix engineer needs to judge it: WAV files, spectrograms, waveforms, loudness curves and a table.
//
//   node scripts/listen.mjs [options]
//     --out tmp/listen/now   folder for everything written (keep it under tmp/)
//     --groups               also render music-only and foley-only passes, to measure masking
//     --rate 48000           sample rate
//     --until 372            stop the journey early, for quick iterations on its first segments
//
// The journey: title, skim, soar, dive, pulse, each relay waking, all awake, gate, crossing, epilogue.
// Outputs per segment: <seg>.wav, <seg>-spectrum.png, <seg>-wave.png, <seg>-loudness.png, plus journey.wav,
// reverb-ir.wav and report.md / report.json with loudness, true peak, DC, band balance, stereo and clicks.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const { values } = parseArgs({
  options: {
    out: { type: 'string', default: 'tmp/listen/now' },
    groups: { type: 'boolean', default: false },
    rate: { type: 'string', default: '48000' },
    until: { type: 'string', default: '372' },
  },
});
const out = path.resolve(values.out);
if (!out.split(path.sep).includes('tmp')) throw new Error('--out must be inside a tmp/ folder');
fs.mkdirSync(out, { recursive: true });
const rate = Number(values.rate);

// ---------------------------------------------------------------- the journey
// Keyframes are linearly interpolated; `scene` holds until the next keyframe that names one.
const K = (t, f) => ({ t, ...f });
const keys = [
  K(0, { scene: 'title', speed: 0, altitude: 0, skim: 1, unfurl: 0, turn: 0, lift: 0, current: 0, relayNear: 0 }),
  K(44, { scene: 'title', speed: 0 }),
  K(45, { scene: 'play', speed: 2 }),
  K(52, { speed: 22, turn: 0 }),
  K(58, { speed: 34, turn: 0.7 }),
  K(64, { speed: 36, turn: -0.5, current: 0.6 }),
  K(70, { speed: 30, turn: 0, current: 0 }),
  K(84, { speed: 38, turn: 0.2 }),
  K(89.9, { speed: 42, skim: 1, altitude: 0, unfurl: 0 }),
  K(90, { skim: 1, unfurl: 0.2 }),
  K(92, { skim: 0, altitude: 8, unfurl: 1, speed: 46 }),
  K(100, { altitude: 45, speed: 50, lift: 0.8 }),
  K(110, { altitude: 70, speed: 55, lift: 0.3, turn: 0.4 }),
  K(119.9, { altitude: 72, speed: 52, lift: 0, turn: 0 }),
  K(122, { altitude: 60, speed: 60 }),
  K(127.5, { altitude: 4, speed: 72 }),
  K(128, { altitude: 0, skim: 1, speed: 44, unfurl: 0.3 }),
  K(130, { speed: 30, unfurl: 0 }),
  K(135, { speed: 12, relayNear: 0.3 }),
  K(150, { speed: 4, relayNear: 0.9 }),
  K(152, { speed: 3, relayNear: 0 }),
  K(170, { speed: 18 }),
  K(175, { speed: 4, relayNear: 0.8 }),
  K(177, { relayNear: 0 }),
  K(195, { speed: 20 }),
  K(200, { speed: 4, relayNear: 0.8 }),
  K(202, { relayNear: 0 }),
  K(225, { speed: 36, turn: 0.3 }),
  K(240, { speed: 44, skim: 1, altitude: 0, turn: 0, unfurl: 0 }),
  K(242, { skim: 0, altitude: 10, unfurl: 1 }),
  K(255, { altitude: 50, lift: 0.7 }),
  K(270, { altitude: 30, lift: 0 }),
  K(282, { altitude: 0, skim: 1, unfurl: 0, speed: 30 }),
  K(290, { speed: 20 }),
  K(300, { speed: 26 }),
  K(310, { speed: 10, scene: 'play' }),
  K(312, { scene: 'finale', speed: 8 }),
  K(372, { scene: 'finale', speed: 2 }),
];
const cues = [
  [90, { kind: 'launch', amount: 0.8 }],
  [128, { kind: 'splash', amount: 0.95 }],
  [137, { kind: 'pulse' }],
  [139, { kind: 'conduit', index: 0 }],
  [143, { kind: 'pulse' }],
  [144.5, { kind: 'conduit', index: 1 }],
  [151, { kind: 'pulse' }],
  [151.4, { kind: 'relay', index: 0 }],
  [176, { kind: 'pulse' }],
  [176.4, { kind: 'relay', index: 1 }],
  [201, { kind: 'pulse' }],
  [201.4, { kind: 'relay', index: 2 }],
  [207.4, { kind: 'gate-open' }],
  [242, { kind: 'launch', amount: 0.6 }],
  [282, { kind: 'splash', amount: 0.4 }],
  [300, { kind: 'echo' }],
  [302, { kind: 'gate-cross' }],
];
const wakes = [151.4, 176.4, 201.4];
const allSegments = [
  ['title', 0, 45],
  ['skim', 45, 90],
  ['soar', 90, 120],
  ['dive', 120, 135],
  ['pulse', 135, 151],
  ['relay-0', 151, 176],
  ['relay-1', 176, 201],
  ['relay-2', 201, 226],
  ['all-awake', 226, 290],
  ['gate-crossing', 290, 312],
  ['epilogue', 312, 372],
];
const duration = Math.min(372, Number(values.until));
const segments = allSegments.filter(([, , to]) => to <= duration);

// ---------------------------------------------------------------- render in the browser
async function render(page, trims) {
  const started = Date.now();
  const result = await page.evaluate(
    async ({ keys, cues, wakes, duration, rate, trims }) => {
      const created = { count: 0 };
      for (const name of ['GainNode', 'BiquadFilterNode', 'OscillatorNode', 'AudioBufferSourceNode', 'StereoPannerNode', 'ConstantSourceNode', 'DelayNode', 'ConvolverNode', 'WaveShaperNode', 'DynamicsCompressorNode']) {
        const Base = window[`__base${name}`] ?? window[name];
        window[`__base${name}`] = Base;
        window[name] = new Proxy(Base, { construct: (target, args) => (created.count++, new target(...args)) });
      }
      const { createAudioEngine } = await import('/cyberworlds/src/audio/engine.ts');
      const ctx = new OfflineAudioContext(2, Math.round(duration * rate), rate);
      const engine = createAudioEngine(ctx, ctx.destination, trims ?? undefined);
      engine.setScore({ tonic: 73.42, mode: [0, 2, 4, 6, 7, 9, 11], chords: [[0, 2, 4, 8], [1, 4, 6, 8], [5, 7, 9, 11], [3, 5, 7, 9]], chordSeconds: 12, tempo: 63 });
      engine.setVolume(1);
      const fields = ['speed', 'altitude', 'skim', 'unfurl', 'turn', 'lift', 'current', 'relayNear'];
      // Every keyframe carries forward what it does not name; fields ramp between neighbouring keyframes.
      const filled = [];
      for (const k of keys) filled.push({ ...(filled.at(-1) ?? {}), ...k });
      const at = (t) => {
        let i = 0;
        while (i < filled.length - 1 && filled[i + 1].t <= t) i++;
        const a = filled[i];
        const b = filled[Math.min(filled.length - 1, i + 1)];
        const k = b.t > a.t ? Math.min(1, (t - a.t) / (b.t - a.t)) : 0;
        const frame = { dt: 0.05, scene: a.scene };
        for (const f of fields) frame[f] = a[f] + (b[f] - a[f]) * k;
        return frame;
      };
      let awaken = 0;
      let nextCue = 0;
      const step = 0.05;
      const tick = (t) => {
        const awake = wakes.filter((w) => w <= t).length;
        engine.setStems(wakes.map((w) => (w <= t ? 1 : 0)));
        awaken += (awake / wakes.length - awaken) * (1 - Math.exp(-0.42 * step));
        engine.update({ ...at(t), awaken });
        while (nextCue < cues.length && cues[nextCue][0] <= t) engine.cue(cues[nextCue++][1]);
        engine.pump();
      };
      for (let t = step; t < duration - step; t += step) {
        const time = Math.round(t / step) * step;
        ctx.suspend(time).then(() => {
          tick(time);
          ctx.resume();
        });
      }
      tick(0);
      const t0 = performance.now();
      const buffer = await ctx.startRendering();
      const renderMs = performance.now() - t0;
      const left = buffer.getChannelData(0);
      const right = buffer.getChannelData(1);
      const pcm = new Int16Array(left.length * 2);
      for (let i = 0; i < left.length; i++) {
        pcm[2 * i] = Math.max(-32768, Math.min(32767, Math.round(left[i] * 32767)));
        pcm[2 * i + 1] = Math.max(-32768, Math.min(32767, Math.round(right[i] * 32767)));
      }
      const bytes = new Uint8Array(pcm.buffer);
      const chunk = 1 << 22;
      for (let i = 0; i < bytes.length; i += chunk) {
        const b64 = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1]);
          reader.readAsDataURL(new Blob([bytes.subarray(i, i + chunk)]));
        });
        await window.__chunk(b64);
      }
      return { renderMs, nodes: created.count };
    },
    { keys, cues, wakes, duration, rate, trims },
  );
  return { ...result, wallMs: Date.now() - started };
}

/** The same suspend-and-resume schedule with no engine: what the bench itself costs, to subtract. */
async function renderBaseline(page) {
  return page.evaluate(
    async ({ duration, rate }) => {
      const ctx = new OfflineAudioContext(2, Math.round(duration * rate), rate);
      new GainNode(ctx).connect(ctx.destination);
      for (let t = 0.05; t < duration - 0.05; t += 0.05) {
        const time = Math.round(t / 0.05) * 0.05;
        ctx.suspend(time).then(() => ctx.resume());
      }
      const t0 = performance.now();
      await ctx.startRendering();
      return performance.now() - t0;
    },
    { duration, rate },
  );
}

async function renderImpulse(page) {
  return page.evaluate(async ({ rate }) => {
    const { createReverb } = await import('/cyberworlds/src/audio/reverb.ts');
    const ctx = new OfflineAudioContext(2, rate * 6, rate);
    const reverb = createReverb(ctx, 0x5eed);
    reverb.output.connect(ctx.destination);
    const click = ctx.createBuffer(1, 1, rate);
    click.getChannelData(0)[0] = 1;
    const src = new AudioBufferSourceNode(ctx, { buffer: click });
    src.connect(reverb.input);
    src.start(0.01);
    const buffer = await ctx.startRendering();
    const l = buffer.getChannelData(0);
    const r = buffer.getChannelData(1);
    let peak = 0;
    for (let i = 0; i < l.length; i++) peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
    const pcm = new Int16Array(l.length * 2);
    for (let i = 0; i < l.length; i++) {
      pcm[2 * i] = Math.round((l[i] / peak) * 0.7 * 32767);
      pcm[2 * i + 1] = Math.round((r[i] / peak) * 0.7 * 32767);
    }
    return Array.from(new Uint8Array(pcm.buffer), (b) => String.fromCharCode(b)).join('');
  }, { rate });
}

// ---------------------------------------------------------------- files and analysis
function wav(file, pcm) {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(file, Buffer.concat([header, pcm]));
}

function ffmpeg(args) {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (run.status !== 0) throw new Error(run.stderr.slice(-2000));
  return run.stderr;
}

function pictures(file, title) {
  const base = file.replace(/\.wav$/, '');
  ffmpeg(['-i', file, '-lavfi', `showspectrumpic=s=1600x640:legend=1:scale=log:fscale=log:start=30:stop=16000:drange=90:color=intensity`, `${base}-spectrum.png`]);
  ffmpeg(['-i', file, '-lavfi', 'showwavespic=s=1600x320:split_channels=1:colors=0x7fb8c8|0xd8b878:scale=sqrt', `${base}-wave.png`]);
  const log = ffmpeg(['-i', file, '-filter_complex', 'ebur128=video=1:meter=18:peak=true:target=-18[v][a]', '-map', '[v]', '-update', '1', `${base}-loudness.png`, '-map', '[a]', '-f', 'null', '-']);
  const summary = log.slice(log.lastIndexOf('Summary:'));
  return {
    title,
    lufs: Number(summary.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]),
    lra: Number(summary.match(/LRA:\s+(-?[\d.]+) LU/)?.[1]),
    truePeak: Number(summary.match(/Peak:\s+(-?[\d.inf]+) dBFS/)?.[1]),
  };
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

const BANDS = [
  ['sub', 20, 60],
  ['low', 60, 150],
  ['mud', 150, 400],
  ['mid', 400, 2500],
  ['ring', 2500, 5000],
  ['air', 5000, 16000],
];

function analyse(pcm, offsetSeconds) {
  const frames = pcm.length / 4;
  const L = new Float32Array(frames);
  const R = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    L[i] = pcm.readInt16LE(4 * i) / 32768;
    R[i] = pcm.readInt16LE(4 * i + 2) / 32768;
  }
  let sl = 0, sr = 0, sll = 0, srr = 0, slr = 0;
  for (let i = 0; i < frames; i++) {
    sl += L[i];
    sr += R[i];
    sll += L[i] * L[i];
    srr += R[i] * R[i];
    slr += L[i] * R[i];
  }
  const dc = Math.max(Math.abs(sl / frames), Math.abs(sr / frames));
  const correlation = slr / Math.sqrt(sll * srr || 1);
  const monoLoss = 10 * Math.log10((sll + srr + 2 * slr) / 4 / ((sll + srr) / 2) || 1e-12);

  const n = 8192;
  const power = new Float64Array(n / 2);
  const hann = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let start = 0; start + n <= frames; start += n) {
    for (let i = 0; i < n; i++) {
      re[i] = ((L[start + i] + R[start + i]) / 2) * hann[i];
      im[i] = 0;
    }
    fft(re, im);
    for (let k = 1; k < n / 2; k++) power[k] += re[k] * re[k] + im[k] * im[k];
  }
  const total = power.reduce((a, b) => a + b, 0) || 1e-30;
  const bands = Object.fromEntries(
    BANDS.map(([name, lo, hi]) => {
      let e = 0;
      for (let k = Math.ceil((lo * n) / rate); k < Math.min(n / 2, (hi * n) / rate); k++) e += power[k];
      return [name, +(10 * Math.log10(e / total || 1e-12)).toFixed(1)];
    }),
  );

  // Clicks: second-difference energy in 1 ms frames against the average of the surrounding 200 ms.
  const hop = Math.round(rate / 1000);
  const count = Math.floor(frames / hop);
  const energy = new Float64Array(count);
  for (let f = 0; f < count; f++) {
    let e = 0;
    for (let i = Math.max(2, f * hop); i < (f + 1) * hop; i++) {
      const m = (L[i] + R[i]) / 2;
      const d = m - (L[i - 1] + R[i - 1]) + (L[i - 2] + R[i - 2]) / 2;
      e += d * d;
    }
    energy[f] = e / hop;
  }
  const prefix = new Float64Array(count + 1);
  for (let f = 0; f < count; f++) prefix[f + 1] = prefix[f] + energy[f];
  const clicks = [];
  for (let f = 0; f < count; f++) {
    const lo = Math.max(0, f - 100);
    const hi = Math.min(count, f + 100);
    const local = (prefix[hi] - prefix[lo] - energy[f]) / (hi - lo - 1);
    if (energy[f] > 1e-7 && energy[f] > 40 * local) {
      const t = +(offsetSeconds + f / 1000).toFixed(3);
      if (!clicks.length || t - clicks.at(-1) > 0.02) clicks.push(t);
    }
  }
  return { dc: +dc.toExponential(1), correlation: +correlation.toFixed(2), monoLoss: +monoLoss.toFixed(1), bands, clicks };
}

// ---------------------------------------------------------------- run
const server = await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const { port } = server.httpServer.address();
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--mute-audio'] });
const report = { rate, duration, renders: {}, segments: [] };
try {
  const page = await browser.newPage();
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && console.log(`[${m.type()}] ${m.text().slice(0, 600)}`));
  page.on('pageerror', (e) => console.log(`[page] ${e.stack?.slice(0, 1200)}`));
  let chunks = [];
  await page.exposeFunction('__chunk', (b64) => void chunks.push(Buffer.from(b64, 'base64')));
  await page.goto(`http://localhost:${port}/cyberworlds/src/audio/contract.ts`);

  const passes = [['mix', null]];
  if (values.groups) passes.push(['music', { music: 1, foley: 0, cues: 0 }], ['foley', { music: 0, foley: 1, cues: 0 }]);
  const audio = {};
  for (const [name, trims] of passes) {
    chunks = [];
    const stats = await render(page, trims);
    audio[name] = Buffer.concat(chunks);
    const baselineMs = await renderBaseline(page);
    // Offline rendering runs the audio graph on one thread as fast as it can: its time over the audio's length is the load.
    const load = (stats.renderMs - baselineMs) / (duration * 1000);
    report.renders[name] = { ...stats, baselineMs: Math.round(baselineMs), load: +(100 * load).toFixed(1), nodesPerMinute: Math.round(stats.nodes / (duration / 60)) };
    console.log(name, JSON.stringify(report.renders[name]));
  }

  wav(path.join(out, 'journey.wav'), audio.mix);
  for (const name of ['music', 'foley']) {
    if (!audio[name]) continue;
    wav(path.join(out, `journey-${name}.wav`), audio[name]);
    pictures(path.join(out, `journey-${name}.wav`), name);
  }
  report.journey = pictures(path.join(out, 'journey.wav'), 'journey');
  const ir = Buffer.from(await renderImpulse(page), 'latin1');
  wav(path.join(out, 'reverb-ir.wav'), ir);
  pictures(path.join(out, 'reverb-ir.wav'), 'reverb-ir');

  const slice = (buffer, from, to) => buffer.subarray(Math.round(from * rate) * 4, Math.round(to * rate) * 4);
  for (const [label, from, to] of segments) {
    const pcm = slice(audio.mix, from, to);
    const file = path.join(out, `${label}.wav`);
    wav(file, pcm);
    const row = { label, from, to, ...pictures(file, label), ...analyse(pcm, from) };
    if (audio.music) {
      const level = (buffer) => {
        let e = 0;
        const part = slice(buffer, from, to);
        for (let i = 0; i < part.length; i += 2) e += (part.readInt16LE(i) / 32768) ** 2;
        return e / (part.length / 2);
      };
      row.musicOverFoley = +(10 * Math.log10(level(audio.music) / (level(audio.foley) || 1e-12))).toFixed(1);
    }
    report.segments.push(row);
  }
} finally {
  await browser.close();
  await server.close();
}

const lines = [
  `# Listening bench: ${path.basename(out)}`,
  '',
  `Journey: ${report.journey.lufs} LUFS integrated, ${report.journey.truePeak} dBTP, LRA ${report.journey.lra} LU.`,
  ...Object.entries(report.renders).map(([k, r]) => `Render ${k}: audio thread load ${r.load}% of one core (offline, bench overhead subtracted), ${r.nodesPerMinute} nodes created per minute.`),
  '',
  `| segment | LUFS-I | dBTP | LRA | DC | corr | mono dB | sub | low | mud | mid | ring | air | music/foley dB | clicks |`,
  `|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|`,
  ...report.segments.map((s) =>
    `| ${s.label} | ${s.lufs} | ${s.truePeak} | ${s.lra} | ${s.dc} | ${s.correlation} | ${s.monoLoss} | ${Object.values(s.bands).join(' | ')} | ${s.musicOverFoley ?? ''} | ${s.clicks.length ? s.clicks.slice(0, 6).join(', ') + (s.clicks.length > 6 ? ` (+${s.clicks.length - 6})` : '') : 'none'} |`,
  ),
];
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(out, 'report.md'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
process.exit(0);
