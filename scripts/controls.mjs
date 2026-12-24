import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';

export async function checkControls(page, folder) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const atlas = page.locator('.atlas');
  const stations = page.locator('.station');
  const garden = () => page.waitForFunction(() => {
    const j = window.journey;
    return j?.held?.world === 1 && !j.crossing.up && j.held.play.realm.state.story.act === 'after';
  }, null, { timeout: 90000 });

  await atlas.evaluate((node) => Promise.all(node.getAnimations().map((a) => a.finished)));
  await page.screenshot({ path: folder + '/atlas.jpg' });
  const memories = [];
  for (let i = 0; i < 7; i++) {
    await stations.nth(i).focus();
    memories.push(await page.locator('.memory').innerText());
  }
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
  const [download] = await Promise.all([page.waitForEvent('download'), button('Save photo').click()]);
  const photo = folder + '/photo.png';
  await download.saveAs(photo);
  const bytes = (await stat(photo)).size;
  assert.ok(bytes > 10000);
  assert.equal(await clock(), frozen);
  await page.keyboard.press('p');
  await page.waitForFunction((time) => window.journey.held.play.realm.state.time > time, frozen);
  await page.reload();
  await garden();
  const restored = await page.evaluate(() => window.journey.held.renderer.getPixelRatio());
  assert.equal(restored, 2);
  return { memories, ratios, photoBytes: bytes, resumed: 'II, awakened' };
}
