import { rng, v3, type Vec3 } from '../../sim/world/space';
import type { Solid } from '../../sim/world/types';

/** The tide works. Local x runs along each causeway, z across it. Leave the
 * diagonal from the open sea to the tear and the lighter routes navigable. */
export const WORKS = [
  // Mouth of the channel. The two banks broke at different heights.
  { x: 1730, z: 1640, yaw: -2.93, span: 167, piers: [190, 190, 190, 64, 35, 190, 190] },
  { x: 2420, z: 878, yaw: 0.62, span: 194, piers: [222, 222, 222, 222, 92, 46, 222, 222, 222] },
  { x: 1370, z: 887, yaw: -2.64, span: 118, piers: [94, 94, 27] },
  { x: 1800, z: 460, yaw: 1.67, span: 132, piers: [130, 130, 60, 22, 130, 130] },
  // Leeward wall, interrupted by the deeper passage into the lagoon.
  { x: 1610, z: -790, yaw: 1.32, span: 135, piers: [112, 112, 112, 38, 112, 112] },
  { x: 1055, z: -1100, yaw: 3.03, span: 106, piers: [65, 65, 21, 10, 65, 65] },
  { x: 16, z: -483, yaw: 2.1, span: 96, piers: [68, 68, 68, 19, 37, 68] },
  { x: -520, z: 440, yaw: -2.94, span: 172, piers: [139, 139, 42, 139, 139, 139] },
  { x: -1810, z: 75, yaw: 1.89, span: 211, piers: [265, 265, 265, 136, 36, 265, 265] },
  { x: 3240, z: 2280, yaw: -2.75, span: 208, piers: [216, 216, 216, 61, 216, 216, 216, 216] },
];

const DIALS = [
  { x: 1455, z: 1250, yaw: 0.73, radius: 137 },
  { x: 2240, z: 98, yaw: -0.3, radius: 82 },
  { x: 100, z: -810, yaw: 0.4, radius: 52 },
  { x: -740, z: -1250, yaw: 0.1, radius: 213 },
  { x: 2600, z: 2135, yaw: 1.05, radius: 112 },
];

export const along = ({ x, z, yaw }: { x: number; z: number; yaw: number }, u: number, y: number, v = 0) =>
  v3(x + u * Math.cos(yaw) + v * Math.sin(yaw), y, z - u * Math.sin(yaw) + v * Math.cos(yaw));

export type Finish = 'limestone' | 'basalt' | 'bronze' | 'light';
interface Block extends Solid {
  is: Finish;
  rot: Vec3;
}

/** The large stones also carry a walking surface. Fillets, lanterns and inlay
 * are flush enough to leave off the contact mesh. */
