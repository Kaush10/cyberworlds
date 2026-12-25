import type { AirSettings, Fall, RGB } from '../../render/hours';

const deg = Math.PI / 180;

/** Rain in streaks round the eye, only as bright as what stands behind it: near drops, and a finer curtain further off. */
const RAIN: readonly Fall[] = [
  { kind: 'rain', density: 0.045, speed: 12, wind: [3.4, -0.8], streak: 0.022, size: 0.006, box: [16, 11, 16], behind: 0.7 },
  { kind: 'rain', density: 0.034, speed: 15, wind: [2, -0.4], streak: 0.035, size: 0.0042, box: [44, 34, 44], behind: 1 },
  { kind: 'rain', density: 0.01, speed: 17, wind: [2.2, -0.5], streak: 0.06, size: 0.008, box: [110, 60, 110], behind: 1 },
];

/** Column of the stored skies that stands at the sun's azimuth: the design turns the photograph 215 degrees. */
const turned = (azimuth: number) => (((0.5 - 215 / 360 + azimuth / 360) % 1) + 1) % 1;

/** Degrees round to where the dawn of the ending breaks: out over the sea, past the lamp. */
export const DAWN = -66;

/**
 * World IV's air, light and water. Night under storm cloud: no sun, a cold moon through a rift, and everything warm comes
 * from the city. The air is a wedge of pale fog between black walls: amber and low where the city glows into it, blue-grey
 * above. Its numbers are the ones the design rendered with.
 */
export const ARCHIVE_AIR: AirSettings = {
  name: 'The Rust-Tide Archive',
  hour: 'storm',
  sun: { azimuth: -140 * deg, elevation: 38 * deg, color: [0.05, 0.07, 0.11], size: 0.1, disc: 0, hidden: true },
  ambient: [0.2, 0.27, 0.4],
  ground: [0.14, 0.09, 0.06],
  haze: { extinction: [1 / 2600, 1 / 2600, 1 / 2600], height: 150, albedo: [0, 0, 0], g: 0, glow: [0.075, 0.032, 0.013], cast: { way: [0, 0.05, 1], toward: [1.5, 1.1, 0.86], away: [0.72, 0.95, 1.2], close: 3 } },
  veil: { extinction: [1 / 6500, 1 / 6500, 1 / 6500], glow: [0.024, 0.042, 0.066], rim: 0.16 },
  sky: { file: 'sky/w4-storm.jpg', sunU: turned(-140), below: 2, gain: 0.215 },
  water: {
    absorb: [0.9, 0.7, 0.75],
    scatter: [0.0015, 0.0022, 0.0022],
    ripple: 0.012,
    wind: 0.8,
    gust: 90,
    // It lies under a rusting city, and the oil on it holds the lamps even for an eye high above.
    film: 0.26,
    swell: { amplitude: 0.035, length: 30, heading: 1.4 },
    rain: 0.2,
  },
  bake: 0.68,
  weather: { falls: RAIN, plumes: [] },
  hours: {
    // The rain thins, the cloud breaks, the city has its power back, and the first dawn in nine hundred years comes up out of the red sea.
    after: {
      sun: { azimuth: DAWN * deg, elevation: 5 * deg, color: [1.9, 0.86, 0.36], size: 0.01, disc: 0, hidden: true },
      sky: { file: 'sky/w3-sunset.jpg', sunU: 0.5 - (140 + DAWN) / 360, below: 2, gain: 0.8 },
      ambient: [0.36, 0.33, 0.44],
      haze: { extinction: [1 / 3000, 1 / 3000, 1 / 3000], glow: [0.20, 0.105, 0.052], cast: { way: [Math.cos(DAWN * deg), 0.06, Math.sin(DAWN * deg)], toward: [2.6, 1.7, 1.15], away: [0.85, 0.95, 1.2], close: 4 } },
      veil: { extinction: [1 / 13000, 1 / 13000, 1 / 13000], glow: [0.15, 0.098, 0.092], rim: 0.16 },
      weather: { falls: RAIN.map((f) => ({ ...f, density: f.density * 0.3 })), plumes: [] },
    },
  },
  grade: { exposure: 1.34, contrast: 0.13, saturation: 1.04, shadows: [0.84, 0.98, 1.1], highlights: [1.09, 1, 0.9], bloom: 0.06, vignette: 0.12, film: 1.23 },
};

/** The air of a place: it thickens and turns as one goes in, and the walls round the water hide the sky from it. */
export interface Place {
  /** A box in metres, and how far outside it the change begins. */
  box: { min: RGB; max: RGB; soft: number };
  low?: RGB;
  high?: RGB;
  k0: number;
  k1: number;
  height: number;
  /** What the water shows where the mirror does not reach, and how much of the sky that hides. */
  shelter: readonly [number, number, number, number];
}

export const PLACES: readonly Place[] = [
  // The Cut: teal fog between two black walls.
  { box: { min: [-60, -10, 2440], max: [70, 330, 3420], soft: 90 }, low: [0.075, 0.11, 0.115], high: [0.15, 0.29, 0.32], k0: 1 / 1700, k1: 1 / 2300, height: 260, shelter: [0.028, 0.022, 0.015, 0.95] },
  // The canal at the wall's foot.
  { box: { min: [900, -10, 372], max: [2300, 70, 472], soft: 60 }, low: [0.09, 0.066, 0.05], high: [0.06, 0.1, 0.12], k0: 1 / 1100, k1: 1 / 4000, height: 260, shelter: [0.2, 0.17, 0.16, 0.9] },
  // Out over the red sea.
  { box: { min: [-9000, 440, -9000], max: [9000, 3000, -520], soft: 420 }, high: [0.044, 0.048, 0.06], k0: 1 / 2300, k1: 1 / 7000, height: 150, shelter: [0, 0, 0, 0] },
];
