// Plays the built game with a real keyboard, mouse and finger in headless Chromium and fails on anything a player would notice.
// The journey is split into legs that run side by side, each resuming from the save a player would have at that point.
//   npm run build && npm run verify
import { mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { KeyPilot, launch, read, ready, resumeFrom, shut, watch } from './browser.mjs';
import { serveDist } from './serve.mjs';

const OUT = path.resolve('tmp', 'verify');
await mkdir(OUT, { recursive: true });
const site = await serveDist();
const results = [];
const receipts = {};

const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

/** A frame is real when it has a wide range of light and many colours. */
async function measureFrame(page, name) {
  const png = await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  return page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = new OffscreenCanvas(160, 100);
    const g = canvas.getContext('2d');
    g.drawImage(bitmap, 0, 0, 160, 100);
    const { data: px } = g.getImageData(0, 0, 160, 100);
    const colours = new Set();
    let sum = 0;
    let square = 0;
    for (let i = 0; i < px.length; i += 4) {
      const l = (px[i] * 0.21 + px[i + 1] * 0.72 + px[i + 2] * 0.07) / 255;
      sum += l;
      square += l * l;
      colours.add((px[i] >> 3) * 1024 + (px[i + 1] >> 3) * 32 + (px[i + 2] >> 3));
    }
    const n = px.length / 4;
    return { mean: sum / n, spread: Math.sqrt(square / n - (sum / n) ** 2), colours: colours.size };
  }, png.toString('base64'));
}

async function leg(name, options, play) {
  const problems = [];
  const browser = await launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true, ...options.context });
    const page = await context.newPage();
    await watch(page, problems);
    if (options.resume) await resumeFrom(page, options.resume);
    await page.goto(`${site.url}?probe`);
    await ready(page);
    await play(page, new KeyPilot(page), context);
  } catch (error) {
    check(`${name}: completed`, false, error.message.split('\n')[0]);
  } finally {
    await shut(browser);
  }
  check(`${name}: no console, page, shader or network errors`, problems.length === 0, problems.slice(0, 3).join(' | '));
}

const arrival = () =>
  leg('arrival', {}, async (page, pilot) => {
    const title = await read(page);
    check('title: opens on the live world', title.phase === 'title');
    // Measured once the veil has lifted off it: the title's picture, not the veil's.
    await page.waitForFunction(() => !document.querySelector('.loader.is-shown'), null, { timeout: 10000 });
    const frame = await measureFrame(page, 'title');
    // The dormant title is all pale mist, so its spread is low. An empty canvas has none.
    check('title: the frame is a real picture', frame.spread > 0.025 && frame.colours > 60, `spread ${frame.spread.toFixed(3)}, ${frame.colours} colours`);
    const moving = await read(page);
    check('title: the sea is moving as the veil lifts', moving.time > 0, `${moving.time.toFixed(2)} s of the world have passed`);
    // A light set that changes between passes sends every lit material back through program selection each frame.
    const churn = await page.evaluate(async () => {
      const { renderer, scene } = window.__cyberworlds.app.stage;
      let lit = null;
      scene.traverse((o) => (lit ??= o.material?.isMeshStandardMaterial ? o.material : null));
      const version = () => renderer.properties.get(lit).lightsStateVersion;
      const before = version();
      for (let i = 0; i < 10; i++) await new Promise(requestAnimationFrame);
      return version() - before;
    });
    check('render: lit materials keep their programs from frame to frame', churn === 0, `light set changed ${churn} times in 10 frames`);

    await page.getByRole('button', { name: /begin journey/i }).click();
    await page.waitForFunction(() => window.__cyberworlds.read().phase === 'playing', null, { timeout: 8000 });
    const start = await read(page);
    await pilot.hold(['KeyW']);
    await page.waitForTimeout(3000);
    const skim = await read(page);
    const travelled = Math.hypot(skim.craft.x - start.craft.x, skim.craft.z - start.craft.z);
    check('skim: the skiff runs across the water', travelled > 45 && skim.craft.skim > 0.9 && skim.craft.unfurl < 0.2, `${travelled.toFixed(0)} m in 3 s, ${skim.speed.toFixed(0)} m/s`);

    await pilot.hold(['KeyW', 'Space']);
    await page.waitForTimeout(2600);
    const soar = await read(page);
    check('soar: lifts off and spreads its wings', soar.craft.height > 12 && soar.craft.unfurl > 0.85, `${soar.craft.height.toFixed(0)} m up`);
    await pilot.hold(['KeyW', 'ShiftLeft']);
    let deepest = Infinity;
    let landed = null;
    for (let i = 0; i < 90 && !landed; i++) {
      await page.waitForTimeout(40);
      const s = await read(page);
      deepest = Math.min(deepest, s.craft.height);
      if (s.craft.skim > 0.95) landed = s;
    }
    check('dive: returns to the water without a bounce or lost speed', landed !== null && deepest > -0.6 && landed.speed > soar.speed * 0.85, landed ? `${soar.speed.toFixed(0)} to ${landed.speed.toFixed(0)} m/s` : 'never landed');

    await pilot.seek({ x: -20, z: 540 }, 30, 20, 'through the arch');
    await pilot.seek({ x: -230, z: 368 }, 32, 20, 'along the current');
    await pilot.seek({ x: -405, z: 235 }, 34, 20, 'to the tide relay');
    await pilot.release();
    await pilot.pulseUntil((s) => s.relays[0].phase !== 'dormant', 8, 'tide relay');
    check('relay 1: answers the pulse', true);
    await page.waitForTimeout(400);
    await page.reload();
    await ready(page);
    const back = await read(page);
    check('save: the awakened relay survives a reload', back.relays[0].phase === 'awake' && back.relays[2].phase === 'dormant');
    check('save: the title offers to continue', await page.getByRole('button', { name: /continue journey/i }).isVisible());
  });

