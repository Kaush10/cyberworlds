import { svg } from './dom';

/** Glyphs on a 40-unit cap height, drawn as single strokes in the order a hand would cut them. */
const BOWL = 'M0 40 V0 H13 A9.5 9.5 0 0 1 13 19 H0';
const GLYPHS: Record<string, { width: number; strokes: readonly string[] }> = {
  C: { width: 36, strokes: ['M35.3 7.1 A20 20 0 1 0 35.3 32.9'] },
  Y: { width: 28, strokes: ['M0 0 L14 19 L28 0', 'M14 19 V40'] },
  B: { width: 25.5, strokes: [BOWL, 'M13 19 H15 A10.5 10.5 0 0 1 15 40 H0'] },
  E: { width: 23, strokes: ['M23 0 H0 V40 H23', 'M0 19 H18'] },
  R: { width: 25, strokes: [BOWL, 'M11 19 L25 40'] },
  W: { width: 42, strokes: ['M0 0 L10.5 40 L21 6 L31.5 40 L42 0'] },
  L: { width: 21, strokes: ['M0 0 V40 H21'] },
  D: { width: 31, strokes: ['M0 0 V40 H11 A20 20 0 0 0 11 0 Z'] },
  S: {
    width: 25,
    strokes: ['M23.5 5 C21 1.6 17 0 12.5 0 C6 0 1.5 4 1.5 10 C1.5 16.5 7 18.4 12.5 19.8 C18.5 21.3 24.5 24 24.5 30.5 C24.5 36.5 19.5 40 12.5 40 C7.5 40 3 38 0 34.5'],
  },
};

/** The O is the Meridian ring: an outer ring, an inner ring broken at the zenith, and the meridian axis through both. */
const RING = {
  width: 42,
  outer: 'M21 -0.5 A20.5 20.5 0 1 1 20.99 -0.5',
  inner: 'M23.6 5.2 A15 15 0 1 1 18.4 5.2',
  axis: 'M21 -8 V48',
};

const WORD = 'CYBERWORLDS';
const GAP = 10;

export interface Wordmark {
  node: SVGSVGElement;
  /** Every stroke in drawing order. Each has a path length of 1. */
  strokes: readonly SVGPathElement[];
}

export function drawWordmark(className: string): Wordmark {
  const strokes: SVGPathElement[] = [];
  const glyphs = svg('g');
  let x = 0;
  for (const letter of WORD) {
    const g = svg('g', { transform: `translate(${x} 0)` });
    if (letter === 'O') {
      for (const [d, cls] of [
        [RING.outer, 'wm-ring'],
        [RING.axis, 'wm-axis'],
        [RING.inner, 'wm-inner'],
      ] as const) {
        const path = svg('path', { d, class: cls, pathLength: 1 });
        g.append(path);
        strokes.push(path);
      }
      x += RING.width;
    } else {
      const glyph = GLYPHS[letter]!;
      for (const d of glyph.strokes) {
        const path = svg('path', { d, pathLength: 1 });
        g.append(path);
        strokes.push(path);
      }
      x += glyph.width;
    }
    glyphs.append(g);
    x += GAP;
  }
  strokes.forEach((path, i) => path.style.setProperty('--i', String(i)));
  const width = x - GAP;
  const node = svg('svg', { viewBox: `-3 -11 ${width + 6} 62`, class: `wordmark ${className}`, role: 'img', 'aria-label': 'Cyberworlds' });
  node.append(glyphs);
  return { node, strokes };
}

/** Draws the strokes in sequence as `ratio` goes from 0 to 1. */
export function inkWordmark(mark: Wordmark, ratio: number): void {
  const n = mark.strokes.length;
  mark.strokes.forEach((path, i) => {
    const local = Math.min(1, Math.max(0, ratio * n - i));
    path.style.strokeDashoffset = String(1 - local);
  });
}
