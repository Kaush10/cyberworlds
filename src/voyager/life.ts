/**
 * What the Voyager says without a face: eight moments, each a whole posture that reads in outline from 30 m, and the
 * easing from one to the next. It reads what the movement and the world report and decides nothing about play.
 */
import { type Part, type PartOffset, pose, type Slit, type VoyagerPose } from './pose';

export const MOMENTS = ['breathe', 'look', 'brace', 'afraid', 'glad', 'cold', 'heat', 'mourn'] as const;
export type Moment = (typeof MOMENTS)[number];

/** Which way a thing lies from it, in its own frame: yaw 0 is straight behind, positive to starboard, like the slit's. */
export interface Toward {
  yaw: number;
  pitch: number;
}
const BEHIND: Toward = { yaw: 0, pitch: -0.1 };

type Offsets = Partial<Record<Part, Partial<PartOffset>>>;
const sin = Math.sin;
/** 0 to 1 from a to b, eased at both ends. */
const ramp = (t: number, a: number, b: number): number => {
  const x = Math.min(Math.max((t - a) / (b - a), 0), 1);
  return x * x * (3 - 2 * x);
};
/** A shiver of rate hertz: two tones, so that it never settles into a buzz. */
const shiver = (t: number, rate: number, i: number): number => 0.6 * sin(t * rate * 6.28 + i * 2.1) + 0.4 * sin(t * rate * 10.3 + i * 4.7);

function posture(form: [number, number, number], offsets: Offsets, slit: Partial<Slit>, lean: Partial<PartOffset> = {}): VoyagerPose {
  return { ...pose({ water: form[0], flight: form[1], rest: form[2] }, { offsets, slit }), lean };
}

