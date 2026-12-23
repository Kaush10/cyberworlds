// Compares every shipped model with the solids the sim collides against, in every state the realm wakes through.
// Ghosts: visible stone well outside every solid, which a skiff would fly through.
// Phantoms: solid surface well away from any visible stone, which a skiff would bump into in open air.
//   node scripts/fit.mjs [--all] [--only <piece>]   (--all lists every patch, not just the worst per node)
//   node scripts/fit.mjs slice <piece> <x|y|z>=<metres> <out.png> [state]   a cut through one piece, to judge a fit by eye
import { writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { runnerImport } from 'vite';

const started = Date.now();
const { module } = await runnerImport('/tests/fit/realm.ts');
if (process.argv[2] === 'slice') {
  const [, , , id, plane, out, label = 'asleep'] = process.argv;
  const [axis, value] = plane.split('=');
  const { module: cut } = await runnerImport('/tests/fit/slice.ts');
  const scene = await module.scene(module.STATES.find((s) => s.label === label));
  const piece = scene.pieces.find((p) => p.id === id);
  if (!piece) throw new Error(`no piece ${id}: ${scene.pieces.map((p) => p.id).join(' ')}`);
  const { width, height, rgb } = cut.slice(piece, axis, Number(value));
  await writeFile(out, png(width, height, rgb));
  process.exit(0);
}
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : undefined;
const reports = await module.inspect(module.STATES, only);
const all = process.argv.includes('--all');
const f = (n) => n.toFixed(1).padStart(6);
const where = (p) => `(${p.x.toFixed(0)}, ${p.y.toFixed(0)}, ${p.z.toFixed(0)})`;

for (const { state, ghosts, phantoms } of reports) {
  console.log(`\n== ${state}: ${ghosts.length} ghosts, ${phantoms.length} phantoms`);
  for (const [label, list] of [['ghost', ghosts], ['phantom', phantoms]]) {
    const shown = new Set();
    for (const x of list.toSorted((a, b) => b.excess - a.excess)) {
      const key = `${x.piece}/${x.node}`;
      if (!all && shown.has(key)) continue;
      const more = all ? '' : ` x${list.filter((y) => `${y.piece}/${y.node}` === key).length}`;
      shown.add(key);
      console.log(`${label.padEnd(8)}${f(x.excess)} m out ${f(x.area)} m2  ${key.padEnd(34)} at ${where(x.at)} model ${where(x.model)}${more}`);
    }
  }
}
console.log(`\nfinished in ${((Date.now() - started) / 1000).toFixed(1)} s`);

function png(w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  const chunk = (type, data) => {
    const out = Buffer.alloc(data.length + 12);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 'ascii');
    data.copy(out, 8);
    out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

function crc(data) {
  let c = ~0;
  for (const byte of data) {
    c ^= byte;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
