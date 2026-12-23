// Where a frame's cost goes: draw calls, triangles, CPU and GPU milliseconds for every pass and every piece,
// from four fixed views of the awakened realm. GPU time comes from EXT_disjoint_timer_query_webgl2, so it is
// the GPU's own measure and not capped by the display the way frame time is.
//
//   node scripts/profile.mjs [--quality high] [--frames 40] [--dist] [--json out.json] [--dormant]
//
// Passes: shadow0 and shadow1 are the sun's cascades, opaque the main opaque layer, mirror the water's
// reflection, copy the depth hand-over, sea and fx the layers drawn over it, post everything after.
// GPU columns are the 20th percentile of the sampled frames, since other work on a shared GPU only adds time.
// A timer query also counts the GPU waiting on the CPU inside a pass, so the header adds the frame's throughput:
// milliseconds per frame over frames drawn back to back and then read back, the larger of CPU and GPU cost.
// The last line of each view is the frame's GPU time saved when that piece alone is hidden.
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { launch, ready, shut, watch } from './browser.mjs';
import { serveDist } from './serve.mjs';
import { seed, VIEWS } from './views.mjs';

const { values } = parseArgs({
  options: {
    quality: { type: 'string', default: 'high' },
    frames: { type: 'string', default: '40' },
    size: { type: 'string', default: '1440x900' },
    dist: { type: 'boolean', default: false },
    dormant: { type: 'boolean', default: false },
    json: { type: 'string' },
  },
});

/** Runs in the page: wraps the renderer so every draw is charged to a pass and a piece. */
function instrument() {
  const probe = window.__cyberworlds;
  const stage = probe.app.stage;
  const { renderer, scene, camera, sun } = stage;
  const gl = renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const info = renderer.info.render;
  const cascades = [sun.shadow.getCamera(0), sun.shadow.getCamera(1)];
  const LAYERS = { 1: 'opaque', 2: 'sea', 4: 'fx' };

  const state = { label: null, since: 0, query: null, frame: null, pending: [], hidden: null };
  const blank = () => ({ passes: {}, pieces: {}, gpu: {}, cpuTotal: 0 });
  const bump = (table, key, calls, tris) => {
    const row = (table[key] ??= { calls: 0, tris: 0, cpu: 0 });
    row.calls += calls;
    row.tris += tris;
  };

  const segment = (next) => {
    const now = performance.now();
    const f = state.frame;
    if (state.label && f) {
      const row = (f.passes[state.label] ??= { calls: 0, tris: 0, cpu: 0 });
      row.cpu += now - state.since;
    }
    if (state.query) {
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      state.pending.push({ query: state.query, label: state.label, frame: f });
      state.query = null;
    }
    state.label = next;
    state.since = now;
    if (next && f && ext) {
      state.query = gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT, state.query);
    }
  };

  const owner = (object) => {
    for (let o = object; o; o = o.parent) if (o.userData.piece) return o.userData.piece;
    return 'other';
  };

  const render = renderer.render.bind(renderer);
  renderer.render = (s, c) => {
    const outer = state.label;
    let label = 'post';
    if (s === scene && c === camera) label = LAYERS[c.layers.mask] ?? 'other';
    else if (s === scene) label = 'mirror';
    else if (s === stage.copy.scene) label = 'copy';
    segment(label);
    render(s, c);
    segment(outer);
  };
  const shadows = renderer.shadowMap.render.bind(renderer.shadowMap);
  renderer.shadowMap.render = (...args) => {
    const outer = state.label;
    segment('shadow0');
    shadows(...args);
    segment(outer);
  };
  const direct = renderer.renderBufferDirect.bind(renderer);
  renderer.renderBufferDirect = (c, s, geometry, material, object, group) => {
    const cascade = cascades.indexOf(c);
    if (cascade >= 0 && state.label !== `shadow${cascade}`) segment(`shadow${cascade}`);
    const calls = info.calls;
    const tris = info.triangles;
    direct(c, s, geometry, material, object, group);
    const f = state.frame;
    if (!f) return;
    const dc = info.calls - calls;
    const dt = info.triangles - tris;
    bump(f.passes, state.label, dc, dt);
    bump(f.pieces, `${owner(object)}|${state.label}`, dc, dt);
  };
  const frame = stage.render.bind(stage);
  stage.render = (...args) => {
    state.args = args;
    state.frame = blank();
    const start = performance.now();
    frame(...args);
    segment(null);
    state.frame.cpuTotal = performance.now() - start;
    probe.frames.push(state.frame);
    state.frame = null;
  };

  /** Collects finished timer queries into the frames they belong to. */
  const collect = () => {
    if (!ext) return;
    const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
    state.pending = state.pending.filter((p) => {
      if (!gl.getQueryParameter(p.query, gl.QUERY_RESULT_AVAILABLE)) return true;
      const ns = gl.getQueryParameter(p.query, gl.QUERY_RESULT);
      gl.deleteQuery(p.query);
      if (disjoint) p.frame.disjoint = true;
      else p.frame.gpu[p.label] = (p.frame.gpu[p.label] ?? 0) + ns / 1e6;
      return false;
    });
  };
  /** Milliseconds per frame over `n` frames drawn back to back, ended by a read the GPU must finish first. */
  probe.throughput = (n) => {
    const pixel = new Uint8Array(4);
    const run = () => {
      const start = performance.now();
      for (let i = 0; i < n; i++) frame(...state.args);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return (performance.now() - start) / n;
    };
    run();
    return Math.min(run(), run(), run());
  };
  probe.frames = [];
  probe.collect = collect;
  probe.timer = !!ext;
  probe.pieceRoots = (name) => scene.children.filter((o) => !o.isLight && (o.userData.piece ?? 'other').split(':')[0] === name);
}

