// Photographs the built game at 2x for review. Usage: node scripts/capture.mjs <output folder> [name ...]
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { launch, ready, resumeFrom, shut, watch } from './browser.mjs';
import { serveDist } from './serve.mjs';

const [folder = 'tmp/captures', ...only] = process.argv.slice(2);
await mkdir(folder, { recursive: true });
const site = await serveDist();
const problems = [];

const probe = (page, source) => page.evaluate((code) => new Function('probe', code)(window.__cyberworlds), source);
const enter = async (page) => {
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__cyberworlds.read().phase === 'playing', null, { timeout: 9000 });
};
/** Lets the realm's name come and go, then returns the craft to where the shot begins. */
const afterArrival = async (page, at) => {
  await enter(page);
  await page.waitForTimeout(8300);
  await probe(page, `probe.place(${JSON.stringify({ y: 0.4, yaw: 0, vx: 0, vz: 0, ...at })})`);
};
const hold = async (page, keys, ms) => {
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
};

const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

/** Each shot starts from a save and is flown to with real keys wherever motion matters. */
const SHOTS = {
  '01-title-live': { at: null, play: (page) => page.waitForFunction(() => window.__cyberworlds.app.game.time > 9, null, { timeout: 40_000 }) },
  '02-water-skim-wake': {
    awake: [true, true, false],
    at: { x: 60, z: 420, yaw: 0.35 },
    async play(page) {
      await afterArrival(page, this.at);
      await hold(page, ['KeyW'], 3400);
      await hold(page, ['KeyA'], 850);
    },
  },
  '03-sky-soar-unfurl': {
    awake: [true, true, true],
    at: { x: 120, y: 120, z: 420, yaw: 0.3 },
    async play(page) {
      await afterArrival(page, this.at);
      await probe(page, 'probe.place({x:150,y:128,z:400,yaw:0.42,vx:-16,vz:-38,unfurl:1,skim:0,airTime:3})');
      await hold(page, ['KeyW', 'Space'], 1700);
      await hold(page, ['KeyA'], 500);
    },
  },
  '04-monument-vista': {
    awake: [true, true, true],
    at: { x: 30, z: 330 },
    async play(page) {
      await afterArrival(page, this.at);
      await hold(page, ['KeyW'], 2200);
    },
  },
  '05-resonance-awakening': {
    awake: [false, false, false],
    at: { x: -372, z: 258, yaw: 0.86 },
    async play(page) {
      await afterArrival(page, this.at);
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(3600);
    },
  },
  '06-realm-awakened-gate': {
    awake: [true, true, true],
    at: { x: 24, z: -470, yaw: 0.02 },
    async play(page) {
      await afterArrival(page, this.at);
      await hold(page, ['KeyW'], 1500);
    },
  },
  '07-photo-mode': {
    awake: [true, true, true],
    at: { x: -40, z: 700, yaw: 0.1 },
    async play(page) {
      await afterArrival(page, this.at);
      await probe(page, 'probe.place({x:-30,y:34,z:690,yaw:0.35,vx:-14,vz:-36,unfurl:1,skim:0,airTime:3})');
      await hold(page, ['KeyW'], 700);
      await page.keyboard.press('KeyP');
      await page.mouse.move(720, 450);
      await page.mouse.down();
      await page.mouse.move(1010, 392, { steps: 10 });
      await page.mouse.up();
      await hold(page, ['KeyR'], 420);
      await page.keyboard.up('KeyR');
      await page.waitForTimeout(700);
    },
  },
  '08-atlas-codex': {
    awake: [true, true, false],
    at: { x: 30, z: 330 },
    async play(page) {
      await afterArrival(page, this.at);
      await page.keyboard.press('KeyM');
      await page.waitForTimeout(2200);
    },
  },
  '08b-codex': {
    awake: [true, true, false],
    at: { x: 30, z: 330 },
    async play(page) {
      await afterArrival(page, this.at);
      await page.keyboard.press('KeyC');
      await page.waitForTimeout(2200);
    },
  },
  '09-mobile-view': {
    awake: [true, false, false],
    at: { x: 20, z: 760 },
    context: PHONE,
    async play(page, context) {
      await page.getByRole('button', { name: /journey/i }).first().tap();
      await page.waitForFunction(() => window.__cyberworlds.read().phase === 'playing', null, { timeout: 9000 });
      const touch = await context.newCDPSession(page);
      const send = (type, touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
      await send('touchStart', [{ x: 90, y: 660 }]);
      await send('touchMove', [{ x: 98, y: 604 }]);
      await page.waitForTimeout(2600);
    },
  },
  '09b-mobile-title': { at: null, context: PHONE, play: (page) => page.waitForFunction(() => window.__cyberworlds.app.game.time > 9, null, { timeout: 40_000 }) },
};

const queue = Object.entries(SHOTS).filter(([name]) => only.length === 0 || only.some((o) => name.startsWith(o)));
const browser = await launch();
const worker = async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [name, shot] = next;
    const context = await browser.newContext(shot.context ?? DESKTOP);
    const page = await context.newPage();
    await watch(page, problems);
    if (shot.at) await resumeFrom(page, { awake: shot.awake, craft: shot.at });
    await page.goto(`${site.url}?probe`);
    await ready(page);
    await shot.play(page, context);
    const file = path.join(folder, `${name}.png`);
    await page.screenshot({ path: file });
    console.log(file);
    await context.close();
  }
};
await Promise.all([worker(), worker(), worker()]);
await shut(browser);
site.close();
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
process.exit();
