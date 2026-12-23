// One way to start Chromium for every script: headless, on the real GPU, watching for anything that goes wrong.
import { chromium } from 'playwright';

export const GPU = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
const platformArgs = process.platform === 'win32' ? GPU : ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'];

export const launch = (extra = []) =>
  chromium.launch({
    headless: true,
    channel: 'chromium',
    args: [...platformArgs, '--mute-audio', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required', ...extra],
  });

/** A busy machine can leave Chromium's goodbye unanswered. The process is killed on exit either way, so stop waiting. */
export const shut = (browser) => Promise.race([browser.close(), new Promise((resolve) => setTimeout(resolve, 6000))]);

/** Collects console errors, page errors, failed requests and HTTP errors. */
export function watch(page, problems) {
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text().slice(0, 600)}`));
  page.on('pageerror', (e) => problems.push(`page: ${e.message}`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`http ${r.status()}: ${r.url()}`));
  page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()} ${r.failure()?.errorText}`));
}

export const ready = (page) => page.waitForFunction(() => window.__cyberworlds?.ready, null, { timeout: 45000 });
export const read = (page) => page.evaluate(() => window.__cyberworlds.read());

/** Seeds the slot the game itself writes, as if this journey had been saved here. */
export const resumeFrom = (page, { awake = [false, false, false], craft, quality = 'high' }) =>
  page.addInitScript(
    (save) => {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('cyberworlds.save', JSON.stringify(save));
      }
    },
    {
      version: 1,
      realm: 'glass-meridian',
      progress: { relays: awake.map((a, i) => ({ awake: a, conduits: i === 1 ? [a, a, a] : [] })), crossed: false },
      craft: { x: 0, y: 1, z: 800, yaw: 0, ...craft },
      settings: { quality, volume: 0 },
    },
  );

const wrap = (a) => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));

/** Flies with real key presses, looking only at what a player could see. */
export class KeyPilot {
  held = new Set();

  constructor(page) {
    this.page = page;
  }

  async hold(keys) {
    const wanted = new Set(keys);
    for (const k of [...this.held]) if (!wanted.has(k)) await this.page.keyboard.up(k);
    for (const k of wanted) if (!this.held.has(k)) await this.page.keyboard.down(k);
    this.held = wanted;
  }

  release = () => this.hold([]);

  /** Steers toward a point until within `radius`, or throws. */
  async seek(target, radius, seconds, label = 'waypoint') {
    const deadline = Date.now() + seconds * 1000;
    while (Date.now() < deadline) {
      const { craft } = await read(this.page);
      const dx = target.x - craft.x;
      const dz = target.z - craft.z;
      const away = Math.hypot(dx, dz);
      if (Math.hypot(away, (target.y ?? craft.y) - craft.y) < radius) return craft;
      const off = wrap(Math.atan2(-dx, -dz) - craft.yaw - craft.yawRate * 0.25);
      const keys = [];
      if (off > 0.09) keys.push('KeyA');
      if (off < -0.09) keys.push('KeyD');
      if (Math.abs(off) < 1.1 || away > 220) keys.push('KeyW');
      if (target.y !== undefined) {
        const drop = craft.y - target.y;
        if (target.y > 4 && drop < 4) keys.push('Space');
        else if (drop > 8 && away < drop * 2.4) keys.push('ShiftLeft');
      }
      await this.hold(keys);
      await this.page.waitForTimeout(40);
    }
    const { craft } = await read(this.page);
    throw new Error(`${label}: still ${Math.hypot(target.x - craft.x, target.z - craft.z).toFixed(0)} m away at (${craft.x.toFixed(0)}, ${craft.y.toFixed(0)}, ${craft.z.toFixed(0)})`);
  }

  async pulse() {
    await this.page.keyboard.press('KeyE', { delay: 40 });
  }

  /** Pulses until `check(state)` holds. */
  async pulseUntil(check, seconds, label) {
    const deadline = Date.now() + seconds * 1000;
    while (Date.now() < deadline) {
      await this.pulse();
      await this.page.waitForTimeout(1250);
      if (check(await read(this.page))) return;
    }
    throw new Error(`${label}: no answer to the pulse`);
  }
}
