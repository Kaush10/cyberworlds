import { clamp, spring, stepAngleSpring, stepSpring, wrapAngle, type Spring, type Vec3 } from './math';
import { GRAVITY, speedOf, type Voyager } from './voyager';

/**
 * The Voyager's shell: a round core, two unequal petals and two keels, floating with no joints, and the small set of
 * moods that move them. The output is exactly what the model takes: a blend of its three forms, an offset for each
 * part from where the blend puts it, and where the slit of light looks and how wide it is. Each part follows on its
 * own spring, so the parts lag, flare, overlap and tremble on their own; that lag is carried in the offsets.
 */

export const PARTS = ['core', 'portPetal', 'starboardPetal', 'upperKeel', 'lowerKeel'] as const;
export type Part = (typeof PARTS)[number];
export const FORMS = ['water', 'flight', 'rest'] as const;
export type Form = (typeof FORMS)[number];

type Triple = readonly [number, number, number];
/**
 * Where each form puts each part and the box it fills, as the model has them (a test holds the two together), in the body's frame: x right,
 * y up, z back (it faces -z). Centre, then size across, up and along.
 */
export const PLACES: Record<Form, Record<Part, { at: Triple; size: Triple }>> = {
  water: {
    core: { at: [0, 0, 0], size: [1.2, 1.2, 1.2] },
    portPetal: { at: [-0.728, 0.461, 0.524], size: [1.895, 3.154, 2.856] },
    starboardPetal: { at: [1.177, -0.283, -0.069], size: [2.793, 1.399, 4.977] },
    upperKeel: { at: [0.187, -1.121, 0.025], size: [1.825, 0.322, 4.05] },
    lowerKeel: { at: [0.358, -1.357, -0.25], size: [1.884, 0.394, 4.1] },
  },
  flight: {
    core: { at: [0, 0, 0], size: [1.2, 1.2, 1.2] },
    portPetal: { at: [-2.149, 0.13, 0.054], size: [4.779, 2.039, 1.993] },
    starboardPetal: { at: [2.184, -0.29, 0.063], size: [4.608, 1.48, 1.574] },
    upperKeel: { at: [0.033, -1.087, 0.9], size: [0.864, 0.333, 2.7] },
    lowerKeel: { at: [-0.021, -1.348, 1.175], size: [0.655, 0.375, 2.85] },
  },
  rest: {
    core: { at: [0, 0, 0], size: [1.2, 1.2, 1.2] },
    portPetal: { at: [-0.327, 0.167, -0.111], size: [1.334, 2.084, 2.069] },
    starboardPetal: { at: [0.577, 0.003, -0.097], size: [0.917, 1.736, 1.896] },
    upperKeel: { at: [-0.02, -0.919, -0.032], size: [1.094, 0.318, 1.776] },
    lowerKeel: { at: [0.078, -1.168, -0.127], size: [1.084, 0.336, 1.707] },
  },
};

/** Metres and radians from where the form blend puts a part. Angles are yaw, then pitch, then roll (YXZ). */
export interface Offset {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
}

export type Mood = 'calm' | 'eager' | 'curious' | 'afraid' | 'swift' | 'awe' | 'grieving' | 'resting';

/** Something worth looking at. A wound is something that went wrong; what is urgent it turns to at once, whatever the hands do. */
export interface Sight extends Vec3 {
  wound?: boolean;
  urgent?: boolean;
}

export interface ShellPose {
  /** Weights of the three forms, summing to 1. */
  form: Record<Form, number>;
  offsets: Record<Part, Offset>;
  /**
   * Where the slit of light looks, relative to the heading: half a turn is straight back, at whoever follows it, and
   * that is where it returns. How open it is and how bright, each 0..1.
   */
  slit: { yaw: number; pitch: number; width: number; glow: number };
  mood: Mood;
}

export interface Shell {
  pose: ShellPose;
  form: Record<Form, Spring>;
  /** Each part's own form blend, which lags the shared one: the difference is carried in that part's offset. */
  partForm: Record<Part, Record<Form, Spring>>;
  springs: Record<Part, Spring[]>;
  slit: { yaw: Spring; pitch: Spring; width: Spring; glow: Spring };
  /** Seconds since the hands woke it from stillness, and how long it had been still before this step. */
  woke: number;
  stillFor: number;
  sight: Sight | null;
}

