import { type AirSettings, airFor, between, type Plume, SMOKE } from '../../render/hours';

const deg = Math.PI / 180;

const STEAM: Omit<Plume, 'at'> = { radius: 1.3, spread: 0.07, height: 130, rise: 2.2, wind: [1.1, -0.5], albedo: [0.75, 0.74, 0.72], opacity: 0.32 };
/** The breath of the works in the east foot: a sail 380 m tall, lit from below by their fires, that can be seen from the open sea. */
const SAIL: Omit<Plume, 'at'> = { radius: 8, spread: 0.17, height: 380, rise: 4, wind: [2.4, 0.9], albedo: [0.75, 0.74, 0.72], opacity: 0.6, glow: [2.6, 1.15, 0.34] };
/** Hardly rises: it crawls out along the water, some hundred metres before it is gone. */
const MIST: Omit<Plume, 'at'> = { radius: 7, spread: 1.4, height: 7, rise: 0.12, wind: [1.6, -0.7], albedo: [0.8, 0.8, 0.8], opacity: 0.1 };

/**
 * World I's air, light and water. Dusk: the sun in the north-west, 46 degrees north of west and 7 up, coming in under
 * the crown. The sky is "Belfast Sunset (Pure Sky)" turned so its own sunset stands under this sun: slate and violet
 * cloud, peach only low down. Haze thin, so two kilometres reads as two kilometres.
 */
export const MERIDIAN_AIR: AirSettings = {
  name: 'The Glass Meridian',
  hour: 'dusk',
  // 46 degrees north of west: azimuth from +x toward +z (south) in engine axes.
  sun: { azimuth: -134 * deg, elevation: 7 * deg, color: [2.26, 1.36, 0.66], size: 0.009, disc: 1800 },
  ambient: [0.47, 0.52, 0.68],
  ground: [0.085, 0.11, 0.135],
  haze: { extinction: [1.53e-4, 1.76e-4, 2.02e-4], height: 225, albedo: [0.9, 0.79, 0.71], g: 0.65 },
  sky: { file: 'sky/w1-dusk.jpg', sunU: 0.6049, below: 2, gain: 1, tint: [1.22, 0.99, 0.86] },
  water: {
    absorb: [0.32, 0.06, 0.058],
    scatter: [0.0022, 0.0098, 0.0098],
    film: 0.035,
    ripple: 0.045,
    wind: 0.5,
    gust: 320,
    swell: { amplitude: 0.1, length: 70, heading: 0.9 },
    rain: 0,
  },
  bake: 1.04,
  // The few who still live here keep fires: threads of smoke and steam off the ledges, up to the glass. Mist lies on the
  // water at the ribs' feet, and where the broken channels fall.
  weather: {
    falls: [],
    plumes: [
      { ...STEAM, at: [979, 8, -171] },
      { ...STEAM, at: [1360, 8, -262], height: 170 },
      { ...SMOKE, at: [700, 8, -196], radius: 1.5, spread: 0.07, height: 140, opacity: 0.4 },
      { ...SAIL, at: [1500, 24, 190] },
      { ...MIST, at: [1446, 1, 907], radius: 12, height: 24, opacity: 0.2 },
      { ...MIST, at: [1339, 1, 786], radius: 12, height: 24, opacity: 0.2 },
      { ...MIST, at: [1905, 1, 1210], radius: 24, height: 12, opacity: 0.14 },
      { ...MIST, at: [2130, 1, 505], radius: 26, height: 14, opacity: 0.15 },
      { ...MIST, at: [622, 1, -212] },
      { ...MIST, at: [900, 1, -168] },
      { ...MIST, at: [1148, 1, -190] },
      { ...MIST, at: [1310, 1, -246] },
    ],
  },
  hours: {
    // The same evening with the glass off it: the cloud that hung dark behind the lens stands open, pale and very wide, and
    // the wet stone and the sea take its colour. The sun keeps its place.
    risen: {
      sun: { color: [2.0, 1.62, 1.22] },
      ambient: [0.80, 0.76, 0.82],
      ground: [0.12, 0.115, 0.12],
      haze: { extinction: [1.3e-4, 1.3e-4, 1.33e-4], height: 260, albedo: [0.96, 0.93, 0.93], g: 0.5 },
      sky: { file: 'sky/w1-dusk.jpg', sunU: 0.6049, below: 2, gain: 2.05, tint: [0.85, 1.04, 1.16], grey: 0.08 },
      water: { scatter: [0.005, 0.018, 0.026] },
      grade: { exposure: 0.84, contrast: 0.45, saturation: 1.04, shadows: [0.82, 1.0, 1.12], highlights: [1.02, 1.0, 0.98], bloom: 0.1, vignette: 0.24, bright: 1.0 },
    },
    // Grey weather off the sea (sky/w1-overcast.jpg): no sun, the lens dark as a storm, the lit lamps the warmest thing.
    overcast: {
      sun: { elevation: 30 * deg, color: [0.45, 0.42, 0.38], hidden: true },
      ambient: [0.42, 0.42, 0.42],
      ground: [0.05, 0.055, 0.055],
      haze: { extinction: [3.2e-4, 3.3e-4, 3.4e-4], height: 320, albedo: [0.74, 0.76, 0.77], g: 0.55 },
      sky: { file: 'sky/w1-overcast.jpg', sunU: 0, below: 2, gain: 1 },
      water: { ripple: 0.05, swell: { amplitude: 0.05, length: 60, heading: 1.2 } },
      grade: { exposure: 0.8, contrast: 0.4, saturation: 0.8, shadows: [0.95, 1.0, 1.02], highlights: [1.03, 1.0, 0.96] },
    },
  },
  grade: { exposure: 0.91, contrast: 0.62, saturation: 1.09, shadows: [0.83, 1.0, 1.12], highlights: [1.14, 1.0, 0.87], bloom: 0.068, vignette: 0.27, bright: 0.33 },
};

const RISEN = airFor(MERIDIAN_AIR, 'risen', null);
/** The lean at which the evening begins to come in under the glass, and the one at which it is all there, degrees. */
const [OPENS, OPEN] = [49.5, 30];

/** The dusk as the ring lets it in: `lean` in degrees, 50 as it was found. */
export function airAtLean(lean: number): AirSettings {
  const t = Math.min(Math.max((OPENS - lean) / (OPENS - OPEN), 0), 1);
  return t === 0 ? MERIDIAN_AIR : between(MERIDIAN_AIR, RISEN, t * t * (3 - 2 * t));
}
