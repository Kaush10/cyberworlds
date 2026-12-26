/** Who may come in. The Worker, its answers and the two stored keys are shared with the rest of kaushrajesh.com. */
const API = 'https://site-admin.kaushrajesh.workers.dev';
const ROUTE = 'project:cyberworlds';
const PASSKEY = 'site.passkey';
const PASSPHRASE = 'world.studio';
const NOTE = 'Locked while rebuilding in Unreal Engine 5.';

export interface Locked {
  note: string;
  hasPasskeys: boolean;
  /** False when the Worker could not be asked. The page is locked then too. */
  reached: boolean;
}

interface Locks {
  routes?: Record<string, { locked?: unknown; note?: string } | undefined>;
  hasPasskeys?: boolean;
}

/** An open page, or the lock on it. Only a lock that says it is off, or a session the Worker knows, opens it. */
export async function check(): Promise<Locked | undefined> {
  const token = savedToken();
  const [session, locks] = await Promise.allSettled([token && verify(token), ask<Locks>('/locks')]);
  if (session.status === 'fulfilled' && session.value) return;
  const said = locks.status === 'fulfilled' ? locks.value : undefined;
  const lock = said?.routes?.[ROUTE];
  if (lock?.locked === false) return;
  return { note: lock?.note || NOTE, hasPasskeys: said?.hasPasskeys === true, reached: !!said };
}

export async function usePassphrase(secret: string): Promise<void> {
  const { method } = await verify(secret);
  if (method !== 'secret') return;
  forget();
  sessionStorage.setItem(PASSPHRASE, secret);
}

export async function usePasskey(): Promise<void> {
  if (!window.PublicKeyCredential) throw new Error('This browser has no passkeys. Use your passphrase.');
  const asked = await ask<PublicKeyCredentialRequestOptionsJSON & { hasPasskeys?: false }>('/auth/passkey/options', undefined, {});
  if (asked.hasPasskeys === false) throw new Error('No passkey is registered yet. Use your passphrase.');
  const credential = await navigator.credentials.get({ publicKey: requestOf(asked) }).catch((error: DOMException) => {
    throw new Error(error.name === 'NotAllowedError' ? 'Passkey request cancelled or timed out.' : error.message);
  });
  const session = await ask<{ token: string; expiresAt: string }>('/auth/passkey/verify', undefined, answerOf(credential as PublicKeyCredential));
  await verify(session.token);
  sessionStorage.removeItem(PASSPHRASE);
  localStorage.setItem(PASSKEY, JSON.stringify(session));
}

function savedToken(): string | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(PASSKEY) ?? 'null') as { token?: unknown; expiresAt: string } | null;
    if (typeof saved?.token === 'string' && Date.parse(saved.expiresAt) > Date.now()) return saved.token;
    localStorage.removeItem(PASSKEY);
    return sessionStorage.getItem(PASSPHRASE) ?? undefined;
  } catch {
    return;
  }
}

function forget(): void {
  localStorage.removeItem(PASSKEY);
  sessionStorage.removeItem(PASSPHRASE);
}

async function verify(token: string): Promise<{ method?: string }> {
  const session = await ask<{ authenticated?: boolean; method?: string }>('/auth/session', token);
  if (session.authenticated !== true) throw new Error('Sign in again.');
  return session;
}

/** Asks the Worker. With a body it is a POST. */
async function ask<T>(path: string, token?: string, body?: object): Promise<T> {
  const response = await fetch(API + path, {
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
    ...(body && { method: 'POST', body: JSON.stringify(body) }),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  }).catch(() => {
    throw new Error('Couldn’t check access. Check your connection and try again.');
  });
  if (response.status === 401 && token && savedToken() === token) forget();
  const data = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

// Safari had passkeys for years before it had the JSON helpers for them, so these are written out for every browser.
const bytes = (text: string) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
const text = (buffer: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buffer))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

function requestOf({ challenge, rpId, allowCredentials = [] }: PublicKeyCredentialRequestOptionsJSON): PublicKeyCredentialRequestOptions {
  return {
    challenge: bytes(challenge),
    ...(rpId && { rpId }),
    userVerification: 'required',
    allowCredentials: allowCredentials.map(({ id, transports }) => ({
      type: 'public-key', id: bytes(id), ...(transports && { transports: transports as AuthenticatorTransport[] }),
    })),
  };
}

function answerOf({ id, rawId, type, response }: PublicKeyCredential) {
  const { clientDataJSON, authenticatorData, signature, userHandle } = response as AuthenticatorAssertionResponse;
  return {
    id, rawId: text(rawId), type,
    response: {
      clientDataJSON: text(clientDataJSON), authenticatorData: text(authenticatorData), signature: text(signature),
      ...(userHandle && { userHandle: text(userHandle) }),
    },
  };
}
