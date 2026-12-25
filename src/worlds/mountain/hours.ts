import type { AirSettings } from '../../render/hours';

const deg = Math.PI / 180;

/**
 * World V's air, light and water. The cold clear hour after sunset on salt: the sun four degrees under the west-north-west,
 * the sky pale violet over slate blue, and the lake so still it is the sky again underfoot. The air is thin and dry; what
 * light there is comes from the whole sky at once, and most of it from where the sun went down. The lake is a skin of
 * brine a hand deep over white salt.
 */
export const MOUNTAIN_AIR: AirSettings = {
  name: 'The Crystalline Conduit',
  hour: 'eve',
  // What is left of the sun lights only the air on its side; nothing on the ground is in it.
  sun: { azimuth: -152 * deg, elevation: -4 * deg, color: [0.2, 0.12, 0.13], size: 0.0047, disc: 0, hidden: true },
  ambient: [0.2, 0.21, 0.32],
  ground: [0.16, 0.15, 0.2],
  haze: { extinction: [1 / 21000, 1 / 18000, 1 / 14500], height: 460, albedo: [0.62, 0.52, 0.58], g: 0.5, glow: [0.0035, 0.0032, 0.0055], cast: { toward: [2.1, 1.25, 0.95], away: [0.98, 0.86, 1.02], close: 3 } },
  sky: { file: 'sky/w3-dusk.jpg', sunU: 0.5, below: 2, gain: 0.62, tint: [0.93, 0.93, 1.08] },
  water: {
    absorb: [0.55, 0.34, 0.3],
    scatter: [0.0005, 0.0006, 0.0008],
    ripple: 0,
    wind: 0,
    gust: 2400,
    swell: { amplitude: 0, length: 60, heading: 0 },
    rain: 0,
  },
  bake: 1,
  grade: { exposure: 1.66, contrast: 0.22, saturation: 1.13, shadows: [0.86, 0.97, 1.09], highlights: [1.15, 1.01, 0.87], bloom: 0.07, vignette: 0.14, film: 1.23 },
};
