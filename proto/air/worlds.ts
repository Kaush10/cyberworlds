/**
 * One typed sheet of air, light, water and grade per world. Every number is in metres, metres⁻¹ or linear radiance.
 * The renderer reads nothing else, so a world is tuned here and only here.
 */
export type RGB = readonly [number, number, number];
export type WorldId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Structure = 'ring' | 'shell' | 'crown' | 'wall' | 'needles' | 'sphere' | 'arc';

/** An exponential layer of the atmosphere: extinction at sea level, scale height, colour of what it scatters. */
export interface Layer {
  extinction: RGB;
  height: number;
  albedo: RGB;
  /** Henyey-Greenstein forward scattering; 0 is even all round. Ignored for the air layer, which scatters like air. */
  g: number;
}

/** A slab of cloud that the eye marches through, cutting across whatever stands in it. */
export interface Band {
  bottom: number;
  top: number;
  /** 0 clear, 1 solid. */
  coverage: number;
  /** Extinction inside a full cloud, per metre. */
  density: number;
  /** Size of one cloud, metres. */
  size: number;
  /** Drift, metres a second, along `heading` (radians from +x toward +z). */
  speed: number;
  heading: number;
  albedo: RGB;
}

export interface Sun {
  /** Radians from +x toward +z, and above the horizon. */
  azimuth: number;
  elevation: number;
  /** Irradiance it brings. Zero means the world has no sun in its sky. */
  color: RGB;
  /** Angular radius, radians. */
  size: number;
  /** Radiance of the disc itself, as a multiple of `color`. */
  disc: number;
  mode: 'disc' | 'eclipse' | 'ember' | 'none';
  /** A point light at this position instead of a far sun (World II: the star at the centre of the shell). */
  point?: readonly [number, number, number];
  /** The disc stands behind cloud in the stored sky: it lights and glints, but no disc is drawn. */
  hidden?: boolean;
}

/** A sky baked once and stored (bake/sky.py), turned so its sun stands at the sheet's sun azimuth. */
export interface Sky {
  /** Under public/. */
  file: string;
  /** Column of the sun in the panorama, 0 to 1, and degrees kept below the horizon. */
  sunU: number;
  below: number;
  /** Multiplies the stored radiance. */
  gain: number;
  /** Weather over a stored sky: greyed this far (0 to 1), then multiplied by tint. The haze takes its colour from it. */
  grey?: number;
  tint?: RGB;
}

/** What falls through the air near the eye (drops, ash, dust), drawn in a box that travels with it. */
export interface Fall {
  kind: 'rain' | 'ash' | 'dust';
  /** Particles a cubic metre that you would see. */
  density: number;
  /** Metres a second: straight down, and the wind along x and z. */
  speed: number;
  wind: readonly [number, number];
  /** Seconds of motion one particle smears into a streak: rain about 0.06, flakes 0. */
  streak: number;
  /** Width of one particle, metres. */
  size: number;
  albedo: RGB;
  /** Metres it wanders from a straight path: ash tumbles, dust swirls. */
  flutter: number;
}

/** A column rising from one place: chimney smoke, steam from a vent, the breath of a furnace. */
export interface Plume {
  at: readonly [number, number, number];
  /** Radius at the mouth, and how fast it widens per metre risen. */
  radius: number;
  spread: number;
  /** Where it thins away, and how fast it climbs, metres and metres a second. */
  height: number;
  rise: number;
  /** Metres a second it is bent along x and z. */
  wind: readonly [number, number];
  albedo: RGB;
  /** 0 a wisp, 1 a solid column. */
  opacity: number;
  /** Light from below, as radiance at the mouth: a fire, a furnace, a lamp in steam. */
  glow?: RGB;
}

export interface Weather {
  falls: readonly Fall[];
  plumes: readonly Plume[];
}

export interface Water {
  floor: 'water' | 'cloud';
  /** Light lost per metre of water, per channel. Small is clear. */
  absorb: RGB;
  /** Colour the water body sends back up when lit. */
  scatter: RGB;
  /** Depth of the bed under the route. */
  depth: number;
  bed: RGB;
  /** Fine ripple slope; 0 is a perfect mirror. */
  ripple: number;
  /** Direction the ripples run, radians. */
  wind: number;
  swell: { amplitude: number; length: number; heading: number };
  /** Drops per square metre per second, roughly; 0 is dry. */
  rain: number;
}

