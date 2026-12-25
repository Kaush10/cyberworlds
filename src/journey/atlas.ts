import type { WorldSave } from '../sim/world/save';
import './atlas.css';
import { button, el, seeded, svg } from './dom';
import { EMBLEMS } from './emblems';
import type { WorldOf } from './worlds';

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
  const compact = !portrait && height < 690;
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

function medallion(world: WorldOf, sealed: boolean): string {
  let ticks = '';
  for (let i = 0; i < 36; i++) {
    const t = (i / 36) * Math.PI * 2;
    const r0 = i % 9 === 0 ? 33 : 34.5;
    ticks += `M${(Math.sin(t) * r0).toFixed(2)} ${(-Math.cos(t) * r0).toFixed(2)} L${(Math.sin(t) * 36.5).toFixed(2)} ${(-Math.cos(t) * 36.5).toFixed(2)} `;
  }
  const veil = sealed
    ? `<path class="m-horizon" d="M-38 6 H38"/><g class="m-hatch" clip-path="url(#below-${world.id})">${Array.from({ length: 16 }, (_, i) => `<path d="M${-40 + i * 6} 40 L${-28 + i * 6} 6"/>`).join('')}</g>`
    : '';
  return `<svg viewBox="-40 -40 80 80" aria-hidden="true">
    <defs><clipPath id="below-${world.id}"><rect x="-31" y="6" width="62" height="26"/></clipPath></defs>
    <circle class="m-ground" r="31"/><circle class="m-wash" r="31" fill="${world.hues[1]}"/>
    <circle class="m-ring" r="31"/><path class="m-ticks" d="${ticks}"/>
    <g class="emblem" style="--hue:${world.hues[0]}" transform="scale(0.82)">${EMBLEMS[world.id]}</g>${veil}</svg>`;
}

/** How the journey stands to each world: closed yet, open to it, begun, or told to its end. */
export type Standing = 'sealed' | 'open' | 'begun' | 'told';

export interface Charted {
  worlds: readonly WorldOf[];
  standing: readonly Standing[];
  saves: readonly (WorldSave | undefined)[];
  /** The one that lies under the chart, or none: the Voyager is between two. */
  here: number | undefined;
}

const SEALED = 'It opens when the world before it has had its answer.';
const ACTS: Record<Exclude<Standing, 'sealed'>, string> = { open: 'Cross over', begun: 'Go on', told: 'Go back' };

/** The chart of the seven worlds, over whatever lies under it: any world the journey has come to can be crossed to from here. */
export class Atlas {
  readonly node = el('section', 'atlas');
  private readonly sheet = el('div', 'atlas-sheet');
  /** A picture of each world, behind the chart while that world is chosen. */
  private readonly views = el('div', 'atlas-views');
  private readonly chart = svg('svg', { class: 'atlas-chart', 'aria-hidden': 'true' });
  private readonly stations = el('div', 'atlas-stations');
  private readonly legend = el('div', 'atlas-legend');
  private readonly foot = el('div', 'atlas-foot');
  private buttons: HTMLButtonElement[] = [];
  private chosen = 0;
  private charted!: Charted;

  /** `go` crosses to a world, from its beginning when `afresh`; `shut` goes back to what lies under. */
  constructor(private readonly go: (world: number, afresh: boolean) => void, private readonly shut: () => void, ...foot: HTMLElement[]) {
    const { node, stations, legend, sheet, chart } = this;
    node.hidden = true;
    node.tabIndex = -1;
    node.setAttribute('role', 'dialog');
    node.setAttribute('aria-label', 'Atlas');
    stations.setAttribute('role', 'listbox');
    stations.setAttribute('aria-label', 'Worlds');
    stations.setAttribute('aria-orientation', 'horizontal');
    legend.setAttribute('aria-live', 'polite');
    const title = el('header', 'atlas-title');
    title.append(el('h2', '', 'Realm Atlas'), el('p', '', 'The seven worlds of the way'));
    this.foot.append(...foot);
    sheet.append(chart, title, stations, legend);
    node.append(this.views, sheet, this.foot);
    new ResizeObserver(() => this.layout()).observe(node);
    stations.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (step) this.move(this.chosen + step);
      else if (e.key === 'Home') this.move(0);
      else if (e.key === 'End') this.move(this.buttons.length - 1);
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
  }

  get open(): boolean {
    return !this.node.hidden;
  }

