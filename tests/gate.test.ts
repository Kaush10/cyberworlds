import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { check, usePassphrase } from '../src/gate/access';

const TOKEN = 'v1.known.session';
const SECRET = 'the passphrase';
const later = () => new Date(Date.now() + 60_000).toISOString();

/** What the Worker answers on /locks. A string is a page that is no JSON, and nothing is a Worker that is not there. */
let locks: unknown;
let asked: string[];

function store() {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
}

beforeEach(() => {
  asked = [];
  vi.stubGlobal('localStorage', store());
  vi.stubGlobal('sessionStorage', store());
  vi.stubGlobal('fetch', async (url: string, { headers = {} }: { headers?: Record<string, string> }) => {
    const { pathname } = new URL(url);
    asked.push(pathname);
    if (pathname === '/locks') {
      if (locks === undefined) throw new TypeError('Failed to fetch');
      return new Response(typeof locks === 'string' ? locks : JSON.stringify(locks));
    }
    const method = { [`Bearer ${TOKEN}`]: 'passkey', [`Bearer ${SECRET}`]: 'secret' }[headers.Authorization ?? ''];
    return method ? Response.json({ authenticated: true, method }) : Response.json({ error: 'Sign in again.' }, { status: 401 });
  });
});
afterEach(() => vi.unstubAllGlobals());

const ours = (lock: unknown) => ({ routes: { 'project:cyberworlds': lock }, hasPasskeys: true });
const NOTE = 'Locked while rebuilding in Unreal Engine 5.';

it('is locked with the note it is given, or its own', async () => {
  locks = ours({ locked: true, note: 'Back soon.' });
  expect(await check()).toEqual({ note: 'Back soon.', hasPasskeys: true, reached: true });
  locks = ours({ locked: true, note: '' });
  expect(await check()).toEqual({ note: NOTE, hasPasskeys: true, reached: true });
});

it('opens to everybody only when the lock says it is off', async () => {
  locks = ours({ locked: false, note: '' });
  expect(await check()).toBeUndefined();
  for (const unsaid of [ours(undefined), ours({}), ours({ locked: 'false' }), ours({ locked: 0 }), { routes: { world: { locked: false } } }, {}, '<html>']) {
    locks = unsaid;
    expect(await check(), JSON.stringify(unsaid)).toMatchObject({ note: NOTE, reached: true });
  }
});

it('is locked when nobody answers', async () => {
  locks = undefined;
  expect(await check()).toEqual({ note: NOTE, hasPasskeys: false, reached: false });
});

it('lets in a session the Worker knows, whichever way it was made, and even when the locks cannot be read', async () => {
  locks = undefined;
  localStorage.setItem('site.passkey', JSON.stringify({ token: TOKEN, expiresAt: later() }));
  expect(await check()).toBeUndefined();
  localStorage.removeItem('site.passkey');
  sessionStorage.setItem('world.studio', SECRET);
  expect(await check()).toBeUndefined();
});

it('forgets a session that was revoked or ran out, and stays locked', async () => {
  locks = ours({ locked: true });
  localStorage.setItem('site.passkey', JSON.stringify({ token: 'revoked', expiresAt: later() }));
  expect(await check()).toBeDefined();
  expect(localStorage.getItem('site.passkey')).toBeNull();
  asked = [];
  localStorage.setItem('site.passkey', JSON.stringify({ token: TOKEN, expiresAt: new Date(0).toISOString() }));
  expect(await check()).toBeDefined();
  expect(asked).toEqual(['/locks']);
});

it('keeps a passphrase only once the Worker has taken it', async () => {
  await expect(usePassphrase('wrong')).rejects.toThrow('Sign in again.');
  expect(sessionStorage.getItem('world.studio')).toBeNull();
  await usePassphrase(SECRET);
  expect(sessionStorage.getItem('world.studio')).toBe(SECRET);
});
