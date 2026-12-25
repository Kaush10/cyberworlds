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
    // A deep green mere, still as glass but for what falls on it, with a little light of its own.
    absorb: [1.4, 1.1, 1.0],
    scatter: [0.018, 0.095, 0.080],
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

/** Over the roof: thin and cold, the last of the dusk lying in it over the land. The mere is seen from here only down the open well. */
export const OVER: Room = { k: 1 / 5200, height: 620, glow: [0.060, 0.046, 0.062], ambient: CANOPY_AIR.ambient, shelter: [0.025, 0.15, 0.12, 0.85], veil: 0, veilGlow: [0, 0, 0] };
/** Under it: green, still and clear enough to see from trunk to trunk, mist lying on the mere. */
export const UNDER: Room = { k: 1 / 700, height: 58, glow: [0.018, 0.052, 0.046], ambient: [0.12, 0.20, 0.14], shelter: [0.014, 0.050, 0.046, 0.88], veil: 1 / 3000, veilGlow: [0.040, 0.088, 0.072] };
/** Under it when all three seeds are awake: each has let a little more of the evening through the leaves. */
export const STIRRED: Room = { k: 1 / 800, height: 66, glow: [0.056, 0.080, 0.040], ambient: [0.20, 0.25, 0.14], shelter: [0.044, 0.078, 0.048, 0.86], veil: 1 / 3200, veilGlow: [0.074, 0.112, 0.068] };
/** Under it at noon, the roof open: gold in all the air. */
export const NOON: Room = { k: 1 / 900, height: 70, glow: [0.23, 0.15, 0.036], ambient: [0.32, 0.32, 0.15], shelter: [0.12, 0.105, 0.035, 0.8], veil: 1 / 4200, veilGlow: [0.085, 0.14, 0.078] };