/** How briskly each part follows: the core first, the lower keel last. */
const OMEGA: Record<Part, number> = { core: 12, portPetal: 9, starboardPetal: 10, upperKeel: 8, lowerKeel: 6.5 };
/** Seconds² each part lags the body's acceleration. */
const LAG: Record<Part, number> = { core: 0.002, portPetal: 0.0045, starboardPetal: 0.004, upperKeel: 0.006, lowerKeel: 0.0075 };
const KEYS = ['x', 'y', 'z', 'yaw', 'pitch', 'roll'] as const;
const zero = (): Offset => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 });
const forms = (w: number, f: number, r: number) => ({ water: spring(w), flight: spring(f), rest: spring(r) });
const perPart = <T>(make: (p: Part) => T): Record<Part, T> => Object.fromEntries(PARTS.map((p) => [p, make(p)])) as Record<Part, T>;

export function newShell(): Shell {
  return {
    pose: { form: { water: 1, flight: 0, rest: 0 }, offsets: perPart(zero), slit: { yaw: Math.PI, pitch: 0, width: 0.6, glow: 0.7 }, mood: 'calm' },
    form: forms(1, 0, 0),
    partForm: perPart(() => forms(1, 0, 0)),
    springs: perPart(() => KEYS.map(() => spring(0))),
    slit: { yaw: spring(Math.PI), pitch: spring(0), width: spring(0.6), glow: spring(0.7) },
    woke: 9,
    stillFor: 0,
    sight: null,
  };
}

/** The mood of the moment, from what a player can see happen. `towering` is 0..1, how high a face stands over it. */
export function moodOf(v: Voyager, woke: number, sight: Sight | null, towering: number, was: Mood): Mood {
  if (v.scare < 1.2) return 'afraid';
  if (sight?.urgent) return 'curious';
  const speed = speedOf(v);
  if (speed > 40 || (was === 'swift' && speed > 32)) return 'swift';
  if (towering > 0.6 && (speed < 8 || v.mode === 'lift') && v.mode !== 'run') return 'awe';
  if (v.idle > 10) return 'resting';
  if (v.idle > 2.5 && sight?.wound) return 'grieving';
  if (v.idle > 2.5 && sight) return 'curious';
  if (woke < 0.9) return 'eager';
  return 'calm';
}

/** Small, never-repeating motion: two sines at unrelated rates. */
const wobble = (t: number, i: number, rate: number): number => Math.sin(t * rate * (1 + i * 0.137) + i * 2.1) * 0.6 + Math.sin(t * rate * 1.618 * (1 - i * 0.071) + i * 4.7) * 0.4;

/** The slit slides round the core toward what it attends to, and stops at this bearing, where the player still sees it. */
const FURTHEST = 2;
function kept(bearing: number, now: number): number {
  if (Math.abs(bearing) >= FURTHEST) return bearing;
  // Dead ahead is as near by either side: it stays on the one it is on.
  return FURTHEST * Math.sign(Math.abs(bearing) < 0.3 ? wrapAngle(now) : bearing);
}

/** A posture: what each mood asks of the parts and of the slit. Petal x and roll are inward, toward the core. */
interface Posture {
  core?: Partial<Offset>;
  petals?: Partial<Offset>;
  keels?: Partial<Offset>;
  rest?: number;
  width: number;
  glow: number;
  pitch?: number;
}
const POSTURES: Record<Mood, Posture> = {
  calm: { width: 0.6, glow: 0.75 },
  eager: { core: { y: 0.12 }, width: 0.8, glow: 1 },
  curious: { core: { y: 0.1 }, width: 1, glow: 0.95 },
  // Tucked: petals pulled in over the core, keels drawn up.
  afraid: { core: { y: -0.15 }, petals: { x: 0.3, y: 0.15 }, keels: { y: 0.2 }, width: 0.35, glow: 1 },
  swift: { petals: { x: 0.2, z: 0.4 }, keels: { z: 0.3 }, width: 0.5, glow: 0.9 },
  // Awe lifts the core free of its petals; the light rises.
  awe: { core: { y: 0.45 }, petals: { x: -0.2, y: -0.15 }, keels: { y: -0.1 }, width: 1, glow: 1, pitch: 0.7 },
  // Grief lets the light sink and closes the petals over the core.
  grieving: { core: { y: -0.3 }, petals: { x: 0.35, y: 0.45, roll: 0.5 }, keels: { y: 0.1 }, rest: 0.6, width: 0.25, glow: 0.3, pitch: -0.6 },
  resting: { core: { y: -0.1 }, width: 0.4, glow: 0.4, pitch: -0.3 },
};

