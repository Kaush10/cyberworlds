// Build first. Is the public page shut, and does it open for the right hands? Serves the build at its public address, with no
// network, against a Worker played here. While it is shut the page may fetch only itself: no game, no canvas, no GL.
//   node scripts/gate.mjs [chromium|webkit] [--shots=folder]
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, randomBytes, verify } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { webkit } from 'playwright';
import { preview } from 'vite';
import { launch, shut, watch } from './browser.mjs';

const engine = process.argv.includes('webkit') ? 'webkit' : 'chromium';
const shots = process.argv.find((a) => a.startsWith('--shots='))?.slice(8);
if (shots) await mkdir(shots, { recursive: true });

const PUBLIC = 'https://kaushrajesh.com/cyberworlds/';
const server = await preview({ logLevel: 'error', preview: { port: 0 } });
const LOCAL = `http://localhost:${server.httpServer.address().port}/cyberworlds/`;
const browser = engine === 'webkit' ? await webkit.launch() : await launch();

const SECRET = 'a passphrase', TOKEN = 'v1.signed.token';
const SAVED = { token: TOKEN, expiresAt: new Date(Date.now() + 86400000).toISOString() };
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const passkey = randomBytes(16);
const sha = (data) => createHash('sha256').update(data).digest();

/** A page before a Worker with these locks. `locks` is what /locks answers, or nothing when the Worker is not there. */
async function visit({ url = PUBLIC, locks = { locked: true, note: '' }, hasPasskeys = true, stored, ...options }) {
  const context = await browser.newContext({ viewport: { width: 960, height: 600 }, reducedMotion: 'reduce', ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  const seen = { asked: [], fetched: [], problems: [], worker: { locks } };
  await watch(page, seen.problems);
  await page.addInitScript((stored) => {
    window.drawn = 0;
    for (const { prototype } of [HTMLCanvasElement, window.OffscreenCanvas].filter(Boolean)) {
      const { getContext } = prototype;
      prototype.getContext = function (...args) { window.drawn++; return getContext.apply(this, args); };
    }
    // An older Safari has passkeys and none of these.
    if (window.PublicKeyCredential) {
      for (const [on, name] of [[PublicKeyCredential, 'parseRequestOptionsFromJSON'], [PublicKeyCredential.prototype, 'toJSON']]) delete on[name];
    }
    if (stored) localStorage.setItem('site.passkey', JSON.stringify(stored));
  }, stored);
  await page.route(`${PUBLIC}**`, (route) => {
    const file = `dist/${new URL(route.request().url()).pathname.slice('/cyberworlds/'.length) || 'index.html'}`;
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  const challenge = randomBytes(32).toString('base64url');
  await page.route('https://site-admin.kaushrajesh.workers.dev/**', async (route) => {
    const request = route.request(), { pathname } = new URL(request.url());
    const answer = (json, status = 200) => route.fulfill({ status, json, headers: {
      'Access-Control-Allow-Origin': new URL(url).origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    } });
    if (request.method() === 'OPTIONS') return answer({});
    seen.asked.push(pathname);
    if (pathname === '/locks') return seen.worker.locks ? answer({ routes: { 'project:cyberworlds': seen.worker.locks }, hasPasskeys }) : route.abort();
    if (pathname === '/auth/session') {
      const method = { [`Bearer ${TOKEN}`]: 'passkey', [`Bearer ${SECRET}`]: 'secret' }[await request.headerValue('authorization')];
      return method ? answer({ authenticated: true, method }) : answer({ error: 'Sign in again or check your passphrase.' }, 401);
    }
    if (pathname === '/auth/passkey/options') {
      return answer({ challenge, rpId: new URL(url).hostname, userVerification: 'required', allowCredentials: [{ type: 'public-key', id: passkey.toString('base64url'), transports: ['internal'] }] });
    }
    const { id, rawId, type, response } = request.postDataJSON();
    const [client, authenticator, signature] = [response.clientDataJSON, response.authenticatorData, response.signature].map((part) => Buffer.from(part, 'base64url'));
    const said = JSON.parse(client);
    assert.deepEqual([id, rawId, type, said.type, said.challenge, said.origin], [passkey.toString('base64url'), id, 'public-key', 'webauthn.get', challenge, new URL(url).origin]);
    assert.ok(verify('sha256', Buffer.concat([authenticator, sha(client)]), publicKey, signature), 'the passkey signed it');
    return answer(SAVED);
  });
  page.on('request', (r) => r.url().includes('/cyberworlds/') && seen.fetched.push(new URL(r.url()).pathname.slice('/cyberworlds/'.length)));
  await page.goto(url);
  return Object.assign(seen, { page, button: (name) => page.getByRole('button', { name, exact: true }) });
}

/** Shut: the card stands, and nothing of the game has been asked for or drawn. */
async function isShut({ page, fetched }) {
  await page.getByRole('heading', { name: 'Cyberworlds' }).waitFor();
  await page.waitForLoadState('networkidle');
  assert.deepEqual(await page.evaluate(() => [window.drawn, document.querySelectorAll('canvas').length, document.querySelectorAll('.gate').length]), [0, 0, 1]);
  assert.deepEqual(fetched.filter((path) => !/^$|^icon\.svg$|^assets\/index-[\w-]+\.(js|css)$/.test(path)), []);
}
/** Open: the card is gone and the game draws. WebKit's build for Windows cannot play it, and there the game says so. */
const isOpen = ({ page }) => page.waitForFunction(() => window.drawn > 0 && !document.querySelector('.gate')
  && document.querySelector(window.OffscreenCanvas ? 'canvas' : '.failure'));
const kept = (page) => page.evaluate(() => [JSON.parse(localStorage.getItem('site.passkey')), sessionStorage.getItem('world.studio')]);
const shot = async (page, name) => shots && await page.screenshot({ path: `${shots}/${engine}-${name}.png` });
const done = [];
async function check(name, options, test) {
  const visitor = await visit(options);
  await test(visitor);
  // Refusals and a Worker that is not there are what some of these are about.
  assert.deepEqual(visitor.problems.filter((p) => !/site-admin|status of 401|ERR_FAILED|due to access control|Couldn’t/.test(p)), []);
  await visitor.page.context().close();
  done.push(name);
}

try {
  await check('the public page is shut, with nothing of the game fetched', {}, async (v) => {
    await v.button('Unlock with Passkey').waitFor();
    await isShut(v);
    await v.page.getByText('Locked while rebuilding in Unreal Engine 5.').waitFor();
  });
  for (const [device, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, pad: { width: 834, height: 1194 }, phone: { width: 390, height: 844 } })) {
    await check(`the card fits a ${device}`, { viewport, deviceScaleFactor: 2, hasTouch: device !== 'desktop' }, async ({ page, button }) => {
      await button('Unlock with Passkey').waitFor();
      await shot(page, device);
      await page.getByText('Use admin passphrase').click();
      await shot(page, `${device}-passphrase`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
    });
  }
  await check('the lock’s own note is shown', { locks: { locked: true, note: 'Back in the spring.' } }, (v) => v.page.getByText('Back in the spring.').waitFor());
  await check('the page is shut when the Worker is away, and Retry asks again', { locks: undefined }, async (v) => {
    v.worker.locks = null;
    await v.page.reload();
    await v.button('Retry').waitFor();
    await isShut(v);
    await shot(v.page, 'away');
    v.worker.locks = { locked: true, note: '' };
    await v.button('Retry').click();
    await v.button('Unlock with Passkey').waitFor();
    await isShut(v);
  });
  await check('a lock that does not say it is off is a lock', { locks: {} }, isShut);
  await check('the passphrase leads while there is no passkey', { hasPasskeys: false }, async (v) => {
    await v.page.getByLabel('Admin passphrase').waitFor();
    assert.equal(await v.button('Unlock with Passkey').count(), 0);
    await shot(v.page, 'no-passkey');
    await isShut(v);
  });
  await check('a revoked session stays out and is forgotten', { stored: { ...SAVED, token: 'v1.old.token' } }, async (v) => {
    await v.button('Unlock with Passkey').waitFor();
    await isShut(v);
    assert.deepEqual(await kept(v.page), [null, null]);
  });
  await check('a wrong passphrase is refused and the right one opens the game', {}, async (v) => {
    await v.page.getByText('Use admin passphrase').click();
    await v.page.getByLabel('Admin passphrase').fill('wrong');
    await v.page.keyboard.press('Enter');
    await v.page.getByText('Sign in again or check your passphrase.').waitFor();
    await isShut(v);
    await v.page.getByLabel('Admin passphrase').fill(SECRET);
    await v.button('Unlock').click();
    await isOpen(v);
    assert.deepEqual(await kept(v.page), [null, SECRET]);
  });
  if (engine === 'chromium') {
    await check('a passkey opens the game, and is remembered', {}, async (v) => {
      const cdp = await v.page.context().newCDPSession(v.page);
      await cdp.send('WebAuthn.enable');
      const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: {
        protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true,
      } });
      await cdp.send('WebAuthn.addCredential', { authenticatorId, credential: {
        credentialId: passkey.toString('base64'), rpId: 'kaushrajesh.com', isResidentCredential: false, signCount: 1,
        privateKey: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'),
      } });
      await v.button('Unlock with Passkey').click();
      await isOpen(v);
      assert.deepEqual(await kept(v.page), [SAVED, null]);
    });
  }
  await check('a session from the rest of the site opens the game at once', { stored: SAVED }, isOpen);
  await check('a lock that is off lets everybody in', { locks: { locked: false, note: '' } }, isOpen);
  await check('a local page with ?gate=1 is shut', { url: `${LOCAL}?gate=1` }, async (v) => {
    await v.button('Unlock with Passkey').waitFor();
    await isShut(v);
  });
  await check('a local page plays without asking', { url: LOCAL }, async (v) => {
    await isOpen(v);
    assert.deepEqual(v.asked, []);
  });
} finally {
  await shut(browser);
  await server.close();
}
console.log(`${engine}: ${done.length} checks\n  ${done.join('\n  ')}`);
process.exit(0);
