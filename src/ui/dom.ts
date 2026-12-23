const SVG_NS = 'http://www.w3.org/2000/svg';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const key in attrs) node.setAttribute(key, String(attrs[key]));
  return node;
}

export function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const node = el('button', className, label);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

/** A class that is written only when it changes, so per-frame callers never touch the DOM for nothing. */
export class Flag {
  private on: boolean | null = null;
  constructor(
    private readonly node: Element,
    private readonly name = 'is-shown',
  ) {}

  set(on: boolean): boolean {
    if (on === this.on) return false;
    this.on = on;
    this.node.classList.toggle(this.name, on);
    return true;
  }

  get value(): boolean {
    return this.on === true;
  }
}

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Plays a class-driven CSS animation from the start, even if it is already running. */
export function replay(node: Element, name: string): void {
  node.classList.remove(name);
  void (node as HTMLElement).offsetWidth;
  node.classList.add(name);
}

/** Small deterministic noise for drawn marks, so a page looks the same every time it opens. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