/** Each moment t seconds after it began, about a thing that lies `at`. Port is -x; a petal rolls up about its own middle. */
const PLAY: Record<Moment, (t: number, at: Toward) => VoyagerPose> = {
  // Folded and slow: the bud opens a hand's breadth and shuts, and the light swells with it.
  breathe: (t) => {
    const b = 0.5 - 0.5 * Math.cos(t * 1.5);
    return posture([0.05 + 0.24 * b, 0, 0.95 - 0.24 * b], { core: { y: 0.1 * b } }, { light: 0.4 + 0.45 * b, pitch: -0.3 + 0.08 * b }, { y: 0.05 * b });
  },
  // Curious: the core cranes up and out toward the thing, slit first, and both petals swing back to give it room.
  look: (t, at) => {
    const side = sin(at.yaw);
    const go = ramp(t, 0.25, 0.9);
    const nod = 0.12 * sin(ramp(t, 1.5, 2.3) * Math.PI * 2);
    return posture(
      [0.86, 0, 0.14],
      { core: { x: 0.62 * side * go, y: 0.5 * go, z: 0.3 * Math.cos(at.yaw) * go }, portPetal: { x: -0.25 * go, roll: 0.3 * go }, starboardPetal: { y: -0.1 * go, roll: -0.32 * go } },
      { yaw: at.yaw * ramp(t, 0, 0.45), pitch: at.pitch, roll: nod * 2, width: 0.08, length: 0.25, light: 1.25 },
      { roll: (-0.24 * side + nod) * go, pitch: 0.1 * Math.cos(at.yaw) * go },
    );
  },
  // Before a leap: everything drops and draws back under the core like a spring. The movement does the leaping.
  brace: (t) => {
    const down = ramp(t, 0, 0.12);
    return posture(
      [1 - 0.42 * down, 0.42 * down, 0],
      { core: { y: -0.16 * down }, portPetal: { y: -0.12 * down, z: 0.55 * down, pitch: 0.12 * down }, starboardPetal: { y: -0.06 * down, z: 0.45 * down, pitch: 0.12 * down }, upperKeel: { y: 0.12 * down }, lowerKeel: { y: 0.24 * down } },
      { width: 0.072 - 0.03 * down, light: 1 + 0.5 * down, pitch: -0.1 },
      { y: -0.3 * down, z: 0.35 * down, pitch: -0.2 * down },
    );
  },
  // Afraid: shut tight and small, leaning away, trembling, one thin line of light still watching.
  afraid: (t, at) => {
    const w = ramp(t, 0, 0.22);
    const s = 0.012 * w;
    return posture(
      [0, 0, 1],
      {
        core: { y: -0.05 },
        portPetal: { x: 0.16 * w, y: -0.03, roll: -0.16 * w + s * shiver(t, 9, 0) },
        starboardPetal: { x: -0.24 * w, y: 0.04, roll: 0.17 * w + s * shiver(t, 9, 1) },
        upperKeel: { y: 0.09 * w },
        lowerKeel: { y: 0.2 * w },
      },
      { yaw: at.yaw * 0.25, width: 0.024, length: 0.13, light: 0.9 + 0.15 * shiver(t, 5, 3), pitch: -0.12 },
      { x: -0.9 * sin(at.yaw) * w + s * shiver(t, 11, 2), y: -0.2 * w, z: -0.9 * Math.cos(at.yaw) * w, roll: 0.3 * sin(at.yaw) * w, pitch: -0.24 * Math.cos(at.yaw) * w },
    );
  },
  // Glad: thrown open like two arms, the core riding high between them, and a slow turn for the joy of it.
  glad: (t) => {
    const open = ramp(t, 0, 0.55);
    const beat = sin(Math.max(t - 0.5, 0) * 4.6);
    return posture(
      [0.12, 0.44 + 0.06 * beat, 0.44 - 0.06 * beat],
      { core: { y: (0.42 + 0.1 * beat) * open }, portPetal: { y: 0.08 * beat, roll: -0.1 * open }, starboardPetal: { y: 0.08 * beat, roll: 0.1 * open } },
      { width: 0.09, length: 0.28, light: 1.5, pitch: 0.12 },
      { y: (0.3 + 0.12 * beat) * open, yaw: 0.6 * sin(t * 1.3) * open, roll: 0.13 * sin(t * 2.3) * open },
    );
  },
  // Cold: the petals clap shut one after the other, it curls over on its side like a sleeper, and shudders in bursts.
  cold: (t) => {
    const [a, b] = [ramp(t, 0, 0.16), ramp(t, 0.22, 0.4)];
    const burst = Math.max(sin(t * 3.4), 0) ** 2 * ramp(t, 0.4, 0.8);
    const q = 0.05 * burst;
    return posture(
      [0.3 - 0.16 * a - 0.1 * b, 0, 0.7 + 0.16 * a + 0.1 * b],
      {
        core: { y: -0.14 * b, x: q * 0.3 * shiver(t, 8, 1) },
        portPetal: { x: 0.2 * a, roll: -0.2 * a + q * shiver(t, 8, 2) },
        starboardPetal: { x: -0.24 * b, y: 0.1 * b, roll: 0.3 * b + q * shiver(t, 8, 4) },
        upperKeel: { y: 0.1 * b, roll: q * 2 * shiver(t, 8, 5) },
        lowerKeel: { y: 0.18 * b, roll: q * 2 * shiver(t, 8, 6) },
      },
      { width: 0.05, length: 0.15, light: 0.55 + 0.25 * burst, pitch: -0.45 },
      { y: -0.22 * b, x: q * 0.5 * shiver(t, 8, 7), roll: -0.85 * b },
    );
  },
  // Heat: it recoils, and the crescent swings round between the core and the fire.
  heat: (t, at) => {
    const jerk = ramp(t, 0, 0.18) * (1 + 0.35 * Math.exp(-Math.max(t - 0.18, 0) * 4));
    const side = Math.sign(sin(at.yaw)) || 1;
    return posture(
      [0.62, 0, 0.38],
      { core: { x: -0.2 * side * jerk, y: -0.06 * jerk }, portPetal: { x: 0.1 * jerk, roll: -0.12 * jerk }, starboardPetal: { x: 0.24 * jerk, y: 0.35 * jerk, roll: 0.5 * jerk } },
      { yaw: -at.yaw * 0.35, width: 0.045, light: 0.8, pitch: -0.2 },
      { x: -0.85 * side * jerk, roll: 0.42 * side * jerk, yaw: side > 0 ? Math.PI * 0.8 * ramp(t, 0.12, 0.6) : 0, y: 0.08 * jerk },
    );
  },
  // Mourning: the long blade is laid flat on the ground, the crescent comes down over the core like a hood, and the light goes nearly out.
  mourn: (t) => {
    const w = ramp(t, 0, 1.8);
    return posture(
      [1 - 0.4 * w, 0, 0.4 * w],
      { core: { y: -0.1 * w, x: -0.05 * w }, portPetal: { x: 0.25 * w, roll: -0.6 * w }, starboardPetal: { x: 0.3 * w, y: -0.5 * w, roll: -0.72 * w }, upperKeel: { y: 0.1 * w } },
      { width: 0.072 - 0.034 * w, length: 0.232 - 0.09 * w, light: 1 - (0.78 + 0.06 * sin(t * 1.1)) * w, pitch: -0.22 - 0.6 * w },
      { y: -0.1 * w, pitch: 0.12 * w, roll: -0.06 * w },
    );
  },
};