function placeOf(part: Part, w: Record<Form, number>, k: number): number {
  const sum = w.water + w.flight + w.rest || 1;
  return (PLACES.water[part].at[k]! * w.water + PLACES.flight[part].at[k]! * w.flight + PLACES.rest[part].at[k]! * w.rest) / sum;
}
const valuesOf = (f: Record<Form, Spring>): Record<Form, number> => ({ water: clamp(f.water.value, 0, 1), flight: clamp(f.flight.value, 0, 1), rest: clamp(f.rest.value, 0, 1) });

/**
 * Steps the shell after the body. It notices the nearest sight when left alone; `towering` is how high a face
 * stands over it, 0..1, from the camera's look upward.
 */
export function stepShell(s: Shell, v: Voyager, steer: number, sights: readonly Sight[], towering: number, dt: number): ShellPose {
  const speed = speedOf(v);
  s.woke = v.idle === 0 && s.stillFor > 1.5 ? 0 : s.woke + dt;
  s.stillFor = v.idle;
  s.sight = sights.find((p) => p.urgent) ?? (v.idle > 2 ? nearestSight(v, sights) : null);
  const mood = moodOf(v, s.woke, s.sight, towering, s.pose.mood);
  s.pose.mood = mood;
  const posture = POSTURES[mood];

  // The form the moment asks for: a hull on water and on a run, wings in the air, a seed folded or at rest.
  const still = v.support > 0.8 && speed < 0.8 && v.idle > 1.2;
  const wing = v.mode === 'lift' ? clamp(v.glide.value, 0, 1) : 0;
  const rest = Math.max(v.mode === 'fold' || still ? 1 : 0, posture.rest ?? 0);
  const target = { water: (1 - wing) * (1 - rest), flight: wing * (1 - rest), rest };
  const rate = v.mode === 'fold' ? 12 : still ? (mood === 'resting' ? 1.1 : 1.6) : 7;
  for (const f of FORMS) stepSpring(s.form[f], target[f], rate, dt);
  const shared = valuesOf(s.form);
  const sum = shared.water + shared.flight + shared.rest || 1;
  s.pose.form.water = shared.water / sum;
  s.pose.form.flight = shared.flight / sum;
  s.pose.form.rest = shared.rest / sum;

  const fx = -Math.sin(v.yaw);
  const fz = -Math.cos(v.yaw);
  // The body's acceleration in its own frame: right, up, back.
  const a = [v.ax * -fz + v.az * fx, v.ay, -(v.ax * fx + v.az * fz)];
  const load = clamp((Math.hypot(v.ax, v.ay, v.az) / GRAVITY) * 0.5 + speed / 80 + (mood === 'afraid' ? 0.6 : 0), 0, 2);
  const breath = (mood === 'resting' ? 0.02 : 0.03) * Math.sin(v.time * (mood === 'resting' ? 0.55 : 1.1)) * (0.3 + shared.rest);
  const dip = v.dip > 0 ? 1 : 0;
  const skids = clamp(v.engage.value, 0, 1);
  const flare = clamp(v.flare.value, 0, 1) * (1 - v.support * 0.5);
  const pace = mood === 'resting' ? 0.7 : mood === 'swift' || mood === 'afraid' ? 1.3 : 1;

  PARTS.forEach((part, i) => {
    const own = s.partForm[part];
    for (const f of FORMS) stepSpring(own[f], target[f], Math.min(rate, OMEGA[part] * 0.9) * (part === 'lowerKeel' && rest > 0.5 ? 0.6 : 1), dt);
    const mine = valuesOf(own);
    const petal = part === 'portPetal' || part === 'starboardPetal';
    const keel = part === 'upperKeel' || part === 'lowerKeel';
    // Toward the core: +x for the port petal, -x for the starboard one.
    const inward = part === 'portPetal' ? 1 : part === 'starboardPetal' ? -1 : 0;
    const p = part === 'core' ? posture.core : petal ? posture.petals : posture.keels;
    const springs = s.springs[part];
    KEYS.forEach((k, j) => {
      let t = (p?.[k] ?? 0) * (petal && (k === 'x' || k === 'roll') ? inward : 1);
      // On a run the petals close on the line as skids.
      if (petal && k === 'y') t -= skids * 0.35;
      if (petal && k === 'x') t += inward * skids * 0.4;
      // Flared to land: the petals' leading edges rise.
      if (petal && k === 'pitch') t += flare * 0.4;
      // The dip before a leap: the core sinks into the parts and they gather.
      if (part === 'core' && k === 'y') t -= dip * 0.2;
      if (keel && k === 'y') t += dip * 0.1;
      if (k === 'y') t += breath * (part === 'core' ? -1 : 1);
      // Lag: the parts float, so they trail what the body does.
      if (j < 3) t -= clamp(a[j]! * LAG[part], -0.3, 0.3);
      if (k === 'yaw') t += clamp(-a[0]! * LAG[part] * 0.6, -0.15, 0.15);
      // Trembling with load, each part at its own rate.
      if (k === 'y') t += wobble(v.time, i, 31) * 0.012 * load;
      if (k === 'roll') t += wobble(v.time, i + 5, 27) * 0.02 * load;
      stepSpring(springs[j]!, t, OMEGA[part] * pace, dt);
      s.pose.offsets[part][k] = springs[j]!.value + (j < 3 ? placeOf(part, mine, j) - placeOf(part, shared, j) : 0);
    });
  });

  // The slit: into a turn before the turn, toward what is interesting, at the danger when afraid, up in awe.
  let yaw = Math.PI - clamp(-steer * 0.6 + v.yawRate * 0.3, -1, 1);
  let pitch = clamp(Math.atan2(v.vy, Math.max(speed, 6)) * 0.6, -0.5, 0.5) + (posture.pitch ?? 0);
  if ((mood === 'curious' || mood === 'grieving') && s.sight) {
    yaw = kept(wrapAngle(Math.atan2(-(s.sight.x - v.x), -(s.sight.z - v.z)) - v.yaw), s.slit.yaw.value);
    pitch = clamp(Math.atan2(s.sight.y - v.y, Math.hypot(s.sight.x - v.x, s.sight.z - v.z)), -0.6, 1.2) + (posture.pitch ?? 0) * 0.5;
  } else if (mood === 'afraid') yaw = kept(wrapAngle(Math.atan2(v.wall.nx, v.wall.nz) - v.yaw), s.slit.yaw.value);
  const glow = mood === 'resting' ? posture.glow + 0.08 * Math.sin(v.time * 0.55) : posture.glow;
  const look = mood === 'curious' || mood === 'grieving' ? 2.2 : mood === 'resting' ? 1.2 : 6;
  stepAngleSpring(s.slit.yaw, yaw, look, dt);
  stepSpring(s.slit.pitch, pitch, look, dt);
  stepSpring(s.slit.width, posture.width, 4, dt);
  stepSpring(s.slit.glow, glow, 3, dt);
  s.pose.slit.yaw = wrapAngle(s.slit.yaw.value);
  s.pose.slit.pitch = s.slit.pitch.value;
  s.pose.slit.width = clamp(s.slit.width.value, 0, 1);
  s.pose.slit.glow = clamp(s.slit.glow.value, 0, 1);
  return s.pose;
}

