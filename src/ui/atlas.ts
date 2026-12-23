import type { RealmEntry } from '../realms/types';
import type { UiActions, UiState } from './contract';
import { button, el, seeded, svg } from './dom';
import { EMBLEMS } from './emblems';
import type { Panel } from './panel';
import { panelShell } from './panel';

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five'] as const;

interface Layout {
  cx: number;
  cy: number;
  radius: number;
  size: number;
  points: { x: number; y: number; turn: number }[];
  legendTop: number;
  /** A wide screen with little height, such as a phone on its side: the arc flattens and the legend tightens. */
  compact: boolean;
}

/** A great arc of the Meridian, rising across the screen, with the seven stations spaced along it. */
function plan(width: number, height: number, count: number, shift = 0): Layout {
  const portrait = width < height;
  const compact = !portrait && height < 560;
  const chord = Math.min(width - (portrait ? 44 : compact ? 200 : 300), 1180);
  const sag = portrait ? width * 0.16 : compact ? Math.min(height * 0.15, chord * 0.1) : Math.min(height * 0.2, chord * 0.14);
  const top = shift + (portrait ? Math.max(height * 0.17, 120) : compact ? Math.max(height * 0.2, 64) : height * 0.21);
  const radius = (chord * chord) / 4 / (2 * sag) + sag / 2;
  const reach = Math.asin(chord / 2 / radius) * 0.94;
  const cx = width / 2;
  const cy = top + radius;
  const points = Array.from({ length: count }, (_, i) => {
    const turn = -reach + (2 * reach * i) / (count - 1);
    return { x: cx + radius * Math.sin(turn), y: cy - radius * Math.cos(turn), turn };
  });
  const size = Math.max(44, Math.min(100, (chord / count) * (compact ? 0.6 : 0.66)));
  const lowest = Math.max(...points.map((p) => p.y));
  return { cx, cy, radius, size, points, legendTop: lowest + size / 2 + (compact ? 34 : portrait ? 40 : 52), compact };
}

function arcPath(l: Layout, r: number, from: number, to: number): string {
  const p = (t: number) => `${(l.cx + r * Math.sin(t)).toFixed(1)} ${(l.cy - r * Math.cos(t)).toFixed(1)}`;
  return `M${p(from)} A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${p(to)}`;
}

/**
 * The engraved ground of the chart: the arc, its graduations, the orbits within it and a scatter of stars above.
 * `travelled` is how far along the arc the journey has come, in stations, and is inked in gold.
 */
function drawChart(chart: SVGSVGElement, l: Layout, width: number, height: number, travelled: number): void {
  chart.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const first = l.points[0]!.turn;
  const last = l.points[l.points.length - 1]!.turn;
  const wide = (last - first) * 0.62;
  const parts: SVGElement[] = [
    svg('path', { class: 'chart-arc', d: arcPath(l, l.radius, first - wide, last + wide) }),
    svg('path', { class: 'chart-arc chart-faint', d: arcPath(l, l.radius - 4, first - wide, last + wide) }),
    svg('path', { class: 'chart-grad', d: arcPath(l, l.radius + 2, first - wide, last + wide) }),
    svg('path', { class: 'chart-grad chart-grad-major', d: arcPath(l, l.radius + 4, first - wide, last + wide) }),
    svg('path', { class: 'chart-orbit', d: arcPath(l, l.radius - l.size * 1.5, first - wide, last + wide) }),
    svg('path', { class: 'chart-orbit', d: arcPath(l, l.radius + l.size * 1.3, first - wide, last + wide) }),
  ];
  for (const p of l.points) {
    const at = (r: number) => `${(l.cx + r * Math.sin(p.turn)).toFixed(1)} ${(l.cy - r * Math.cos(p.turn)).toFixed(1)}`;
    parts.push(svg('path', { class: 'chart-hour', d: `M${at(l.radius + l.size * 0.62)} L${at(l.radius + l.size * 1.3)}` }));
  }
  const random = seeded(1777);
  let stars = '';
  for (let i = 0; i < 70; i++) {
    const x = random() * width;
    const y = random() * l.legendTop;
    const big = random() < 0.12;
    stars += big ? `M${(x - 2).toFixed(1)} ${y.toFixed(1)} h4 M${x.toFixed(1)} ${(y - 2).toFixed(1)} v4 ` : `M${x.toFixed(1)} ${y.toFixed(1)} h0.01 `;
  }
  parts.push(svg('path', { class: 'chart-stars', d: stars }));
  const step = (last - first) / (l.points.length - 1);
  parts.push(svg('path', { class: 'chart-way', d: arcPath(l, l.radius, first - wide * 0.4, first + step * travelled) }));
  chart.replaceChildren(...parts);
  const graduation = (l.radius * (last - first + wide * 2)) / 180;
  chart.querySelector('.chart-grad')!.setAttribute('stroke-dasharray', `0.8 ${(graduation - 0.8).toFixed(2)}`);
  chart.querySelector('.chart-grad-major')!.setAttribute('stroke-dasharray', `0.8 ${(graduation * 10 - 0.8).toFixed(2)}`);
}