const PARTS_OF: readonly Part[] = ['core', 'portPetal', 'starboardPetal', 'upperKeel', 'lowerKeel'];
const KEYS = ['x', 'y', 'z', 'pitch', 'yaw', 'roll'] as const;
const SLIT = ['yaw', 'pitch', 'roll', 'width', 'length', 'light'] as const;
const FORM = ['water', 'flight', 'rest'] as const;

/** From one pose to another: 0 the first, 1 the second. */
export function between(a: VoyagerPose, b: VoyagerPose, w: number): VoyagerPose {
  const mix = (x = 0, y = 0) => x + (y - x) * w;
  const offset = (p: Partial<PartOffset> = {}, q: Partial<PartOffset> = {}): PartOffset => Object.fromEntries(KEYS.map((k) => [k, mix(p[k], q[k])])) as unknown as PartOffset;
  return {
    form: Object.fromEntries(FORM.map((k) => [k, mix(a.form[k], b.form[k])])) as unknown as VoyagerPose['form'],
    offsets: Object.fromEntries(PARTS_OF.map((p) => [p, offset(a.offsets[p], b.offsets[p])])),
    slit: Object.fromEntries(SLIT.map((k) => [k, mix(a.slit[k], b.slit[k])])) as unknown as Slit,
    lean: offset(a.lean, b.lean),
    history: a.history,
  };
}

/** What the movement and the world report that it can feel. `mood` is the shell's own (sim/shell.ts). */
export interface Felt {
  mood: string;
  /** Seconds left of the dip before a leap. */
  dip: number;
  /** How the air here is to it: -1 bitter cold, 0 mild, 1 scorching. */
  warmth?: number;
}

/** The moment that what it feels calls for, or none: then it holds itself as the movement says. */
export function momentOf({ mood, dip, warmth = 0 }: Felt): Moment | null {
  if (dip > 0) return 'brace';
  if (warmth > 0.6) return 'heat';
  if (warmth < -0.6) return 'cold';
  const said: Record<string, Moment> = { afraid: 'afraid', eager: 'glad', curious: 'look', grieving: 'mourn', resting: 'breathe' };
  return said[mood] ?? null;
}

/** How fast it takes each one up, 1/s: fright and pain at once, grief slowly. */
const TAKES: Record<Moment, number> = { breathe: 2.2, look: 7, brace: 16, afraid: 14, glad: 7, cold: 14, heat: 18, mourn: 2.4 };
/** How long each lasts at the least, seconds: the dip before a leap is over sooner than an eye can follow. */
const LASTS: Partial<Record<Moment, number>> = { brace: 0.2, cold: 1.4, heat: 0.9 };
/** And how fast it lets go. */
const LETS_GO = 3.2;

/** Its life from frame to frame: takes up each moment as it comes, over the pose the movement gives it, and lets it go. */
export class Life {
  private acts: { moment: Moment; t: number; weight: number; toward: Toward }[] = [];

  /** The pose to show, `dt` seconds on. */
  step(base: VoyagerPose, moment: Moment | null, dt: number, toward: Toward = BEHIND): VoyagerPose {
    const last = this.acts.at(-1);
    if (moment && last?.moment !== moment) this.acts.push({ moment, t: 0, weight: 0, toward });
    this.acts.forEach((act, i) => {
      const held = i === this.acts.length - 1 && (act.moment === moment || act.t < (LASTS[act.moment] ?? 0));
      act.t += dt;
      if (act.moment === moment) act.toward = toward;
      act.weight = held ? 1 - (1 - act.weight) * Math.exp(-dt * TAKES[act.moment]) : act.weight * Math.exp(-dt * LETS_GO);
    });
    this.acts = this.acts.filter((act) => act.weight > 0.002);
    return this.acts.reduce((from, act) => between(from, PLAY[act.moment](act.t, act.toward), act.weight), base);
  }
}

/** One moment held, t seconds in: for looking at it by itself. */
export const during = (moment: Moment, t: number, toward: Toward = BEHIND): VoyagerPose => PLAY[moment](t, toward);
