// Plots input against response for version one and each feel of the Voyager, and writes the numbers behind them.
//
//   node scripts/feel-plots.mjs <out folder> [film folder]
//
// With a film folder (from feel-film.mjs) it also plots the felt jolt of the filmed camera, frame by frame.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { launch, shut } from './browser.mjs';
import { withModules } from './feel-load.mjs';

const out = path.resolve(process.argv[2] ?? 'tmp/feel');
const filmDir = process.argv[3] && path.resolve(process.argv[3]);
await mkdir(out, { recursive: true });
const NAMES = ['v1', 'calm', 'lively', 'daring'];
const COLORS = { v1: '#8a8f98', calm: '#2a9d8f', lively: '#e9a23b', daring: '#d1495b' };
const DEG = 180 / Math.PI;

/** One small line chart as SVG. series: [{ name, color, points: [[x, y]], dash }] */
function chart(title, xLabel, yLabel, series, { w = 560, h = 300, band } = {}) {
  const pad = { l: 52, r: 12, t: 30, b: 38 };
  const xs = series.flatMap((s) => s.points.map((p) => p[0]));
  const ys = series.flatMap((s) => s.points.map((p) => p[1]));
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  let [y0, y1] = [Math.min(0, ...ys), Math.max(...ys)];
  y1 += (y1 - y0) * 0.06 || 1;
  const X = (x) => pad.l + ((x - x0) / (x1 - x0)) * (w - pad.l - pad.r);
  const Y = (y) => h - pad.b - ((y - y0) / (y1 - y0)) * (h - pad.t - pad.b);
  const ticks = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  const fmt = (v) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(1));
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="system-ui,sans-serif" font-size="11">`;
  svg += `<rect width="${w}" height="${h}" fill="#fff"/><text x="${pad.l}" y="18" font-size="13" font-weight="600" fill="#222">${title}</text>`;
  if (band) svg += `<rect x="${X(band[0])}" y="${pad.t}" width="${X(band[1]) - X(band[0])}" height="${h - pad.t - pad.b}" fill="#eef3f8"/><text x="${X(band[0]) + 4}" y="${pad.t + 12}" fill="#7a8ca0">${band[2]}</text>`;
  for (const v of ticks(y0, y1, 4)) svg += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e6e6e6"/><text x="${pad.l - 6}" y="${Y(v) + 4}" text-anchor="end" fill="#666">${fmt(v)}</text>`;
  for (const v of ticks(x0, x1, 5)) svg += `<text x="${X(v)}" y="${h - pad.b + 14}" text-anchor="middle" fill="#666">${fmt(v)}</text>`;
  svg += `<text x="${(w + pad.l) / 2}" y="${h - 6}" text-anchor="middle" fill="#444">${xLabel}</text><text transform="translate(13 ${(h + pad.t - pad.b) / 2}) rotate(-90)" text-anchor="middle" fill="#444">${yLabel}</text>`;
  series.forEach((s, i) => {
    const d = s.points.map((p, k) => `${k ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
    svg += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width ?? 2}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''}/>`;
    svg += `<rect x="${w - pad.r - 120}" y="${pad.t + 4 + i * 15}" width="10" height="3" fill="${s.color}"/><text x="${w - pad.r - 106}" y="${pad.t + 9 + i * 15}" fill="#333">${s.name}</text>`;
  });
  return svg + '</svg>';
}

const thin = (samples, every = 4) => samples.filter((_, i) => i % every === 0);

