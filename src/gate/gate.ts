import './gate.css';
import { button, el, svg } from '../journey/dom';
import { check, type Locked, usePasskey, usePassphrase } from './access';

const LOCK = 'M4.5 7V5a3.5 3.5 0 0 1 7 0v2M3.5 7h9a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z';
const KEY = 'M6.9 9.1 13.5 2.5M11 5l2 2M8 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z';

function icon(d: string): SVGElement {
  const drawn = svg('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': 'true' });
  drawn.append(svg('path', { d }));
  return drawn;
}

/** The locked door before the game. `enter` is called once, when it opens. */
export function guard(enter: () => Promise<unknown>): Promise<void> {
  const home = el('a', 'gate-home', '← horizon');
  home.href = '/';
  const head = el('div', 'gate-head');
  const glyph = el('span', 'gate-glyph');
  glyph.append(icon(LOCK));
  head.append(glyph, el('code', '', '/cyberworlds'));
  const title = el('h1', '', 'Cyberworlds');
  title.id = 'gate-title';
  const note = el('p', 'gate-note', '\u00a0');
  // Disabled as a whole while a request is out.
  const ways = el('fieldset');
  const foot = el('p', 'gate-foot');
  foot.setAttribute('role', 'status');
  const card = el('section', 'gate-card');
  card.setAttribute('aria-labelledby', title.id);
  card.append(head, title, note, ways, foot);
  const gate = el('div', 'gate');
  gate.append(home, card);
  document.body.append(gate);

  const say = (tone: 'off' | 'amber' | 'red', words: string) => {
    foot.dataset.tone = tone;
    foot.textContent = words;
  };

  const retry = () => button('Retry', '', () => void attempt());

  /** Goes in once `way` lets it. What stops it is said, and the ways in stay. */
  async function attempt(way?: () => Promise<void>): Promise<void> {
    ways.disabled = true;
    say('off', 'Checking access…');
    try {
      const locked = way ? await way() : await check();
      if (locked) return show(locked);
      await enter().catch(() => {
        ways.replaceChildren(retry());
        throw new Error('Couldn’t load the game. Check your connection and try again.');
      });
      gate.remove();
    } catch (error) {
      say('red', (error as Error).message);
    } finally {
      ways.disabled = false;
    }
  }

  function show({ note: words, hasPasskeys, reached }: Locked): void {
    note.textContent = words;
    if (!reached) {
      ways.replaceChildren(retry());
      return say('red', 'Couldn’t check access. Check your connection and try again.');
    }
    say('amber', 'Locked');
    const form = el('form');
    const secret = el('input');
    Object.assign(secret, { type: 'password', autocomplete: 'current-password', enterKeyHint: 'go', placeholder: 'Admin passphrase', required: true });
    secret.setAttribute('aria-label', 'Admin passphrase');
    const unlock = el('button', hasPasskeys ? '' : 'gate-first', 'Unlock');
    form.append(secret, unlock);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void attempt(() => usePassphrase(secret.value.trim()));
    });
    if (hasPasskeys) {
      const passkey = button('Unlock with Passkey', 'gate-first', () => void attempt(usePasskey));
      passkey.prepend(icon(KEY));
      const other = el('details');
      other.append(el('summary', '', 'Use admin passphrase'), form);
      ways.replaceChildren(passkey, other);
    } else {
      const setup = el('p', 'gate-setup', 'No passkey is registered yet. Unlock with your passphrase, then add Face ID or Touch ID in the ');
      const admin = el('a', '', 'Site Console');
      admin.href = '/admin/';
      setup.append(admin, '.');
      ways.replaceChildren(form, setup);
    }
  }

  return attempt();
}