const crossing = () =>
  leg('crossing', { resume: { awake: [true, false, false], craft: { x: -330, z: 120, yaw: -0.9 } } }, async (page, pilot) => {
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__cyberworlds.read().phase === 'playing', null, { timeout: 8000 });
    await pilot.seek({ x: -170, z: -130 }, 34, 20, 'crossing current');
    const stones = [
      { x: 330, z: -40 },
      { x: 560, z: 20 },
      { x: 585, z: -235 },
    ];
    for (const [i, stone] of stones.entries()) {
      await pilot.seek(stone, 48, 32, `tuning stone ${i + 1}`);
      await pilot.pulseUntil((s) => s.relays[1].conduits[i], 8, `tuning stone ${i + 1}`);
    }
    check('relay 2: all three tuning stones sound', true);
    await pilot.seek({ x: 470, z: -120 }, 62, 25, 'chord relay');
    await pilot.pulseUntil((s) => s.relays[1].phase !== 'dormant', 8, 'chord relay');
    check('relay 2: the chord completes', true);
    await pilot.release();
  });

const ascent = () =>
  leg('ascent', { resume: { awake: [true, true, false], craft: { x: 235, z: 470, yaw: 0.7 } } }, async (page, pilot) => {
    await page.keyboard.press('KeyW');
    await page.waitForFunction(() => window.__cyberworlds.read().phase === 'playing', null, { timeout: 8000 });
    const warm = { x: 168, z: 398 };
    let high = 0;
    for (let i = 0; i < 26 && high < 236; i++) {
      await pilot.seek({ x: warm.x + 30 * Math.sin(i * 1.3), y: 262, z: warm.z + 30 * Math.cos(i * 1.3) }, 22, 1.2).catch(() => {});
      high = Math.max(high, (await read(page)).craft.y);
    }
    check('thermal: warm air carries the skiff above the arch', high > 225, `${high.toFixed(0)} m`);
    await pilot.seek({ x: 0, y: 236, z: 560 }, 78, 20, 'crown of the arch');
    await pilot.pulseUntil((s) => s.relays[2].phase !== 'dormant', 9, 'sky relay');
    check('relay 3: answers at the crown', true);
    await pilot.hold(['KeyW', 'Space']);
    await page.waitForFunction(() => ['opening', 'open'].includes(window.__cyberworlds.read().gate), null, { timeout: 12000 });
    check('gate: begins to open once all three are awake', true);
    await pilot.seek({ x: 0, y: 70, z: -520 }, 90, 40, 'down the skyway');
    await page.waitForFunction(() => window.__cyberworlds.read().gate !== 'opening', null, { timeout: 12000 });
    await pilot.seek({ x: 0, y: 45, z: -800 }, 26, 20, 'through the gate').catch(() => {});
    const end = await read(page);
    check('gate: crossing it ends the realm', end.gate === 'crossed' && end.phase === 'epilogue', `${end.gate}, ${end.phase}`);
    await pilot.release();
    await page.waitForTimeout(500);
    await page.reload();
    await ready(page);
    const resumed = await read(page);
    check('save: the finished realm survives a reload', resumed.gate === 'crossed');
    check('save: a journey saved in the air resumes on the water, where the title can see it', resumed.craft.height < 3, `${resumed.craft.height.toFixed(1)} m up`);
  });

