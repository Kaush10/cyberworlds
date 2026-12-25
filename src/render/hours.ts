/**
 * The typed sheet of air, light, water and grade that a world gives the renderer. Every number is in metres,
 * metres⁻¹ or linear radiance. The renderer reads nothing else, so a world's look is tuned in its sheet and only there.
 */
export type RGB = readonly [number, number, number];

/** The haze, an exponential layer: extinction at sea level, scale height, colour of what it scatters. */
export interface Layer {
  extinction: RGB;
  height: number;
  albedo: RGB;
  /** Henyey-Greenstein forward scattering; 0 is even all round. */
  g: number;
  /** Light it gives of itself, as radiance where it is thick: a lit city under fog. */
  glow?: RGB;
  cast?: Cast;
}

/** What haze and veil are multiplied by as one looks toward the light and away from it. */
export interface Cast {
  /** Which way it is; the sun's own when left out. */
  way?: RGB;
  toward: RGB;
  away: RGB;
  /** 1 fades evenly all round; more keeps the light's side narrow. */
  close: number;
}

/** A thin veil at every height, far rain or dust, that eats contrast; the stored sky sinks into it at the horizon. */
export interface Veil {
  extinction: RGB;
  glow: RGB;
  /** Sine of the elevation at which the sky starts to sink. */
  rim: number;
}

export interface Sun {
  /** Radians from +x toward +z, and above the horizon. */
  azimuth: number;
  elevation: number;
  /** Irradiance it brings. */
  color: RGB;
  /** Angular radius, radians. */
  size: number;
  /** Radiance of the disc itself, as a multiple of `color`. */
  disc: number;
  /** The disc stands behind cloud in the stored sky: it lights and glints, but no disc is drawn. */
  hidden?: boolean;
}

/** A sky baked once and stored (scripts/bake-sky.py), turned so its sun stands at the sheet's sun azimuth. */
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

/** What falls through the air near the eye, drawn in a box that travels with it. */
export interface Fall {
  kind: 'rain';
  /** Particles a cubic metre that you would see. */
  density: number;
  /** Metres a second: straight down, and the wind along x and z. */
  speed: number;
  wind: readonly [number, number];
  /** Seconds of motion one particle smears into a streak. */
  streak: number;
  /** Width of one particle, metres. */
  size: number;
  /** Sides of the box it falls in, metres: 60 by 34 by 60 when left out. */
  box?: RGB;
  /** Lit by what stands behind it: this share of the blurred frame, and little of the sky's own light. */
  behind?: number;
}

/** A column rising from one place: chimney smoke, steam from a vent. */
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
  /** Light from below, as radiance at the mouth. */
  glow?: RGB;
}

export interface Weather {
  falls: readonly Fall[];
  plumes: readonly Plume[];
}

export interface Water {
  /** Light lost per metre of water, per channel. Small is clear. */
  absorb: RGB;
  /** Colour the water body sends back up when lit. */
  scatter: RGB;
  /** Slope of the chop, rms, where the wind is middling; 0 is a perfect mirror. */
  ripple: number;
  /** Direction the ripples run, radians. */
  wind: number;
  /** Size of the patches the wind roughens and the slicks it leaves calm, metres. */
  gust: number;
  /** The share of light it gives back when looked straight down on: 0.02 clean, the default; more with a film of oil on it. */
  film?: number;
  swell: { amplitude: number; length: number; heading: number };
  /** Drops per square metre per second, roughly; 0 is dry. */
  rain: number;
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
  /** How bright a frame may be, on the whole, before the eye stops it down; 0.28 when left out. */
  bright?: number;
  /** Take the film-like curve of the offline renders in place of the neutral one, its middle this steep. */
  film?: number;
}

export interface AirSettings {
  name: string;
  sun: Sun;
  /** Light from the sky above, and from what lies below, as irradiance. */
  ambient: RGB;
  ground: RGB;
  haze: Layer;
  veil?: Veil;
  sky: Sky;
  water: Water;
  /** Light the baked lightmaps were made under, as a multiple of the sun's irradiance in the bake. */
  bake: number;
  weather?: Weather;
  grade: Grade;
  /** The sheet itself is the hour named `hour`; each of `hours` changes only what differs from it (?hour=name). */
  hour: string;
  hours?: Readonly<Record<string, Hour>>;
}

