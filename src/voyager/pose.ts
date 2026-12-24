/**
 * The Voyager's pose as plain numbers, and the pure arithmetic that turns them into morph weights and part matrices.
 * No behaviour lives here: whoever simulates the Voyager decides the numbers; this only says what they look like.
 *
 * Engine axes: +X starboard, +Y up, -Z forward. The core's centre is the origin.
 */

export const PARTS = ['core', 'portPetal', 'starboardPetal', 'upperKeel', 'lowerKeel'] as const;
export type Part = (typeof PARTS)[number];

/** The morph targets every plate carries, in this order. Water is the base mesh. */
export const TARGETS = ['flight', 'rest', 'water_flight', 'flight_rest', 'rest_water'] as const;

/** How much of each form. Any non-negative mix; it is normalised, so {water: 1, flight: 1} is half way. */
export interface FormBlend {
  water: number;
  flight: number;
  rest: number;
}

/** A part's own displacement on top of its form, about its own centre: metres and radians (applied yaw, pitch, roll). */
export interface PartOffset {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
}

/**
 * The slit of light on the core.
 * yaw 0 faces straight aft (toward a camera following behind), positive turns it toward starboard; pitch positive looks up;
 * roll tilts the slit from upright. width and length are the glass opening in metres; light 0 is dark, 1 full.
 */
export interface Slit {
  yaw: number;
  pitch: number;
  roll: number;
  width: number;
  length: number;
  light: number;
}

export interface VoyagerPose {
  form: FormBlend;
  offsets: Partial<Record<Part, Partial<PartOffset>>>;
  slit: Slit;
  /** The whole of it leaning, turning or rising together about its core, over what the movement does with the body. */
  lean?: Partial<PartOffset>;
  /** 0 new, 1 after all seven worlds. Each sixth adds the marks of one world. */
  history: number;
}

export const SLIT_DEFAULT: Slit = { yaw: 0, pitch: -0.22, roll: 0, width: 0.072, length: 0.232, light: 1 };

export function pose(form: Partial<FormBlend>, rest: Partial<Omit<VoyagerPose, 'form' | 'slit'>> & { slit?: Partial<Slit> } = {}): VoyagerPose {
  return {
    form: { water: form.water ?? 0, flight: form.flight ?? 0, rest: form.rest ?? 0 },
    offsets: rest.offsets ?? {},
    slit: { ...SLIT_DEFAULT, ...rest.slit },
    history: rest.history ?? 0,
  };
}

/** Barycentric weights summing to 1. An empty blend is water. */
export function normalise(form: FormBlend): [number, number, number] {
  const w = Math.max(0, form.water);
  const f = Math.max(0, form.flight);
  const r = Math.max(0, form.rest);
  const sum = w + f + r;
  return sum > 1e-9 ? [w / sum, f / sum, r / sum] : [1, 0, 0];
}

/**
 * Morph weights in TARGETS order. The forms sit on a quadratic patch through the three forms and the three designed
 * half-way forms, so every pairwise blend follows the curve the generator checked for clearance.
 */
export function morphWeights(form: FormBlend, out: number[] = [0, 0, 0, 0, 0]): number[] {
  const [w, f, r] = normalise(form);
  out[0] = f * f;
  out[1] = r * r;
  out[2] = 2 * w * f;
  out[3] = 2 * f * r;
  out[4] = 2 * r * w;
  return out;
}

/** The same patch applied to a per-form vector, e.g. a part's centre. */
export function blendPoint(
  form: FormBlend,
  at: { water: Vec3; flight: Vec3; rest: Vec3; water_flight: Vec3; flight_rest: Vec3; rest_water: Vec3 },
): Vec3 {
  const [w, f, r] = normalise(form);
  const k = [w * w, f * f, r * r, 2 * w * f, 2 * f * r, 2 * r * w] as const;
  const p = [at.water, at.flight, at.rest, at.water_flight, at.flight_rest, at.rest_water] as const;
  const out: Vec3 = [0, 0, 0];
  for (let i = 0; i < 6; i++) for (let a = 0; a < 3; a++) out[a] = out[a]! + k[i]! * p[i]![a]!;
  return out;
}

export type Vec3 = [number, number, number];

/** The unit direction the slit faces, in core space. */
export function slitDirection(slit: Slit): Vec3 {
  const cp = Math.cos(slit.pitch);
  return [Math.sin(slit.yaw) * cp, Math.sin(slit.pitch), Math.cos(slit.yaw) * cp];
}

/** The slit's long axis: upright on the sphere at its direction, then turned by roll about that direction. */
export function slitAxis(slit: Slit): Vec3 {
  const [dx, dy, dz] = slitDirection(slit);
  // the meridian direction (toward +Y along the sphere)
  let ux = -dx * dy;
  let uy = 1 - dy * dy;
  let uz = -dz * dy;
  const len = Math.hypot(ux, uy, uz);
  if (len < 1e-6) [ux, uy, uz] = [0, 0, -1];
  else [ux, uy, uz] = [ux / len, uy / len, uz / len];
  // across = dir x up; rotate up toward across by roll
  const ax = dy * uz - dz * uy;
  const ay = dz * ux - dx * uz;
  const az = dx * uy - dy * ux;
  const c = Math.cos(slit.roll);
  const s = Math.sin(slit.roll);
  return [ux * c + ax * s, uy * c + ay * s, uz * c + az * s];
}

/**
 * The movement's pose of the shell, as the simulation writes it: weights of the three forms, an offset per part from
 * where the blend puts it (body frame, yaw then pitch then roll), and the slit relative to the heading. Its yaw 0 looks
 * forward (-Z) and positive turns to port; its width and glow run 0..1.
 */
export interface ShellPose {
  form: FormBlend;
  offsets: Record<Part, PartOffset>;
  slit: { yaw: number; pitch: number; width: number; glow: number };
}

/** The model's full pose from the movement's. Width 0.6, the movement's resting width, opens the slit to its default. */
export function fromShell(shell: ShellPose, history = 0): VoyagerPose {
  const { yaw, pitch, width, glow } = shell.slit;
  return {
    form: shell.form,
    offsets: shell.offsets,
    slit: {
      yaw: yaw + Math.PI,
      pitch,
      roll: 0,
      width: SLIT_DEFAULT.width * (0.4 + width),
      length: SLIT_DEFAULT.length * (0.7 + 0.5 * width),
      light: glow,
    },
    history,
  };
}
