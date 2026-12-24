// The graphics chips of this machine, and a browser on the one that is asked for. Windows hands Chromium the strongest
// chip; --use-adapter-luid hands it another. The chip that ran is read back from the browser: the wrong one is an error.
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import { launch, shut } from './browser.mjs';

/** The chips Windows knows, weakest first: device number, name, memory, and the identifiers it may go by. */
export function chips() {
  if (process.platform !== 'win32') return [];
  const text = execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\DirectX', '/s'], { encoding: 'utf8', windowsHide: true });
  const found = new Map();
  for (const block of text.split(/\r?\n(?=HKEY)/)) {
    const read = (name) => new RegExp(`\\s${name}\\s+REG_\\w+\\s+(.+)`).exec(block)?.[1].trim();
    const memory = Number(read('DedicatedVideoMemory') ?? 0);
    const device = Number(read('DeviceId'));
    const luid = read('AdapterLuid');
    if (!memory || !luid) continue;
    const chip = found.get(device) ?? { device, name: read('Description'), memory, luids: [] };
    chip.luids.push(`${BigInt(luid) >> 32n},${BigInt(luid) & 0xffffffffn}`);
    found.set(device, chip);
  }
  return [...found.values()].sort((a, b) => a.memory - b.memory);
}

const rendererOf = (page) =>
  page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
  });

/** A browser on the chip with a page of that size, proven by the name the browser itself gives. */
export async function on(chip, { width, height, dpr }, free = []) {
  for (const luid of chip?.luids ?? [null]) {
    const browser = await launch(luid ? [...free, `--use-adapter-luid=${luid}`] : free);
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr });
    const renderer = await rendererOf(page);
    if (!chip || renderer.toLowerCase().includes(chip.device.toString(16).padStart(8, '0'))) return { browser, page, renderer };
    await shut(browser);
  }
  throw new Error(`Chromium would not run on ${chip.name}`);
}

export const ticks = () => os.cpus().reduce((sum, { times }) => ({ idle: sum.idle + times.idle, all: sum.all + Object.values(times).reduce((a, b) => a + b, 0) }), { idle: 0, all: 0 });
/** Share of the processor in use since `before`, all programs together. */
export const busy = (before) => {
  const now = ticks();
  return Math.round(100 * (1 - (now.idle - before.idle) / Math.max(now.all - before.all, 1)));
};

/** `weak` or `strong`, as the chip it stands for here; undefined where the machine does not say. */
export const chipNamed = (name) => (name === 'weak' ? chips()[0] : chips().at(-1));
