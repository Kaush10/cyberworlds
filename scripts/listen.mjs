// Plays a scripted journey through the real audio engine in an OfflineAudioContext, headless, and writes
// what a mix engineer needs to judge it: WAV files, spectrograms, waveforms, loudness curves and a table.
//
//   node scripts/listen.mjs [options]
//     --out tmp/listen/now   folder for everything written (keep it under tmp/)
//     --groups               also render music-only and foley-only passes, to measure masking
//     --rate 48000           sample rate
//     --until 402            stop the journey early, for quick iterations on its first segments
//     --from 0               start it late, from a cold engine, for quick iterations on its later segments
//
// The journey: title, skim, soar, dive, pulse, the first relay with the tide ray waking and the astrolabe rising,
// the ride beside the ray, the other relays, all awake, gate, crossing, the flight home.
// Outputs per segment: <seg>.wav, <seg>-spectrum.png, <seg>-wave.png, <seg>-loudness.png, plus journey.wav,
// ray-gallery.wav (the ray alone), reverb-ir.wav and report.md / report.json with loudness, true peak, DC, band
// balance, stereo and clicks.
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
    until: { type: 'string', default: '402' },
    from: { type: 'string', default: '0' },
  },
});
const out = path.resolve(values.out);
if (!out.split(path.sep).includes('tmp')) throw new Error('--out must be inside a tmp/ folder');
fs.mkdirSync(out, { recursive: true });
const rate = Number(values.rate);

// ---------------------------------------------------------------- the journey
// Keyframes are linearly interpolated; `scene` holds until the next keyframe that names one. The listener stands at
// the origin facing -Z throughout, so a cue's `at` is where it is heard from: x to the right, z negative ahead.
const K = (t, f) => ({ t, ...f });
const keys = [
  K(0, { scene: 'title', speed: 0, altitude: 0, skim: 1, unfurl: 0, turn: 0, lift: 0, current: 0, relayNear: 0, pace: 1 }),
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
  // The ride: the crossing current carries the skiff with the tide ray beside it.
  K(178, { speed: 26, current: 0.7 }),
  K(198, { speed: 28, current: 0.7 }),
  K(203, { speed: 10, current: 0 }),
  K(205, { speed: 4, relayNear: 0.8 }),
  K(207, { relayNear: 0 }),
  K(225, { speed: 20 }),
  K(230, { speed: 4, relayNear: 0.8 }),
  K(232, { relayNear: 0 }),
  K(255, { speed: 36, turn: 0.3 }),
  K(270, { speed: 44, skim: 1, altitude: 0, turn: 0, unfurl: 0 }),
  K(272, { skim: 0, altitude: 10, unfurl: 1 }),
  K(285, { altitude: 50, lift: 0.7 }),
  K(300, { altitude: 30, lift: 0 }),
  K(312, { altitude: 0, skim: 1, unfurl: 0, speed: 30 }),
  K(320, { speed: 20 }),
  K(330, { speed: 26 }),
  // The crossing: a breath of slow motion either side of the instant the skiff passes the film.
  K(331.4, { speed: 24, pace: 1 }),
  K(331.9, { pace: 0.4 }),
  K(332.5, { pace: 0.4 }),
  K(333.4, { pace: 1 }),
  // The flight home: a climb out beyond the gate, an easy cruise, a long glide in and a landing on the water.
  K(334, { speed: 26, skim: 1 }),
  K(336, { speed: 32, skim: 0, altitude: 10, unfurl: 1 }),
  K(342, { scene: 'finale', altitude: 30, speed: 38 }),
  K(350, { altitude: 42, speed: 40, turn: 0.25 }),
  K(380, { altitude: 36, speed: 38, turn: 0 }),
  K(391.9, { altitude: 4, speed: 26, skim: 0, unfurl: 1 }),
  K(392, { altitude: 0, skim: 1, unfurl: 0.3 }),
  K(395, { speed: 14, unfurl: 0 }),
  K(402, { scene: 'finale', speed: 3 }),
];
const at = (x, y, z) => ({ x, y, z });
const ray = (moment, where, amount) => ({ kind: 'ray', moment, at: where, amount });
const cues = [
  [90, { kind: 'launch', amount: 0.8 }],
  [128, { kind: 'splash', amount: 0.95 }],
  [137, { kind: 'pulse' }],
  [139, { kind: 'conduit', index: 0 }],
  [143, { kind: 'pulse' }],
  [144.5, { kind: 'conduit', index: 1 }],
  [151, { kind: 'pulse' }],
  // The first relay: the astrolabe rises 470 m ahead, and the ray wakes in its den off to the right and leaps across.
  [151.4, { kind: 'relay', index: 0, at: at(0, 135, -470) }],
  [151.4, ray('stir', at(70, -4, -240), 0.6)],
  [157.2, ray('breach', at(-40, 0, -100), 1)],
  [161.5, ray('splash', at(-62, 0, -160), 1)],
  // The ride: it greets the skiff from its station ahead and to the right, then makes its one long leap.
  [180, ray('call', at(24, -0.6, -34), 1)],
  [190, ray('breach', at(20, 0, -42), 0.7)],
  [192.3, ray('splash', at(26, 0, -74), 0.75)],
  [206, { kind: 'pulse' }],
  [206.4, { kind: 'relay', index: 1, at: at(-220, 120, -180) }],
  [231, { kind: 'pulse' }],
  [231.4, { kind: 'relay', index: 2, at: at(-120, 128, -620) }],
  // The gate opens 1.3 km ahead, and far beyond it the ray calls as it climbs into the sky.
  [237.4, { kind: 'gate-open', at: at(0, 56, -1320) }],
  [237.4, ray('call', at(110, 20, -1180), 1)],
  [272, { kind: 'launch', amount: 0.6 }],
  [312, { kind: 'splash', amount: 0.4 }],
  [330, { kind: 'echo' }],
  [332, { kind: 'gate-cross' }],
  [335.5, { kind: 'launch', amount: 0.5 }],
  [392, { kind: 'splash', amount: 0.35 }],
];
// Where the ray's back is once it has woken: it rides ahead and to the right through the crossing.
const rayPath = [K(161.5, at(-62, -0.6, -160)), K(176, at(30, -0.6, -40)), K(204, at(22, -0.6, -36)), K(206, at(60, -0.6, -120)), K(237.4, at(110, -0.6, -1180))];
const wakes = [151.4, 206.4, 231.4];
const allSegments = [
  ['title', 0, 45],
  ['skim', 45, 90],
  ['soar', 90, 120],
  ['dive', 120, 135],
  ['pulse', 135, 151],
  ['relay-0', 151, 176],
  ['ride', 176, 206],
  ['relay-1', 206, 231],
  ['relay-2', 231, 256],
  ['all-awake', 256, 320],
  ['gate-crossing', 320, 342],
  ['epilogue', 342, 402],
];
const END = 402;
const duration = Math.min(END, Number(values.until));
const from = Math.max(0, Math.min(duration - 1, Number(values.from)));
const segments = allSegments.filter(([, start, to]) => start >= from && to <= duration);

