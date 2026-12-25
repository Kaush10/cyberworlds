// Build first. Does every way to fly work, as a player has it? Real keys, a pad and a thumb go to the built page: the keys
// as they come, a key put elsewhere and kept through a reload, the legend, the map, the photo mode, the pause and the mute.
//   node scripts/controls.mjs [chromium|webkit] [--shots=folder]
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { webkit } from 'playwright';
import { preview } from 'vite';
import { launch, shut, watch } from './browser.mjs';

const engine = process.argv.includes('webkit') ? 'webkit' : 'chromium';
const shots = process.argv.find((a) => a.startsWith('--shots='))?.slice(8) ?? process.env.CONTROL_SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const server = await preview({ logLevel: 'error', preview: { port: 0 } });
const url = `http://localhost:${server.httpServer.address().port}/cyberworlds/?probe`;
const browser = engine === 'webkit' ? await webkit.launch() : await launch();
const problems = [];
const done = [];

async function open(options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  await watch(page, problems);
  await page.goto(url);
  await ready(page);
  return page;
}
const ready = (page) => page.waitForFunction(() => window.journey?.held && !window.journey.between && !window.journey.crossing.up);
const hands = (page) => page.evaluate(() => window.journey.hands.read());
const until = (page, test, arg) => page.waitForFunction(test, arg);
const shot = async (page, name) => {
  if (!shots) return;
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${shots}/${engine}-${name}.png` });
};
const check = async (name, test) => {
  await test();
  done.push(name);
};

async function desk() {
  const page = await open({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  const { keyboard } = page;
  const button = (name) => page.getByRole('button', { name, exact: true });
  await page.waitForTimeout(2500);
  await shot(page, 'title');

  await check('the title opens the controls, and goes back', async () => {
    await button('Controls').click();
    await page.locator('.keys-table').waitFor();
    assert.equal(await page.locator('.keys-row').count(), 12);
    await shot(page, 'controls');
    await keyboard.press('Escape');
    await page.locator('.menu').waitFor({ state: 'hidden' });
    assert.ok(await button('Play').isVisible());
  });
  await button('Play').click();
  await until(page, () => window.journey.hands.on);
  await until(page, () => window.journey.audio?.state === 'running');

  await check('every key flies as it says', async () => {
    const says = { KeyW: ['throttle', 1], ArrowUp: ['throttle', 1], KeyS: ['throttle', -1], KeyA: ['steer', -1], ArrowLeft: ['steer', -1], KeyD: ['steer', 1], Space: ['rise', true], ShiftLeft: ['sink', true], KeyC: ['sink', true], KeyE: ['signal', true] };
    for (const [code, [what, value]] of Object.entries(says)) {
      await keyboard.down(code);
      assert.equal((await hands(page))[what], value, `${code} ${what}`);
      await keyboard.up(code);
      assert.equal((await hands(page))[what], typeof value === 'number' ? 0 : false, `${code} let go`);
    }
  });
  await check('either Shift keeps the dive held while the other comes up', async () => {
    await keyboard.down('ShiftLeft');
    await keyboard.down('ShiftRight');
    await keyboard.up('ShiftLeft');
    assert.ok((await hands(page)).sink);
    await keyboard.up('ShiftRight');
    assert.ok(!(await hands(page)).sink);
  });
  await check('Space climbs and Shift comes down', async () => {
    const height = () => page.evaluate(() => window.journey.held.play.realm.state.voyager.at.y);
    await keyboard.down('KeyW');
    const low = await height();
    await keyboard.down('Space');
    await until(page, (y) => window.journey.held.play.realm.state.voyager.at.y > y + 12, low);
    await keyboard.up('Space');
    const high = await height();
    await keyboard.down('ShiftLeft');
    await until(page, (y) => window.journey.held.play.realm.state.voyager.at.y < y - 8, high);
    await keyboard.up('ShiftLeft');
    await keyboard.up('KeyW');
  });
  await check('the legend is open at first, and H puts it away and brings it back', async () => {
    const legend = page.locator('.legend');
    assert.ok(await legend.isVisible());
    await shot(page, 'hud');
    await keyboard.press('KeyH');
    assert.ok(!(await legend.isVisible()) && await page.locator('.legend-pill').isVisible());
    await page.locator('.legend-pill').click();
    assert.ok(await legend.isVisible());
  });
  await check('V mutes, and the speaker shows it and undoes it', async () => {
    await keyboard.press('KeyV');
    const speaker = button('Mute');
    assert.equal(await speaker.getAttribute('aria-pressed'), 'true');
    await until(page, () => window.journey.sound.master.volumes.master.value < 0.001);
    await speaker.click();
    assert.equal(await speaker.getAttribute('aria-pressed'), 'false');
    await until(page, () => window.journey.sound.master.volumes.master.value > 0.5);
  });
  await check('M and Tab open the map, P the photo mode, and each closes again', async () => {
    for (const code of ['KeyM', 'Tab']) {
      await keyboard.press(code);
      await until(page, () => window.journey.atlas.open);
      if (code === 'KeyM') await shot(page, 'map');
      await keyboard.press('Escape');
      await until(page, () => !window.journey.atlas.open);
    }
    await keyboard.press('KeyP');
    await until(page, () => !!window.journey.photo);
    await shot(page, 'photo');
    await keyboard.press('KeyP');
    await until(page, () => !window.journey.photo);
  });
  await check('Esc pauses the world, and the sliders and the picture are set there', async () => {
    await keyboard.press('Escape');
    await page.getByRole('dialog', { name: 'Pause and settings' }).waitFor();
    const clock = () => page.evaluate(() => window.journey.held.play.realm.state.time);
    const at = await clock();
    await shot(page, 'pause');
    await page.getByRole('slider').nth(1).fill('30');
    assert.equal(await page.evaluate(() => window.journey.settings.ambience), 0.3);
    for (const [level, ratio] of [['High', 2], ['Medium', 1.5], ['Low', 1], ['Auto', 1.5]]) {
      await page.getByRole('radio', { name: level }).click();
      assert.equal(await page.evaluate(() => window.journey.held.renderer.getPixelRatio()), ratio, level);
    }
    assert.equal(await clock(), at);
  });
  await button('Controls').click();
  await check('Esc returns focus, and clearing or filling a spare preserves the last binding', async () => {
    const rise = page.locator('[data-slot=rise0]');
    const spare = page.locator('[data-slot=rise1]');
    await rise.click();
    await keyboard.press('Escape');
    assert.equal(await page.locator(':focus').getAttribute('data-slot'), 'rise0');
    await rise.click();
    await keyboard.press('Backspace');
    assert.equal(await rise.innerText(), 'Space');
    await spare.click();
    await keyboard.press('KeyV');
    assert.equal(await page.locator('[data-slot=mute0]').innerText(), 'V');
    await spare.click();
    await keyboard.press('KeyF');
    assert.equal(await spare.innerText(), 'F');
    await spare.click();
    await keyboard.press('Backspace');
    assert.equal(await spare.innerText(), '+');
  });
  await check('a key can be put elsewhere, takes the place of the one it meets, and is kept', async () => {
    await page.locator('[data-slot=rise0]').click();
    await keyboard.press('KeyE');
    assert.equal(await page.locator('[data-slot=rise0]').innerText(), 'E');
    assert.equal(await page.locator('[data-slot=signal0]').innerText(), 'Space');
    await page.reload();
    await ready(page);
    await button('Play').click().catch(() => undefined);
    await until(page, () => window.journey.hands.on);
    await keyboard.down('KeyE');
    assert.ok((await hands(page)).rise && !(await hands(page)).signal);
    await keyboard.up('KeyE');
    assert.equal(await page.evaluate(() => window.journey.settings.ambience), 0.3);
    await keyboard.press('Escape');
    await button('Controls').click();
    await button('Restore defaults').click();
    assert.equal(await page.locator('[data-slot=rise0]').innerText(), 'Space');
    await button('Resume').click();
  });
  await check('a gamepad flies, interacts and pauses', async () => {
    await page.evaluate(() => {
      const pad = window.pad = { connected: true, index: 0, mapping: 'standard', timestamp: 1, axes: [0.6, -0.9, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
    });
    const set = (n, pressed) => page.evaluate(([n, pressed]) => { window.pad.buttons[n] = { pressed, value: +pressed }; }, [n, pressed]);
    await until(page, () => window.journey.hands.device === 'gamepad');
    const stick = await hands(page);
    assert.ok(stick.throttle > 0.5 && stick.steer > 0.25);
    for (const [n, what] of [[0, 'rise'], [1, 'sink'], [2, 'signal']]) {
      await set(n, true);
      await until(page, (what) => window.journey.hands.read()[what], what);
      await set(n, false);
      await until(page, (what) => !window.journey.hands.read()[what], what);
    }
    await set(9, true);
    await until(page, () => window.journey.menu.shown);
    await set(9, false);
    await set(1, true);
    await until(page, () => !window.journey.menu.shown);
    assert.equal((await hands(page)).sink, false, 'B closes Pause without diving');
    await set(1, false);
    await until(page, () => !window.journey.hands.pads.held(1));
    await set(1, true);
    await until(page, () => window.journey.hands.read().sink);
  });
  await page.context().close();
}

async function phone() {
  const page = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const button = (name) => page.getByRole('button', { name, exact: true });
  await page.waitForTimeout(2500);
  await shot(page, 'phone-title');
  await check('a thumb flies, climbs and interacts', async () => {
    await button('Play').tap();
    await until(page, () => window.journey.hands.on);
    await page.evaluate(() => {
      window.touches = [];
      document.addEventListener('pointerdown', () => window.touches.push(window.journey.hands.read()));
    });
    for (const key of ['.deck-pad', '.deck-key.rise', '.deck-key.sink', '.deck-key.signal']) await page.locator(key).tap();
    const [pad, rise, sink, signal] = await page.evaluate(() => window.touches);
    assert.ok(Math.abs(pad.throttle) + Math.abs(pad.steer) > 0 && rise.rise && sink.sink && signal.signal);
    await shot(page, 'phone-hud');
  });
  await check('the pause, its controls and the map fit a phone', async () => {
    await button('Pause').tap();
    await shot(page, 'phone-pause');
    await page.locator('.menu').getByRole('button', { name: 'Controls' }).tap();
    await shot(page, 'phone-controls');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.locator('.menu').getByRole('button', { name: 'World map' }).tap();
    await until(page, () => window.journey.atlas.open);
    await shot(page, 'phone-map');
    await button('Close').tap();
    await button('Pause').tap();
    await button('Photo mode').tap();
    await button('Grid').tap();
    await shot(page, 'phone-photo');
    await button('Close').tap();
    await until(page, () => window.journey.hands.on);
  });
  await page.context().close();
}

try {
  await Promise.all([desk(), phone()]);
  assert.deepEqual(problems, []);
  console.log(`${engine}: ${done.length} checks passed\n  ${done.join('\n  ')}`);
} catch (error) {
  console.error(`${engine}: failed after "${done.at(-1)}"\n${error.stack.split('\n').slice(0, 14).join('\n')}\n${problems.join('\n')}`);
  process.exitCode = 1;
} finally {
  await shut(browser);
  await server.close();
}
process.exit();