const { svgs, table } = await withModules(['/proto/feel/v1.ts', '/proto/feel/flyers.ts', '/proto/feel/metrics.ts', '/proto/feel/measure.ts'], (v1, fl, m, me) => {
  const flyers = [v1.flyV1, fl.flyVoyager(0), fl.flyVoyager(1), fl.flyVoyager(2)];
  const svgs = {};
  const turn = flyers.map((f) => thin(f(m.MANOEUVRES.turn, 14)));
  svgs['turn-rate'] = chart('Turn key held 0.5 s to 3.5 s: turn rate', 'seconds', 'degrees per second', turn.map((r, i) => ({ name: NAMES[i], color: COLORS[NAMES[i]], points: r.map((s) => [s.t, Math.abs(s.yawRate) * DEG]) })), { band: [0.5, 3.5, 'key held'] });
  svgs['turn-first'] = chart('The first 300 ms of the turn: heading', 'seconds after the key', 'degrees turned', turn.map((r, i) => {
    const h0 = r.find((s) => s.t >= 0.5).heading;
    return { name: NAMES[i], color: COLORS[NAMES[i]], points: r.filter((s) => s.t >= 0.5 && s.t <= 0.8).map((s) => [s.t - 0.5, Math.abs(me.unwrap([h0, s.heading])[1] - h0) * DEG]) };
  }).concat([{ name: 'visible (1 deg)', color: '#bbb', dash: '4 3', width: 1, points: [[0, 1], [0.3, 1]] }]));
  svgs['turn-lean'] = chart('Lean of the Voyager in the same turn', 'seconds', 'degrees', turn.map((r, i) => ({ name: NAMES[i], color: COLORS[NAMES[i]], points: r.map((s) => [s.t, Math.abs(s.roll) * DEG]) })), { band: [0.5, 3.5, 'key held'] });
  svgs['turn-camera'] = chart('Camera against heading in the same turn (+ leads, - trails)', 'seconds', 'degrees', turn.map((r, i) => ({ name: NAMES[i], color: COLORS[NAMES[i]], points: r.map((s) => [s.t, -me.unwrap([0, s.camYaw - s.heading])[1] * DEG]) })), { band: [0.5, 3.5, 'key held'] });
  const launch = flyers.map((f) => thin(f(m.MANOEUVRES.launch, 0), 8));
  svgs['speed-launch'] = chart('Go key held from rest: speed', 'seconds', 'm/s', launch.map((r, i) => ({ name: NAMES[i], color: COLORS[NAMES[i]], points: r.map((s) => [s.t, s.speed]) })));
  const coast = flyers.map((f) => thin(f(m.MANOEUVRES.coast, 14), 8));
  svgs['speed-coast'] = chart('Everything let go at cruise: coast', 'seconds', 'm/s', coast.map((r, i) => ({ name: NAMES[i], color: COLORS[NAMES[i]], points: r.map((s) => [s.t, s.speed]) })));
  for (const [key, label] of [['tap', 'a 0.12 s tap'], ['hold', 'a 0.6 s hold'], ['lock', 'a 2 s full lock']]) {
    const runs = flyers.map((f) => thin(f(m.MANOEUVRES[key], 14)));
    svgs[`heading-${key}`] = chart(`Heading after ${label}`, 'seconds', 'degrees turned', runs.map((r, i) => {
      const yaw = me.unwrap(r.map((s) => s.heading));
      const k = r.findIndex((s) => s.t >= 0.5);
      return { name: NAMES[i], color: COLORS[NAMES[i]], points: r.map((s, j) => [s.t, Math.abs(yaw[j] - yaw[k]) * DEG]) };
    }));
  }
  const table = Object.fromEntries(flyers.map((f, i) => [NAMES[i], m.report(f)]));
  // The same pass along a wall for the camera before this one and this one: the jolt as each pulls in.
  for (let feel = 0; feel < 3; feel++) {
    const pass = fl.flyWallPass(feel);
    const now = me.eyeJolts(pass.now);
    const before = me.eyeJolts(pass.before);
    table[NAMES[feel + 1]].wallJerk = now.jerk;
    table[NAMES[feel + 1]].wallJerkBefore = before.jerk;
    if (feel === 1) {
      svgs['wall-jerk'] = chart('Swinging along a 200 m wall, lively: felt jolt of the eye', 'seconds', 'm/s³', [
        { name: 'camera before', color: COLORS.v1, points: thin(pass.before.map((x, i) => [x.t, before.jerkSeries[i]]), 2) },
        { name: 'this camera', color: COLORS.lively, points: thin(pass.now.map((x, i) => [x.t, now.jerkSeries[i]]), 2) },
      ]);
    }
  }
  return { svgs, table };
});

if (filmDir) {
  await withModules(['/proto/feel/measure.ts'], async (me) => {
    const series = [];
    for (const name of NAMES.slice(1)) {
      const file = path.join(filmDir, `${name}.json`);
      if (!existsSync(file)) continue;
      const parsed = JSON.parse(await readFile(file, 'utf8'));
      const frames = Array.isArray(parsed) ? parsed : parsed.frames;
      const samples = frames.map((f, i) => ({ t: i / 30, px: f.view.position.x, py: f.view.position.y, pz: f.view.position.z, lx: f.view.look.x, ly: f.view.look.y, lz: f.view.look.z, camYaw: Math.atan2(-(f.view.look.x - f.view.position.x), -(f.view.look.z - f.view.position.z)) }));
      const j = me.eyeJolts(samples);
      table[name].filmEyeJerk = j.jerk;
      table[name].filmGazeAccel = j.gazeAccel;
      series.push({ name, j, samples });
    }
    svgs['film-jerk'] = chart('Filmed runs, frame by frame: felt jolt of the eye', 'seconds', 'm/s³', series.map((s) => ({ name: s.name, color: COLORS[s.name], points: s.samples.map((x, i) => [x.t, s.j.jerkSeries[i]]) })));
    svgs['film-gaze'] = chart('Filmed runs, frame by frame: angular acceleration of the gaze', 'seconds', 'rad/s²', series.map((s) => ({ name: s.name, color: COLORS[s.name], points: s.samples.map((x, i) => [x.t, s.j.gazeSeries[i]]) })));
  });
}

await writeFile(path.join(out, 'numbers.json'), JSON.stringify(table, null, 2));
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 560, height: 300 } });
  for (const [name, svg] of Object.entries(svgs)) {
    await writeFile(path.join(out, `${name}.svg`), svg);
    await page.setContent(`<body style="margin:0">${svg}</body>`);
    await page.screenshot({ path: path.join(out, `${name}.png`), clip: { x: 0, y: 0, width: 560, height: 300 } });
  }
} finally {
  await shut(browser);
}
const keys = Object.keys(table.v1);
console.log(['metric', ...NAMES].map((s) => s.padStart(14)).join(''));
for (const k of [...keys, 'wallJerk', 'wallJerkBefore', 'filmEyeJerk', 'filmGazeAccel']) console.log([k, ...NAMES.map((n) => (table[n][k] === undefined ? '-' : table[n][k].toFixed(3)))].map((s) => String(s).padStart(14)).join(''));
