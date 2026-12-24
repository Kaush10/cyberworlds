import { type AirSettings, type Plume, SMOKE } from '../../render/hours';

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
  sun: { azimuth: -134 * deg, elevation: 7 * deg, color: [1.6, 1.15, 0.75], size: 0.0055, disc: 1800 },
  ambient: [0.42, 0.41, 0.57],
  ground: [0.05, 0.06, 0.06],
  haze: { extinction: [1.3e-4, 1.3e-4, 1.35e-4], height: 160, albedo: [0.85, 0.8, 0.76], g: 0.6 },
  sky: { file: 'sky/w1-dusk.jpg', sunU: 0.6049, below: 2, gain: 1, tint: [1.08, 0.97, 0.9] },
  water: {
    absorb: [0.34, 0.07, 0.09],
    scatter: [0.0022, 0.0045, 0.0051],
    ripple: 0.042,
    wind: 0.5,
    gust: 320,
    swell: { amplitude: 0.1, length: 70, heading: 0.9 },
    rain: 0,
  },
  bake: 0.84,
  // The few who still live here keep fires: threads of smoke and steam off the ledges, up to the glass. Mist lies on the
  // water at the ribs' feet.
  weather: {
    falls: [],
    plumes: [
      { ...STEAM, at: [979, 8, -171] },
      { ...STEAM, at: [1360, 8, -262], height: 170 },
      { ...SMOKE, at: [700, 8, -196], radius: 1.5, spread: 0.07, height: 140, opacity: 0.4 },
      { ...SAIL, at: [1500, 24, 190] },
      { ...MIST, at: [622, 1, -212] },
      { ...MIST, at: [900, 1, -168] },
      { ...MIST, at: [1148, 1, -190] },
      { ...MIST, at: [1310, 1, -246] },
    ],
  },
  hours: {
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
  grade: { exposure: 0.8, contrast: 0.42, saturation: 0.85, shadows: [1.05, 1.0, 0.88], highlights: [1.07, 1.0, 0.9], bloom: 0.06, vignette: 0.32 },
};