function medallion(realm: RealmEntry, sealed: boolean): string {
  let ticks = '';
  for (let i = 0; i < 36; i++) {
    const t = (i / 36) * Math.PI * 2;
    const r0 = i % 9 === 0 ? 33 : 34.5;
    ticks += `M${(Math.sin(t) * r0).toFixed(2)} ${(-Math.cos(t) * r0).toFixed(2)} L${(Math.sin(t) * 36.5).toFixed(2)} ${(-Math.cos(t) * 36.5).toFixed(2)} `;
  }
  const veil = sealed
    ? `<path class="m-horizon" d="M-38 6 H38"/><g class="m-hatch" clip-path="url(#below-${realm.id})">${Array.from({ length: 16 }, (_, i) => `<path d="M${-40 + i * 6} 40 L${-28 + i * 6} 6"/>`).join('')}</g>`
    : '';
  return `<svg viewBox="-40 -40 80 80" aria-hidden="true">
    <defs><clipPath id="below-${realm.id}"><rect x="-31" y="6" width="62" height="26"/></clipPath></defs>
    <circle class="m-ground" r="31"/><circle class="m-wash" r="31" fill="${realm.hues[1]}"/>
    <circle class="m-ring" r="31"/><path class="m-ticks" d="${ticks}"/>
    <g class="emblem" style="--hue:${realm.hues[0]}" transform="scale(0.82)">${EMBLEMS[realm.id]}</g>${veil}</svg>`;
}

/** What a sealed realm says of itself: the next one is close, the rest lie further along the arc. */
function sealedNote(index: number, current: number, crossed: boolean): string {
  if (index !== current + 1) return 'A sealed horizon, further along the Meridian.';
  return crossed ? 'The next horizon. It has not yet risen.' : 'The next horizon. It waits beyond the gate.';
}

