import type { AirSettings, RGB } from '../../render/hours';

const deg = Math.PI / 180;
/** The design's light is brighter than the renderer meters for: everything it gives is taken at this strength, and the exposure makes up for it. */
export const STRENGTH = 0.1;
/** The dusk of the ending is far darker than the sunset; the design opens the lens for it, here its light is raised as much. */
export const DUSK_GAIN = 4.44;
const scaled = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** Colours the air fades to, away from the sun and toward it, and the share of light it takes a metre. */
export interface Haze {
  cool: RGB;
  warm: RGB;
  k: number;
}
export const SUNSET: Haze = { cool: scaled([0.27, 0.25, 0.36], STRENGTH), warm: scaled([1.05, 0.74, 0.62], STRENGTH), k: 2.4e-5 };
export const DUSK: Haze = { cool: scaled([0.03, 0.034, 0.062], STRENGTH * DUSK_GAIN), warm: scaled([0.15, 0.1, 0.13], STRENGTH * DUSK_GAIN), k: 1.6e-5 };

/**
 * World III's air and light: a low sun that never sets, behind the city, over a floor of cloud. The sheet's own haze is
 * nothing, because this world's materials carry the design's; its sea is the violet marsh under the cloud, nearly still.
 */
export const ZENITH_AIR: AirSettings = {
  name: 'The Alabaster Zenith',
  hour: 'sunset',
  sun: { azimuth: -78 * deg, elevation: 4.5 * deg, color: scaled([7, 3.64, 1.75], STRENGTH), size: 0.01, disc: 0, hidden: true },
  ambient: scaled([1.0, 0.92, 1.12], STRENGTH),
  ground: scaled([0.55, 0.47, 0.55], STRENGTH),
  haze: { extinction: [0, 0, 0], height: 1000, albedo: [0, 0, 0], g: 0 },
  sky: { file: 'sky/w3-sunset.jpg', sunU: 0.5, below: 2, gain: 4 * 0.84 * STRENGTH, tint: [1.04, 0.95, 0.93] },
  water: {
    absorb: [2, 1.8, 1.7],
    scatter: [0.16, 0.20, 0.36],
    ripple: 0.004,
    wind: 0.8,
    gust: 900,
    // Black and still, it gives the towns that stand in it back to an eye miles over them.
    film: 0.12,
    swell: { amplitude: 0, length: 30, heading: 1.4 },
    rain: 0,
  },
  bake: STRENGTH,
  hours: {
    dusk: { sky: { file: 'sky/w3-dusk.jpg', sunU: 0.5, below: 2, gain: 4 * 0.16 * DUSK_GAIN * STRENGTH } },
  },
  grade: { exposure: 0.36 / STRENGTH, contrast: 0.21, saturation: 1.16, shadows: [0.86, 0.95, 1.13], highlights: [1.09, 1.01, 0.91], bloom: 0.04, vignette: 0, film: 1.23 },
};