const panels = () =>
  leg('panels', { resume: { awake: [true, true, true], craft: { x: 40, z: -420 } } }, async (page) => {
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__cyberworlds.read().phase === 'playing', null, { timeout: 8000 });
    const panel = async () => (await read(page)).panel;
    await page.keyboard.press('KeyP');
    check('photo mode: opens', (await panel()) === 'photo');
    const rig = () => page.evaluate(() => ({ time: window.__cyberworlds.read().time, yaw: window.__cyberworlds.app.photo.yaw }));
    const before = await rig();
    await page.mouse.move(640, 400);
    await page.mouse.down();
    await page.mouse.move(860, 360, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    const orbit = await rig();
    check('photo mode: the world holds still while the camera orbits', orbit.time === before.time && Math.abs(orbit.yaw - before.yaw) > 0.3);
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 6000 }),
      page.getByRole('button', { name: /capture|shutter|photograph/i }).click({ timeout: 6000 }),
    ]);
    const file = await download.path();
    check('photo mode: saves a real PNG', (await stat(file)).size > 80000, `${((await stat(file)).size / 1024).toFixed(0)} KiB`);
    await page.keyboard.press('KeyP');
    check('photo mode: closes', (await panel()) === 'none');
    await page.keyboard.press('KeyM');
    const stations = page.getByRole('listbox', { name: 'Realms' }).getByRole('option');
    await stations.last().waitFor({ timeout: 2000 });
    const names = await stations.evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')));
    check('atlas: opens and names all seven realms, six of them sealed', (await panel()) === 'atlas' && names.length === 7 && names.filter((n) => n.endsWith('sealed')).length === 6);
    await page.keyboard.press('KeyM');
    await page.keyboard.press('KeyC');
    await page.getByRole('heading', { name: 'The Tide Ledger' }).waitFor({ timeout: 2000 });
    check('codex: shows an uncovered echo', (await panel()) === 'codex');
    await page.keyboard.press('Escape');
    check('escape: closes the panel', (await panel()) === 'none');

    // Another quality is another renderer. The world must sail on in the old one until it is ready, with nothing blank between.
    await page.keyboard.press('Escape');
    await page.locator('.menu-quality').getByText('Medium').click();
    await page.keyboard.press('Escape');
    const look = () =>
      page.evaluate(() => {
        const { app } = window.__cyberworlds;
        return { profile: app.stage?.profile.name, time: app.game.time, shown: document.querySelectorAll('#world canvas.shown').length };
      });
    const asked = await look();
    let last = asked;
    let blank = 0;
    for (const until = Date.now() + 40_000; last.profile !== 'medium' && Date.now() < until; await page.waitForTimeout(100)) {
      const next = await look();
      if (next.profile === 'high') last = next;
      else if (next.profile === 'medium') last = { ...next, time: last.time };
      if (next.shown === 0) blank++;
    }
    check('quality: the world sails on while a new picture is made', last.profile === 'medium' && blank === 0 && last.time - asked.time > 0.5, `${(last.time - asked.time).toFixed(1)} s sailed meanwhile`);
    await page.waitForFunction(() => document.querySelectorAll('#world canvas').length === 1, null, { timeout: 5000 });

    // Losing the GPU is a real event on laptops. The game must say so instead of freezing.
    await page.evaluate(() => document.querySelector('#world canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await page.waitForTimeout(400);
    check('context loss: explains itself', await page.getByText('The light went out').isVisible());
    const stopped = await look();
    await page.waitForTimeout(600);
    check('context loss: the skiff does not sail on unseen', (await look()).time === stopped.time);
  });

