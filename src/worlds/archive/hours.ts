import type { AirSettings, Fall } from '../../render/hours';

const deg = Math.PI / 180;

/** Rain in streaks round the eye, only as bright as what stands behind it: near drops, and a finer curtain further off. */
const RAIN: readonly Fall[] = [
  { kind: 'rain', density: 0.2, speed: 15, wind: [2, -0.4], streak: 0.03, size: 0.006, box: [44, 34, 44], behind: 1.3 },
  { kind: 'rain', density: 0.055, speed: 17, wind: [2.2, -0.5], streak: 0.05, size: 0.012, box: [110, 60, 110], behind: 1.3 },
];

/** Column of the stored skies that stands at the sun's azimuth: the design turns the photograph 215 degrees. */
const turned = (azimuth: number) => (((0.5 - 215 / 360 + azimuth / 360) % 1) + 1) % 1;

/**
 * World IV's air, light and water. Night under storm cloud: no sun, a cold moon through a rift, and everything warm comes
 * from the city. The air is a wedge of pale fog between black walls: amber and low where the city glows into it, blue-grey
 * above. Its numbers are the ones the design rendered with.
 */
export const ARCHIVE_AIR: AirSettings = {
  name: 'The Rust-Tide Archive',
  hour: 'storm',
  sun: { azimuth: -140 * deg, elevation: 38 * deg, color: [0.05, 0.07, 0.11], size: 0.1, disc: 0, hidden: true },
  ambient: [0.1, 0.14, 0.23],
  ground: [0.06, 0.03, 0.014],
  haze: { extinction: [1 / 2600, 1 / 2600, 1 / 2600], height: 150, albedo: [0, 0, 0], g: 0, glow: [0.085, 0.038, 0.017] },
  veil: { extinction: [1 / 6500, 1 / 6500, 1 / 6500], glow: [0.024, 0.042, 0.066], rim: 0.16 },
  sky: { file: 'sky/w4-storm.jpg', sunU: turned(-140), below: 2, gain: 0.25 },
  water: {
    absorb: [0.9, 0.7, 0.75],
    scatter: [0.0015, 0.0022, 0.0022],
    ripple: 0.045,
    wind: 1.2,
    gust: 90,
    swell: { amplitude: 0.05, length: 30, heading: 1.4 },
    rain: 1.2,
  },
  bake: 0.68,
  weather: { falls: RAIN, plumes: [] },
  hours: {
    // The rain thins, the cloud lifts, and the city has its power back.
    after: {
      sky: { file: 'sky/w4-after.jpg', sunU: turned(-140), below: 2, gain: 0.25 },
      ambient: [0.18, 0.28, 0.48],
      haze: { extinction: [1 / 3000, 1 / 3000, 1 / 3000], glow: [0.17, 0.088, 0.04] },
      veil: { extinction: [1 / 15000, 1 / 15000, 1 / 15000], glow: [0.05, 0.076, 0.104], rim: 0.16 },
      weather: { falls: RAIN.map((f) => ({ ...f, density: f.density * 0.3 })), plumes: [] },
    },
  },
  grade: { exposure: 1.27, contrast: 0, saturation: 1, shadows: [1, 1, 1], highlights: [1, 1, 1], bloom: 0.06, vignette: 0.12, film: 1.23 },
};
