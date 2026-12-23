// Serves ./dist the way GitHub Pages does: under the project path, with real 404s and no fallback page.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

export const BASE = '/cyberworlds/';
const DIST = path.resolve(import.meta.dirname, '..', 'dist');
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};

export async function serveDist() {
  const server = createServer(async (request, response) => {
    const url = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const relative = url.startsWith(BASE) ? url.slice(BASE.length) || 'index.html' : null;
    const file = relative && path.join(DIST, relative);
    const found = file && file.startsWith(DIST) && (await stat(file).catch(() => null))?.isFile();
    if (!found) return response.writeHead(404).end('Not found');
    response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${server.address().port}${BASE}`, close: () => server.close() };
}