const phone = () =>
  leg(
    'phone',
    { context: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true } },
    async (page, _, context) => {
      await page.getByRole('button', { name: /begin journey/i }).tap();
      await page.waitForFunction(() => window.__cyberworlds.read().phase === 'playing', null, { timeout: 8000 });
      const start = await read(page);
      const touch = await context.newCDPSession(page);
      const send = (type, points) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points });
      const centre = (selector) =>
        page.evaluate((s) => {
          const r = document.querySelector(s).getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        }, selector);
      const tapAt = async ({ x, y }, id = 9) => {
        await send('touchStart', [{ x, y, id }]);
        await page.waitForTimeout(60);
        await send('touchEnd', []);
      };
      await send('touchStart', [{ x: 90, y: 660, id: 1 }]);
      await send('touchMove', [{ x: 90, y: 600, id: 1 }]);
      await page.waitForTimeout(3000);
      const moved = await read(page);
      check('phone: a thumb flies the skiff', Math.hypot(moved.craft.x - start.craft.x, moved.craft.z - start.craft.z) > 30);

      // Held upright, the chase camera keeps the skiff in the middle, so no instrument may sit where it sails.
      const covering = await page.evaluate(() =>
        [...document.querySelectorAll('.deck-key, .deck-stick.rest')]
          .filter((n) => {
            const r = n.querySelector('.limb').getBoundingClientRect();
            return r.right > innerWidth * 0.32 && r.left < innerWidth * 0.68;
          })
          .map((n) => n.getAttribute('aria-label') ?? 'resting stick'),
      );
      check('phone: the instruments leave the skiff clear between the thumbs', covering.length === 0, covering.join(', '));

      // The left thumb keeps steering while the right one holds rise.
      const rise = await centre('.deck-key.rise');
      await send('touchStart', [{ x: 90, y: 600, id: 1 }, { x: rise.x, y: rise.y, id: 2 }]);
      await page.waitForTimeout(2200);
      const climbed = await read(page);
      await send('touchEnd', []);
      check('phone: two thumbs steer and climb at once', climbed.craft.height > 8 && climbed.speed > 10, `${climbed.craft.height.toFixed(0)} m up at ${climbed.speed.toFixed(0)} m/s`);

      // Beside a sleeping relay the pulse instrument asks for a thumb, and one tap wakes it.
      await page.evaluate(() => window.__cyberworlds.place({ x: -372, y: 0.4, z: 258, yaw: 0.86, vx: 0, vz: 0 }));
      await page.waitForTimeout(400);
      const asking = await page.evaluate(() => document.querySelector('.deck-key.pulse').hasAttribute('data-cue'));
      await tapAt(await centre('.deck-key.pulse'));
      const woke = await page
        .waitForFunction(() => window.__cyberworlds.read().relays[0].phase !== 'dormant', null, { timeout: 4000 })
        .then(() => true, () => false);
      check('phone: the pulse instrument asks beside a relay, and a tap wakes it', asking && woke, `asked ${asking}, woke ${woke}`);

      // Photo Mode by hand: one finger orbits, two pinch the camera in, the shutter saves a picture.
      await page.locator('.deck-menu').tap();
      await page.getByRole('button', { name: 'Photo' }).tap();
      await page.waitForFunction(() => window.__cyberworlds.read().panel === 'photo', null, { timeout: 3000 });
      const rig = () => page.evaluate(() => ({ ...window.__cyberworlds.app.photo }));
      const framed = await rig();
      await send('touchStart', [{ x: 120, y: 360, id: 3 }]);
      for (let i = 1; i <= 8; i++) await send('touchMove', [{ x: 120 + i * 20, y: 360, id: 3 }]);
      await send('touchEnd', []);
      await send('touchStart', [{ x: 170, y: 400, id: 4 }, { x: 220, y: 400, id: 5 }]);
      for (let i = 1; i <= 8; i++) await send('touchMove', [{ x: 170 - i * 10, y: 400, id: 4 }, { x: 220 + i * 10, y: 400, id: 5 }]);
      await send('touchEnd', []);
      await page.waitForTimeout(500);
      const posed = await rig();
      check('photo by touch: a drag orbits and a pinch moves in', Math.abs(posed.yaw - framed.yaw) > 0.3 && posed.distance < framed.distance * 0.8, `yaw ${(posed.yaw - framed.yaw).toFixed(2)}, distance ${framed.distance.toFixed(0)} to ${posed.distance.toFixed(0)} m`);
      const [download] = await Promise.all([page.waitForEvent('download', { timeout: 6000 }), page.getByRole('button', { name: 'Take photograph' }).tap()]);
      check('photo by touch: the shutter saves a real PNG', (await stat(await download.path())).size > 80000);
      await page.getByRole('button', { name: /leave/i }).tap();

      // Held either way, every panel must fit or scroll to each of its controls, and never show a keycap to a finger.
      await page.locator('.deck-menu').tap();
      await page.waitForFunction(() => window.__cyberworlds.read().panel === 'menu', null, { timeout: 3000 });
      const faults = [];
      for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
        await page.setViewportSize(size);
        for (const panel of ['menu', 'atlas', 'codex']) {
          await page.evaluate((p) => window.__cyberworlds.open(p), panel);
          await page.waitForTimeout(500);
          const fault = await page.evaluate(() => {
            const open = document.querySelector('.panel.is-shown');
            const caps = [...open.querySelectorAll('kbd')].filter((k) => k.offsetParent !== null).length;
            const lost = [...open.querySelectorAll('button')].filter((c) => {
              c.scrollIntoView({ block: 'nearest' });
              const r = c.getBoundingClientRect();
              return r.top < -1 || r.left < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1;
            });
            const small = [...open.querySelectorAll('button, label')].filter((c) => {
              const r = c.getBoundingClientRect();
              return r.width > 0 && (r.width < 43.5 || r.height < 43.5);
            });
            open.querySelector('.scroller').scrollTop = 0;
            const names = (list) => list.map((b) => b.textContent || b.getAttribute('aria-label')).join(', ');
            return [caps && `${caps} keycaps`, lost.length && `out of reach: ${names(lost)}`, small.length && `under 44 px: ${names(small)}`].filter(Boolean).join('; ');
          });
          if (fault) faults.push(`${panel} at ${size.width}x${size.height}: ${fault}`);
        }
      }
      check('phone: panels fit or scroll to every control, each a thumb wide, with no keycaps', faults.length === 0, faults.slice(0, 2).join(' | '));
    },
  );

