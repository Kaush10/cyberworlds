import type { Frame } from './frame';
import type { Swell } from './swell';
import type { Goal } from './guide';
import type { Pose, Quat, Vec3 } from './space';
import type { Hands, VoyagerState } from './voyager';

/**
 * Any world as data. A plan says what is there; a story says what happens; the stepper runs both.
 * Axes: x east, y up, z SOUTH (north is -z). Sea level is y = 0. Metres and seconds.
 */

export type Medium = 'air' | 'water' | 'structure';
export type PartId = string;
export type WorldId = string;

/** A part turns about one line through its parent's space. With no pivot it rides its parent rigidly. */
export interface Pivot {
  at: Vec3;
  axis: Vec3;
}

/**
 * A box in its part's own space. Everything in a plan is written as it stands with every angle at zero,
 * so a part's space is its parent's space before it turns.
 */
export interface Solid {
  at: Vec3;
  size: Vec3;
  /** Euler turn of the box, radians: X, then Z, then Y (heading last). */
  rot?: Vec3;
  /** What it is in the world: 'rim', 'rib', 'beam', 'quay'. A name, not a look: the picture decides how it looks. */
  is?: string;
}

/** A solid too smooth for boxes: a hull, a limb. It stands as its part does with every angle at zero, and says how far off a point is. */
export interface Shape {
  /** A ball that holds all of it. */
  at: Vec3;
  radius: number;
  is?: string;
  /** Metres from its skin to a point of the part's space, under 0 inside; the way out is written to `out`. */
  near(p: Vec3, out: Vec3): number;
}

export interface Part {
  id: PartId;
  parent?: PartId;
  pivot?: Pivot;
  /** Angle about the pivot at the start, radians. */
  angle?: number;
  solids: Solid[];
  shapes?: Shape[];
}

export type JobId = string;

/** Where an organ listens. */
export interface Ear {
  id: string;
  part: PartId;
  at: Vec3;
  job: JobId;
  /** It has done its work after this long; one without it works until the story stops it. */
  latchSeconds?: number;
  /** Metres from which it answers, if not the usual. */
  reach?: number;
  /** Pitch of its answer in Hz. */
  tone?: number;
}

export interface Place {
  id: string;
  part?: PartId;
  at: Vec3;
  /** Half extents of a box around `at`; a place is entered when the Voyager is inside it. */
  half: Vec3;
}

/** A column of warm air. It bears up whatever flies through it, unless that wants to go down. */
export interface Thermal {
  /** The middle of its foot. */
  at: Vec3;
  radius: number;
  /** Metres from its foot to where it is spent. */
  high: number;
  /** m/s at its heart. */
  rises: number;
  /** The organ that sets it going; without one it has always risen. */
  ear?: string;
}

/** One line of the Voyager's record. 14 words at most. */
export interface Line {
  id: string;
  text: string;
}

export interface WorldPlan {
  waterline?: number;
  id: WorldId;
  parts: Part[];
  ears: Ear[];
  places: Place[];
  words: Line[];
  thermals?: readonly Thermal[];
  /** Where the Voyager wakes, and the pace it is going at. */
  start: { at: Vec3; yaw: number; mode: 'air' | 'skim'; pace?: number };
  /** The world's edge: past this far from `at`, across the ground, a steady push turns the Voyager back. */
  bound?: { at: Vec3; radius: number };
  /** The lowest the Voyager may fly, where there is no sea or ground to skim: it is borne up from there. */
  floor?: number;
  /** How much faster the Voyager goes in the open here than elsewhere, in the worlds that are measured in kilometres. */
  pace?: number;
  /** Unit vector toward the sun. */
  sun: Vec3;
}

export interface EarState {
  /** Time it last lit, or -Infinity. */
  lit: number;
  /** Seconds it has been at work since the Voyager spoke to it. */
  held: number;
  latched: boolean;
  /** It is at work this instant. */
  hearing: boolean;
}

/** Something that makes a noise somewhere; it reaches the Voyager at 340 m/s. */
export interface Sound {
  kind: string;
  at: Vec3;
  /** Time it was made. */
  made: number;
  pitch?: number;
  gain?: number;
}

/** A body knocked loose: it falls on its own until it meets the sea. */
export interface FreeBody {
  part: PartId;
  pose: Pose;
  vel: Vec3;
  spin: Vec3;
  /** Its own middle, in the part's space: it falls and turns about this. */
  middle: Vec3;
  /** Half its size along each of its own ways, and how they lie in the part's space. */
  half: Vec3;
  lies: Quat;
  /** It has struck the sea, and is going under. */
  sinks?: boolean;
}

export type WorldEvent =
  | { kind: 'answer'; ear: string }
  | { kind: 'heard'; ear: string }
  | { kind: 'latched'; ear: string }
  | { kind: 'enter'; place: string }
  | { kind: 'leave'; place: string }
  | { kind: 'leave' | 'touch' | 'graze'; medium: Medium; amount: number }
  | { kind: 'signal' }
  | { kind: 'splash'; part: PartId };

export interface StoryState {
  act: string;
  since: number;
  /** Beats that have happened, each once. */
  beats: Set<string>;
}

export interface WorldState<Scene = unknown> {
  time: number;
  voyager: VoyagerState;
  /** Angle of every part that turns. */
  angles: Map<PartId, number>;
  /** Parts that are gone: fallen and sunk, or never there. */
  gone: Set<PartId>;
  free: Map<PartId, FreeBody>;
  /** World pose of every part, derived from angles, free bodies and parents. */
  poses: Map<PartId, Pose>;
  ears: Map<string, EarState>;
  story: StoryState;
  /** The waves running over the sea. */
  swells: Swell[];
  /** The one next thing, for the compass, the beacon and the Voyager's own look; none while the world is busy. */
  goal?: Goal | undefined;
  /** Where the Voyager last spoke, and when. */
  call?: { at: Vec3; born: number };
  /** The line on screen, with the time it appeared. */
  words?: { line: Line; at: number };
  queue: Line[];
  said: Set<string>;
  /** Sounds on their way to the Voyager, and those that arrived this step. */
  travelling: Sound[];
  heard: Sound[];
  /** Places the Voyager is inside. */
  inside: Set<string>;
  events: WorldEvent[];
  /** Where the story asks to be watched from now, if it does. */
  shot?: Shot | undefined;
  /** Whoever moves while a story shows something has their own eye back until it shows the next thing. */
  looked?: boolean;
  /** What the world's own story keeps for its picture: lamps, people, beams. */
  scene: Scene;
}

/** A view the story holds while something greater than the Voyager happens. */
export interface Shot {
  /** Which stretch of the telling it belongs to: from one to another the eye cuts; within one, and from the player's own, it glides. */
  cut?: number;
  position: Vec3;
  gaze: Vec3;
  fov: number;
}

/** What happens in one world. Pure: reads events, writes state. */
export interface Story<Scene> {
  scene(plan: WorldPlan): Scene;
  /** Runs after the Voyager and the signal moved, once per step. */
  step(plan: WorldPlan, state: WorldState<Scene>, hands: Hands, dt: number, frame: Frame): void;
  /** Whether this ear has nothing more to do, or nothing yet. */
  deaf?(state: WorldState<Scene>, ear: string): boolean;
}
