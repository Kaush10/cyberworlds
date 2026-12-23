// Runs every generator in assets/blender/models headlessly and enforces the asset budget.
// Usage: npm run build:models [-- name name ...]   (set BLENDER to override the executable)
import { spawn } from 'node:child_process';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const GENERATORS = path.join(ROOT, 'assets', 'blender', 'models');
const OUTPUT = path.join(ROOT, 'public', 'models');
// On Windows Blender is often a .cmd shim, which only a shell can start, and a shell needs quotes round a path with spaces.
const SHELL = process.platform === 'win32';
const BLENDER = SHELL ? `"${process.env.BLENDER ?? 'blender'}"` : (process.env.BLENDER ?? 'blender');
const BUDGET_BYTES = 8 * 1024 * 1024;
const PARALLEL = 3;

const only = process.argv.slice(2);
const names = (await readdir(GENERATORS))
  .filter((file) => file.endsWith('.py'))
  .map((file) => file.slice(0, -3))
  .filter((name) => only.length === 0 || only.includes(name));

function build(name) {
  const script = path.join('assets', 'blender', 'models', `${name}.py`);
  const args = ['--background', '--factory-startup', '--python-exit-code', '1', '--python', script];
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const child = spawn(BLENDER, args, { cwd: ROOT, windowsHide: true, shell: SHELL });
    let log = '';
    child.stdout.on('data', (chunk) => (log += chunk));
    child.stderr.on('data', (chunk) => (log += chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`${name} failed\n${log.slice(-4000)}`));
      const summary = log.split('\n').find((line) => line.startsWith('MODEL')) ?? `MODEL ${name}`;
      console.log(`${summary.trim()} seconds=${((Date.now() - started) / 1000).toFixed(1)}`);
      resolve();
    });
  });
}

const queue = [...names];
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    while (queue.length > 0) await build(queue.shift());
  }),
);

const files = (await readdir(OUTPUT)).filter((file) => file.endsWith('.glb'));
const sizes = await Promise.all(files.map(async (file) => (await stat(path.join(OUTPUT, file))).size));
const total = sizes.reduce((sum, size) => sum + size, 0);
console.log(`TOTAL ${files.length} models, ${(total / 1024).toFixed(0)} KiB of ${BUDGET_BYTES / 1024} KiB`);
if (total > BUDGET_BYTES) {
  console.error('Model budget exceeded.');
  process.exit(1);
}