/** A painted cloud layer far overhead: cirrus, an overcast lid, a storm deck. */
export interface Deck {
  altitude: number;
  coverage: number;
  /** One cloud, metres. */
  size: number;
  speed: number;
  albedo: RGB;
  /** Light from below: the city's sodium on the storm, the melt on the soot. */
  glow: RGB;
}

export interface Grade {
  exposure: number;
  /** 0 flat, 1 a full S. */
  contrast: number;
  saturation: number;
  shadows: RGB;
  highlights: RGB;
  bloom: number;
  vignette: number;
}

export interface AirSettings {
  id: WorldId;
  name: string;
  structure: Structure;
  sun: Sun;
  /** Light from the sky above, and from what lies below, as irradiance. */
  ambient: RGB;
  ground: RGB;
  /** What lies behind the atmosphere. */
  space: RGB;
  stars: number;
  /** World VII: a plane through the eye; on its far side the stars are gone. Zero length means none. */
  starless: readonly [number, number, number];
  haze: Layer;
  air: Layer;
  bands: readonly Band[];
  deck: Deck | null;
  sky?: Sky;
  water: Water;
  /** Lightning, flashes a minute. */
  flashes: number;
  /** A broad light of the world's own making (a lit city, a melt) that falls on everything near it. */
  glow?: { position: readonly [number, number, number]; color: RGB; radius: number };
  /** Lamp colour and brightness for the measure lamps of this people. */
  lamp: RGB;
  /** How far weather has marked the stand-in's faces: runs of stain, repairs, seams. 0 clean, 1 fully. */
  grime?: number;
  weather?: Weather;
  grade: Grade;
  /** The sheet itself is the hour named `hour`; each of `hours` changes only what differs from it (?hour=name). */
  hour?: string;
  hours?: Readonly<Record<string, Hour>>;
}

/** Another hour, or another weather, of the same world: only what differs. Objects merge one level deep. */
export interface Hour {
  sun?: Partial<Sun>;
  ambient?: RGB;
  ground?: RGB;
  haze?: Partial<Layer>;
  bands?: readonly Band[];
  deck?: Deck | null;
  sky?: Sky;
  water?: Partial<Water>;
  flashes?: number;
  lamp?: RGB;
  weather?: Weather;
  grade?: Partial<Grade>;
}

/** The world at one of its hours; an unknown or missing name gives the sheet as it stands. */
export function atHour(air: AirSettings, name: string | null): AirSettings {
  const h = name ? air.hours?.[name] : undefined;
  if (!h) return air;
  const { sun, haze, water, grade, ...rest } = h;
  return { ...air, ...rest, sun: { ...air.sun, ...sun }, haze: { ...air.haze, ...haze }, water: { ...air.water, ...water }, grade: { ...air.grade, ...grade } };
}

const RAIN: Fall = { kind: 'rain', density: 0.35, speed: 9, wind: [1.5, 0.6], streak: 0.07, size: 0.012, albedo: [1, 1, 1], flutter: 0 };
const ASH: Fall = { kind: 'ash', density: 0.35, speed: 0.9, wind: [1.2, 0.4], streak: 0, size: 0.035, albedo: [0.3, 0.29, 0.28], flutter: 0.6 };
const DUST: Fall = { kind: 'dust', density: 0.25, speed: 0.15, wind: [3.5, 1.0], streak: 0.02, size: 0.01, albedo: [0.62, 0.5, 0.36], flutter: 1.2 };
/** Plumes to place with `at`: coal smoke and white steam. */
export const SMOKE: Omit<Plume, 'at'> = { radius: 4, spread: 0.16, height: 260, rise: 3.2, wind: [2.2, 0.8], albedo: [0.11, 0.105, 0.1], opacity: 0.75 };
export const STEAM: Omit<Plume, 'at'> = { radius: 6, spread: 0.22, height: 180, rise: 4.5, wind: [2.2, 0.8], albedo: [0.82, 0.83, 0.84], opacity: 0.6 };

/** The stored sky of `a`, greyed and tinted for a weather; nothing if the world draws its sky live. */
const veil = (a: AirSettings, grey: number, tint: RGB): Hour => (a.sky ? { sky: { ...a.sky, grey, tint } } : {});