/** Another hour, or another weather, of the same world: only what differs. Objects merge one level deep. */
export interface Hour {
  sun?: Partial<Sun>;
  ambient?: RGB;
  ground?: RGB;
  haze?: Partial<Layer>;
  veil?: Veil;
  sky?: Sky;
  water?: Partial<Water>;
  bake?: number;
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

/** How bright a frame may be before it is stopped down, where a sheet does not say. */
export const BRIGHT = 0.28;

/** The air part of the way from one hour to another that shares its sky, for an hour that turns: every number runs, the rest stays. */
export function between(a: AirSettings, b: AirSettings, k: number): AirSettings {
  const n = (x: number, y: number) => x + (y - x) * k;
  const c = (x: RGB, y: RGB): RGB => [n(x[0], y[0]), n(x[1], y[1]), n(x[2], y[2])];
  const [p, q] = [a.grade, b.grade];
  return {
    ...a,
    sun: { ...a.sun, color: c(a.sun.color, b.sun.color), disc: n(a.sun.disc, b.sun.disc) },
    ambient: c(a.ambient, b.ambient),
    ground: c(a.ground, b.ground),
    haze: { ...a.haze, extinction: c(a.haze.extinction, b.haze.extinction), height: n(a.haze.height, b.haze.height), albedo: c(a.haze.albedo, b.haze.albedo), g: n(a.haze.g, b.haze.g), glow: c(a.haze.glow ?? [0, 0, 0], b.haze.glow ?? [0, 0, 0]) },
    sky: { ...a.sky, gain: n(a.sky.gain, b.sky.gain), tint: c(a.sky.tint ?? [1, 1, 1], b.sky.tint ?? [1, 1, 1]), grey: n(a.sky.grey ?? 0, b.sky.grey ?? 0) },
    water: { ...a.water, scatter: c(a.water.scatter, b.water.scatter), ripple: n(a.water.ripple, b.water.ripple) },
    bake: n(a.bake, b.bake),
    grade: { ...p, exposure: n(p.exposure, q.exposure), contrast: n(p.contrast, q.contrast), saturation: n(p.saturation, q.saturation), shadows: c(p.shadows, q.shadows), highlights: c(p.highlights, q.highlights), bloom: n(p.bloom, q.bloom), vignette: n(p.vignette, q.vignette), bright: n(p.bright ?? BRIGHT, q.bright ?? BRIGHT) },
  };
}

const RAIN: Fall = { kind: 'rain', density: 0.35, speed: 9, wind: [1.5, 0.6], streak: 0.07, size: 0.012 };
/** Smoke to place with `at`. */
export const SMOKE: Omit<Plume, 'at'> = { radius: 4, spread: 0.16, height: 260, rise: 3.2, wind: [2.2, 0.8], albedo: [0.11, 0.105, 0.1], opacity: 0.75 };

const scale = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/**
 * Weather laid over any hour by name (?weather=rain). Rain keeps the world's own plumes, greys the stored sky,
 * thickens the haze and rings the water. It wants an overcast hour under it.
 */
export const WEATHERS: Readonly<Record<string, (air: AirSettings) => Hour>> = {
  rain: (a) => ({
    sky: { ...a.sky, grey: 0.6, tint: [0.75, 0.77, 0.8] },
    weather: { falls: [RAIN], plumes: a.weather?.plumes ?? [] },
    haze: { extinction: scale(a.haze.extinction, 5), height: Math.max(a.haze.height, 400), albedo: [0.78, 0.8, 0.82], g: 0.5 },
    water: { rain: 1.5, ripple: Math.max(a.water.ripple, 0.08) },
    sun: { color: scale(a.sun.color, 0.35) },
    grade: { saturation: a.grade.saturation * 0.8 },
  }),
};

/** The world at `hour`, under `weather` if one is named. */
export function airFor(air: AirSettings, hour: string | null, weather: string | null): AirSettings {
  const at = atHour(air, hour);
  const w = weather ? WEATHERS[weather] : undefined;
  return w ? atHour({ ...at, hours: { [weather!]: w(at) } }, weather) : at;
}

/** The unit vector toward the sun, engine axes (x east, y up, z south). */
export function sunVector(sun: Sun): [number, number, number] {
  const c = Math.cos(sun.elevation);
  return [c * Math.cos(sun.azimuth), Math.sin(sun.elevation), c * Math.sin(sun.azimuth)];
}

export interface Quality {
  name: 'high' | 'medium';
  /** Pixels rendered per CSS pixel times the device ratio. */
  scale: number;
  msaa: number;
  /** Reflection at this share of the frame. */
  reflection: number;
  /** And that of a wet floor underfoot. */
  floor: number;
  /** Light shafts at this share of the frame. */
  volume: number;
  shaftSteps: number;
  wakeCells: number;
  shadowMap: number;
  bloomLevels: number;
  /** Of the sea's chop, which is seen at a grazing look. */
  anisotropy: number;
  /** Looks into the mirror for each point of the sea, and on each side of it for the edge of a shadow. */
  sea: { mirror: number; shade: number };
  /** The most that any texture on stone may have. */
  surface: number;
  /** The sea's mirror and a floor's are drawn in turn, each in every second frame, while the eye moves little. */
  turns: boolean;
}

export const QUALITY: Record<Quality['name'], Quality> = {
  high: { name: 'high', scale: 1, msaa: 4, reflection: 0.5, floor: 0.4, volume: 0.25, shaftSteps: 24, wakeCells: 512, shadowMap: 4096, bloomLevels: 6, anisotropy: 16, sea: { mirror: 13, shade: 4 }, surface: 8, turns: false },
  medium: { name: 'medium', scale: 0.5, msaa: 4, reflection: 0.5, floor: 0.4, volume: 0.25, shaftSteps: 12, wakeCells: 256, shadowMap: 2048, bloomLevels: 5, anisotropy: 4, sea: { mirror: 9, shade: 3 }, surface: 2, turns: true },
};