/** What the game does when the browser under it lets it down. */
const trouble = async () => {
  const bare = await launch(['--disable-3d-apis']);
  const plain = await bare.newPage();
  await plain.goto(site.url);
  check('no WebGL: shows a clear message', await plain.getByText('WebGL 2').first().isVisible());
  await shut(bare);

  const browser = await launch();
  const page = await browser.newPage();
  await resumeFrom(page, { awake: [true, true, false], craft: { x: 30, z: 330 } });
  await page.addInitScript(() => {
    const { setItem } = Storage.prototype;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && localStorage.getItem('cyberworlds.save') !== null) throw new DOMException('full', 'QuotaExceededError');
      setItem.call(this, key, value);
    };
  });
  await page.goto(`${site.url}?probe`);
  await ready(page);
  check('full storage: the journey already saved is still found', (await read(page)).relays.map((r) => r.phase).join() === 'awake,awake,dormant');

  await page.route('**/models/*.glb', (route) => route.abort());
  const kept = await page.evaluate(async () => {
    const { app } = window.__cyberworlds;
    for (const quality of ['medium', 'low', 'medium']) {
      app.settings = { ...app.settings, quality };
      await app.raise();
    }
    const from = app.game.time;
    const giveUp = performance.now() + 5000;
    while (app.game.time - from < 0.2 && performance.now() < giveUp) await new Promise(requestAnimationFrame);
    return { canvases: document.querySelectorAll('canvas').length, played: app.game.time - from, quality: app.stage.profile.name };
  });
  check('a lost connection: a change of quality fails quietly, leaves nothing behind, and the world plays on', kept.canvases === 1 && kept.played >= 0.2, JSON.stringify(kept));

  const broken = await browser.newPage();
  await broken.route(/levels-worker.*\.js/, async (route) => {
    const script = await (await route.fetch()).text();
    await route.fulfill({ contentType: 'text/javascript', body: `WebAssembly.instantiate = () => Promise.reject(new Error('out of memory'));\n${script}` });
  });
  await broken.goto(site.url);
  const told = broken.getByText('did not finish loading');
  await told.waitFor({ timeout: 40_000 }).catch(() => {});
  check('a worker that fails: says so instead of loading for ever', await told.isVisible());
  await shut(browser);
};