/**
 * Weather laid over any world by name (?weather=rain), on top of its hour. Each keeps the world's own plumes and
 * thickens its haze: rain greys it and rings the water, dust warms it, ash darkens and browns it. Rain wants an
 * overcast hour under it (?hour=overcast&weather=rain); dust and ash bring their own colour to any sky.
 */
export const WEATHERS: Readonly<Record<string, (air: AirSettings) => Hour>> = {
  rain: (a) => ({
    ...veil(a, 0.6, [0.75, 0.77, 0.8]),
    weather: { falls: [RAIN], plumes: a.weather?.plumes ?? [] },
    haze: { extinction: scale(a.haze.extinction, 5), height: Math.max(a.haze.height, 400), albedo: [0.78, 0.8, 0.82], g: 0.5 },
    water: { rain: 1.5, ripple: Math.max(a.water.ripple, 1) },
    sun: { color: scale(a.sun.color, 0.35) },
    grade: { saturation: a.grade.saturation * 0.8 },
  }),
  ash: (a) => ({
    ...veil(a, 0.75, [0.5, 0.42, 0.34]),
    weather: { falls: [ASH], plumes: a.weather?.plumes ?? [] },
    haze: { extinction: scale(a.haze.extinction, 4), height: Math.max(a.haze.height, 700), albedo: [0.45, 0.4, 0.36], g: 0.6 },
    sun: { color: [a.sun.color[0] * 0.5, a.sun.color[1] * 0.38, a.sun.color[2] * 0.25] },
    grade: { saturation: a.grade.saturation * 0.85 },
  }),
  dust: (a) => ({
    ...veil(a, 0.55, [1.1, 0.8, 0.52]),
    weather: { falls: [DUST], plumes: a.weather?.plumes ?? [] },
    haze: { extinction: scale(a.haze.extinction, 6), height: Math.max(a.haze.height, 500), albedo: [0.9, 0.72, 0.5], g: 0.7 },
    sun: { color: [a.sun.color[0] * 0.8, a.sun.color[1] * 0.62, a.sun.color[2] * 0.4] },
  }),
};

/** The world at `hour`, under `weather` if one is named. */
export function airFor(air: AirSettings, hour: string | null, weather: string | null): AirSettings {
  const at = atHour(air, hour);
  const w = weather ? WEATHERS[weather] : undefined;
  return w ? atHour({ ...at, hours: { [weather!]: w(at) } }, weather) : at;
}

const RAYLEIGH: RGB = [5.8e-6, 13.5e-6, 33.1e-6];
const scale = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
const deg = Math.PI / 180;
const calm = { amplitude: 0, length: 100, heading: 0 };

