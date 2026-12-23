import { type AirSettings, SMOKE, STEAM } from '../../render/hours';

const deg = Math.PI / 180;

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
  haze: { extinction: [1.6e-4, 1.6e-4, 1.65e-4], height: 160, albedo: [0.85, 0.8, 0.76], g: 0.6 },
  sky: { file: 'sky/w1-dusk.jpg', sunU: 0.6049, below: 2, gain: 1, tint: [1.08, 0.97, 0.9] },
  water: {
    absorb: [0.34, 0.07, 0.09],
    scatter: [0.0006, 0.0025, 0.002],
    ripple: 0.55,
    wind: 0.5,
    gust: 320,
    swell: { amplitude: 0.04, length: 70, heading: 0.9 },
    rain: 0,
  },
  bake: 0.36,
  // The few who still live in the cradle keep fires: thin smoke from the harbour, steam from one old vent.
  weather: {
    falls: [],
    plumes: [
      { ...SMOKE, at: [979, 8, -171], radius: 2.5, height: 220 },
      { ...SMOKE, at: [1185, 8, -204], radius: 3, height: 260 },
      { ...SMOKE, at: [1360, 8, -262], radius: 2, height: 180, opacity: 0.6 },
      { ...STEAM, at: [1273, 8, -232], radius: 4, height: 140, opacity: 0.35 },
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
      water: { ripple: 0.45, swell: { amplitude: 0.05, length: 60, heading: 1.2 } },
      bake: 0.25,
      grade: { exposure: 0.8, contrast: 0.4, saturation: 0.8, shadows: [0.95, 1.0, 1.02], highlights: [1.03, 1.0, 0.96] },
    },
  },
  grade: { exposure: 0.8, contrast: 0.42, saturation: 0.85, shadows: [1.05, 1.0, 0.88], highlights: [1.07, 1.0, 0.9], bloom: 0.06, vignette: 0.32 },
};
