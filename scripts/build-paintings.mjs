// Paints the world beyond the gate once, on the real GPU in headless Chromium, and saves its cards as images.
// The game ships the images and never compiles the painting.
//   npm run build:paintings
// Card 0, the sky, is radiance: card-0.png holds it as RGBM. Each silhouette card is card-N.webp, its colour,
// and card-N-edge.png, the distance to its edge, kept losslessly because the edge must stay exact.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { createServer } from 'vite';
import { launch, shut } from './browser.mjs';

const OUT = path.resolve(import.meta.dirname, '..', 'public', 'beyond');

/** CRC-32 as PNG chunks use it. */
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (bytes) => {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
};

/** Colour stays this close to the painting; the eye cannot tell them apart through the moving water. */
const COLOUR_QUALITY = 0.95;

/** An 8-bit grey (1 channel) or RGBA (4) PNG with no colour chunks, so no browser converts it. `rows(y)` gives row y, top first. */
function png(width, height, channels, rows) {
  const stride = width * channels;
  const raw = Buffer.alloc((stride + 1) * height);
  let prior = Buffer.alloc(stride);
  const trial = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const row = rows(y);
    // Each row takes whichever filter leaves the smallest residuals, as encoders usually choose.
    let best = Infinity;
    for (let filter = 0; filter < 5; filter++) {
      let cost = 0;
      for (let x = 0; x < stride; x++) {
        const a = x >= channels ? row[x - channels] : 0;
        const b = prior[x];
        const c = x >= channels ? prior[x - channels] : 0;
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const predict = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
        const v = (row[x] - predict) & 0xff;
        trial[x] = v;
        cost += v < 128 ? v : 256 - v;
      }
      if (cost < best) {
        best = cost;
        raw[y * (stride + 1)] = filter;
        trial.copy(raw, y * (stride + 1) + 1);
      }
    }
    prior = Buffer.from(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, channels === 1 ? 0 : 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9, memLevel: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Radiance as RGBM: a shared multiplier in alpha, so the sky keeps its fine steps and the star its fire. */
function rgbm(pixels, range) {
  const out = new Uint8Array(pixels.length);
  let peak = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const top = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
    peak = Math.max(peak, top);
    const m = Math.min(255, Math.max(1, Math.ceil((top / range) * 255)));
    const scale = 255 / ((m / 255) * range);
    for (let c = 0; c < 3; c++) out[i + c] = Math.min(255, Math.round(Math.max(pixels[i + c], 0) * scale));
    out[i + 3] = m;
  }
  if (peak > range) throw new Error(`card 0 peaks at ${peak.toFixed(2)}, above FAR_RANGE ${range}`);
  return out;
}

const server = await createServer({ appType: 'custom', logLevel: 'error', server: { port: 0, hmr: false, watch: null } });
await server.listen();
const browser = await launch();
try {
  const page = await browser.newPage();
  page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
  // Any page the server sends without the error page's script ban will do.
  await page.goto(`http://localhost:${server.httpServer.address().port}/cyberworlds/src/render/beyond.ts`);
  const cards = await page.evaluate(async (quality) => {
    const { paintCards } = await import('/cyberworlds/src/render/beyond-paint.ts');
    const { FAR_RANGE } = await import('/cyberworlds/src/render/beyond.ts');
    const base64 = (array) => {
      const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(s);
    };
    const out = [];
    for (const { width, height, pixels } of paintCards()) {
      if (pixels instanceof Float32Array) {
        out.push({ width, height, radiance: base64(pixels) });
        continue;
      }
      // Painted bottom row first; images run top down.
      const colour = new Uint8ClampedArray(width * height * 4);
      const edge = new Uint8Array(width * height);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const from = ((height - 1 - y) * width + x) * 4;
          const to = (y * width + x) * 4;
          colour.set(pixels.subarray(from, from + 3), to);
          colour[to + 3] = 255;
          edge[y * width + x] = pixels[from + 3];
        }
      }
      const canvas = new OffscreenCanvas(width, height);
      canvas.getContext('2d').putImageData(new ImageData(colour, width, height), 0, 0);
      const webp = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/webp', quality })).arrayBuffer());
      out.push({ width, height, colour: base64(webp), edge: base64(edge) });
    }
    return { range: FAR_RANGE, cards: out };
  }, COLOUR_QUALITY);
  await mkdir(OUT, { recursive: true });
  const save = async (name, file) => {
    await writeFile(path.join(OUT, name), file);
    console.log(`${name.padEnd(16)} ${(file.length / 1024).toFixed(0).padStart(5)} KB`);
  };
  for (const [i, card] of cards.cards.entries()) {
    const { width, height } = card;
    if (card.radiance) {
      const bytes = Buffer.from(card.radiance, 'base64');
      const pixels = rgbm(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4), cards.range);
      await save(`card-${i}.png`, png(width, height, 4, (y) => pixels.subarray((height - 1 - y) * width * 4, (height - y) * width * 4)));
      continue;
    }
    await save(`card-${i}.webp`, Buffer.from(card.colour, 'base64'));
    const edge = Buffer.from(card.edge, 'base64');
    await save(`card-${i}-edge.png`, png(width, height, 1, (y) => edge.subarray(y * width, (y + 1) * width)));
  }
} finally {
  await shut(browser);
  await server.close();
}