  show(charted: Charted): void {
    this.charted = charted;
    this.buttons = charted.worlds.map((world, i) => {
      const sealed = charted.standing[i] === 'sealed';
      const b = button('', `station ${sealed ? 'is-sealed' : 'is-open'}`, () => (this.chosen === i ? this.enter(false) : this.describe(i)));
      b.setAttribute('role', 'option');
      b.setAttribute('aria-label', `${world.numeral}. ${world.name}${sealed ? ', not yet open' : ''}`);
      b.style.setProperty('--hue', world.hues[0]);
      b.innerHTML = `${medallion(world, sealed)}<span class="station-numeral">${world.numeral}</span>`;
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.describe(i); });
      b.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch' && this.chosen !== i) e.preventDefault();
      });
      b.addEventListener('focus', () => this.describe(i));
      return b;
    });
    this.stations.replaceChildren(...this.buttons);
    this.views.replaceChildren(...charted.worlds.map(() => el('div', 'atlas-view')));
    this.node.hidden = false;
    this.move(charted.here ?? charted.standing.findLastIndex((s) => s !== 'sealed'));
  }

  hide(): void {
    this.node.hidden = true;
  }

  /** Left and right along the arc, for a pad. */
  move(to: number): void {
    const next = (to + this.buttons.length) % this.buttons.length;
    this.describe(next);
    this.buttons[next]!.focus();
  }

  step(by: number): void {
    this.move(this.chosen + by);
  }

  memories(): void {
    const drawer = this.legend.querySelector('details');
    if (drawer) drawer.open = !drawer.open;
  }

  enter(afresh: boolean): void {
    const { charted, chosen } = this;
    if (charted.standing[chosen] === 'sealed') return;
    if (chosen === charted.here && !afresh) this.shut();
    else this.go(chosen, afresh);
  }

  /** How far the journey has come along the arc, in stations. */
  private get come(): number {
    const { standing } = this.charted;
    const last = standing.findLastIndex((s) => s === 'begun' || s === 'told');
    return last < 0 ? 0 : Math.min(standing.length - 1, last + (standing[last] === 'told' ? 0.75 : 0));
  }

  private layout(): void {
    const { node, sheet, legend, chart, buttons } = this;
    const [width, height] = [node.clientWidth, node.clientHeight];
    if (!width || !buttons.length) return;
    let l = plan(width, height, buttons.length);
    sheet.classList.toggle('is-compact', l.compact);
    // A tall phone would leave the lower half bare, so the whole chart settles a little toward the middle.
    const spare = height - (l.legendTop + legend.offsetHeight + 24);
    if (width < height && spare > 0) l = plan(width, height, buttons.length, spare * 0.35);
    buttons.forEach((b, i) => {
      const p = l.points[i]!;
      Object.assign(b.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${l.size}px`, height: `${l.size}px` });
    });
    legend.style.top = `${l.legendTop}px`;
    // A short screen scrolls the legend into view rather than cutting it off.
    const tall = Math.max(height, Math.ceil(l.legendTop + legend.offsetHeight + 24));
    sheet.style.height = `${tall}px`;
    drawChart(chart, l, width, tall, this.come);
  }

  private describe(index: number): void {
    const { charted, buttons, legend } = this;
    const world = charted.worlds[index]!;
    const standing = charted.standing[index]!;
    this.chosen = index;
    buttons.forEach((b, i) => {
      b.tabIndex = i === index ? 0 : -1;
      b.setAttribute('aria-selected', String(i === index));
    });
    // A sealed world keeps its veil: nothing of it is shown before it is reached.
    [...this.views.children].forEach((v, i) => {
      const seen = i === index && standing !== 'sealed';
      if (seen) (v as HTMLElement).style.backgroundImage = `url(${import.meta.env.BASE_URL}atlas/${world.id}.webp)`;
      v.classList.toggle('is-shown', seen);
    });
    const row = el('div', 'legend-act');
    if (standing === 'sealed') row.append(el('p', 'legend-sealed', SEALED));
    else {
      row.append(button(index === charted.here ? 'Return' : ACTS[standing], 'act', () => this.enter(false)));
      if (standing !== 'open') row.append(button('From its beginning', 'act act-minor', () => this.enter(true)));
    }
    legend.replaceChildren(el('span', 'legend-numeral', world.numeral), el('h2', 'legend-name', world.name), el('p', 'legend-line', world.line), row);
    if (standing === 'told') legend.append(el('p', 'memory', world.memory));
    if (standing !== 'sealed') {
      const save = charted.saves[index];
      const drawer = el('details', 'memories');
      const { trail } = world;
      const summary = el('summary', '', 'Memories · ' + (save?.inscription ? '1 / 1' : '0 / 1'));
      drawer.append(summary, el('h3', '', save?.inscription ? trail.name : 'Hidden monolith'),
        el('p', '', save?.inscription ? trail.inscription : trail.hint + ' Pulse beside the seal.'));
      drawer.addEventListener('toggle', () => {
        this.layout();
        if (drawer.open) drawer.scrollIntoView({ block: 'nearest' });
      });
      const finds = el('div', 'legend-finds');
      finds.append(drawer, el('p', 'run-status', 'Ring run · ' + (save?.ringRun ? 'Complete' : 'Four rings in order')));
      legend.append(finds);
    }
    legend.style.setProperty('--hue', world.hues[0]);
    this.layout();
  }
}