/** Alone on the machine, without a frame cap, so the numbers describe the game and not the display. */
async function performanceReceipts() {
  const browser = await launch(['--disable-frame-rate-limit', '--disable-gpu-vsync']);
  try {
    for (const [label, quality, viewport, dpr] of [
      ['high 1440x900@2x', 'high', { width: 1440, height: 900 }, 2],
      ['medium 1440x900@1x', 'medium', { width: 1440, height: 900 }, 1],
    ]) {
      const context = await browser.newContext({ viewport, deviceScaleFactor: dpr });
      const page = await context.newPage();
      await resumeFrom(page, { awake: [true, true, true], craft: { x: 30, z: 330 }, quality });
      await page.goto(`${site.url}?probe`);
      await ready(page);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(4200);
      await page.keyboard.down('KeyW');
      const times = await page.evaluate(async () => {
        const list = [];
        let last = await new Promise(requestAnimationFrame);
        while (list.length < 1500 && list.reduce((a, b) => a + b, 0) < 6000) {
          const now = await new Promise(requestAnimationFrame);
          list.push(now - last);
          last = now;
        }
        return list.sort((a, b) => a - b);
      });
      await page.keyboard.up('KeyW');
      const session = await context.newCDPSession(page);
      await session.send('HeapProfiler.collectGarbage');
      const heap = await page.evaluate(() => performance.memory.usedJSHeapSize / 1048576);
      const { stats } = await read(page);
      const at = (q) => +times[Math.floor((times.length - 1) * q)].toFixed(2);
      receipts[label] = { frames: times.length, medianMs: at(0.5), p95Ms: at(0.95), worstMs: at(1), drawCalls: stats.calls, triangles: stats.triangles, heapMiB: +heap.toFixed(1) };
      console.log('PERF ', label, JSON.stringify(receipts[label]));
      await context.close();
    }
  } finally {
    await shut(browser);
  }
  check('performance: high at 2x holds 60 frames per second', receipts['high 1440x900@2x'].p95Ms < 16.6, `p95 ${receipts['high 1440x900@2x'].p95Ms} ms`);
}

async function sizes() {
  const files = await readdir('dist', { recursive: true, withFileTypes: true });
  let total = 0;
  let models = 0;
  for (const f of files.filter((f) => f.isFile())) {
    const { size } = await stat(path.join(f.parentPath, f.name));
    total += size;
    if (f.name.endsWith('.glb')) models += size;
  }
  receipts.dist = { totalMiB: +(total / 1048576).toFixed(2), modelsMiB: +(models / 1048576).toFixed(2) };
  check('size: models under 8 MiB, site under 20 MiB', models < 8 * 1048576 && total < 20 * 1048576, JSON.stringify(receipts.dist));
}

const only = process.argv.slice(2);
// A wedged browser must fail the run, never hang it.
setTimeout(() => {
  console.error('FAIL  verify: still running after three minutes');
  process.exit(1);
}, 180_000).unref();
const legs = { arrival, crossing, ascent, panels, phone, trouble };
const chosen = Object.entries(legs).filter(([name]) => only.length === 0 || only.includes(name));
await Promise.all(chosen.map(([, run]) => run()));
if (only.length === 0 || only.includes('performance')) await performanceReceipts();
await sizes();
site.close();

const failed = results.filter((r) => !r.ok);
await writeFile(path.join(OUT, 'report.json'), JSON.stringify({ results, receipts }, null, 2));
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
process.exit(failed.length > 0 ? 1 : 0);
