import type { AirSettings, RGB } from '../../render/hours';

const deg = Math.PI / 180;

/** The order the skies were baked in (assets/blender/continuum/sky.py). */
export const SKIES = ['before', 'after', 'morning', 'eve', 'starlit', 'night'] as const;
export type SkyName = (typeof SKIES)[number];

/** What one hour's light is, beyond its sky: every number is the locked picture's own. */
export interface HourLight {
  /** How thick the air lies. */
  fog: number;
  /** What light the living half of the sky gives. */
  star: number;
  /** How bright the stars stand, and how low they are lost in the glow. */
  stars: number;
  /** How far the sun has come up over the arc's height while the ground still lies in the dark, and the way it comes from. */
  high: number;
  highFrom: number;
  sun: number;
  sunColor: RGB;
  exposure: number;
  /** How rough the water is. */
  chop: number;
}

export const HOUR_LIGHT: Readonly<Record<SkyName, HourLight>> = {
  before: { fog: 0.9, star: 0.62, stars: 1, high: 0.55, highFrom: 6, sun: 0, sunColor: [1, 0.42, 0.22], exposure: 0.85, chop: 0.45 },
  after: { fog: 0.9, star: 0.42, stars: 0.5, high: 1, highFrom: 6, sun: 0, sunColor: [1, 0.46, 0.25], exposure: 0.5, chop: 0.4 },
  morning: { fog: 1, star: 0, stars: 0.22, high: 0, highFrom: 4, sun: 5, sunColor: [1, 0.6, 0.32], exposure: 0, chop: 0.42 },
  eve: { fog: 1, star: 0.12, stars: 1, high: 1, highFrom: 205, sun: 0, sunColor: [1, 0.5, 0.3], exposure: 0.3, chop: 0.4 },
  starlit: { fog: 1.1, star: 0.5, stars: 1, high: 0.35, highFrom: -58, sun: 0, sunColor: [1, 0.5, 0.3], exposure: 0.8, chop: 0.4 },
  night: { fog: 0.8, star: 1.2, stars: 1, high: 0.1, highFrom: 100, sun: 0, sunColor: [1, 0.5, 0.3], exposure: 0.85, chop: 0.3 },
};

/** An hour, or a moment between two. */
export interface Moment {
  from: SkyName;
  to: SkyName;
  /** 0 is all `from`, 1 all `to`. */
  mix: number;
}

/** The sheet the shared renderer reads. This world brings its own sky, haze and water, so only sun and grade count. */
export const CONTINUUM_AIR: AirSettings = {
  name: 'The Last Continuum',
  hour: 'before',
  sun: { azimuth: -4 * deg, elevation: 6.2 * deg, color: [0, 0, 0], size: 0.0052, disc: 600, hidden: true },
  ambient: [0.05, 0.05, 0.08],
  ground: [0.01, 0.01, 0.015],
  haze: { extinction: [0, 0, 0], height: 1500, albedo: [0.9, 0.9, 0.9], g: 0 },
  sky: { file: 'continuum/sky-before.webp', sunU: 0.5, below: 2, gain: 1 },
  water: { absorb: [0.3, 0.08, 0.1], scatter: [0.001, 0.003, 0.003], ripple: 0, wind: 0, gust: 300, swell: { amplitude: 0, length: 60, heading: 0 }, rain: 0 },
  bake: 1,
  grade: { exposure: 1.14, contrast: 0.07, saturation: 1.06, shadows: [0.92, 1, 1.08], highlights: [1.08, 1, 0.9], bloom: 0.045, vignette: 0.08, film: 1.23 },
  hours: { morning: { sun: { color: [5, 3, 1.6], hidden: false }, grade: { exposure: 0.98, contrast: 0.2, saturation: 1.24, highlights: [1.1, 1, 0.87] } } },
};