export const WORLDS: Record<WorldId, AirSettings> = {
  1: {
    id: 1,
    name: 'The Glass Meridian',
    structure: 'ring',
    // Late afternoon under big cumulus (sky/w1.jpg): the sun low over the sea at your back and left, raking the face gold.
    hour: 'day',
    sun: { azimuth: 262 * deg, elevation: 7.27 * deg, color: [5.6, 3.9, 1.9], size: 0.0055, disc: 2500, mode: 'disc' },
    ambient: [0.38, 0.42, 0.52],
    ground: [0.07, 0.09, 0.09],
    space: [0, 0, 0],
    stars: 0,
    starless: [0, 0, 0],
    // Sea mist lying low: the far foot stands half in it and the horizon dissolves, while the ring above 100 m is clear.
    haze: { extinction: [3.5e-4, 3.6e-4, 3.7e-4], height: 70, albedo: [0.92, 0.88, 0.82], g: 0.72 },
    air: { extinction: RAYLEIGH, height: 8000, albedo: [1, 1, 1], g: 0 },
    bands: [],
    deck: null,
    sky: { file: 'sky/w1.jpg', sunU: 0.63825, below: 2, gain: 1 },
    water: {
      floor: 'water',
      absorb: [0.32, 0.075, 0.085],
      scatter: [0.0025, 0.008, 0.0075],
      depth: 24,
      bed: [0.36, 0.35, 0.31],
      ripple: 0.6,
      wind: 0.6,
      swell: { amplitude: 0.12, length: 70, heading: 1.2 },
      rain: 0,
    },
    flashes: 0,
    lamp: [60, 38, 16],
    grime: 1,
    // The few who still live in the near foot keep fires: thin smoke from the harbour, steam from one old vent.
    weather: {
      falls: [],
      plumes: [
        { ...SMOKE, at: [-275, 14, -1505], radius: 2.5, height: 220 },
        { ...SMOKE, at: [-290, 10, -1395], radius: 3, height: 260 },
        { ...SMOKE, at: [-268, 22, -1330], radius: 2, height: 180, opacity: 0.6 },
        { ...STEAM, at: [-262, 40, -1590], radius: 4, height: 140, opacity: 0.35 },
      ],
    },
    hours: {
      // Grey weather off the sea (sky/w1-overcast.jpg): no sun, the lens dark as a storm, the lit ports the warmest thing.
      overcast: {
        sun: { elevation: 30 * deg, color: [0.45, 0.42, 0.38], hidden: true },
        ambient: [0.42, 0.42, 0.42],
        ground: [0.05, 0.055, 0.055],
        haze: { extinction: [3.2e-4, 3.3e-4, 3.4e-4], height: 320, albedo: [0.74, 0.76, 0.77], g: 0.55 },
        sky: { file: 'sky/w1-overcast.jpg', sunU: 0, below: 2, gain: 1 },
        water: { ripple: 0.45, swell: { amplitude: 0.05, length: 60, heading: 1.2 } },
        grade: { exposure: 0.8, contrast: 0.4, saturation: 0.8, shadows: [0.95, 1.0, 1.02], highlights: [1.03, 1.0, 0.96] },
      },
    },
    grade: { exposure: 0.44, contrast: 0.44, saturation: 1.02, shadows: [0.9, 1.0, 1.05], highlights: [1.06, 1.0, 0.9], bloom: 0.05, vignette: 0.3 },
  },
  2: {
    id: 2,
    name: 'Verdant Dyson Canopy',
    structure: 'shell',
    sun: { azimuth: 0, elevation: 60 * deg, color: [2.6, 1.0, 0.36], size: 0.06, disc: 18, mode: 'ember', point: [0, 1500, 0] },
    ambient: [0.05, 0.06, 0.04],
    ground: [0.02, 0.03, 0.02],
    space: [0.002, 0.004, 0.006],
    stars: 0.4,
    starless: [0, 0, 0],
    haze: { extinction: [1.5e-4, 1.4e-4, 1.3e-4], height: 1400, albedo: [0.8, 0.62, 0.42], g: 0.55 },
    air: { extinction: scale(RAYLEIGH, 0.2), height: 8000, albedo: [1, 1, 1], g: 0 },
    bands: [
      { bottom: 140, top: 320, coverage: 0.55, density: 0.008, size: 380, speed: 1.5, heading: 2.0, albedo: [0.7, 0.72, 0.62] },
    ],
    deck: null,
    water: {
      floor: 'water',
      absorb: [0.55, 0.22, 0.32],
      scatter: [0.002, 0.006, 0.003],
      depth: 14,
      bed: [0.12, 0.14, 0.1],
      ripple: 0.6,
      wind: 2.2,
      swell: calm,
      rain: 0,
    },
    flashes: 0,
    lamp: [10, 30, 14],
    grade: { exposure: 0.9, contrast: 0.36, saturation: 0.85, shadows: [0.9, 1.04, 0.94], highlights: [1.06, 0.98, 0.9], bloom: 0.06, vignette: 0.35 },
  },
  3: {
    id: 3,
    name: 'Alabaster Zenith',
    structure: 'crown',
    sun: { azimuth: 30 * deg, elevation: 38 * deg, color: [4.2, 4.0, 3.8], size: 0.004, disc: 9000, mode: 'disc' },
    ambient: [0.12, 0.17, 0.3],
    ground: [0.5, 0.5, 0.52],
    space: [0.0008, 0.001, 0.002],
    stars: 1,
    starless: [0, 0, 0],
    haze: { extinction: [6e-6, 6.5e-6, 7e-6], height: 900, albedo: [0.9, 0.92, 0.96], g: 0.7 },
    air: { extinction: scale(RAYLEIGH, 0.45), height: 8000, albedo: [1, 1, 1], g: 0 },
    bands: [
      { bottom: 10, top: 90, coverage: 0.34, density: 0.02, size: 420, speed: 4, heading: 0.3, albedo: [0.95, 0.95, 0.97] },
      { bottom: 1500, top: 1580, coverage: 0.3, density: 0.01, size: 1400, speed: 8, heading: 0.9, albedo: [0.95, 0.95, 0.97] },
    ],
    deck: null,
    water: {
      floor: 'cloud',
      absorb: [0, 0, 0],
      scatter: [0, 0, 0],
      depth: 0,
      bed: [0.82, 0.83, 0.86],
      ripple: 0,
      wind: 0.3,
      swell: calm,
      rain: 0,
    },
    flashes: 0,
    lamp: [40, 44, 52],
    grade: { exposure: 0.36, contrast: 0.3, saturation: 0.95, shadows: [0.92, 0.98, 1.08], highlights: [1.0, 1.0, 1.0], bloom: 0.04, vignette: 0.3 },
  },
  4: {
    id: 4,
    name: 'The Rust-Tide Archive',
    structure: 'wall',
    sun: { azimuth: 200 * deg, elevation: 40 * deg, color: [0.02, 0.022, 0.03], size: 0.01, disc: 0, mode: 'none' },
    ambient: [0.016, 0.011, 0.008],
    ground: [0.004, 0.003, 0.002],
    space: [0.0004, 0.0004, 0.0006],
    stars: 0,
    starless: [0, 0, 0],
    haze: { extinction: [1.5e-4, 1.5e-4, 1.6e-4], height: 700, albedo: [0.7, 0.56, 0.44], g: 0.4 },
    air: { extinction: scale(RAYLEIGH, 0.5), height: 8000, albedo: [1, 1, 1], g: 0 },
    bands: [
      { bottom: 520, top: 700, coverage: 0.62, density: 0.01, size: 600, speed: 14, heading: 0.2, albedo: [0.5, 0.42, 0.36] },
    ],
    deck: { altitude: 1300, coverage: 0.95, size: 2600, speed: 20, albedo: [0.12, 0.1, 0.1], glow: [0.06, 0.028, 0.01] },
    water: {
      floor: 'water',
      absorb: [0.9, 0.75, 0.7],
      scatter: [0.0006, 0.0004, 0.0003],
      depth: 30,
      bed: [0.08, 0.06, 0.05],
      ripple: 0.8,
      wind: 0.2,
      swell: { amplitude: 0.7, length: 85, heading: 1.75 },
      rain: 1,
    },
    flashes: 5,
    glow: { position: [0, 420, -380], color: [1.6, 0.7, 0.2], radius: 650 },
    lamp: [70, 34, 9],
    grade: { exposure: 2.2, contrast: 0.38, saturation: 0.95, shadows: [0.92, 0.96, 1.08], highlights: [1.06, 0.98, 0.9], bloom: 0.07, vignette: 0.4 },
  },
  5: {
    id: 5,
    name: 'Crystalline Conduit',
    structure: 'needles',
    sun: { azimuth: 250 * deg, elevation: 1.2 * deg, color: [0.9, 0.5, 1.1], size: 0.006, disc: 60, mode: 'disc' },
    ambient: [0.07, 0.065, 0.09],
    ground: [0.05, 0.045, 0.06],
    space: [0, 0, 0],
    stars: 0,
    starless: [0, 0, 0],
    haze: { extinction: [6e-5, 6e-5, 5.6e-5], height: 600, albedo: [0.75, 0.66, 0.86], g: 0.5 },
    air: { extinction: RAYLEIGH, height: 8000, albedo: [1, 1, 1], g: 0 },
    bands: [],
    deck: { altitude: 2600, coverage: 0.85, size: 3000, speed: 1.5, albedo: [0.32, 0.3, 0.38], glow: [0.012, 0.006, 0.02] },
    water: {
      floor: 'water',
      absorb: [0.2, 0.12, 0.1],
      scatter: [0.02, 0.02, 0.022],
      depth: 0.45,
      bed: [0.78, 0.76, 0.74],
      ripple: 0.05,
      wind: 0.0,
      swell: calm,
      rain: 0,
    },
    flashes: 0,
    lamp: [30, 22, 40],
    grade: { exposure: 1.4, contrast: 0.3, saturation: 1.0, shadows: [0.96, 0.96, 1.06], highlights: [1.04, 0.98, 1.04], bloom: 0.05, vignette: 0.3 },
  },
  6: {
    id: 6,
    name: 'Helios Forge',
    structure: 'sphere',
    sun: { azimuth: 90 * deg, elevation: 24 * deg, color: [0.4, 0.36, 0.34], size: 0.03, disc: 0, mode: 'eclipse' },
    ambient: [0.05, 0.035, 0.03],
    ground: [0.09, 0.03, 0.008],
    space: [0.001, 0.0008, 0.0008],
    stars: 0.5,
    starless: [0, 0, 0],
    haze: { extinction: [1.1e-4, 1.15e-4, 1.2e-4], height: 800, albedo: [0.42, 0.3, 0.24], g: 0.6 },
    air: { extinction: scale(RAYLEIGH, 0.4), height: 8000, albedo: [1, 1, 1], g: 0 },
    bands: [
      { bottom: 600, top: 820, coverage: 0.5, density: 0.008, size: 700, speed: 3, heading: 1.0, albedo: [0.35, 0.3, 0.28] },
    ],
    deck: null,
    water: {
      floor: 'water',
      absorb: [0.8, 0.8, 0.8],
      scatter: [0.0008, 0.0005, 0.0004],
      depth: 20,
      bed: [0.05, 0.05, 0.05],
      ripple: 0.4,
      wind: 1.0,
      swell: calm,
      rain: 0,
    },
    flashes: 0,
    lamp: [80, 26, 4],
    glow: { position: [0, 0, 1200], color: [0.6, 0.15, 0.02], radius: 1400 },
    grade: { exposure: 1.6, contrast: 0.4, saturation: 0.9, shadows: [0.96, 0.96, 1.0], highlights: [1.06, 0.98, 0.9], bloom: 0.06, vignette: 0.38 },
  },
  7: {
    id: 7,
    name: 'The Quiet Continuum',
    structure: 'arc',
    sun: { azimuth: 0, elevation: -30 * deg, color: [0, 0, 0], size: 0.01, disc: 0, mode: 'none' },
    ambient: [0.012, 0.014, 0.02],
    ground: [0.002, 0.002, 0.003],
    space: [0.0003, 0.0003, 0.0005],
    stars: 1.4,
    starless: [0.35, 0.25, -0.9],
    haze: { extinction: [1.2e-5, 1.2e-5, 1.25e-5], height: 500, albedo: [0.6, 0.62, 0.68], g: 0.3 },
    air: { extinction: scale(RAYLEIGH, 0.5), height: 8000, albedo: [1, 1, 1], g: 0 },
    bands: [],
    deck: null,
    water: {
      floor: 'water',
      absorb: [0.7, 0.6, 0.55],
      scatter: [0.0002, 0.0002, 0.0003],
      depth: 40,
      bed: [0.04, 0.04, 0.045],
      ripple: 0.25,
      wind: 0.8,
      swell: { amplitude: 0.35, length: 140, heading: 0.6 },
      rain: 0,
    },
    flashes: 0,
    lamp: [20, 22, 26],
    grade: { exposure: 6, contrast: 0.3, saturation: 0.7, shadows: [0.94, 0.98, 1.06], highlights: [1.0, 1.0, 1.02], bloom: 0.06, vignette: 0.4 },
  },
};

export interface Quality {
  name: 'high' | 'medium';
  /** Pixels rendered per CSS pixel times the device ratio. */
  scale: number;
  msaa: number;
  /** Reflection at this share of the frame. */
  reflection: number;
  /** Volume (shafts and cloud bands) at this share of the frame. */
  volume: number;
  shaftSteps: number;
  cloudSteps: number;
  wakeCells: number;
  shadowMap: number;
  bloomLevels: number;
  waves: number;
}

export const QUALITY: Record<Quality['name'], Quality> = {
  high: { name: 'high', scale: 1, msaa: 4, reflection: 0.5, volume: 0.25, shaftSteps: 24, cloudSteps: 14, wakeCells: 512, shadowMap: 4096, bloomLevels: 6, waves: 12 },
  medium: { name: 'medium', scale: 0.5, msaa: 0, reflection: 0.5, volume: 0.25, shaftSteps: 12, cloudSteps: 8, wakeCells: 256, shadowMap: 2048, bloomLevels: 5, waves: 8 },
};