/** All seven realms on one drawn Meridian chart. Only the first can be entered. */
export function createAtlas(actions: UiActions, read: () => UiState, travel: (realm: RealmEntry) => void): Panel {
  const { node, body, refit } = panelShell('atlas', 'Realm Atlas', () => actions.open('none'));
  const sheet = el('div', 'atlas-sheet');
  const chart = svg('svg', { class: 'atlas-chart', 'aria-hidden': 'true' });
  const stations = el('div', 'atlas-stations');
  stations.setAttribute('role', 'listbox');
  stations.setAttribute('aria-label', 'Realms');
  stations.setAttribute('aria-orientation', 'horizontal');
  const legend = el('div', 'atlas-legend');
  legend.setAttribute('aria-live', 'polite');
  const cartouche = el('header', 'atlas-cartouche');
  cartouche.append(el('h2', '', 'Realm Atlas'), el('p', '', 'The seven stations of the Meridian'));
  sheet.append(chart, cartouche, stations, legend);
  body.append(sheet);

  let buttons: HTMLButtonElement[] = [];
  let chosen = 0;

  /** How far the journey has come along the arc, in stations: the current realm, and its relays toward the next. */
  const travelled = () => {
    const { realms, realm, world } = read();
    const at = realms.findIndex((r) => r.id === realm.id);
    const awake = world.relays.filter((r) => r.phase === 'awake').length;
    return world.gate === 'crossed' ? at + 1 : at + (awake / Math.max(1, world.relays.length)) * 0.75;
  };

  const layout = () => {
    const width = body.clientWidth;
    const height = body.clientHeight;
    if (width === 0 || buttons.length === 0) return;
    let l = plan(width, height, buttons.length);
    sheet.classList.toggle('is-compact', l.compact);
    // A tall phone would leave the lower half bare, so the whole chart settles a little toward the middle.
    const spare = height - (l.legendTop + legend.offsetHeight + 24);
    if (width < height && spare > 0) l = plan(width, height, buttons.length, spare * 0.35);
    buttons.forEach((b, i) => {
      const p = l.points[i]!;
      b.style.cssText = `left:${p.x}px;top:${p.y}px;width:${l.size}px;height:${l.size}px;--hue:${read().realms[i]!.hues[0]}`;
    });
    legend.style.top = `${l.legendTop}px`;
    // A short screen scrolls the legend into view rather than cutting it off.
    const tall = Math.max(height, Math.ceil(l.legendTop + legend.offsetHeight + 24));
    sheet.style.height = `${tall}px`;
    drawChart(chart, l, width, tall, travelled());
    refit();
  };
  new ResizeObserver(layout).observe(body);

  const describe = (index: number) => {
    const state = read();
    const realm = state.realms[index]!;
    const current = state.realms.findIndex((r) => r.id === state.realm.id);
    chosen = index;
    buttons.forEach((b, i) => {
      b.tabIndex = i === index ? 0 : -1;
      b.setAttribute('aria-selected', String(i === index));
    });
    const parts: HTMLElement[] = [el('span', 'legend-numeral', realm.numeral), el('h2', 'legend-name', realm.name), el('p', 'legend-line', realm.line)];
    if (realm.world) {
      const here = realm.id === state.realm.id;
      const relays = here ? state.world.relays : realm.world.relays.map(() => ({ phase: 'dormant' as const }));
      const awake = relays.filter((r) => r.phase === 'awake').length;
      const row = el('div', 'legend-act');
      const count = el('p', 'legend-relays');
      const marks = el('span', 'legend-marks');
      marks.append(...relays.map((r) => el('i', r.phase === 'awake' ? 'is-lit' : '')));
      count.append(marks, document.createTextNode(awake === relays.length ? 'Every relay awake' : `${COUNT[awake]} of ${COUNT[relays.length]!.toLowerCase()} relays awake`));
      const label = state.phase === 'title' ? (state.resumed ? 'Continue Journey' : 'Begin Journey') : 'Return';
      row.append(count, button(label, 'act act-major', () => travel(realm)));
      parts.push(row);
    } else {
      parts.push(el('p', 'legend-sealed', sealedNote(index, current, state.world.gate === 'crossed')));
    }
    legend.replaceChildren(...parts);
    legend.style.setProperty('--hue', realm.hues[0]);
    layout();
  };

  const move = (to: number) => {
    const next = (to + buttons.length) % buttons.length;
    describe(next);
    buttons[next]!.focus();
  };

  stations.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) move(chosen + step);
    else if (e.key === 'Home') move(0);
    else if (e.key === 'End') move(buttons.length - 1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });

  return {
    node,
    open() {
      const state = read();
      buttons = state.realms.map((realm, i) => {
        const sealed = realm.world === null;
        const b = button('', `station ${sealed ? 'is-sealed' : 'is-open'}`, () => {
          if (chosen === i && !sealed) travel(realm);
          else describe(i);
        });
        b.setAttribute('role', 'option');
        b.setAttribute('aria-label', `${realm.numeral}. ${realm.name}${sealed ? ', sealed' : ''}`);
        b.innerHTML = `${medallion(realm, sealed)}<span class="station-numeral">${realm.numeral}</span>`;
        b.addEventListener('pointerenter', () => describe(i));
        b.addEventListener('focus', () => describe(i));
        return b;
      });
      stations.replaceChildren(...buttons);
      describe(Math.max(0, state.realms.findIndex((r) => r.id === state.realm.id)));
      body.scrollTop = 0;
    },
  };
}