// The ray alone, no score, no world: its moments at the distances and bearings the realm puts them, and four calls
// from four places, so no two can be compared at the same spot. Each row: seconds, cue.
const gallery = [
  [0.5, ray('stir', at(70, -4, -240), 0.6)],
  [6, ray('breach', at(-40, 0, -100), 1)],
  [10.3, ray('splash', at(-62, 0, -160), 1)],
  [19, ray('breach', at(20, 0, -42), 0.7)],
  [21.3, ray('splash', at(26, 0, -74), 0.75)],
  [30, ray('call', at(24, -0.6, -34), 1)],
  [44, ray('call', at(-90, -0.6, -60), 1)],
  [58, ray('call', at(160, -0.6, 220), 1)],
  [72, ray('call', at(110, 20, -1180), 1)],
];
const GALLERY_SECONDS = 86;

// ---------------------------------------------------------------- render in the browser
/** Plays `plan` from its `from` second to its `duration` second through a fresh engine. */
async function render(page, plan) {
  const started = Date.now();
  const result = await page.evaluate(
    async ({ plan, rate }) => {
      const { keys, cues, wakes, rayPath, from, trims } = plan;
      const duration = plan.duration - from;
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
      const fields = ['speed', 'altitude', 'skim', 'unfurl', 'turn', 'lift', 'current', 'relayNear', 'pace'];
      // Every keyframe carries forward what it does not name; fields ramp between neighbouring keyframes.
      const filled = [];
      for (const k of keys) filled.push({ ...(filled.at(-1) ?? {}), ...k });
      const at = (t) => {
        let i = 0;
        while (i < filled.length - 1 && filled[i + 1].t <= t) i++;
        const a = filled[i];
        const b = filled[Math.min(filled.length - 1, i + 1)];
        const k = b.t > a.t ? Math.min(1, (t - a.t) / (b.t - a.t)) : 0;
        const frame = { dt: 0.05, scene: a.scene, listener: { x: 0, y: 2, z: 0, yaw: 0 } };
        for (const f of fields) frame[f] = a[f] + (b[f] - a[f]) * k;
        return frame;
      };
      const rayAt = (t) => {
        if (!rayPath.length || t < rayPath[0].t || t > rayPath.at(-1).t) return null;
        let i = 0;
        while (i < rayPath.length - 2 && rayPath[i + 1].t <= t) i++;
        const [a, b] = [rayPath[i], rayPath[i + 1] ?? rayPath[i]];
        const k = b.t > a.t ? Math.min(1, (t - a.t) / (b.t - a.t)) : 0;
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
      };
      const step = 0.05;
      let awaken = wakes.filter((w) => w <= from).length / Math.max(1, wakes.length);
      let nextCue = cues.findIndex(([when]) => when >= from);
      if (nextCue < 0) nextCue = cues.length;
      const tick = (local) => {
        const t = from + local;
        const awake = wakes.filter((w) => w <= t).length;
        engine.setStems(wakes.map((w) => (w <= t ? 1 : 0)));
        if (wakes.length) awaken += (awake / wakes.length - awaken) * (1 - Math.exp(-0.42 * step));
        engine.update({ ...at(t), awaken, ray: rayAt(t) });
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
    { plan, rate },
  );
  return { ...result, wallMs: Date.now() - started };
}

const journeyPlan = (trims) => ({ keys, cues, wakes, rayPath, from, duration, trims });
const galleryPlan = {
  keys: [K(0, { scene: 'play', speed: 0, altitude: 0, skim: 1, unfurl: 0, turn: 0, lift: 0, current: 0, relayNear: 0, pace: 1 })],
  cues: gallery,
  wakes: [],
  rayPath: [],
  from: 0,
  duration: GALLERY_SECONDS,
  trims: { music: 0, foley: 0, cues: 1 },
};

/** The same suspend-and-resume schedule with no engine: what the bench itself costs, to subtract. */
async function renderBaseline(page, duration) {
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
  const length = duration - from;
  for (const [name, trims] of passes) {
    chunks = [];
    const stats = await render(page, journeyPlan(trims));
    audio[name] = Buffer.concat(chunks);
    const baselineMs = await renderBaseline(page, length);
    // Offline rendering runs the audio graph on one thread as fast as it can: its time over the audio's length is the load.
    const load = (stats.renderMs - baselineMs) / (length * 1000);
    report.renders[name] = { ...stats, baselineMs: Math.round(baselineMs), load: +(100 * load).toFixed(1), nodesPerMinute: Math.round(stats.nodes / (length / 60)) };
    console.log(name, JSON.stringify(report.renders[name]));
  }
  chunks = [];
  await render(page, galleryPlan);
  const galleryPcm = Buffer.concat(chunks);
  wav(path.join(out, 'ray-gallery.wav'), galleryPcm);
  report.gallery = { ...pictures(path.join(out, 'ray-gallery.wav'), 'ray-gallery'), ...analyse(galleryPcm, 0) };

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

  const slice = (buffer, start, end) => buffer.subarray(Math.round((start - from) * rate) * 4, Math.round((end - from) * rate) * 4);
  for (const [label, start, end] of segments) {
    const pcm = slice(audio.mix, start, end);
    const file = path.join(out, `${label}.wav`);
    wav(file, pcm);
    const row = { label, from: start, to: end, ...pictures(file, label), ...analyse(pcm, start) };
    if (audio.music) {
      const level = (buffer) => {
        let e = 0;
        const part = slice(buffer, start, end);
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
  `Journey${from ? ` from ${from} s` : ''}: ${report.journey.lufs} LUFS integrated, ${report.journey.truePeak} dBTP, LRA ${report.journey.lra} LU.`,
  `Ray gallery (the ray alone): ${report.gallery.lufs} LUFS integrated, ${report.gallery.truePeak} dBTP, clicks: ${report.gallery.clicks.length ? report.gallery.clicks.join(', ') : 'none'}.`,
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
