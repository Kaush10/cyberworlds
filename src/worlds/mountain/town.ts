import { FLOOR, gapAt, type Rock } from './rock';

/**
 * Where the people of the slit live and work, laid out once from the rock so the rules and the picture agree: their
 * quarters, built where the gap gives a man room to stand and thickest about the drums; the rings of hands at every
 * drum; and the watch they keep along the rim.
 */

/** Lamps: x, z (south), metres over the floor (or under the roof), and what: 0 a house, 1 hung from the roof, 2 at the rim. */
export interface Town {
  lamps: Float32Array;
  /** Hands at the bars: drum, angle round it. */
  hands: Float32Array;
}

export const LAMP = { house: 0, hung: 1, rim: 2 } as const;
/** Hands to a drum, and how far out they walk. */
export const HANDS = 28;
export const WALK = 40;

/** The same numbers every time. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Whether a point (x east, y north) is on the slit's floor, under the roof. */
export function onFloor(rock: Rock, x: number, y: number): boolean {
  const [x0, y0, dx, nx, ny] = rock.info.grid;
  const i = Math.round((x - x0) / dx), j = Math.round((y - y0) / dx);
  if (i < 0 || j < 0 || i >= nx || j >= ny) return false;
  return Number.isNaN(rock.stump[j * nx + i]!) && !Number.isNaN(rock.top[j * nx + i]!);
}

export function layTown(rock: Rock): Town {
  const rnd = seeded(41);
  const { jacks, light } = rock.info;
  const lamps: number[] = [];
  const nearJack = (x: number, y: number) => Math.min(...jacks.map(([a, b]) => Math.hypot(x - a, y - b)));
  // Quarters: a few hundred, each a knot of houses round a lane.
  for (let tries = 0, made = 0; made < 520 && tries < 40000; tries++) {
    const x = light[0] + rnd() * light[2], y = light[1] + rnd() * light[3];
    const g = gapAt(x, 0);
    if (g < 9 || !onFloor(rock, x, y)) continue;
    const want = Math.min(1, (g - 9) / 40) * (0.25 + 0.75 * Math.exp(-nearJack(x, y) / 160));
    if (rnd() > want) continue;
    made++;
    const n = 5 + Math.floor(rnd() * rnd() * 30);
    for (let k = 0; k < n; k++) {
      const a = rnd() * Math.PI * 2, r = 4 + rnd() * 34;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (!onFloor(rock, px, py)) continue;
      const hung = rnd() < 0.22 && g > 24;
      const h = hung ? 4 + rnd() * Math.min(g * 0.3, 26) : 1 + rnd() * rnd() * Math.min(g * 0.4, 18);
      lamps.push(px, -py, h, hung ? LAMP.hung : LAMP.house);
    }
  }
  // The watch along the rim, where the water comes over and the salt lies below.
  const [x0, y0, dx, nx, ny] = rock.info.grid;
  for (let j = 3; j < ny - 3; j += 2)
    for (let i = 3; i < nx - 3; i += 2) {
      const x = x0 + i * dx, y = y0 + j * dx;
      if (!onFloor(rock, x, y) || gapAt(x, 0) < 5) continue;
      const edge = !onFloor(rock, x + 3 * dx, y) || !onFloor(rock, x - 3 * dx, y) || !onFloor(rock, x, y + 3 * dx) || !onFloor(rock, x, y - 3 * dx);
      if (edge && rnd() < 0.2) lamps.push(x, -y, 1.5 + rnd() * 2, LAMP.rim);
    }
  const hands: number[] = [];
  jacks.forEach((_, d) => {
    for (let k = 0; k < HANDS; k++) hands.push(d, (k / HANDS) * Math.PI * 2);
  });
  return { lamps: new Float32Array(lamps), hands: new Float32Array(hands) };
}

/** Height of a lamp in the world, with the mountain where it is. */
export function lampY(x: number, h: number, kind: number, drop: number): number {
  return kind === LAMP.hung ? FLOOR + gapAt(x, drop) - h : FLOOR + h;
}