/** Records `n` frames and returns their per-pass and per-piece medians. */
async function sample(page, n) {
  return page.evaluate(async (n) => {
    const probe = window.__cyberworlds;
    const tick = () => new Promise(requestAnimationFrame);
    for (let i = 0; i < 4; i++) await tick();
    probe.frames = [];
    while (probe.frames.length < n) {
      await tick();
      probe.collect();
    }
    const frames = probe.frames.slice(0, n);
    for (let i = 0; i < 10 && frames.some((f) => !f.disjoint && Object.keys(f.gpu).length === 0); i++) {
      await tick();
      probe.collect();
    }
    const median = (xs) => {
      const s = [...xs].sort((a, b) => a - b);
      return s.length ? s[Math.floor(s.length / 2)] : 0;
    };
    // Other work on a shared GPU only ever adds time, so the quiet frames are the honest ones.
    const quiet = (xs) => {
      const s = [...xs].sort((a, b) => a - b);
      return s.length ? s[Math.floor(s.length / 5)] : 0;
    };
    const timed = frames.filter((f) => !f.disjoint && Object.keys(f.gpu).length > 0);
    const labels = [...new Set(frames.flatMap((f) => Object.keys(f.passes)))];
    const passes = Object.fromEntries(
      labels.map((l) => [
        l,
        {
          calls: median(frames.map((f) => f.passes[l]?.calls ?? 0)),
          tris: median(frames.map((f) => f.passes[l]?.tris ?? 0)),
          cpu: median(frames.map((f) => f.passes[l]?.cpu ?? 0)),
          gpu: quiet(timed.map((f) => f.gpu[l] ?? 0)),
        },
      ]),
    );
    const pieces = {};
    for (const key of new Set(frames.flatMap((f) => Object.keys(f.pieces)))) {
      pieces[key] = { calls: median(frames.map((f) => f.pieces[key]?.calls ?? 0)), tris: median(frames.map((f) => f.pieces[key]?.tris ?? 0)) };
    }
    const gpuTotal = quiet(timed.map((f) => Object.values(f.gpu).reduce((a, b) => a + b, 0)));
    return { passes, pieces, gpuTotal, cpuTotal: median(frames.map((f) => f.cpuTotal)), timedFrames: timed.length };
  }, n);
}

/** GPU time the frame saves when each piece is hidden in turn. */
async function toggles(page, n) {
  const names = await page.evaluate(() => [
    ...new Set(window.__cyberworlds.app.stage.scene.children.filter((o) => !o.isLight).map((o) => (o.userData.piece ?? 'other').split(':')[0])),
  ]);
  const base = (await sample(page, n)).gpuTotal;
  const out = {};
  for (const name of names) {
    await page.evaluate((name) => {
      const probe = window.__cyberworlds;
      probe.restore = probe.pieceRoots(name).filter((o) => o.visible);
      probe.restore.forEach((o) => (o.visible = false));
    }, name);
    out[name] = base - (await sample(page, n)).gpuTotal;
    await page.evaluate(() => window.__cyberworlds.restore.forEach((o) => (o.visible = true)));
  }
  return out;
}

