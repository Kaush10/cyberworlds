import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { watch } from './browser.mjs';

// Wait for the selected picture as well as the chart. A change of station crossfades both views.
async function settleAtlas(page) {
  await page.locator('.atlas').evaluate(async node => {
    const view = node.querySelector('.atlas-view.is-shown');
    const picture = new Image();
    picture.src = view.style.backgroundImage.split('"')[1];
    await picture.decode();
    await Promise.all(node.getAnimations({ subtree: true }).map(a => a.finished));
  });
}

export async function checkControls(page, folder) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const stations = page.locator('.station');
  const garden = () => page.waitForFunction(() => {
    const j = window.journey;
    return j?.held?.world === 1 && !j.crossing.up && j.held.play.realm.state.story.act === 'after';
  }, null, { timeout: 90000 });

  await settleAtlas(page);
  await page.screenshot({ path: folder + '/atlas.jpg' });
  const memories = [];
  for (let i = 0; i < 7; i++) {
    await stations.nth(i).focus();
    memories.push(await page.locator('.memory').innerText());
  }
  await stations.nth(4).focus();
  await settleAtlas(page);
  await page.screenshot({ path: folder + '/memory.jpg', quality: 94 });
  assert.equal(new Set(memories).size, 7);
  await stations.nth(1).click();
  await garden();
  await page.keyboard.press('m');
  const ratios = {};
  for (const level of ['Medium', 'Low', 'Auto', 'High']) {
    await page.getByRole('button', { name: /^Quality/ }).click();
    await button('Quality · ' + level).waitFor();
    ratios[level] = await page.evaluate(() => window.journey.held.renderer.getPixelRatio());
  }
  assert.deepEqual(ratios, { Medium: 1.5, Low: 1, Auto: 1.5, High: 2 });
  await button('Photo mode').click();
  const clock = () => page.evaluate(() => window.journey.held.play.realm.state.time);
  const frozen = await clock();
  await page.mouse.move(350, 210);
  await page.mouse.down();
  await page.mouse.move(410, 220, { steps: 4 });
  await page.mouse.up();
  await button('+').click();
  await page.keyboard.press('g');
  assert.equal(await button('Grid').getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('r');
  assert.equal(await page.evaluate(() => window.journey.photo.zoom), 1);
  await page.keyboard.press('ArrowUp');
  await button('+').click();
  await page.screenshot({ path: folder + '/photo-mode.jpg', quality: 94 });
  const [download] = await Promise.all([page.waitForEvent('download'), button('Save photo').click()]);
  const photo = folder + '/photo.png';
  await download.saveAs(photo);
  const bytes = (await stat(photo)).size;
  assert.ok(bytes > 10000);
  assert.equal(await clock(), frozen);
  await page.keyboard.press('p');
  await page.waitForFunction((time) => window.journey.held.play.realm.state.time > time, frozen);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press('m');
  await settleAtlas(page);
  await page.screenshot({ path: folder + '/narrow.jpg', quality: 94 });
  await page.setViewportSize({ width: 960, height: 600 });
  await page.reload();
  await garden();
  const restored = await page.evaluate(() => window.journey.held.renderer.getPixelRatio());
  assert.equal(restored, 2);
  const devices = await checkDevices(page, folder);
  return { memories, ratios, photoBytes: bytes, resumed: 'II, awakened', devices };
}

