// Builds the Voyager from its generator and packs it for the web.
// Usage: npm run build:voyager   (set BLENDER to override the executable)
//
// assets/blender/voyager/voyager.py writes the raw model, refusing to if any blend of forms makes two parts
// touch; gltfpack then quantizes it and compresses it with meshopt, morph targets included.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public', 'models');
const BUDGET = 600 * 1024;
const SHELL = process.platform === 'win32';
const quote = (s) => (SHELL ? `"${s}"` : s);
const blender = quote(process.env.BLENDER ?? 'blender');
const work = mkdtempSync(path.join(tmpdir(), 'voyager-'));
const raw = path.join(work, 'voyager.raw.glb');

const run = (cmd, args) => {
  const r = spawnSync(cmd, args.map(quote), { cwd: ROOT, shell: SHELL, encoding: 'utf8', windowsHide: true });
  const log = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  if (r.status !== 0) throw new Error(`${cmd} failed\n${log.slice(-4000)}`);
  return log;
};

try {
  const script = path.join('assets', 'blender', 'voyager', 'voyager.py');
  const log = run(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', script, '--', raw, path.join(OUT, 'voyager-marks.png')]);
  for (const line of log.split('\n')) if (/^(GAP|MODEL)/.test(line)) console.log(line.trim());
  run('npx', ['gltfpack', '-i', raw, '-o', path.join(OUT, 'voyager.glb'), '-cc', '-kn', '-km', '-ke', '-kv', '-vtf', '-vp', '14', '-vn', '8']);
  const sizes = ['voyager.glb', 'voyager-marks.png'].map((f) => statSync(path.join(OUT, f)).size);
  const total = sizes[0] + sizes[1];
  console.log(`VOYAGER model ${(sizes[0] / 1024).toFixed(0)} KiB + marks ${(sizes[1] / 1024).toFixed(0)} KiB = ${(total / 1024).toFixed(0)} of ${BUDGET / 1024} KiB`);
  if (total > BUDGET) throw new Error('Voyager over its download budget.');
} finally {
  rmSync(work, { recursive: true, force: true });
}