const [width, height] = values.size.split('x').map(Number);
const dev = values.dist ? null : await (await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } })).listen();
const site = values.dist ? await serveDist() : { url: `http://localhost:${dev.httpServer.address().port}/cyberworlds/`, close: () => dev.close() };
const browser = await launch();
const problems = [];
const report = { quality: values.quality, size: values.size, views: {} };
try {
  const page = await browser.newPage({ viewport: { width, height } });
  await watch(page, problems);
  await seed(page, values.quality);
  await page.goto(`${site.url}?probe`);
  await ready(page);
  await page.addStyleTag({ content: '#overlay{visibility:hidden}' });
  await page.evaluate(instrument);
  if (!(await page.evaluate(() => window.__cyberworlds.timer))) console.log('EXT_disjoint_timer_query_webgl2 is missing: GPU columns will read 0.');
  const awake = !values.dormant;
  for (const [name, { craft, view }] of Object.entries(VIEWS)) {
    await page.evaluate(
      ({ craft, view, awake, title }) => {
        const probe = window.__cyberworlds;
        probe.place(craft);
        if (title) probe.app.game.phase = 'title';
        probe.wake([awake, awake, awake]);
        probe.aim(view);
      },
      { craft, view, awake, title: name === 'title' },
    );
    // Clips and blooms ease in over up to fourteen seconds, and grass grows in over the first few.
    await page.waitForTimeout(name === 'title' ? 16000 : 3000);
    const frames = Number(values.frames);
    const measured = await sample(page, frames);
    measured.frameMs = await page.evaluate(() => window.__cyberworlds.throughput(30));
    measured.toggled = await toggles(page, frames);
    report.views[name] = measured;
    print(name, measured);
  }
} finally {
  await shut(browser);
  site.close();
}
if (values.json) await writeFile(values.json, JSON.stringify(report, null, 2));
if (problems.length) console.log(`problems: ${problems.slice(0, 5).join(' | ')}`);
process.exit(problems.length ? 1 : 0);

function print(name, m) {
  const ORDER = ['shadow0', 'shadow1', 'opaque', 'mirror', 'copy', 'sea', 'fx', 'post'];
  const k = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : `${n}`);
  const pad = (s, w) => String(s).padStart(w);
  const total = Object.values(m.passes).reduce((a, p) => ({ calls: a.calls + p.calls, tris: a.tris + p.tris }), { calls: 0, tris: 0 });
  console.log(`\n== ${name} (${values.quality})  calls ${total.calls}  tris ${k(total.tris)}  cpu ${m.cpuTotal.toFixed(2)} ms  gpu ${m.gpuTotal.toFixed(2)} ms  frame ${m.frameMs.toFixed(2)} ms  (${m.timedFrames} timed frames)`);
  console.log(`${'pass'.padEnd(10)}${pad('calls', 7)}${pad('tris', 9)}${pad('cpu ms', 8)}${pad('gpu ms', 8)}`);
  const labels = [...ORDER.filter((l) => m.passes[l]), ...Object.keys(m.passes).filter((l) => !ORDER.includes(l))];
  for (const l of labels) {
    const p = m.passes[l];
    console.log(`${l.padEnd(10)}${pad(p.calls, 7)}${pad(k(p.tris), 9)}${pad(p.cpu.toFixed(2), 8)}${pad(p.gpu.toFixed(2), 8)}`);
  }
  const passes = ['shadow0', 'shadow1', 'opaque', 'mirror', 'sea', 'fx'];
  const byPiece = {};
  for (const [key, v] of Object.entries(m.pieces)) {
    const [piece, pass] = key.split('|');
    const row = (byPiece[piece] ??= { total: { calls: 0, tris: 0 } });
    row[pass] = v;
    row.total.calls += v.calls;
    row.total.tris += v.tris;
  }
  console.log(`${'piece'.padEnd(34)}${passes.map((p) => pad(p, 13)).join('')}`);
  const sorted = Object.entries(byPiece).sort((a, b) => b[1].total.calls - a[1].total.calls);
  for (const [piece, row] of sorted) {
    const cells = passes.map((p) => pad(row[p] ? `${row[p].calls}/${k(row[p].tris)}` : '-', 13)).join('');
    console.log(`${piece.slice(0, 33).padEnd(34)}${cells}`);
  }
  const saved = Object.entries(m.toggled).sort((a, b) => b[1] - a[1]);
  console.log(`gpu ms saved when hidden: ${saved.map(([p, ms]) => `${p} ${ms.toFixed(2)}`).join(', ')}`);
}
