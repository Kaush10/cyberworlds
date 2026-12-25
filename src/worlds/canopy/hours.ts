import type { AirSettings, RGB } from '../../render/hours';

const deg = Math.PI / 180;

/**
 * World II's air, light and water. A long dusk over the crater, its sun already down behind the rim, and the only other
 * light the star the forest holds. Over the roof the air is thin and cold; under it, thick and green, and lit by nothing
 * but what comes down through the leaves and the gaps.
 */
export const CANOPY_AIR: AirSettings = {
  name: 'The Verdant Canopy',
  hour: 'shut',
  sun: { azimuth: -100 * deg, elevation: -4 * deg, color: [0, 0, 0], size: 0.01, disc: 0, hidden: true },
  ambient: [0.11, 0.12, 0.15],
  ground: [0.004, 0.005, 0.003],
  haze: { extinction: [1 / 9000, 1 / 9000, 1 / 9000], height: 700, albedo: [0.55, 0.6, 0.52], g: 0.2, glow: [0.002, 0.0026, 0.003] },
  sky: { file: 'sky/w3-dusk.jpg', sunU: 0.5, below: 2, gain: 0.32, grey: 0.18, tint: [0.9, 0.98, 0.95] },
  water: {
    // A black mere, still as glass but for what falls on it.
    absorb: [1.4, 1.1, 1.0],
    scatter: [0.0004, 0.0006, 0.0004],
    ripple: 0.013,
    wind: 0.6,
    gust: 140,
    film: 0.03,
    swell: { amplitude: 0, length: 30, heading: 0 },
    rain: 0,
  },
  bake: 0,
  grade: { exposure: 1.8, contrast: 0.2, saturation: 1.14, shadows: [0.96, 1.02, 0.98], highlights: [1.04, 1.0, 0.9], bloom: 0.098, vignette: 0.22, film: 1.2 },
};

/** The air one breathes in a part of the garden, as the eye passes from one to the next. */
export interface Room {
  /** Extinction near the mere, its scale height, and the light the haze gives of itself. */
  k: number;
  height: number;
  glow: RGB;
  /** Light from the sky over the eye. */
  ambient: RGB;
  /** What the mere shows where its mirror does not reach: that light, and how much of the sky it hides. */
  shelter: readonly [number, number, number, number];
  /** An even veil at every height, and its colour. */
  veil: number;
  veilGlow: RGB;
}

/** Over the roof: thin and cold. */
export const OVER: Room = { k: 1 / 9000, height: 700, glow: [0.002, 0.0026, 0.003], ambient: CANOPY_AIR.ambient, shelter: [0, 0, 0, 0], veil: 0, veilGlow: [0, 0, 0] };
/** Under it: green, still and clear enough to see from trunk to trunk, mist lying on the mere. */
export const UNDER: Room = { k: 1 / 700, height: 58, glow: [0.012, 0.036, 0.034], ambient: [0.10, 0.16, 0.11], shelter: [0.008, 0.030, 0.030, 0.88], veil: 1 / 3000, veilGlow: [0.030, 0.066, 0.058] };