export async function checkDevices(page, folder) {
  const read = () => page.evaluate(() => window.journey.hands.read());
  const start = await page.evaluate(() => window.journey.held.play.realm.state.voyager.at.z);
  await page.keyboard.down('w');
  assert.equal((await read()).throttle, 1);
  await page.waitForFunction(z => window.journey.held.play.realm.state.voyager.at.z < z - 0.2, start);
  await page.keyboard.up('w');
  assert.equal((await read()).throttle, 0);
  await page.waitForFunction(() => window.journey.audio?.state === 'running');

  // Exercise the standard mapping through the page's own frame poll.
  await page.evaluate(() => {
    const pad = window.pad = {
      connected: true, index: 0, mapping: 'standard', timestamp: 1,
      axes: [0.5, -0.8, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
  });
  await page.waitForFunction(() => window.journey.hands.device === 'gamepad');
  const stick = await read();
  assert.ok(stick.throttle > 0.5 && stick.steer > 0.25);
  await page.evaluate(() => { window.pad.buttons[2].pressed = true; });
  await page.waitForFunction(() => window.journey.hands.read().signal);
  await page.evaluate(() => { window.pad.buttons[9].pressed = true; });
  await page.waitForFunction(() => window.journey.atlas.open);
  await page.evaluate(() => { window.pad.buttons[2].pressed = false; });
  await page.waitForFunction(() => !window.journey.hands.pads.held(2));
  await page.evaluate(() => { window.pad.buttons[2].pressed = true; });
  await page.locator('.memories[open]').waitFor();
  await page.evaluate(() => { window.pad.buttons[1].pressed = true; });
  await page.waitForFunction(() => !window.journey.atlas.open);
  await page.evaluate(() => {
    window.pad.axes = [0.08, 0, 0, 0];
    window.pad.buttons[2].pressed = false;
    window.pad.buttons[7].value = 0.65;
  });
  await page.waitForFunction(() => window.journey.hands.read().steer === 0);
  assert.ok((await read()).signal);
  await page.evaluate(() => { window.pad.buttons[7].value = 0.32; });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  assert.ok((await read()).signal);
  await page.evaluate(() => { window.pad.buttons[7].value = 0.1; });
  await page.waitForFunction(() => !window.journey.hands.read().signal);
  await page.evaluate(() => {
    window.pad.buttons[8].pressed = true;
    window.pad.buttons[6].value = 0.8;
  });
  await page.waitForFunction(() => window.journey.photo?.zoom > 1);
  await page.evaluate(() => {
    window.pad.vibrationActuator = { playEffect() { throw new DOMException('Disconnected', 'InvalidStateError'); } };
    window.journey.hands.pads.rumble(0.5, 50);
    window.pad.connected = false;
  });
  await page.waitForFunction(() => window.journey.hands.pads.lt === 0);
  await page.keyboard.press('p');
  assert.equal((await read()).throttle, 0);

  const browser = page.context().browser();
  const storageState = await page.context().storageState();
  // Release the desktop world before compiling and drawing the same save on touch.
  const url = page.url();
  await page.close();
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, storageState });
  const issues = [];
  await watch(phone, issues);
  await phone.goto(url);
  await phone.waitForFunction(() => window.journey?.held && !window.journey.crossing.up, null, { timeout: 90000 });
  await phone.screenshot({ path: folder + '/touch.jpg', quality: 94 });
  await phone.evaluate(() => {
    window.touches = [];
    document.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') window.touches.push(window.journey.hands.read());
    });
  });
  for (const key of ['.deck-pad', '.leap', '.speak', '.deck-menu']) await phone.locator(key).tap();
  const taps = await phone.evaluate(() => window.touches);
  assert.ok(taps[0].throttle > 0 && taps[1].leap && taps[2].signal);
  await phone.locator('.atlas').evaluate(node => Promise.all(node.getAnimations().map(a => a.finished)));
  await phone.locator('.station').first().tap();
  await phone.locator('.station').first().and(phone.locator('[aria-selected="true"]')).waitFor();
  assert.equal(await phone.locator('.legend-numeral').innerText(), 'I');
  await phone.locator('.memories summary').tap();
  await settleAtlas(phone);
  await phone.screenshot({ path: folder + '/touch-atlas.jpg', quality: 94 });
  await phone.getByRole('button', { name: 'Photo mode' }).tap();
  await phone.getByRole('button', { name: 'Grid' }).tap();
  await phone.screenshot({ path: folder + '/touch-photo.jpg', quality: 94 });
  await phone.getByRole('button', { name: 'Close', exact: true }).tap();
  await phone.close();
  assert.deepEqual(issues, []);
  return { keyboard: true, audioUnlocked: true, standardPad: true, touch: true };
}