function nearestSight(v: Voyager, sights: readonly Sight[]): Sight | null {
  let best: Sight | null = null;
  let score = Infinity;
  for (const p of sights) {
    const d = Math.hypot(p.x - v.x, p.y - v.y, p.z - v.z);
    if (d > (p.wound ? 160 : 900) || d < 8) continue;
    // A wound near at hand outweighs anything else in view.
    const s = p.wound ? d * 0.2 : d;
    if (s < score) {
      score = s;
      best = p;
    }
  }
  return best;
}

/** Where a part sits and how big it is in a pose, without its rotation: for simple stand-ins and for measuring. */
export function placed(pose: ShellPose, part: Part): { at: [number, number, number]; size: [number, number, number] } {
  const w = pose.form;
  const o = pose.offsets[part];
  const off = [o.x, o.y, o.z];
  const at = [0, 1, 2].map((k) => placeOf(part, w, k) + off[k]!) as [number, number, number];
  const size = [0, 1, 2].map((k) => PLACES.water[part].size[k]! * w.water + PLACES.flight[part].size[k]! * w.flight + PLACES.rest[part].size[k]! * w.rest) as [number, number, number];
  return { at, size };
}

/** The body-frame box the whole shell fills: across, along, up. */
export function extent(pose: ShellPose): { span: number; length: number; height: number } {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const part of PARTS) {
    const { at, size } = placed(pose, part);
    x0 = Math.min(x0, at[0] - size[0] / 2); x1 = Math.max(x1, at[0] + size[0] / 2);
    y0 = Math.min(y0, at[1] - size[1] / 2); y1 = Math.max(y1, at[1] + size[1] / 2);
    z0 = Math.min(z0, at[2] - size[2] / 2); z1 = Math.max(z1, at[2] + size[2] / 2);
  }
  return { span: x1 - x0, length: z1 - z0, height: y1 - y0 };
}