function masonry() {
  const blocks: Block[] = [];
  const solids: Solid[] = [];
  const random = rng(585);
  function lay(at: Vec3, size: Vec3, yaw: number, is: Finish, roll = 0, solid = true) {
    const block = { at, size, rot: v3(0, yaw, roll), is };
    blocks.push(block);
    if (solid) solids.push(block);
  }
  for (const bank of WORKS) {
    const { yaw, span: s, piers } = bank;
    const high = piers[0]!;
    for (const [i, h] of piers.entries()) {
      const u = i * s;
      const at = (y: number, v = 0, x = 0) => along(bank, u + x, y, v);
      // The exposed end has lost whole courses. Split the landing into two unequal flights.
      const windward = Math.sin(yaw) < 0 ? -1 : 1;
      const worn = h < high || i % 3 === 1;
      lay(at(-2), v3(s * 0.51, 5, s * 0.69), yaw, 'basalt');
      for (const side of [-1, 1]) {
        const steps = (side === windward && worn) ? 2 : 4;
        for (let k = 0; k < steps; k++) {
          const depth = s * (0.39 - k * 0.055);
          const bite = (1 - k / 4) * (0.2 + random() * 0.8);
          lay(at(0.9 + 1.42 * k, side * depth * 0.49, s * (bite - 0.5) * 0.092),
            v3(s * (0.51 - k * 0.05 - bite * 0.075), 1.86, depth), yaw, k === 0 ? 'basalt' : 'limestone');
        }
        if (steps === 2) lay(at(1, side * s * 0.31, s * 0.14), v3(s * 0.23, 4.2, s * 0.21), yaw + 0.23, 'basalt', -0.14);
      }
      lay(at(h / 2 + 2), v3(s * 0.21, h - 4, s * 0.27), yaw, 'limestone');
      for (const sign of [-1, 1]) {
        lay(at(h * 0.38, sign * s * 0.15), v3(s * 0.14, h * 0.74, s * 0.06), yaw, 'basalt');
        lay(at(h * 0.5, sign * s * 0.182), v3(1.25, h * 0.42, 0.6), yaw, 'light', 0, false);
        for (const edge of [-1, 1]) {
          lay(at(h * 0.53, sign * s * 0.139, edge * s * 0.088), v3(s * 0.017, h * 0.94, 1.6), yaw, 'bronze', 0, false);
        }
      }
      // Projecting courses and a pair of bronze collars catch the low light.
      for (const y of [h * 0.17, h * 0.74, h * 0.95]) {
        lay(at(y), v3(0.227 * s, 0.026 * s, 0.286 * s), yaw, 'basalt', 0, false);
        lay(at(y + s * 0.015), v3(0.231 * s, 0.006 * s, 0.29 * s), yaw, 'bronze', 0, false);
      }
      if (h === high) {
        lay(at(h), v3(s * 0.24, 4, s * 0.32), yaw, 'basalt');
        if (i % 3 !== 1) lay(at(h + 2.5, 0, -s * 0.02), v3(s * 0.19, 1.1, s * 0.31), yaw, 'bronze', 0, false);
      }
      if (h < high) {
        for (let k = 0; k < 6; k++) lay(at(h + 3, (random() - 0.5) * s * 0.25, (random() - 0.5) * s * 0.2), v3(4, 4 + random() * 14, 5), yaw, 'basalt', random() * 0.6, false);
      } else if (i === 0 || i === piers.length - 1) {
        // A split lantern. The suspended ring hangs between the two horns.
        for (const sign of [-1, 1]) {
          lay(at(h + s * 0.19, 0, sign * s * 0.104), v3(s * 0.036, s * 0.37, s * 0.092), yaw, 'bronze');
          lay(at(h + s * 0.31, 0, sign * s * 0.104), v3(s * 0.017, s * 0.16, s * 0.096), yaw, 'light', 0, false);
        }
      }
      if (piers[i + 1] !== high || h !== high) continue;
      // Voussoirs and the smaller gallery they support.
      const r = s * 0.405;
      for (let k = 0; k < 15; k++) {
        const a = (k + 0.5) * Math.PI / 15;
        const p = at(h - 0.56 * s + r * Math.sin(a), 0, s / 2 + r * Math.cos(a));
        lay(p, v3(0.096 * s, 0.108 * s, s * 0.186), yaw, k === 7 ? 'bronze' : 'limestone', a - Math.PI / 2);
      }
      for (let k = 2; k < 9; k++) {
        const length = s * (0.52 - Math.sqrt(0.45 ** 2 - (k / 10 - 0.5) ** 2));
        lay(at(h - 0.031 * s - length / 2, 0, k * s / 10), v3(s * 0.03, length, s * 0.135), yaw, 'basalt');
      }
      lay(at(h - s * 0.022, 0, s / 2), v3(0.8 * s, s * 0.064, s * 0.22), yaw, 'limestone');
      for (const sign of [-1, 1]) lay(at(h + s * 0.019, sign * s * 0.093, s / 2), v3(0.75 * s, s * 0.021, 1.5), yaw, 'bronze', 0, false);
    }
  }
  // Terraced harbour districts, clustered around the deep-water ends.
  // Each pool is open to the sea through a gap in the lower sea wall.
  for (const [x, z, yaw, scale] of [
    [1400, 1915, 0.31, 1.25], [2730, 650, -0.63, 1.7], [2290, -820, 0.31, 2.2],
    [1870, -265, 1.47, 0.58], [650, -1270, 0.28, 0.88], [-195, -500, 0.88, 0.61],
    [-1730, 474, 2.7, 1.65], [-925, 1390, 2.01, 2.4], [2350, 2480, 0.37, 2],
  ] as const) {
    const quay = { x, z, yaw };
    const wind = Math.cos(yaw) < 0 ? -1 : 1;
    const tower = wind * (scale > 1.5 ? 3 : scale < 0.8 ? 0 : 2);
    const cut = 18 + 24 * random();
    const terrace = (u: number, v: number, w: number, d: number, h: number, surface: Finish) => {
      const at = (y: number) => along(quay, u * scale, y * scale, v * scale);
      const size = (a: number, b: number, c: number) => v3(a * scale, b * scale, c * scale);
      lay(at(h / 2 - 2), size(w, h + 4, d), yaw, surface);
      if (h > 12 && surface === 'basalt') lay(at(h - 1), size(w + 1.8, 1.7, d + 1.8), yaw, 'bronze', 0, false);
    };
    terrace(0, -45, 230, 95, 12, 'basalt');
    terrace(wind * 90, 42, 50, 84, 5, 'limestone');
    for (let j = 0; j < 5; j++) {
      const d = 18 + random() * 7;
      terrace(-wind * (84 + 2 * j), 9 + j * (17 - cut * 0.12), 58 - 6 * j, d, 8 - j * 1.7, j % 2 ? 'basalt' : 'limestone');
    }
    terrace(15, 71, 116, 12, 2, 'basalt');
    terrace(0, 38, 170, 84, -0.9, 'limestone');
    for (let step = 0; step < 9; step++) {
      terrace(wind * (cut - step * 1.4), 3 + step * 1.8, 36 + step * 3, 2, 11 - 1.25 * step, 'limestone');
    }
    for (let i = -4; i <= 4; i++) {
      const u = i * 23;
      const high = i === tower ? 124 + cut : 12 + (67 + 21 * Math.sin(yaw + i)) * random() ** 2;
      const h = 14 + high;
      terrace(u, -56, 21, 38, h, i % 3 === 0 ? 'basalt' : 'limestone');
      terrace(u, -20, 22, 30, h * 0.55, 'basalt');
      const spire = (y: number, v: number, w: number, height: number, d: number, metal: Finish) =>
        lay(along(quay, u * scale, y * scale, v * scale), v3(w * scale, height * scale, d * scale), yaw, metal, 0, false);
      // Narrow colonnades below an overhanging roof. Beyond the pool the
      // paired buttresses rise up past lit clerestories to a stepped crown.
      for (const side of [-1, 1]) {
        const x = u + side * 8;
        lay(along(quay, x * scale, h * 0.7 * scale, -36 * scale), v3(2.6 * scale, h * 0.59 * scale, 5 * scale), yaw, 'limestone', 0, false);
        lay(along(quay, x * scale, h * 0.27 * scale, -4.5 * scale), v3(1.3 * scale, h * 0.54 * scale, 3 * scale), yaw, 'bronze', 0, false);
      }
      const bays = i === tower ? 5 : 2 + Math.floor(random() * 3);
      const lift = Math.min(17, 0.28 * h);
      for (let j = 0; j < bays; j++) {
        const col = u - 9 + 18 * j / (bays - 1);
        const intact = i === tower || j < bays - 1 || i % 3;
        const length = intact ? lift : lift * 0.37;
        lay(along(quay, col * scale, (h * 0.55 + length / 2) * scale, -8 * scale),
          v3(1.65 * scale, length * scale, 2.8 * scale), yaw, 'limestone');
      }
      spire(h * 0.55 + lift, -18, i % 3 ? 22 : 17, 2.2, 30, 'limestone');
      spire(h * 0.55 + lift * 0.82, -26, 14, 1.2, 2, 'light');
      for (let j = 0; j < (i === tower ? 5 : bays - 2); j++) {
        spire(h + 2 + j * 4, -56 - wind * j, 19 - j * 3, 4, 33 - j * 4, j % 2 ? 'bronze' : 'basalt');
      }
      spire(h * 0.77, -36.8, 1.4, h * 0.31, 0.7, 'light');
      spire(h * 0.96, -36, 16, h * 0.035, 4, 'bronze');
      spire(h * 0.45, -4.8, 13, 1.2, 0.8, 'light');
      if (i % 2) spire(h * 1.14, -56, 2, h * 0.28, 3, 'bronze');
    }
  }

  for (const dial of DIALS) {
    const { radius: r, yaw } = dial;
    for (let k = 0; k < 32; k++) {
      const a = (k + 0.5) * Math.PI / 32;
      const p = along(dial, Math.cos(a) * r, r * (Math.sin(a) - 0.19));
      lay(p, v3(r * 0.102, r * 0.092, r * 0.13), yaw, k % 4 ? 'basalt' : 'bronze', a - Math.PI / 2);
      for (const side of [-1, 1]) {
        lay(along(dial, Math.cos(a) * r, p.y, side * r * 0.066), v3(r * 0.094, r * 0.011, 0.45), yaw, 'light', a - Math.PI / 2, false);
      }
    }
  }
  return { blocks, solids };
}

export const STRAND = masonry();
