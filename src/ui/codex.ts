import type { UiActions, UiState } from './contract';
import { el, seeded, svg } from './dom';
import { numeral } from './echo';
import type { Panel } from './panel';
import { panelShell } from './panel';

/** Worn marks where an echo has not yet been heard: the shape of writing, none of the words. */
function illegible(seed: number, rows: readonly number[]): SVGSVGElement {
  const random = seeded(seed * 7919 + 13);
  const height = 18 + rows.length * 26;
  const node = svg('svg', { class: 'illegible', viewBox: `0 0 400 ${height}`, preserveAspectRatio: 'xMinYMin meet', 'aria-hidden': 'true' });
  rows.forEach((reach, row) => {
    const y = row === 0 ? 14 : 18 + row * 26;
    const tall = row === 0 ? 7 : 5;
    let x = 0;
    let d = '';
    while (x < reach * 400) {
      const word = 14 + random() * 46;
      for (let end = x + word; x < end; x += 3.5 + random() * 5) {
        const lean = (random() - 0.5) * 2.4;
        const h = tall * (0.45 + random() * 0.55);
        d += `M${x.toFixed(1)} ${y} l${lean.toFixed(1)} ${(-h).toFixed(1)}`;
        if (random() < 0.22) d += `m0 0 l${(2 + random() * 3).toFixed(1)} 0`;
      }
      x += 8 + random() * 6;
    }
    node.append(svg('path', { d, class: row === 0 ? 'illegible-title' : '' }));
  });
  return node;
}

/** The realm's echoes as one engraved ledger page. */
export function createCodex(actions: UiActions, read: () => UiState): Panel {
  const { node, body } = panelShell('codex', 'Codex', () => actions.open('none'));
  const head = el('header', 'codex-head');
  const ledger = el('ol', 'ledger');
  body.append(head, ledger);

  return {
    node,
    open() {
      const { realm, world } = read();
      const relays = realm.world?.relays ?? [];
      const found = world.relays.filter((r) => r.phase === 'awake').length;
      head.replaceChildren(
        el('span', 'codex-numeral', realm.numeral),
        el('h2', 'codex-realm', realm.name),
        el('p', 'codex-count', found === relays.length ? 'Every echo heard.' : found === 0 ? 'No echo heard yet.' : `${numeral(found - 1)} of ${numeral(relays.length - 1)} echoes heard.`),
      );
      ledger.replaceChildren(
        ...relays.map((relay, i) => {
          const heard = world.relays[i]?.phase === 'awake';
          const entry = el('li', `entry ${heard ? 'is-heard' : ''}`);
          const text = el('div', 'entry-text');
          if (heard) {
            text.append(el('h3', 'entry-title', relay.echo.title), ...relay.echo.lines.map((line) => el('p', 'entry-line', line)));
          } else {
            text.append(illegible(i + 1, [0.42, 0.88, 0.8, 0.66]));
            text.setAttribute('aria-label', 'An echo not yet heard');
          }
          entry.append(el('span', 'entry-no', numeral(i)), text);
          return entry;
        }),
      );
    },
  };
}
