import type { AirSettings, RGB } from '../../render/hours';

const deg = Math.PI / 180;

/** What the pipeline's sheet has no word for: how the forge's own light stands at an hour. */
export interface ForgeLight {
  /** Radiance of the disc in the seam times its open face, and of the thin ring, m2 of white. 0 when the ball is open. */
  seam: number;
  ring: number;
  /** The glow the smoke throws back outside the ball's shadow. */
  rake: number;
  /** The sky about the sun, where the rest of it is dark. */
  skyLit: RGB;
  /** How much of the sun's light the smoke scatters, where the sun is out. */
  glow: number;
  windows: number;
  /** How far the sun stands free for everyone, 0 to 1. */
  sun: number;
  /** How far the pall over the bowl has torn, 0 whole, 1 torn wide, 5 gone from over the bowl. */
  torn: number;
}

/**
 * World VI's air, light and water. The sun stands due north, 22 degrees up, behind the ball for whoever works in the
 * bowl. The pall of the forge's own smoke roofs the rest, so the sheet is dark and the haze is lit from the ring alone.
 */
export const HELIOS_AIR: AirSettings = {
  name: 'Helios Forge',
  hour: 'eclipse',
  sun: { azimuth: -90 * deg, elevation: 22 * deg, color: [3, 2.85, 2.64], size: 0.03, disc: 40, hidden: true },
  ambient: [0.064, 0.074, 0.098],
  ground: [0.034, 0.034, 0.034],
  haze: { extinction: [1.9e-4, 1.92e-4, 1.96e-4], height: 900, albedo: [1, 1, 1], g: 0.6, cast: { toward: [1.35, 1.02, 0.78], away: [0.78, 0.94, 1.24], close: 2 } },
  sky: { file: 'sky/w6-pall.jpg', sunU: 0.5, below: 2, gain: 0.3 },
  water: {
    absorb: [0.5, 0.4, 0.36],
    scatter: [0.0002, 0.0003, 0.0004],
    ripple: 0.04,
    wind: 1.2,
    gust: 420,
    swell: { amplitude: 0.05, length: 46, heading: 1.4 },
    rain: 0,
  },
  bake: 1,
  grade: { exposure: 1.02, contrast: 0.28, saturation: 1.08, shadows: [0.81, 0.96, 1.09], highlights: [1.12, 1, 0.83], bloom: 0.017, vignette: 0.22 },
  hours: {
    // The jaws have pulled the halves 550 m apart; the first slab of day comes down through the smoke.
    'first-light': {
      sun: { color: [12, 11.5, 10.7] },
      ambient: [0.36, 0.375, 0.395],
      sky: { file: 'sky/w6-pall.jpg', sunU: 0.5, below: 2, gain: 0.5 },
      haze: { extinction: [1.5e-4, 1.52e-4, 1.56e-4], g: 0.12 },
      grade: { exposure: 1 },
    },
    // The sun stands where the ball was. The furnaces are out and the pall tears.
    sun: {
      sun: { color: [5.1, 4.85, 4.5] },
      ambient: [0.34, 0.36, 0.385],
      ground: [0.07, 0.072, 0.076],
      sky: { file: 'sky/w6-pall.jpg', sunU: 0.5, below: 2, gain: 0.85 },
      haze: { extinction: [1.4e-4, 1.42e-4, 1.45e-4] },
      grade: { exposure: 0.62, bloom: 0.03 },
    },
    // All of it: light on six kilometres.
    daylight: {
      sun: { color: [6, 5.4, 4.6] },
      ambient: [0.8, 0.88, 1],
      ground: [0.5, 0.49, 0.47],
      haze: { extinction: [0.6e-4, 0.63e-4, 0.68e-4], g: 0.4 },
      sky: { file: 'sky/w6-day.jpg', sunU: 0.5, below: 2, gain: 2.6 },
      water: { scatter: [0.012, 0.018, 0.026] },
      grade: { exposure: 1, contrast: 0.28, saturation: 1, bloom: 0.02 },
    },
  },
};

export const FORGE_LIGHT: Readonly<Record<string, ForgeLight>> = {
  eclipse: { seam: 1.05e6, ring: 0.2e6, glow: 0, rake: 1.2e7, skyLit: [0.42, 0.45, 0.49], windows: 1, sun: 0, torn: 0 },
  'first-light': { seam: 0, ring: 0, glow: 2.5, rake: 0, skyLit: [0.42, 0.45, 0.49], windows: 1, sun: 0, torn: 0 },
  sun: { seam: 0, ring: 0, glow: 0.42, rake: 0, skyLit: [1.45, 1.46, 1.46], windows: 0.24, sun: 1, torn: 1 },
  daylight: { seam: 0, ring: 0, glow: 0.8, rake: 0, skyLit: [0.75, 0.86, 0.98], windows: 0.04, sun: 1, torn: 5 },
};
